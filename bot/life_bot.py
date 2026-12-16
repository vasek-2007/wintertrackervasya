"""Telegram polling for the unified database. Run exactly one poller per token."""
from datetime import datetime, time as at, timedelta
import hashlib
import json
import os
import re
from urllib.error import HTTPError
import time
from uuid import uuid4

import tracker_bot as legacy
from life_core import as_date, eligible, complete, local_now, missing, plan, reply_date, report_for, resting, SURVEY
from life_google import read as google_read

MENU = [["План", "Задачи"], ["Добавить задачу", "Создать цель"], ["Заметка", "Опрос"], ["Отчёт", "Посещаемость"]]


def owned(message, owner, sender=None):
    chat = message.get("chat", {})
    return chat.get("type") == "private" and chat.get("id") == owner and (
        sender or message.get("from", {})).get("id") == owner


def enqueue(state, text, markup=None, survey=None, outbox=None):
    for i in range(0, len(text), 3800):
        state.setdefault("queue", []).append({"text": text[i:i + 3800],
                                               "markup": markup if i == 0 else None,
                                               "survey": survey, "outbox": outbox})


def survey_view(iso, keys, reminder=False, skipped=False, snoozed=False):
    day = datetime.fromisoformat(iso).strftime("%d.%m.%Y")
    prefix = "Можно дописать за" if reminder else "Опрос за"
    header = f"{prefix} {day}"
    empty = {"inline_keyboard":[]}
    if skipped:
        return f"{header}\nОпрос пропущен.", empty
    if not keys:
        return f"{header}\nВсё заполнено ♡", empty
    if snoozed:
        return f"{header}\nНапомню позже.", empty

    lines = [header, "", "Осталось: " + ", ".join(SURVEY[k] for k in keys) + "."]
    buttons = []
    hints = []
    for key, short, emoji in (("mood","m","🙂"), ("energy","e","⚡")):
        if key in keys:
            hints.append(f"{emoji} — {SURVEY[key]}")
            buttons.append([{"text":f"{emoji} {value}", "callback_data":f"{short}:{iso}:{value}"}
                            for value in range(1,6)])
    if "vitamins" in keys:
        buttons.append([{"text":"Витамины: нет", "callback_data":f"v:{iso}:0"},
                        {"text":"Витамины: да", "callback_data":f"v:{iso}:1"}])
    if hints:
        lines.extend(["", " · ".join(hints)])
    examples = {"note":"заметка: спокойно закончила день","kcal":"1800 ккал","steps":"шаги 5200",
                "sleepH":"сон 7 ч 30","workout_logged":"без тренировки"}
    extra = [examples[key] for key in keys if key in examples]
    if extra:
        lines.extend(["", "Остальное пришли ответом на это сообщение, можно по одному.",
                      "Например: " + extra[0]])
    buttons.append([{"text":"Пропустить","callback_data":f"skip:{iso}"},
                    {"text":"Через час","callback_data":f"later:{iso}"}])
    return "\n".join(lines), {"inline_keyboard":buttons}


def survey(iso, days, state, reminder=False):
    record = state.setdefault("surveys", {}).setdefault(iso,{})
    keys = missing(days.get(iso,{}))
    if record.get("skipped") or not keys:
        return
    record["reminder"] = reminder
    text, markup = survey_view(iso, keys, reminder=reminder)
    enqueue(state, text, markup, survey=iso)


def refresh_surveys(store, owner, health, state, today):
    previous = today - timedelta(days=1)
    edits = {}
    for date in (today, previous):
        iso = date.isoformat()
        record = state.get("surveys",{}).get(iso,{})
        messages = record.get("messages",[])
        if not messages:
            continue
        msg_id = messages[-1]
        text, markup = survey_view(iso, missing(health.get(iso,{})), record.get("reminder"),
                                   record.get("skipped"), record.get("snooze"))
        payload = json.dumps(markup,ensure_ascii=False)
        digest = hashlib.sha256(f"{msg_id}\n{text}\n{payload}".encode()).hexdigest()
        if digest == record.get("view_hash"):
            continue
        try:
            legacy.api("editMessageText",chat_id=owner,message_id=msg_id,text=text,reply_markup=payload)
        except HTTPError as error:
            if error.code != 400:
                raise
            with error:
                detail = json.load(error).get("description","").lower()
            if "message is not modified" not in detail and "message to edit not found" not in detail:
                raise
        edits[iso] = (msg_id,digest)
    if edits:
        with store.transaction() as con:
            r = store.get(con,"state")
            for iso,(msg_id,digest) in edits.items():
                record = r["data"].get("surveys",{}).get(iso,{})
                if record.get("messages",[])[-1:] == [msg_id]:
                    record["view_hash"] = digest
            store.put(con,"state",r["rev"],r["data"])


def plan_message(tasks):
    return "План дня\n" + ("\n".join(f"• {t['title']} · {t.get('minutes', 15)} мин" for t in tasks)
                           if tasks else "На сегодня можно оставить свободное время.")


def report_message(title, result):
    lines = [title, f"Выполнено задач: {result['completions']}", f"Тренировок: {result['workouts']}",
             f"Занятий посещено: {result['attended']} из {result['lessons']} по расписанию",
             f"Дней с витаминами: {result['vitamins']}"]
    labels = {"sleepH":"Сон, ч", "mood":"Настроение", "energy":"Энергия", "steps":"Шаги", "kcal":"Записано ккал"}
    for key, entry in result["averages"].items():
        lines.append(f"{labels[key]}: {entry['value']} · дней с данными: {entry['days']}")
    if result["goals"]:
        lines += ["Активные цели"] + [g["title"] + (f" · {round(g['progress'] * 100)}%" if g["progress"] is not None else "")
                                     for g in result["goals"][:3]]
    lines.append(f"Публикаций за период: {result['publications']}")
    if result["projects"]:
        lines += ["Выполненные задачи по проектам"] + [
            f"{p['title']} · {p['completed']}" for p in result["projects"][:5]
        ]
    if result["review"]:
        lines += ["На пересмотр: " + ", ".join(result["review"][:5])]
    return "\n".join(lines)


def task_buttons(tasks):
    return {"inline_keyboard": [[{"text":"✓ "+t["title"][:35],"callback_data":"done:"+t["id"][:16]},
                                {"text":"Перенести","callback_data":"move:"+t["id"][:16]}]
                               for t in tasks[:12]]}


def movable(tasks, prefix):
    matches = [t for t in tasks if prefix and t["id"].startswith(prefix) and not t.get("done")
               and t.get("status") not in ("cancelled","archived","delegated")]
    return matches[0] if len(matches)==1 else None


def move_task(task, target, day, state):
    if not task or not target or target<=day:
        enqueue(state,"Выбери задачу и будущую дату.")
        return
    iso = target.isoformat()
    if task.get("snooze") != iso:
        task["snooze"] = iso
        if task.get("date"):
            task["date"] = iso
        task["deferrals"] = task.get("deferrals",0)+1
    deadline = task.get("deadline")
    message = f"Перенесла «{task['title']}» на {target:%d.%m.%Y}."
    if deadline and deadline < iso:
        message += f" Дедлайн остаётся {deadline}."
    enqueue(state,message)


def process(update, owner, life, health, study, state, inbox_write=None):
    cb = update.get("callback_query")
    now = local_now(life)
    day = now.date()
    tasks = life["tasks"]
    if cb:
        if not owned(cb.get("message", {}), owner, cb.get("from")):
            return
        action, _, value = cb.get("data", "").partition(":")
        if action in ("skip", "later") and value in state.get("surveys", {}):
            record = state["surveys"][value]
            if action == "skip":
                record["skipped"] = True
                enqueue(state, f"Опрос за {value} пропущен.")
            else:
                record["snooze"] = (now + timedelta(hours=1)).isoformat()
                enqueue(state, "Напомню через час.")
        elif action == "done":
            matches = [t for t in tasks if eligible(t, day) and t["id"].startswith(value)] if value else []
            if len(matches) == 1:
                complete(matches[0], day)
                enqueue(state, f"Готово · {matches[0]['title']}")
        elif action == "move":
            task = movable(tasks,value)
            if task:
                prefix = task["id"][:16]
                tomorrow = day + timedelta(days=1)
                week = day + timedelta(days=7)
                enqueue(state,f"На когда перенести «{task['title']}»?\nДругая дата: /перенести {prefix} ГГГГ-ММ-ДД",
                        {"inline_keyboard":[[
                            {"text":"Завтра","callback_data":f"move-on:{prefix}:{tomorrow}"},
                            {"text":"Через неделю","callback_data":f"move-on:{prefix}:{week}"}
                        ]]})
        elif action == "move-on":
            prefix, _, target = value.partition(":")
            move_task(movable(tasks,prefix),as_date(target),day,state)
        elif action == "lesson":
            lesson_id, _, status = value.partition(":")
            lesson = next((l for l in study.get("lessons", []) if l["id"] == lesson_id), None)
            if lesson and status in {"went", "missed", "sick"}:
                lesson["status"] = status
                enqueue(state, "Посещаемость сохранена.")
        elif action in {"m", "e", "s", "v", "f", "d"}:
            legacy.handle_callback(cb, health, owner, notify=False)
        return
    msg = update.get("message", {})
    if not owned(msg, owner):
        return
    when = datetime.fromtimestamp(msg["date"], now.tzinfo)
    content = (msg.get("text") or msg.get("caption") or "").strip()
    if content in ("/start", "/help"):
        keyboard = [row.copy() for row in MENU]
        url = os.getenv("MINI_APP_URL")
        if url and url.startswith("https://"):
            enqueue(state, "Персональный план и трекеры",
                    {"inline_keyboard": [[{"text": "Открыть vdvasina life", "web_app": {"url": url}}]]})
        enqueue(state, "Можно написать мысль, прислать скриншот или выбрать действие.\n\n/today — сводка дня, /week — за неделю, /plan — план.",
                {"keyboard": keyboard, "resize_keyboard": True})
        return
    if content.lower().startswith("поручение:"):
        value = content.split(":",1)[1].strip()
        if value:
            life["notes"].append({"id":f"telegram-{update['update_id']}", "value":value,
                                  "date":day.isoformat(), "kind":"assistant"})
            enqueue(state,"Поручение во входящих.")
            return
    if content in ("План", "/plan", "/план", "Задачи"):
        selected = plan(life, day, health.get(day.isoformat()))
        if content == "Задачи":
            selected = [t for t in tasks if not t.get("done") and t.get("status") not in ("cancelled", "delegated", "archived")][:12]
        enqueue(state, plan_message(selected), task_buttons(selected))
        return
    if content in ("Отчёт", "/отчет", "/отчёт", "/today", "/week"):
        length = 1 if content == "/today" else 7
        result = report_for(life, health, study, day, length)
        enqueue(state, report_message("Сегодня" if length == 1 else "Последние 7 дней", result))
        return
    if content in ("Опрос", "/ask", "/опрос"):
        survey(day.isoformat(), health, state)
        return
    choices = {"Добавить задачу": "task", "Создать цель": "goal", "Заметка": "note"}
    if content in choices:
        state["compose"] = choices[content]
        enqueue(state, "Напиши текст одним сообщением.")
        return
    if content == "/cancel":
        state.pop("compose", None)
        return
    aliases = {"/task": "task", "/задача": "task", "/goal": "goal", "/цель": "goal", "/note": "note", "/мысль": "note"}
    cmd, _, tail = content.partition(" ")
    kind = aliases.get(cmd)
    if kind is None and content and not cmd.startswith("/"):
        kind = state.pop("compose", None)
        tail = content
    if kind and not tail:
        state["compose"] = kind
        enqueue(state, "Напиши текст одним сообщением.")
        return
    if kind and tail:
        new_id = str(uuid4())
        if kind == "task":
            head, _, candidate = tail.rpartition(" ")
            deadline = candidate if head and as_date(candidate) else ""
            tasks.append({"id": new_id, "title": head if deadline else tail, "deadline": deadline,
                          "done": False, "minutes": 15, "lead": 3, "created": day.isoformat()})
        elif kind == "goal":
            life["goals"].append({"id": new_id, "title": tail, "status": "Запланированная", "steps": [],
                                  "history": [{"date": day.isoformat(), "action": "Создана"}]})
        else:
            life["notes"].append({"id": new_id, "value": tail, "date": day.isoformat(), "kind": "inbox"})
        enqueue(state, "Сохранила.")
        return
    if cmd in ("/move", "/перенести"):
        prefix, _, target = tail.partition(" ")
        move_task(movable(tasks,prefix),as_date(target.strip()),day,state)
        return
    if cmd in ("/done", "/готово") and tail:
        matches = [t for t in tasks if not t.get("done") and t.get("status") != "archived" and t["id"].startswith(tail)]
        if len(matches) == 1:
            complete(matches[0], day)
            enqueue(state, "Готово · " + matches[0]["title"])
        else:
            enqueue(state, "Выбери задачу кнопкой «Задачи».")
        return
    # Attendance uses the same lesson records edited in the Mini App.
    if content in ("Посещаемость", "/посещение"):
        subjects = {s["id"]: s["name"] for s in study.get("subjects", [])}
        lessons = [l for l in study.get("lessons", []) if l["date"] == day.isoformat()]
        for lesson in lessons:
            label = f"{lesson.get('start', '')} · {subjects.get(lesson['subj'], 'Занятие')}"
            enqueue(state, label, {"inline_keyboard":[[
                {"text": caption, "callback_data": f"lesson:{lesson['id']}:{status}"}
                for status, caption in (("went","Была"),("missed","Пропуск"),("sick","Болела"))]]})
        if not lessons:
            enqueue(state, "На сегодня занятий нет.")
        return
    if cmd == "/посещение":
        lesson_id, _, status = tail.partition(" ")
        choices = {"была": "went", "пропуск": "missed", "болела": "sick", "снять": ""}
        lesson = next((l for l in study.get("lessons", []) if l["id"] == lesson_id), None)
        if lesson and status in choices:
            lesson["status"] = choices[status]
            enqueue(state, "Посещаемость сохранена.")
        else:
            enqueue(state, "Формат: /посещение ID была|пропуск|болела|снять")
        return
    base, parse_text = reply_date(msg, when.date(), state.get("surveys", {}))
    target, fields, _ = legacy.parse(parse_text, base)
    before_note = re.split(r"\bзаметка\s*:", parse_text, maxsplit=1, flags=re.IGNORECASE)[0]
    if re.search(r"\b(?:без тренировки|тренировки не было)\b", before_note, re.IGNORECASE):
        fields["workout_logged"] = True
    if fields.get("workouts"):
        fields["workout_logged"] = True
    stamp = str(update["update_id"])
    photo = legacy.download_photo(msg, f"{target.isoformat()}_{stamp}")
    if inbox_write:
        inbox_write(target, when, content, photo, stamp)
    else:
        legacy.log_inbox(target, when, content, photo)
    if not fields or photo:
        life["notes"].append({"id": f"telegram-{stamp}", "value": content or "Скриншот из Telegram",
                              "date": target.isoformat(), "kind": "inbox",
                              **({"attachment": photo.name} if photo else {})})
    if fields:
        legacy.merge(health, target, fields)
        enqueue(state, legacy.summary(target, health[target.isoformat()]))
    else:
        enqueue(state, "Сохранила во входящих.")


def schedule(life, health, study, state, now, calendar):
    day = now.date()
    iso = day.isoformat()
    cfg = life["settings"]
    if not cfg.get("notifications", True) or resting(cfg, day):
        return
    if now.isoweekday() not in cfg.get("notification_days", list(range(1, 8))):
        return
    for kind, default in (("morning", "10:00"), ("evening", "23:00")):
        if cfg.get(kind + "_enabled", True) is False:
            continue
        ready = now.time() >= at.fromisoformat(cfg.get(kind) or default)
        if not ready or state.get("life_" + kind) == iso:
            continue
        if kind == "morning":
            if now.time() >= at.fromisoformat(cfg.get("evening") or "23:00"):
                continue
            from life_server import agenda
            saved_plan = life.get("plans",{}).get(iso,{})
            if not saved_plan.get("declined"):
                selection = agenda(life, health, study, calendar, day)["tasks"]
                if "tasks" in saved_plan:
                    tasks_by_id = {t["id"]:t for t in life["tasks"] if not t.get("done")
                                   and t.get("status") not in ("cancelled","archived","delegated")}
                    selection = [tasks_by_id[key] for key in saved_plan["tasks"] if key in tasks_by_id][:3]
                enqueue(state, plan_message(selection), task_buttons(selection))
                for task in selection:
                    task["last_suggested"] = iso
            previous_day = day - timedelta(days=1)
            yesterday = previous_day.isoformat()
            previous = state.get("surveys", {}).get(yesterday, {})
            if (not previous.get("snooze") and not resting(cfg, previous_day)
                    and previous_day.isoweekday() in cfg.get("notification_days", list(range(1,8)))
                    and cfg.get("evening_enabled", True)):
                survey(yesterday, health, state, reminder=True)
        else:
            survey(iso, health, state)
            for name, enabled, length in (
                ("неделю", cfg.get("weekly", True) and now.weekday() == 6, 7),
                ("месяц", cfg.get("monthly", True) and (day + timedelta(days=1)).day == 1, day.day),
            ):
                if enabled:
                    report = report_for(life, health, study, day, length)
                    enqueue(state, report_message(f"Итоги за {name}", report))
                    if name == "неделю":
                        monday = day + timedelta(days=1)
                        from life_server import week_plan
                        week = week_plan(life, health, study, calendar, monday)
                        suggested = [t["id"] for slot in week for t in slot["tasks"]]
                        life.setdefault("weekly_suggestions", {})[monday.isoformat()] = suggested
                        lines = [slot["date"] + " · " + ", ".join(t["title"] for t in slot["tasks"])
                                 for slot in week if slot["tasks"]]
                        if lines:
                            enqueue(state, "Предложение на следующую неделю\n" + "\n".join(lines))
        state["life_" + kind] = iso
    for key, record in state.get("surveys", {}).items():
        if record.get("snooze") and datetime.fromisoformat(record["snooze"]) <= now:
            record.pop("snooze")
            survey(key, health, state, reminder=True)


def cycle(store, owner, inbox_write=None):
    from life_server import Conflict
    with store.transaction(write=False) as con:
        old_state = store.get(con, "state")["data"]
        initial_life = store.get(con, "life")["data"]
    updates = legacy.api("getUpdates", offset=old_state.get("offset", 0), timeout=0,
                         allowed_updates=json.dumps(["message", "callback_query"]))
    calendar, _ = google_read(local_now(initial_life))
    # Each acknowledged offset and corresponding change commit together.
    with store.transaction() as con:
        records = {name: store.get(con, name) for name in ("life", "days", "study", "state")}
        life, days, study, state = (r["data"] for r in records.values())
        health = days["days"]
        for update in updates:
            uid = update["update_id"]
            if uid < state.get("offset", 0):
                continue
            process(update, owner, life, health, study, state, inbox_write)
            state["offset"] = uid + 1
        now = local_now(life)
        legacy.sync_study(health, now.date(), study)
        schedule(life, health, study, state, now, calendar)
        old_queue = state.get("queue", [])
        for file in sorted(legacy.OUTBOX.glob("*.md")):
            raw = file.read_bytes()
            digest = hashlib.sha256(raw).hexdigest()
            if digest not in state.setdefault("outbox_seen", []) and not any(x.get("outbox") == digest for x in old_queue):
                enqueue(state, raw.decode("utf-8").strip(), outbox=digest)
        for name, record in records.items():
            store.put(con, name, record["rev"], record["data"])
    for update in updates:
        callback = update.get("callback_query", {})
        if owned(callback.get("message", {}), owner, callback.get("from")):
            try:
                legacy.api("answerCallbackQuery", callback_query_id=callback["id"])
            except (OSError, RuntimeError):
                pass
    try:
        refresh_surveys(store,owner,health,state,now.date())
    except (OSError,ValueError,RuntimeError) as error:
        print(f"Survey refresh: {type(error).__name__}",flush=True)
    while True:
        with store.transaction(write=False) as con:
            item = next(iter(store.get(con, "state")["data"].get("queue", [])), None)
        if not item:
            break
        params = {"chat_id": owner, "text": item["text"]}
        if item.get("markup"):
            params["reply_markup"] = json.dumps(item["markup"], ensure_ascii=False)
        msg = legacy.api("sendMessage", **params)
        for attempt in range(5):
            try:
                with store.transaction() as con:
                    record = store.get(con, "state")
                    state = record["data"]
                    queue = state.get("queue", [])
                    if not queue or queue[0] != item:
                        break
                    queue.pop(0)
                    if item.get("survey"):
                        record_for_survey = state["surveys"][item["survey"]]
                        message_id = msg["message_id"]
                        record_for_survey.setdefault("messages", []).append(message_id)
                        view = f"{message_id}\n{item['text']}\n{params.get('reply_markup','')}"
                        record_for_survey["view_hash"] = hashlib.sha256(view.encode()).hexdigest()
                    if item.get("outbox") and not any(x.get("outbox") == item["outbox"] for x in queue):
                        state.setdefault("outbox_seen", []).append(item["outbox"])
                    store.put(con, "state", record["rev"], state)
                break
            except Conflict:
                if attempt == 4:
                    raise


def run(store, owner):
    while True:
        try:
            cycle(store, owner)
        except Exception as error:
            # URLs and remote exception bodies can contain credentials.
            print(f"Telegram cycle: {type(error).__name__}", flush=True)
        time.sleep(20)
