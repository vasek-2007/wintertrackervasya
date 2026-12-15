"""Deterministic reminders; no AI calls. Dates use the bot's configured timezone."""
import datetime

def tick(now, life, days, state, send):
    cfg = life.get("settings", {})
    today = now.date()
    iso = today.isoformat()
    vacation = cfg.get("vacation") or ""
    if vacation >= iso or cfg.get("rest"):
        return
    def ready(key, default):
        try: return now.time() >= datetime.time.fromisoformat(cfg.get(key, default))
        except (ValueError, TypeError): return False
    if ready("morning", "10:00") and not ready("evening", "23:00") and state.get("life_morning") != iso:
        tasks = []
        for t in life.get("tasks", []):
            if t.get("done"): continue
            try:
                if t.get("deadline") and datetime.date.fromisoformat(t["deadline"]) > today + datetime.timedelta(days=int(t.get("lead", 3))): continue
            except (ValueError, TypeError): continue
            tasks.append(t)
        tasks.sort(key=lambda t: (not bool(t.get("deadline")), t.get("deadline") or "", t.get("minutes", 15)))
        send("Доброе утро ♡\n" + ("\n".join(f"{i+1}. {t['title']}" for i,t in enumerate(tasks[:3])) or "Нет актуальных задач."))
        state["life_morning"] = iso
    if ready("evening", "23:00") and state.get("life_evening") != iso:
        d = days.get(iso, {})
        missing = [label for key,label in (("mood","настроение"),("energy","энергия"),("vitamins","витамины"),("study","учёба"),("kcal","питание"),("steps","шаги")) if d.get(key) is None or d.get(key) == ""]
        if missing:
            send("Вечерний опрос за " + iso + " ♡\nНе заполнено: " + ", ".join(missing) + ". Укажи дату в ответе, если заполняешь позже.")
        state["life_evening"] = iso
