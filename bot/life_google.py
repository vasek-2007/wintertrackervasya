"""Read-only Google Calendar and Sheets using server-side OAuth credentials."""
from datetime import datetime, time, timedelta, timezone
import json
import os
import threading
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

LOCK = threading.Lock()
CACHE = {}


def get(url, token=None, data=None):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    request = Request(url, headers=headers, data=urlencode(data).encode() if data else None)
    with urlopen(request, timeout=5) as response:
        return json.load(response)


def calendar_events(calendar_id, now, token):
    start = datetime.combine(now.date(), time.min, now.tzinfo)
    end = start + timedelta(days=14)
    options = {"timeMin": start.isoformat(), "timeMax": end.isoformat(), "singleEvents": "true",
               "orderBy": "startTime", "maxResults": 250}
    base = f"https://www.googleapis.com/calendar/v3/calendars/{quote(calendar_id, safe='')}/events"
    events = []
    while True:
        response = get(f"{base}?{urlencode(options)}", token)
        for item in response.get("items", []):
            if item.get("status") == "cancelled":
                continue
            all_day = "date" in item["start"]
            a, b = [datetime.fromisoformat(item[k]["date" if all_day else "dateTime"]) for k in ("start", "end")]
            if not all_day:
                a, b = a.astimezone(now.tzinfo), b.astimezone(now.tzinfo)
            first, last = a.date(), (b - timedelta(microseconds=1)).date()
            title = item.get("summary", "Событие")
            days = [(first + timedelta(days=i)).isoformat() for i in range((last-first).days + 1)]
            events.append({"title": title, "days": days, "time": "" if all_day else a.strftime("%H:%M"),
                           "minutes": 180 if all_day else min(480, int((b-a).total_seconds() // 60)),
                           "free": item.get("transparency") == "transparent",
                           "important": all_day or any(word in title.lower() for word in
                                                       ("экзамен", "перелёт", "перелет", "трениров", "зачёт"))})
        if not response.get("nextPageToken"):
            return events
        options["pageToken"] = response["nextPageToken"]


def sheet_rows(sheet_id, token):
    cell_range = quote(os.getenv("GOOGLE_FINANCE_RANGE", "Сводка!A2:C30"), safe="")
    result = get(f"https://sheets.googleapis.com/v4/spreadsheets/{quote(sheet_id, safe='')}/values/{cell_range}", token)
    return [{"label": str(row[0]), "value": row[1], "period": str(row[2]) if len(row) > 2 else ""}
            for row in result.get("values", []) if len(row) > 1 and row[0] and row[1] != ""]


def read(now, enabled=True):
    ids = [os.getenv("GOOGLE_CALENDAR_ID"), os.getenv("GOOGLE_SHEET_ID")] if enabled else [None, None]
    keys = ("events", "rows")
    results = [{"status": "not_connected", key: []} for key in keys]
    if not any(ids):
        return results
    credentials = {k: os.getenv("GOOGLE_" + k.upper()) for k in ("client_id", "client_secret", "refresh_token")}
    cache_key = (tuple(ids), now.date(), str(now.tzinfo))
    with LOCK:
        cached = CACHE.get(cache_key)
        if cached and (now.astimezone(timezone.utc) - cached[0]).total_seconds() < 300:
            return cached[1]
        token = None
        if all(credentials.values()):
            try:
                token = get("https://oauth2.googleapis.com/token", data={**credentials, "grant_type": "refresh_token"})["access_token"]
            except (OSError, ValueError, KeyError):
                pass
        for i, identifier in enumerate(ids):
            if not identifier:
                continue
            try:
                if token is None:
                    raise ValueError
                data = calendar_events(identifier, now, token) if i == 0 else sheet_rows(identifier, token)
                results[i] = {"status": "connected", keys[i]: data}
            except (OSError, ValueError, KeyError):
                results[i] = {"status": "error", keys[i]: []}
        CACHE.clear()
        CACHE[cache_key] = (now.astimezone(timezone.utc), results)
    return results
