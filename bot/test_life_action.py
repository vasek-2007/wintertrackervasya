import datetime
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from life_action import GitStore, archive
from life_bot import cycle
from life_server import Conflict
import tracker_bot as legacy


class GitHubCycleTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.remote = root / "remote"
        self.path = root / "runner"
        self.other = root / "other"
        for path in (self.remote,self.path,self.other):
            path.mkdir()
        self.inbox = root / "inbox"
        self.outbox = root / "outbox"
        self.outbox.mkdir()
        self.store = GitStore(self.path,self.inbox)
        other = GitStore(self.other,self.inbox)
        other.git("init","--bare",str(self.remote))
        self.store.git("init","-b","vdvasina-life")
        self.store.git("remote","add","origin","../remote")
        data = self.path / "data"
        data.mkdir()
        for name,value in {
            "life":{"tasks":[],"goals":[],"notes":[],"settings":{"timezone":"UTC"}},
            "study":{"subjects":[],"events":[],"hw":[],"abs":[],"lessons":[]},
            "days":{"days":{}},
            "state":{"offset":10},
        }.items():
            (data/f"{name}.json").write_text(json.dumps(value),encoding="utf-8")
        self.store.git("add","data")
        self.store.git("commit","-m","fixture")
        pushed = self.store.git("push","origin","HEAD:refs/heads/vdvasina-life",check=False)
        self.assertEqual(pushed.returncode,0,pushed.stderr.decode(errors="replace"))
        other.git("clone","--branch","vdvasina-life","../remote",".")
        self.other_store = other

    def now(self):
        return datetime.datetime(2026,12,15,23,10,tzinfo=datetime.timezone.utc)

    def test_conflict_does_not_replace_a_browser_edit(self):
        with self.assertRaises(Conflict), self.store.transaction() as con:
            initial = self.store.get(con,"life")
            with self.other_store.transaction() as other_con:
                concurrent = self.other_store.get(other_con,"life")
                concurrent["data"]["goals"].append({"id":"page","title":"Browser goal"})
                self.other_store.put(other_con,"life",concurrent["rev"],concurrent["data"])
            initial["data"]["tasks"].append({"id":"bot","title":"Stale write"})
            self.store.put(con,"life",initial["rev"],initial["data"])
        with self.store.transaction(write=False) as con:
            current = self.store.get(con,"life")["data"]
            self.assertEqual(current["goals"][0]["id"],"page")
            self.assertEqual(current["tasks"],[])

    def test_telegram_updates_status_and_survey_share_published_documents(self):
        telegram_calls = []
        raw = {"update_id":10,"message":{"date":int(self.now().timestamp()),"chat":{"type":"private","id":9},
                                       "from":{"id":9},"text":"витамины да, шаги 5200"}}
        def api(method, **params):
            telegram_calls.append((method,params))
            if method == "getUpdates":
                return [raw]
            if method == "sendMessage":
                return {"message_id":51+len(telegram_calls)}
            raise AssertionError(method)
        with patch.object(legacy,"api",api), patch.object(legacy,"INBOX",self.inbox), \
             patch.object(legacy,"OUTBOX",self.outbox), patch("life_bot.local_now",return_value=self.now()), \
             patch("life_bot.google_read",return_value=({"events":[]},{})):
            cycle(self.store,9,inbox_write=archive)
            cycle(self.store,9,inbox_write=archive)
        surveys = [params["text"] for method,params in telegram_calls if method=="sendMessage" and "Опрос за" in params["text"]]
        self.assertEqual(len(surveys),1)
        self.assertNotIn("витамины",surveys[0])
        self.assertNotIn("шаги",surveys[0])
        with self.store.transaction(write=False) as con:
            d = self.store.get(con,"days")["data"]["days"]["2026-12-15"]
            state = self.store.get(con,"state")["data"]
            self.assertEqual(d["steps"],5200)
            self.assertTrue(d["vitamins"])
            self.assertEqual(state["offset"],11)
            survey_id = state["surveys"]["2026-12-15"]["messages"][0]
            self.assertTrue(survey_id)
        archived = self.store.git("show","FETCH_HEAD:inbox/telegram/2026-12-15/10.md")
        self.assertIn("шаги 5200",archived.decode("utf-8"))


if __name__ == "__main__":
    unittest.main()
