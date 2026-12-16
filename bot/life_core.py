"""Shared planning and survey rules for the bot and Mini App."""
from calendar import monthrange
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
import re

SURVEY = {
    "mood": "настроение", "energy": "энергия", "note": "итоги дня",
    "vitamins": "витамины", "kcal": "питание", "steps": "шаги",
    "sleepH": "сон", "workout_logged": "тренировки",
}


def local_now(life):
    return datetime.now(ZoneInfo(life.get("settings", {}).get("timezone", "Europe/Moscow")))


def as_date(value):
    try:
        return date.fromisoformat(value)
    except (ValueError, TypeError):
        return None


def resting(cfg, day):
    start = as_date(cfg.get("vacation_start"))
    end = as_date(cfg.get("vacation_end") or cfg.get("vacation"))
    return day.isoformat() in cfg.get("rest_dates", []) or bool(end and (start or day) <= day <= end)


def minutes(task):
    return max(1, int(task.get("minutes") or 15))


def eligible(task, day):
    if task.get("done") or task.get("status") in ("cancelled", "delegated", "done", "archived"):
        return False
    if any(d and day < d for d in map(as_date, (task.get("start"), task.get("snooze"), task.get("date")))):
        return False
    deadline = as_date(task.get("deadline"))
    return deadline is None or day >= deadline - timedelta(days=int(task.get("lead", 3)))


def plan(life, day, health=None, busy=0, significant=False):
    cfg = life.get("settings", {})
    eligible_tasks = [t for t in life.get("tasks", []) if eligible(t, day)]
    eligible_tasks.sort(key=lambda t: (
        not bool(t.get("deadline") or t.get("date")), t.get("deadline") or t.get("date") or "",
        -int(t.get("priority", 1)), t.get("last_suggested", ""), minutes(t), t["id"],
    ))
    count, budget = (1, 25) if resting(cfg, day) or significant else (3, 90)
    health = health or {}
    if (health.get("energy") or 3) <= 2 or (health.get("mood") or 3) <= 2:
        count, budget = min(count, 2), min(budget, 35)
    budget = max(10, budget - busy // 3)
    result = []
    for task in eligible_tasks:
        if len(result) == count:
            break
        if minutes(task) <= budget:
            result.append(task)
            budget -= minutes(task)
    return result


def complete(task, day):
    history = task.setdefault("completions", [])
    if day.isoformat() in history:
        return
    history.append(day.isoformat())
    mode = task.get("repeat_mode")
    next_day = None
    if mode == "monthly":
        reference = next((value for value in map(as_date,
                         (task.get("date"),task.get("deadline"),task.get("start"))) if value), day)
        anchor = task.get("repeat_anchor") or reference.day
        task["repeat_anchor"] = anchor
        year, month = (day.year + 1, 1) if day.month == 12 else (day.year, day.month + 1)
        next_day = date(year, month, min(anchor, monthrange(year,month)[1]))
    elif mode == "weekdays":
        weekdays = task.get("repeat_weekdays") or []
        for offset in range(1,8):
            candidate = day + timedelta(days=offset)
            if candidate.isoweekday() in weekdays:
                next_day = candidate
                break
    else:
        repeat = {"daily":1,"weekly":7,"none":0}.get(mode, int(task.get("repeat_days") or 0))
        if repeat > 0:
            next_day = day + timedelta(days=repeat)
    if next_day is None:
        task["done"] = True
        task["completed_on"] = day.isoformat()
        return
    for field in ("date", "deadline"):
        if task.get(field):
            task[field] = next_day.isoformat()
    task["start"] = next_day.isoformat()
    task["snooze"] = ""


def missing(day_data):
    return [k for k in SURVEY if day_data.get(k) in (None, "") and
            not (k == "workout_logged" and day_data.get("workouts"))]


def reply_date(message, now, surveys):
    """Explicit dates are relative to the message date. Replies keep the survey date."""
    text = (message.get("text") or message.get("caption") or "").strip()
    iso = re.search(r"(?<!\d)(\d{4}-\d{2}-\d{2})(?!\d)", text)
    if iso and as_date(iso[1]):
        return as_date(iso[1]), (text[:iso.start()] + " " + text[iso.end():]).strip()
    relative = re.match(r"^(вчера|позавчера)\b\s*", text, flags=re.IGNORECASE)
    if relative:
        return now - timedelta(days=1 if relative[1].lower() == "вчера" else 2), text[relative.end():]
    explicit = re.match(r"^(?:(?:еда|скрин|тренировка)\s+)?(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?\b", text, flags=re.IGNORECASE)
    if explicit:
        year = int(explicit[3]) if explicit[3] else now.year
        try:
            return date(year + 2000 if year < 100 else year, int(explicit[2]), int(explicit[1])), (
                text[:explicit.start(1)] + text[explicit.end():]).strip()
        except ValueError:
            pass
    reply_id = message.get("reply_to_message", {}).get("message_id")
    for day, state in surveys.items():
        if reply_id is not None and reply_id in state.get("messages", []):
            return date.fromisoformat(day), text
    return now, text


def goal_progress(goal):
    target = goal.get("target")
    measured = goal.get("measured")
    if isinstance(target, (float, int)) and target > 0 and isinstance(measured, (float, int)):
        return max(0, min(1, measured / target))
    steps = goal.get("steps", [])
    return sum(bool(x.get("done")) for x in steps) / len(steps) if steps else None


def report_for(life, health, study, day, length):
    window = { (day - timedelta(days=i)).isoformat() for i in range(length) }
    rows = [v for k, v in health.items() if k in window]
    tasks = life.get("tasks", [])
    completions = sum(sum(d in window for d in (t.get("completions") or [t.get("completed_on")])) for t in tasks)
    deferred = [t["title"] for t in tasks if not t.get("done") and t.get("status") not in ("cancelled", "archived") and t.get("deferrals", 0) >= 3]
    averages = {}
    for key in ("sleepH", "mood", "energy", "steps", "kcal"):
        values = [d[key] for d in rows if isinstance(d.get(key), (int, float))]
        if values:
            averages[key] = {"value": round(sum(values) / len(values), 1), "days": len(values)}
    goals = [{"title": g["title"], "progress": goal_progress(g),
              "updates": sum(h.get("date") in window for h in g.get("history", []))}
             for g in life.get("goals", []) if g.get("status") == "Активная"]
    workload = sum(l.get("date") in window for l in study.get("lessons", []))
    publications = sum(n.get("kind") == "content" and n.get("stage") == "Опубликована"
                       and (n.get("publish_on") or n.get("date")) in window for n in life.get("notes", []))
    completed_projects = []
    for project in life.get("projects", []):
        if project.get("status") == "Архив":
            continue
        completed = sum(any(d in window for d in (t.get("completions") or [t.get("completed_on")]))
                        for t in tasks if t.get("project_id") == project["id"])
        if completed:
            completed_projects.append({"title":project["title"],"completed":completed})
    return {"publications":publications, "projects":completed_projects, "goals": goals, "lessons": workload, "days": length, "completions": completions, "averages": averages,
            "workouts": sum(len(d.get("workouts", [])) for d in rows),
            "vitamins": sum(d.get("vitamins") is True for d in rows),
            "attended": sum(l.get("status") == "went" and l.get("date") in window for l in study.get("lessons", [])),
            "review": deferred}
