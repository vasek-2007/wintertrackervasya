"""Life commands for the existing owner-authorized Telegram bot."""
import datetime
import uuid
import re

def handle(text, doc, send, today):
    command, _, value = text.strip().partition(" ")
    value = value.strip()
    if command not in ("/task", "/задача", "/goal", "/цель", "/note", "/мысль", "/plan", "/план", "/done", "/готово"):
        return False
    tasks = doc.setdefault("tasks", [])
    goals = doc.setdefault("goals", [])
    notes = doc.setdefault("notes", [])
    if command in ("/plan", "/план"):
        eligible = []
        for t in tasks:
            if t.get("done"): continue
            try:
                if t.get("deadline") and datetime.date.fromisoformat(t["deadline"]) > today + datetime.timedelta(days=int(t.get("lead", 3))): continue
            except (ValueError, TypeError): continue
            eligible.append(t)
        eligible.sort(key=lambda t: (not bool(t.get("deadline")), t.get("deadline") or "", t.get("minutes", 15)))
        send("Предварительный план ♡\n" + ("\n".join(f"{i+1}. {t['title']} — /done {t['id'][:8]}" for i,t in enumerate(eligible[:3])) or "Нет актуальных задач."))
        return True
    if not value:
        send("Напиши команду и текст после неё.")
        return True
    if command in ("/done", "/готово"):
        matches = [t for t in tasks if t["id"].startswith(value) and not t.get("done")]
        if len(matches) == 1:
            matches[0]["done"] = True
            send("Готово ♡ " + matches[0]["title"])
        else: send("Не нашла однозначную задачу. Используй /plan.")
        return True
    item = {"id": str(uuid.uuid4())}
    if command in ("/task", "/задача"):
        match = re.search(r"\s+(\d{4}-\d{2}-\d{2})$", value)
        deadline = ""
        if match:
            try: deadline = datetime.date.fromisoformat(match.group(1)).isoformat()
            except ValueError:
                send("Неверная дата."); return True
            value = value[:match.start()].strip()
        if not value: send("Нужно название задачи."); return True
        item.update(title=value, deadline=deadline, lead=3, minutes=15, done=False)
        tasks.append(item)
    elif command in ("/goal", "/цель"):
        item.update(title=value, status="Активная", steps=[])
        goals.append(item)
    else:
        item.update(value=value, date=today.isoformat())
        notes.append(item)
    send("Сохранила ♡ " + value)
    return True
