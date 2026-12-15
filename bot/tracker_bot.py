#!/usr/bin/env python3
"""Бот трекера. Запускается из GitHub Actions каждые 30 минут.

Что делает за один запуск:
  1. забирает новые сообщения из Telegram (getUpdates);
  2. разбирает строку с данными и пишет в data/days.json;
  3. сохраняет сырой текст и скриншоты в inbox/;
  4. отвечает в Telegram, что записано;
  5. в 22:00 по Хельсинки присылает вечернюю анкету;
  6. отправляет готовые отчёты из outbox/ (их кладёт туда Claude).

Токен берётся из секрета BOT_TOKEN, в код он не попадает.
"""
import datetime
import json
import os
import pathlib
import re
import sys
import urllib.parse
import urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import report
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Helsinki")
ROOT = pathlib.Path(__file__).resolve().parent.parent
STATE_F = ROOT / "data" / "state.json"
DAYS_F = ROOT / "data" / "days.json"
INBOX = ROOT / "inbox"
OUTBOX = ROOT / "outbox"
TOKEN = os.environ.get("BOT_TOKEN", "")
PROMPT_HOUR = 22
DAY_ROLLS_AT = 23  # в 23:00 по Хельсинки начинается новый день на сайте и в боте

TYPES = {
    "ногиягодицы": "ноги+ягодицы",
    "спинагрудь": "спина+грудь",
    "фулбади": "фулбади",
    "фуллбади": "фулбади",
    "танцы": "танцы",
    "пилатес": "пилатес",
    "акробатика": "акробатика",
}
STUDY = {"была": "attended", "сходила": "attended", "сделала": "attended", "нет": "missed", "не успела": "missed", "пропустила": "missed", "не надо": "skip", "не нужно": "skip"}

HELP = (
    "Присылай скриншоты: Mi Fitness (дневной вид: шаги, калории, сон), FatSecret (итог дня), экран тренировки с подписью "
    "(ноги+ягодицы, спина+грудь, фулбади, танцы, пилатес, акробатика). Вес можно написать так: вес 72.0. "
    "Отметки дня ставь на сайте.\n\n"
    "Цифры тоже можно написать строкой, порядок любой: сон 03:10-11:40, шаги 6840, расход 420, "
    "еда 1790 130/55/195, вес 72.0. Можно начать с «вчера» или даты 01.12."
)


FEELINGS = ["спокойно", "радостно", "вдохновение", "нормально", "тревожно", "много переживала", "раздражение", "грусть", "одиночество", "апатия", "устала"]
DRIVERS = ["учёба", "люди", "сон", "погода", "гормоны", "ничего особенного"]


STUDY_OPT = [("attended", "была"), ("missed", "нет"), ("skip", "не надо")]


def kb(day, d):
    """Клавиатуры опроса с отметками выбранного. Возвращает {kind: reply_markup}."""
    iso = day.isoformat()
    d = d or {}

    def scale(kind, cur):
        return [[{"text": ("✓ " if cur == i else "") + str(i), "callback_data": f"{kind}:{iso}:{i}"} for i in range(1, 6)]]

    def chips(kind, items, cur):
        cur = cur or []
        rows = [{"text": ("✓ " if x in cur else "") + x, "callback_data": f"{kind}:{iso}:{i}"} for i, x in enumerate(items)]
        return [rows[i:i + 2] for i in range(0, len(rows), 2)]

    return {
        "m": {"inline_keyboard": scale("m", d.get("mood"))},
        "e": {"inline_keyboard": scale("e", d.get("energy"))},
        "f": {"inline_keyboard": chips("f", FEELINGS, d.get("feelings"))},
        "d": {"inline_keyboard": chips("d", DRIVERS, d.get("drivers"))},
        "s": {"inline_keyboard": [[{"text": ("✓ " if d.get("study") == k else "") + t, "callback_data": f"s:{iso}:{i}"}] for i, (k, t) in enumerate(STUDY_OPT)]},
        "v": {"inline_keyboard": [[{"text": ("✓ " if d.get("vitamins") is True else "") + "выпила", "callback_data": f"v:{iso}:1"},
                                   {"text": ("✓ " if d.get("vitamins") is False else "") + "не пила", "callback_data": f"v:{iso}:0"}]]},
    }


def send_survey(chat_id, day, days):
    k = kb(day, days.get(day.isoformat()))
    for kind, text in (("m", "Настроение сегодня: 1 тяжело, 5 отлично"), ("e", "Энергия: 1 нет сил, 5 полно сил"),
                       ("f", "Что чувствовала? Можно несколько"), ("d", "Что повлияло? Можно несколько"),
                       ("s", "Учёба сегодня"), ("v", "Витамины")):
        api("sendMessage", chat_id=chat_id, text=text, reply_markup=json.dumps(k[kind]))


def handle_callback(cb, days, chat_id, notify=True):
    kind, iso, val = cb["data"].split(":")
    day = datetime.date.fromisoformat(iso)
    d = days.setdefault(iso, {"workouts": [], "feelings": [], "drivers": []})
    if kind == "m":
        d["mood"] = int(val)
    elif kind == "e":
        d["energy"] = int(val)
    elif kind == "s":
        d["study"] = STUDY_OPT[int(val)][0]
        d.pop("study_src", None)
    elif kind == "v":
        d["vitamins"] = val == "1"
    else:
        key, items = ("feelings", FEELINGS) if kind == "f" else ("drivers", DRIVERS)
        name = items[int(val)]
        cur = d.setdefault(key, [])
        if name in cur:
            cur.remove(name)
        else:
            cur.append(name)
    if not notify:
        return
    try:
        api("answerCallbackQuery", callback_query_id=cb["id"])
        api("editMessageReplyMarkup", chat_id=cb["message"]["chat"]["id"], message_id=cb["message"]["message_id"],
            reply_markup=json.dumps(kb(day, d)[kind]))
    except Exception as e:  # устаревшая кнопка или нет изменений
        print("callback:", e)


def api(method, **params):
    data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TOKEN}/{method}", data=data)
    with urllib.request.urlopen(req, timeout=60) as r:
        res = json.load(r)
    if not res.get("ok"):
        raise RuntimeError(f"{method}: {res}")
    return res["result"]


def send(chat_id, text):
    for i in range(0, len(text), 3800):
        api("sendMessage", chat_id=chat_id, text=text[i:i + 3800])


def load(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def save(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")


def norm(s):
    return s.lower().replace("ё", "е")


def num(s):
    return float(s.replace(",", "."))


def hours_between(bed, wake):
    b = int(bed[:2]) * 60 + int(bed[3:])
    w = int(wake[:2]) * 60 + int(wake[3:])
    return ((w - b) % 1440) / 60


def hhmm(h, m):
    return f"{int(h):02d}:{int(m):02d}"


def parse(text, default_day):
    """Возвращает (день, поля, список распознанного)."""
    day = default_day
    t = norm(text)
    m = re.match(r"\s*(вчера|позавчера|(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?)\b", t)
    if m:
        if m.group(1) == "вчера":
            day = default_day - datetime.timedelta(days=1)
        elif m.group(1) == "позавчера":
            day = default_day - datetime.timedelta(days=2)
        else:
            year = default_day.year
            if m.group(4):
                year = int(m.group(4)) + (2000 if int(m.group(4)) < 100 else 0)
            try:
                day = datetime.date(year, int(m.group(3)), int(m.group(2)))
            except ValueError:
                pass
        t = t[m.end():]
    # подпись вида «еда 30.11» или «тренировка 23.11»: это дата, а не значение
    dm = re.search(r"(?:еда|скрин|тренировка|фатсекрет|фэтсикрет)\s+(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?(?!\d)", t)
    if dm:
        try:
            yr = int(dm.group(3)) + (2000 if dm.group(3) and int(dm.group(3)) < 100 else 0) if dm.group(3) else default_day.year
            day = datetime.date(yr, int(dm.group(2)), int(dm.group(1)))
            t = t[:dm.start(1)] + t[dm.end():]
        except ValueError:
            pass
    # свободные поля идут после маркеров; цифры ищем только до них
    cut = len(t)
    notes = {}
    for key in ("чувства", "повлияло", "заметка"):
        mm = re.search(key + r"\s*:", t)
        if mm:
            cut = min(cut, mm.start())
    main = t[:cut]
    rest = text[len(text) - len(t):] if False else t  # маркеры ищем в нормализованной копии
    f, got = {}, []

    def take(label, value):
        f[label] = value
        got.append(label)

    mm = re.search(r"сон\s*(\d{1,2})[:.](\d{2})\s*(?:-|–|—|до)\s*(\d{1,2})[:.](\d{2})", main)
    if mm:
        bed, wake = hhmm(mm.group(1), mm.group(2)), hhmm(mm.group(3), mm.group(4))
        f["bed"], f["wake"] = bed, wake
        take("sleepH", round(hours_between(bed, wake), 2))
    else:
        mm = re.search(r"сон\s*(\d{1,2})\s*ч(?:ас\w*)?\s*(\d{1,2})?", main)
        if mm:
            take("sleepH", round(int(mm.group(1)) + int(mm.group(2) or 0) / 60, 2))
        else:
            mm = re.search(r"сон\s*(\d{1,2}(?:[.,]\d+)?)(?![\d:.])", main)
            if mm:
                take("sleepH", num(mm.group(1)))
    mm = re.search(r"шаги\s*(\d+)", main)
    if mm:
        take("steps", int(mm.group(1)))
    mm = re.search(r"расход\s*(\d+)", main)
    if mm:
        take("burn", int(mm.group(1)))
    mm = re.search(r"еда\s*(\d+)", main)
    if mm:
        take("kcal", int(mm.group(1)))
        tail = main[mm.end():]
        b = re.match(r"\s*(?:б\s*)?(\d+)\s*[/\s]\s*(?:ж\s*)?(\d+)\s*[/\s]\s*(?:у\s*)?(\d+)", tail)
        if b:
            f["p"], f["f"], f["c"] = int(b.group(1)), int(b.group(2)), int(b.group(3))
            got.append("БЖУ")
    mm = re.search(r"вес\s*(\d{2,3}(?:[.,]\d+)?)", main)
    if mm:
        take("weight", num(mm.group(1)))
    mm = re.search(r"настроение\s*([1-5])", main)
    if mm:
        take("mood", int(mm.group(1)))
    mm = re.search(r"энергия\s*([1-5])", main)
    if mm:
        take("energy", int(mm.group(1)))
    mm = re.search(r"витамин\w*\s*(да|нет|\+|-)", main)
    if mm:
        take("vitamins", mm.group(1) in ("да", "+"))
    mm = re.search(r"учеба\s*(не надо|не нужно|не успела|пропустила|сходила|сделала|была|нет)", main)
    if mm:
        take("study", STUDY[mm.group(1)])
    works = []
    for w in re.finditer(r"тренировка\s+(ноги\s*\+?\s*ягодицы|спина\s*\+?\s*грудь|фул+бади|танцы|пилатес|акробатика)\s*(\d+)?\s*(легко|нормально|тяжело)?", main):
        key = re.sub(r"[\s+]", "", w.group(1))
        works.append({"type": TYPES[key], "min": int(w.group(2) or 0), "feel": w.group(3) or "нормально"})
    if works:
        f["workouts"] = works
        got.append("тренировки")
    for key, field in (("чувства", "feelings"), ("повлияло", "drivers")):
        mm = re.search(key + r"\s*:\s*([^;\n]*?)(?=\s*(?:чувства|повлияло|заметка)\s*:|;|\n|$)", t)
        if mm:
            f[field] = [x.strip() for x in mm.group(1).split(",") if x.strip()]
            got.append(key)
    mm = re.search(r"заметка\s*:\s*(.*)$", t, re.S)
    if mm:
        # заметку берём из исходного текста, чтобы сохранить регистр и ё
        orig = re.search(r"[зЗ]аметка\s*:\s*(.*)$", text, re.S)
        f["note"] = (orig.group(1) if orig else mm.group(1)).strip()
        got.append("заметка")
    return day, f, got


STUDY_URL = "https://raw.githubusercontent.com/vasek-2007/study-tracker/main/index.html"


def sync_study(days, today, study=None):
    """Берёт посещаемость из трекера учёбы и ставит отметку учёбы за дни, где её не ставили руками."""
    if study is None:
        try:
            with urllib.request.urlopen(STUDY_URL, timeout=30) as r:
                html = r.read().decode("utf-8")
            study = json.loads(re.search(r'<script type="application/json" id="state">(.*?)</script>', html, re.S).group(1))
        except (OSError, ValueError, AttributeError) as error:
            print("study sync:", type(error).__name__)
            return
    lessons = study.get("lessons", [])
    by = {}
    for l in lessons:
        by.setdefault(l.get("date"), []).append(l.get("status") or "")
    for iso, sts in by.items():
        try:
            d = datetime.date.fromisoformat(iso)
        except Exception:
            continue
        if d > today or (today - d).days > 21:
            continue
        if "went" in sts:
            val = "attended"
        elif "missed" in sts:
            val = "missed"
        elif "sick" in sts and all(x in ("sick", "") for x in sts) and "" not in sts:
            val = "skip"
        else:
            continue
        cur = days.get(iso, {})
        if cur.get("study") and cur.get("study_src") != "auto":
            continue  # поставлено руками
        if cur.get("study") == val and cur.get("study_src") == "auto":
            continue
        g = days.setdefault(iso, {"workouts": [], "feelings": [], "drivers": []})
        g["study"], g["study_src"] = val, "auto"


def merge(days, day, f):
    d = days.setdefault(day.isoformat(), {"workouts": [], "feelings": [], "drivers": []})
    for k, v in f.items():
        if k == "workouts":
            have = {(w["type"], w["min"]) for w in d.get("workouts", [])}
            for w in v:
                if (w["type"], w["min"]) not in have:
                    d.setdefault("workouts", []).append(w)
        else:
            d[k] = v
            if k == "study":
                d.pop("study_src", None)
    return d


def summary(day, d):
    out = []
    if d.get("mood"):
        out.append(f"настроение {d['mood']}")
    if d.get("energy"):
        out.append(f"энергия {d['energy']}")
    if d.get("sleepH") is not None:
        s = f"сон {d['sleepH']:.1f} ч".replace(".", ",")
        if d.get("bed"):
            s += f" ({d['bed']}–{d['wake']})"
        out.append(s)
    if d.get("steps") is not None:
        out.append(f"шаги {d['steps']}")
    if d.get("burn") is not None:
        out.append(f"расход {d['burn']} ккал")
    if d.get("kcal") is not None:
        s = f"еда {d['kcal']} ккал"
        if d.get("p") is not None:
            s += f" (Б{d['p']}/Ж{d['f']}/У{d['c']})"
        out.append(s)
    if d.get("weight") is not None:
        out.append(f"вес {d['weight']}".replace(".", ","))
    if "vitamins" in d:
        out.append("витамины " + ("да" if d["vitamins"] else "нет"))
    if d.get("study"):
        out.append("учёба: " + {"attended": "была", "missed": "нет", "skip": "не надо", "done": "была"}[d["study"]])
    for w in d.get("workouts", []):
        out.append(f"{w['type']} {w['min']} мин")
    return f"Записала за {day.strftime('%d.%m')}: " + ", ".join(out)


def download_photo(msg, stamp):
    file_id = None
    if msg.get("photo"):
        file_id = msg["photo"][-1]["file_id"]
    elif msg.get("document", {}).get("mime_type", "").startswith("image/"):
        file_id = msg["document"]["file_id"]
    if not file_id:
        return None
    info = api("getFile", file_id=file_id)
    ext = pathlib.Path(info["file_path"]).suffix or ".jpg"
    dest = INBOX / "files" / f"{stamp}{ext}"
    dest.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(f"https://api.telegram.org/file/bot{TOKEN}/{info['file_path']}", timeout=60) as r:
        dest.write_bytes(r.read())
    return dest


def log_inbox(day, when, text, photo):
    p = INBOX / f"{day.isoformat()}.md"
    p.parent.mkdir(parents=True, exist_ok=True)
    line = f"- {when:%H:%M} {text.strip()}".rstrip()
    if photo:
        line += f" [скрин: files/{photo.name}]"
    with p.open("a", encoding="utf-8") as fh:
        fh.write(line + "\n")


import life_commands
import life_reminders


def main():
    if not TOKEN:
        print("BOT_TOKEN не задан")
        sys.exit(1)
    owner = int(os.environ.get("TELEGRAM_OWNER_ID", "0"))
    if owner <= 0:
        sys.exit("TELEGRAM_OWNER_ID не задан")
    state = load(STATE_F, {"offset": 0, "chat_id": None, "last_prompt": "", "seen": []})
    state["chat_id"] = owner
    days_doc = load(DAYS_F, {"days": {}})
    days = days_doc["days"]
    life_path = DAYS_F.parent / "life.json"
    life = load(life_path, {"tasks": [], "goals": [], "notes": [], "settings": {}})
    life_before = json.dumps(life, sort_keys=True)
    before = json.dumps(days, sort_keys=True)

    for u in api("getUpdates", offset=state["offset"], timeout=0, allowed_updates=json.dumps(["message", "callback_query"])):
        uid = u["update_id"]
        state["offset"] = max(state["offset"], uid + 1)
        if uid in state["seen"]:
            continue
        state["seen"] = (state["seen"] + [uid])[-300:]
        cb = u.get("callback_query")
        if cb:
            if (cb.get("message", {}).get("chat", {}).get("type") == "private"
                    and cb["message"]["chat"]["id"] == owner and cb.get("from", {}).get("id") == owner):
                handle_callback(cb, days, state["chat_id"])
            continue
        msg = u.get("message")
        if not msg:
            continue
        chat = msg["chat"]
        if chat.get("type") != "private" or chat["id"] != owner or msg.get("from", {}).get("id") != owner:
            continue
        when = datetime.datetime.fromtimestamp(msg["date"], TZ)
        base_day = when.date() + datetime.timedelta(days=1) if when.hour >= DAY_ROLLS_AT else when.date()
        text = msg.get("text") or msg.get("caption") or ""
        if text.startswith(("/start", "/help")):
            send(chat["id"], "Привет ♡ Я записываю твои данные для трекера.\n\n" + HELP)
            continue
        if text.startswith(("/ask", "/опрос")):
            send(chat["id"], "Добрый вечер ♡ Пришли скрины за сегодня: Mi Fitness и FatSecret (и тренировку, если была). Отметки дня на сайте.")
            continue
        if life_commands.handle(text, life, lambda reply: send(chat["id"], reply), when.date()):
            continue
        photo = download_photo(msg, f"{base_day.isoformat()}_{uid}")
        day, fields, got = parse(text, base_day) if text else (base_day, {}, [])
        log_inbox(day, when, text, photo)
        if fields:
            merge(days, day, fields)
            send(chat["id"], summary(day, days[day.isoformat()]))
        elif photo:
            send(chat["id"], "Скрин сохранила. Цифры с него внесу при ближайшей обработке.")
        else:
            send(chat["id"], "Не нашла в сообщении данных. Вот как можно писать:\n\n" + HELP)

    now = datetime.datetime.now(TZ)
    today = now.date().isoformat()
    sync_study(days, now.date() + datetime.timedelta(days=1) if now.hour >= DAY_ROLLS_AT else now.date())
    if state["chat_id"]:
        life_reminders.tick(now, life, days, state, lambda reply: send(state["chat_id"], reply))
    if not life.get("settings") and state["chat_id"] and PROMPT_HOUR <= now.hour <= 23 and state["last_prompt"] != today:
        send(state["chat_id"], "Добрый вечер ♡ Пришли скрины за сегодня: Mi Fitness и FatSecret (и тренировку, если была). Отметки дня на сайте.")
        state["last_prompt"] = today

    # отчёты после вечерней анкеты: воскресенье и последний день месяца, в 23:00
    if state["chat_id"] and now.hour == 23 and now.minute >= 30:
        if now.weekday() == 6 and state.get("last_week") != today:
            send(state["chat_id"], report.weekly(days, now.date()))
            state["last_week"] = today
        if (now.date() + datetime.timedelta(days=1)).day == 1 and state.get("last_month") != today:
            send(state["chat_id"], report.monthly(days, now.date()))
            state["last_month"] = today

    if state["chat_id"] and OUTBOX.exists():
        for f in sorted(OUTBOX.glob("*.survey")):
            send(state["chat_id"], "Напоминание ♡ Пришли скрины за сегодня, отметки на сайте.")
            (OUTBOX / "sent").mkdir(exist_ok=True)
            f.rename(OUTBOX / "sent" / f.name)
        for f in sorted(OUTBOX.glob("*.md")):
            send(state["chat_id"], f.read_text(encoding="utf-8"))
            (OUTBOX / "sent").mkdir(exist_ok=True)
            f.rename(OUTBOX / "sent" / f.name)

    if json.dumps(days, sort_keys=True) != before:
        days_doc["updated"] = now.isoformat(timespec="seconds")
        save(DAYS_F, days_doc)
    if json.dumps(life, sort_keys=True) != life_before:
        save(life_path, life)
    save(STATE_F, state)


if __name__ == "__main__":
    main()
