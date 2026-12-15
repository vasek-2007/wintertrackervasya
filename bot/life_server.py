"""Same-origin Mini App, owner-only API and transactional shared storage."""
import argparse
from contextlib import contextmanager
from datetime import timedelta
import hashlib
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
import re
from pathlib import Path
import sqlite3
import threading
import time
from urllib.parse import parse_qsl, urlsplit
from uuid import uuid4

from life_core import local_now, plan, report_for
import life_google
import tracker_bot

ROOT = Path(__file__).resolve().parents[1]
DOCUMENTS = ("life", "days", "study", "state")
MAX_BODY = 4 * 1024 * 1024


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


class Conflict(Exception):
    pass


class Store:
    def __init__(self, path, source=ROOT / "data"):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.transaction() as con:
            con.execute("CREATE TABLE IF NOT EXISTS docs (name TEXT PRIMARY KEY, rev INTEGER NOT NULL, content TEXT NOT NULL)")
            for name in DOCUMENTS:
                if con.execute("SELECT 1 FROM docs WHERE name = ?", (name,)).fetchone():
                    continue
                default = {"life": {"tasks": [], "goals": [], "notes": [], "settings": {}},
                           "days": {"days": {}}, "study": {}, "state": {}}[name]
                file = source / f"{name}.json"
                con.execute("INSERT INTO docs VALUES (?, 1, ?)", (name, encode(
                    json.loads(file.read_text(encoding="utf-8")) if file.exists() else default)))

    @contextmanager
    def transaction(self, write=True):
        con = sqlite3.connect(self.path, timeout=15)
        try:
            con.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield con
            con.commit()
        except BaseException:
            con.rollback()
            raise
        finally:
            con.close()

    def backup(self, directory):
        directory = Path(directory)
        directory.mkdir(parents=True, exist_ok=True)
        target = directory / f"life-{time.strftime('%Y-%m-%d')}.sqlite3"
        temporary = target.with_suffix(".tmp")
        source = sqlite3.connect(self.path, timeout=15)
        destination = sqlite3.connect(temporary)
        try:
            source.backup(destination)
        finally:
            destination.close()
            source.close()
        os.replace(temporary, target)
        return target

    @staticmethod
    def get(con, name):
        rev, data = con.execute("SELECT rev, content FROM docs WHERE name = ?", (name,)).fetchone()
        return {"rev": rev, "data": json.loads(data)}

    @classmethod
    def put(cls, con, name, rev, data):
        previous = cls.get(con, name)
        if previous["rev"] != rev:
            raise Conflict
        if data == previous["data"]:
            return previous
        con.execute("UPDATE docs SET rev = ?, content = ? WHERE name = ?", (rev + 1, encode(data), name))
        return {"rev": rev + 1, "data": data}


def verify(init_data, token, owner, now=None):
    if not token or owner <= 0 or len(init_data) > 16000:
        return False
    try:
        pairs = parse_qsl(init_data, strict_parsing=True, keep_blank_values=True, max_num_fields=25)
        fields = dict(pairs)
        if len(pairs) != len(fields):
            return False
        received = fields.pop("hash")
        check = "\n".join(f"{key}={value}" for key, value in sorted(fields.items()))
        secret = hmac.digest(b"WebAppData", token.encode(), hashlib.sha256)
        digest = hmac.digest(secret, check.encode(), hashlib.sha256).hex()
        age = (time.time() if now is None else now) - int(fields["auth_date"])
        return (hmac.compare_digest(received, digest) and -60 <= age <= 86400
                and json.loads(fields["user"])["id"] == owner)
    except (ValueError, KeyError, TypeError):
        return False


def validate(name, doc):
    if not isinstance(doc, dict):
        raise ValueError
    shapes = {"life": {"tasks": list, "goals": list, "notes": list, "settings": dict},
              "study": {k: list for k in ("subjects", "events", "hw", "abs", "lessons")},
              "days": {"days": dict}}
    for key, kind in shapes[name].items():
        if not isinstance(doc.get(key), kind):
            raise ValueError
    if name == "life":
        local_now(doc)
        for key in ("tasks", "goals", "notes"):
            if any(not isinstance(x, dict) or not isinstance(x.get("id"), str) for x in doc[key]):
                raise ValueError
        for task in doc["tasks"]:
            for key, low, high in (("minutes", 1, 1440), ("lead", 0, 366), ("priority", 0, 3), ("repeat_days", 0, 366)):
                value = task.get(key)
                if value is not None and (type(value) is not int or not low <= value <= high):
                    raise ValueError
    elif name == "days" and any(not isinstance(entry, dict) for entry in doc["days"].values()):
        raise ValueError


def agenda(life, health, study, calendar, today):
    date_key = today.isoformat()
    lessons = [l for l in study.get("lessons", []) if l.get("date") == date_key]
    tests = [e for e in study.get("events", []) if e.get("date") == date_key and not e.get("done")]
    events = [e for e in calendar.get("events", []) if date_key in e["days"]]
    load = sum(e["minutes"] for e in events if not e["free"]) + 90 * len(lessons)
    workout = health.get(date_key, {}).get("workouts", [])
    important = bool(tests or workout or any(e["important"] for e in events if not e["free"]))
    return {"tasks": plan(life, today, health.get(date_key), load, important),
            "lessons": lessons, "tests": tests}


def week_plan(life, health, study, calendar, start):
    assigned = set()
    result = []
    for i in range(7):
        day = start + timedelta(days=i)
        available = {**life, "tasks": [t for t in life["tasks"] if t["id"] not in assigned]}
        selected = agenda(available, health, study, calendar, day)["tasks"]
        assigned.update(t["id"] for t in selected)
        result.append({"date":day.isoformat(), "tasks":selected})
    return result


def dashboard(life, health, study, calendar, today):
    return {"date": today.isoformat(), **agenda(life, health, study, calendar, today),
            "week": week_plan(life, health, study, calendar, today - timedelta(days=today.weekday())),
            "reports": [report_for(life, health, study, today, n) for n in (1, 7, today.day)]}


class Handler(BaseHTTPRequestHandler):
    def log_request(self, *args):
        pass

    def send_bytes(self, status, data, kind):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(data)

    def json(self, status, value):
        self.send_bytes(status, encode(value).encode(), "application/json; charset=utf-8")

    def authorized(self):
        if self.server.preview and self.headers.get("Host") not in {
            f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}"
        }:
            return False
        desk = os.getenv("LIFE_DESKTOP_KEY", "")
        supplied = self.headers.get("X-Life-Key", "")
        return (self.server.preview or (bool(desk) and hmac.compare_digest(desk.encode(), supplied.encode()))
                or verify(self.headers.get("X-Telegram-Init-Data", ""), self.server.token, self.server.owner))

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ("/api/app", "/api/backup"):
            if not self.authorized():
                return self.json(401, {"error": "Открой приложение из Telegram или введи ключ доступа."})
            with self.server.store.transaction(write=False) as con:
                docs = {name: Store.get(con, name) for name in DOCUMENTS}
            if path == "/api/backup":
                return self.json(200, docs)
            del docs["state"]
            life, health, study = (docs[name]["data"] for name in ("life", "days", "study"))
            now = local_now(life)
            calendar, finance = life_google.read(now, enabled=not self.server.preview)
            return self.json(200, {"docs": docs, "calendar": calendar, "finance": finance,
                                  "dashboard": dashboard(life, health["days"], study, calendar, now.date()),
                                  "preview": self.server.preview})
        if path.startswith("/api/image/"):
            if not self.authorized():
                return self.json(401, {"error": "Сессия истекла."})
            name = path.removeprefix("/api/image/")
            if not re.fullmatch(r"[a-zA-Z0-9_-]{1,90}\.(?:png|jpe?g|webp)", name, re.I):
                return self.json(404, {"error": "Скриншот не найден."})
            file = self.server.inbox / "files" / name
            if not file.is_file():
                return self.json(404, {"error": "Скриншот не найден."})
            return self.send_bytes(200, file.read_bytes(), mimetypes.guess_type(file)[0])
        if path in ("/", "/life"):
            self.send_response(302)
            self.send_header("Location", "/life/")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        file = {"/life/": "index.html", "/life/app.js": "app.js", "/life/style.css": "style.css",
                "/life/trackers.js": "trackers.js", "/life/github-storage.js": "github-storage.js",
                "/life/calendar-device.js": "calendar-device.js"}.get(path)
        if not file:
            return self.json(404, {"error": "Страница не найдена."})
        kind = mimetypes.guess_type(file)[0] or "application/octet-stream"
        self.send_bytes(200, (ROOT / "life" / file).read_bytes(), kind + "; charset=utf-8")

    def do_POST(self):
        if self.path != "/api/image":
            return self.json(404, {"error": "Раздел не найден."})
        if not self.authorized():
            return self.json(401, {"error": "Сессия истекла."})
        try:
            length = int(self.headers.get("Content-Length", 0))
        except ValueError:
            length = 0
        if not 0 < length <= MAX_BODY:
            return self.json(413, {"error": "Размер изображения должен быть до 4 МБ."})
        raw = self.rfile.read(length)
        if raw.startswith(b"\x89PNG\r\n\x1a\n"):
            ext = "png"
        elif raw.startswith(b"\xff\xd8\xff"):
            ext = "jpg"
        elif raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
            ext = "webp"
        else:
            return self.json(400, {"error": "Выбери PNG, JPEG или WebP."})
        name = f"{uuid4()}.{ext}"
        directory = self.server.inbox / "files"
        directory.mkdir(parents=True, exist_ok=True)
        file = directory / name
        file.write_bytes(raw)
        try:
            with self.server.store.transaction() as con:
                record = Store.get(con,"life")
                data = record["data"]
                data["notes"].append({"id":str(uuid4()), "value":"Скриншот из приложения",
                                      "kind":"inbox", "date":local_now(data).date().isoformat(),
                                      "attachment":name})
                Store.put(con,"life",record["rev"],data)
        except (sqlite3.Error, OSError):
            file.unlink(missing_ok=True)
            return self.json(503, {"error":"Скриншот пока не сохранён."})
        return self.json(201, {"attachment":name})

    def do_PUT(self):
        name = urlsplit(self.path).path.removeprefix("/api/")
        if name not in ("life", "days", "study") or self.path != f"/api/{name}":
            return self.json(404, {"error": "Раздел не найден."})
        if not self.authorized():
            return self.json(401, {"error": "Сессия истекла. Открой приложение снова."})
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= MAX_BODY:
                return self.json(413, {"error": "Слишком много данных."})
            body = json.loads(self.rfile.read(length))
            rev, doc = body["rev"], body["data"]
            if type(rev) is not int:
                raise ValueError
            validate(name, doc)
            with self.server.store.transaction() as con:
                result = Store.put(con, name, rev, doc)
        except Conflict:
            return self.json(409, {"error": "Данные уже изменились. Сохрани черновик и обнови экран."})
        except (ValueError, KeyError, TypeError):
            return self.json(400, {"error": "Проверь поля и настройки."})
        except sqlite3.OperationalError:
            return self.json(503, {"error": "Хранилище занято. Повтори сохранение."})
        self.json(200, result)


def configured_owner(value, legacy_state=None):
    if value:
        if not value.isascii() or not value.isdecimal() or int(value) <= 0:
            raise ValueError("TELEGRAM_OWNER_ID must be a positive numeric Telegram ID")
        return int(value)
    if legacy_state is None:
        return 0
    try:
        owner = json.loads(legacy_state.read_text(encoding="utf-8"))["chat_id"]
    except (OSError, ValueError, TypeError, KeyError) as error:
        raise ValueError("Could not read the saved Telegram owner ID") from error
    if type(owner) is not int or owner <= 0:
        raise ValueError("The saved Telegram owner ID must be positive")
    return owner


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--open", action="store_true", help="Open preview in the default browser")
    parser.add_argument("--bot", action="store_true", help="Enable the sole Telegram poller")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--db", type=Path)
    parser.add_argument("--reuse-telegram-owner", action="store_true",
                        help="Use the confirmed owner ID saved in the original winter tracker")
    parser.add_argument("--backup", type=Path, help="Copy an existing database and exit")
    args = parser.parse_args()
    if args.backup:
        if not args.db or not args.db.is_file() or args.bot or args.preview:
            parser.error("--backup requires an existing --db")
        print(Store(args.db).backup(args.backup))
        return
    if args.preview and args.bot:
        parser.error("--preview cannot poll Telegram")
    if args.preview and args.db:
        parser.error("--preview always uses its isolated database")
    if not args.preview and not args.db:
        parser.error("Set --db to a persistent database path")
    try:
        owner = 0 if args.preview else configured_owner(
            os.getenv("TELEGRAM_OWNER_ID"),
            tracker_bot.STATE_F if args.reuse_telegram_owner else None,
        )
    except ValueError as error:
        parser.error(str(error))
    if not args.preview and (owner <= 0 or not tracker_bot.TOKEN):
        parser.error("Set BOT_TOKEN and TELEGRAM_OWNER_ID or use --reuse-telegram-owner")
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    server.preview, server.owner, server.token = args.preview, owner, tracker_bot.TOKEN
    server.inbox = ROOT / ".local" / "preview-inbox" if args.preview else tracker_bot.INBOX
    server.store = Store(args.db or ROOT / ".local" / "preview.sqlite3")
    if args.bot:
        from life_bot import run
        threading.Thread(target=run, args=(server.store, owner), daemon=True).start()
    url = f"http://127.0.0.1:{args.port}/life/"
    print(url, flush=True)
    if args.open and args.preview:
        import webbrowser
        threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
    server.serve_forever()


if __name__ == "__main__":
    main()
