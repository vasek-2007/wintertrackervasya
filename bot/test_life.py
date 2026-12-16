import datetime
import hashlib
import hmac
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import urlencode

from life_bot import owned, process, schedule, survey_view
from life_core import complete, goal_progress, missing, plan, reply_date, resting
from life_server import Conflict, Store, configured_owner, verify


class LifeTest(unittest.TestCase):
    def test_owner_auth(self):
        token = "local-testing-secret"
        fields = {"user": json.dumps({"id": 19}), "auth_date": "1000", "query_id": "test"}
        secret = hmac.digest(b"WebAppData", token.encode(), hashlib.sha256)
        signature = hmac.digest(secret, "\n".join(f"{k}={v}" for k, v in sorted(fields.items())).encode(), hashlib.sha256)
        signed = urlencode({**fields, "hash": signature.hex()})
        self.assertTrue(verify(signed, token, 19, now=1020))
        self.assertFalse(verify(signed, token, 20, now=1020))
        self.assertFalse(verify(signed, token, 19, now=87500))
        self.assertFalse(verify(signed + "&auth_date=1000", token, 19, now=1020))
        self.assertFalse(verify(signed.replace("test", "edited"), token, 19, now=1020))
        self.assertFalse(owned({"chat":{"type":"private","id":19},"from":{"id":20}},19))

    def test_confirmed_legacy_owner(self):
        with tempfile.TemporaryDirectory() as directory:
            legacy = Path(directory) / "state.json"
            legacy.write_text('{"chat_id": 19}', encoding="utf-8")
            self.assertEqual(configured_owner(None, legacy), 19)
            self.assertEqual(configured_owner("20", legacy), 20)
            self.assertEqual(configured_owner(None), 0)
            for raw in ('{"chat_id": true}', '{"chat_id": null}', '{"chat_id": -10}', '{}'):
                legacy.write_text(raw, encoding="utf-8")
                with self.assertRaises(ValueError):
                    configured_owner(None, legacy)

    def test_storage_conflict_and_rollback(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Store(Path(directory)/"data.sqlite3", Path(directory))
            with store.transaction() as con:
                earlier = store.get(con,"life")
                later = store.put(con,"life",earlier["rev"],{**earlier["data"],"hello":"world"})
            with self.assertRaises(Conflict), store.transaction() as con:
                store.put(con,"life",earlier["rev"],earlier["data"])
            with self.assertRaises(RuntimeError), store.transaction() as con:
                store.put(con,"life",later["rev"],earlier["data"])
                raise RuntimeError()
            with store.transaction(write=False) as con:
                self.assertEqual(store.get(con,"life"),later)
            backup = Store(store.backup(Path(directory)/'backup'), Path(directory))
            with backup.transaction(write=False) as con:
                self.assertEqual(backup.get(con,'life'),later)

    def test_survey_reply_date_and_explicit_priority(self):
        today = datetime.date(2026,12,16)
        msg = {"text":"настроение 4","reply_to_message":{"message_id":12}}
        surveys = {"2026-12-15":{"messages":[12]}}
        self.assertEqual(reply_date(msg,today,surveys)[0],datetime.date(2026,12,15))
        self.assertEqual(reply_date({**msg,"text":"2026-12-14 настроение 4"},today,surveys)[0],datetime.date(2026,12,14))
        self.assertEqual(reply_date({**msg,"text":"14.12 настроение 4"},today,surveys)[0],datetime.date(2026,12,14))
        self.assertEqual(reply_date({**msg,"text":"вчера настроение 4"},today,surveys)[0],datetime.date(2026,12,15))
        self.assertNotIn("vitamins",missing({"vitamins":False}))
        self.assertNotIn("steps",missing({"steps":0}))
        self.assertNotIn("workout_logged",missing({"workouts":[{}]}))

    def test_survey_labels_fit_mobile(self):
        text, markup = survey_view("2026-12-15", ["mood", "energy", "note"])
        rows = markup["inline_keyboard"]
        self.assertEqual([b["text"][-1] for b in rows[0]], list("12345"))
        self.assertEqual([b["text"][-1] for b in rows[1]], list("12345"))
        self.assertTrue(all(len(b["text"]) <= 3 for row in rows[:2] for b in row))
        self.assertEqual(rows[1][3]["callback_data"], "e:2026-12-15:4")
        self.assertIn("энергия", text)
        self.assertNotIn("витамины", text)

    def test_schedule_respects_rest_and_does_not_duplicate(self):
        state = {}
        life = {"tasks":[],"goals":[],"notes":[],"settings":{"timezone":"UTC"}}
        now = datetime.datetime(2026,12,15,23,10,tzinfo=datetime.timezone.utc)
        schedule(life,{"2026-12-15":{"vitamins":True}}, {},state,now,{"events":[]})
        count = len(state["queue"])
        self.assertGreater(count,0)
        self.assertNotIn("витамины",state["queue"][-1]["text"])
        schedule(life,{}, {},state,now,{"events":[]})
        self.assertEqual(len(state["queue"]),count)
        life["settings"]["rest_dates"] = ["2026-12-16"]
        schedule(life,{}, {},state,now+datetime.timedelta(days=1),{"events":[]})
        self.assertEqual(len(state["queue"]),count)
        self.assertFalse(resting(life["settings"],now.date()+datetime.timedelta(days=2)))

    def test_recurring_and_plan_load(self):
        day = datetime.date(2026,12,15)
        task = {"id":"a","minutes":10,"repeat_days":7,"deadline":"2026-12-15"}
        long = {"id":"b","minutes":60}
        life = {"tasks":[task,long],"settings":{}}
        self.assertEqual(plan(life,day,significant=True),[task])
        self.assertEqual(plan(life,day),[task,long])
        complete(task,day)
        self.assertEqual(task["deadline"],"2026-12-22")
        self.assertNotIn(task,plan(life,day))
        self.assertEqual(task["completions"],[day.isoformat()])
        self.assertIsNone(goal_progress({"steps":[]}))
        self.assertEqual(goal_progress({"steps":[{"done":True},{"done":False}]}),0.5)

    def test_calendar_recurrence(self):
        day = datetime.date(2027, 1, 31)
        task = {"id":"a","date":day.isoformat(),"repeat_mode":"monthly"}
        complete(task,day)
        complete(task,day)
        self.assertEqual(task["date"],"2027-02-28")
        self.assertEqual(len(task["completions"]),1)
        complete(task,datetime.date(2027,2,28))
        self.assertEqual(task["date"],"2027-03-31")
        weekdays = {"id":"b","repeat_mode":"weekdays","repeat_weekdays":[1,3]}
        complete(weekdays,day)
        self.assertEqual(weekdays["start"],"2027-02-01")

    def test_move_from_telegram_keeps_deadline(self):
        day = datetime.date(2026,12,15)
        task = {"id":"test-task","title":"Перенос","date":"2026-12-15","deadline":"2026-12-16"}
        life = {"tasks":[task],"notes":[],"goals":[],"settings":{"timezone":"UTC"}}
        state = {}
        cb = {"from":{"id":1},"message":{"chat":{"type":"private","id":1}},"data":"move-on:test-task:2026-12-22"}
        with patch("life_bot.local_now",return_value=datetime.datetime.combine(day,datetime.time())):
            process({"callback_query":cb},1,life,{}, {},state)
            process({"callback_query":cb},1,life,{}, {},state)
        self.assertEqual(task["date"],"2026-12-22")
        self.assertEqual(task["snooze"],"2026-12-22")
        self.assertEqual(task["deadline"],"2026-12-16")
        self.assertEqual(task["deferrals"],1)
        self.assertNotIn(task,plan(life,day))

    def test_other_sender_does_not_edit(self):
        life = {"tasks":[],"notes":[],"goals":[],"settings":{"timezone":"UTC"}}
        process({"message":{"chat":{"type":"private","id":1},"from":{"id":2},"text":"/task test"}},
                1,life,{}, {},{})
        self.assertEqual(life["tasks"],[])


if __name__ == "__main__":
    unittest.main()
