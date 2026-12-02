"""Недельные и месячные отчёты. Чистая статистика по data/days.json, без внешних сервисов."""
import datetime

STRENGTH = {"ноги+ягодицы": {"ноги", "ягодицы"}, "спина+грудь": {"спина", "грудь"}, "фулбади": {"ноги", "ягодицы", "спина", "руки"}}
ALL = {"ноги", "ягодицы", "спина", "грудь", "руки", "плечи", "пресс"}
OTHER = {"пилатес": {"пресс"}}


def avg(a):
    a = [x for x in a if x is not None]
    return sum(a) / len(a) if a else None


GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"]


def target(d):
    """Первое число следующего месяца; если до него меньше недели, то месяцем позже."""
    t = (d.replace(day=1) + datetime.timedelta(days=32)).replace(day=1)
    if (t - d).days < 7:
        t = (t + datetime.timedelta(days=32)).replace(day=1)
    return t


def f1(x):
    return "—" if x is None else f"{x:.1f}".replace(".", ",")


def bmr(w):
    return 1444 + 10 * (w - 74.6)  # базовый обмен по InBody


def span(days, start, end):  # days: {"YYYY-MM-DD": {...}}
    out, d = {}, start
    while d <= end:
        g = days.get(d.isoformat())
        if g:
            out[d] = g
        d += datetime.timedelta(days=1)
    return out


def wavg(days, end, n=7):
    return avg([days[(end - datetime.timedelta(days=i)).isoformat()].get("weight") for i in range(n) if (end - datetime.timedelta(days=i)).isoformat() in days])


def report(days, start, end, title, monthly=False):
    g = span(days, start, end)
    nd = (end - start).days + 1
    if not g:
        return f"{title}\n\nЗа этот период данных нет."
    L = [title, ""]
    L.append(f"Дней с записями: {len(g)} из {nd}.")
    mood, sleep, steps = (avg([x.get(k) for x in g.values()]) for k in ("mood", "sleepH", "steps"))
    L.append(f"Настроение {f1(mood)} из 5, сон {f1(sleep)} ч в среднем.")
    obs, adv = [], []
    # привычки
    vit = [x["vitamins"] for x in g.values() if "vitamins" in x]
    if vit:
        L.append(f"Витамины: {sum(vit)} из {len(vit)} дн.")
    need = [x for x in g.values() if x.get("study") in ("done", "attended", "missed")]
    if need:
        ok = sum(1 for x in need if x["study"] in ("done", "attended"))
        L.append(f"Учёба: {ok} из {len(need)} нужных дней.")
    sl = [x["sleepH"] for x in g.values() if x.get("sleepH") is not None]
    if sl:
        L.append(f"Сон 7 ч+: {sum(1 for v in sl if v >= 7)} из {len(sl)} дн.")
    kc = [x["kcal"] for x in g.values() if x.get("kcal") is not None]
    if kc:
        pf = [avg([x.get(k) for x in g.values()]) for k in ("p", "f", "c")]
        mac = f", Б {round(pf[0])} / Ж {round(pf[1])} / У {round(pf[2])} г" if all(v is not None for v in pf) else ""
        L.append(f"Калорийность в среднем {round(avg(kc))} ккал в день{mac}. В коридоре 1800 ± 150: {sum(1 for v in kc if 1650 <= v <= 1950)} из {len(kc)} дн.")
    st = [x["steps"] for x in g.values() if x.get("steps") is not None]
    if st:
        L.append(f"Шаги в среднем {round(avg(st))} в день, 8000+ в {sum(1 for v in st if v >= 8000)} из {len(st)} дн.")
    # тренировки
    strength = [w for x in g.values() for w in x.get("workouts", []) if w["type"] in STRENGTH]
    other = [w for x in g.values() for w in x.get("workouts", []) if w["type"] not in STRENGTH]
    weeks = max(nd / 7, 1)
    per = len(strength) / weeks
    L.append(f"Силовые: {len(strength)} (в среднем {f1(per)} в неделю, норма 3), остальные тренировки: {len(other)}.")
    cov = set()
    for w in strength + other:
        cov |= STRENGTH.get(w["type"], OTHER.get(w["type"], set())) | set(w.get("muscles", []))
    miss = sorted(ALL - cov)
    if per < 2.5:
        adv.append("Силовых меньше нормы. Поставь в расписание конкретные дни, например пн, ср, пт.")
    elif per > 3.5:
        adv.append("Силовых больше нормы. Следи за восстановлением, нужен хотя бы один день отдыха между тяжёлыми.")
    if miss and strength:
        adv.append("Не хватало нагрузки на: " + ", ".join(miss) + ".")
    if sl and avg(sl) < 7:
        adv.append("Сон в среднем меньше 7 часов. Попробуй сдвигать отбой на 20–30 минут раньше каждые несколько дней.")
    if st and sum(1 for v in st if v >= 8000) < len(st) / 2:
        adv.append("Шаги редко доходят до 8000. Добавь прогулку 20–30 минут после пар.")
    low = [v for v in kc if v < 1450]
    if low or (len(kc) >= 2 and avg(kc) < 1550):
        adv.insert(0, "Так нельзя, ты ела слишком мало: "
                   + (f"{len(low)} дн. ниже 1450 ккал, это меньше твоего базового обмена, " if low else "")
                   + f"в среднем {round(avg(kc))}. Лишний дефицит не ускоряет похудение, а забирает мышцы, силы и настроение и заканчивается срывом. Ешь в свои 1800 ± 150, дефицит и так получается за счёт движения.")
    if kc and sum(1 for v in kc if 1650 <= v <= 1950) < len(kc) / 2:
        adv.append("Калории часто мимо коридора. Заранее планируй вечерний приём пищи.")
    # настроение и сон
    good = [x["mood"] for x in g.values() if x.get("mood") and x.get("sleepH") and x["sleepH"] >= 7]
    bad = [x["mood"] for x in g.values() if x.get("mood") and x.get("sleepH") and x["sleepH"] < 7]
    if len(good) >= 3 and len(bad) >= 3 and avg(good) - avg(bad) >= 0.4:
        obs.append(f"После сна 7 ч+ настроение выше: {f1(avg(good))} против {f1(avg(bad))}.")
    # вес
    wa1 = wavg(days, end)
    wa0 = wavg(days, end - datetime.timedelta(days=7))
    L.append("")
    if wa1 is not None and wa0 is not None:
        d = wa1 - wa0
        verdict = "двигаешься правильно" if -1.0 < d <= -0.2 else "худеешь слишком быстро" if d <= -1.0 else "вес стоит на месте" if d < 0.2 else "вес растёт"
        L.append(f"Вес: средняя за 7 дней {f1(wa1)} кг, за неделю {'+' if d > 0 else '−'}{f1(abs(d))} кг, {verdict}.")
        if d >= 0.2:
            adv.append("Вес растёт. Проверь недоучтённую еду и вернись к 1800 ккал.")
    elif wa1 is not None:
        L.append(f"Вес: средняя за 7 дней {f1(wa1)} кг. Для оценки динамики нужны взвешивания на прошлой неделе.")
    else:
        L.append("Веса за период нет, взвесься и напиши боту.")
    both = [x for x in g.values() if x.get("kcal") is not None and x.get("burn") is not None]
    if len(both) >= 3 and (wa1 or any(x.get("weight") for x in g.values())):
        w = wa1 or avg([x.get("weight") for x in g.values()])
        dfc = bmr(w) + avg([x["burn"] for x in both]) - avg([x["kcal"] for x in both])
        L.append(f"Баланс: расход ≈ {round(bmr(w) + avg([x['burn'] for x in both]))}, еда ≈ {round(avg([x['kcal'] for x in both]))}, {'дефицит' if dfc >= 0 else 'профицит'} ≈ {abs(round(dfc))} ккал в день (оценка).")
        tg = target(end)
        left = (tg - end).days
        tgs = f"1 {GEN[tg.month - 1]}"
        if left > 0:
            kg = dfc * left / 7700
            L.append(f"Прогноз до {tgs} ({left} дн.) при таком дефиците: {'минус' if kg >= 0 else 'плюс'} {f1(abs(kg))} кг, это около {f1(w - kg)} кг к {tgs}.")
            if wa1 is not None and wa0 is not None:
                tr = (wa1 - wa0) * left / 7
                L.append(f"По фактическому темпу веса: {'минус' if tr <= 0 else 'плюс'} {f1(abs(tr))} кг, около {f1(wa1 + tr)} кг.")
        if dfc < 150:
            adv.append("Дефицит почти нулевой. Добавь шаги или тренировку, ешь в коридоре 1800.")
        elif dfc > 700:
            adv.append("Дефицит слишком большой. Не надо так резать еду, подними её ближе к 1800, иначе потеряешь мышцы и сорвёшься.")
    if obs:
        L += ["", "Что заметила:"] + ["• " + o for o in obs]
    if adv:
        L += ["", "Что попробовать:" if not monthly else "Что попробовать в следующем месяце:"] + ["• " + a for a in adv]
    elif len(g) >= 3:
        L += ["", "Всё в норме, продолжай в том же духе."]
    return "\n".join(L)


def weekly(days, today):
    start = today - datetime.timedelta(days=6)
    return report(days, start, today, f"Итоги недели {start:%d.%m}–{today:%d.%m}")


def monthly(days, today):
    start = today.replace(day=1)
    return report(days, start, today, f"Итоги месяца, {start:%m.%Y}", monthly=True)
