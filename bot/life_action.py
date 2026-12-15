"""Run one Telegram cycle against the Git branch used by the Mini App."""
import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from life_bot import cycle
from life_server import Conflict, configured_owner
import tracker_bot as legacy


BRANCH = "vdvasina-life"
DOCUMENTS = {name: f"data/{name}.json" for name in ("life", "days", "study", "state")}


class GitStore:
    def __init__(self, root, inbox, branch=BRANCH):
        self.root = Path(root)
        self.inbox = Path(inbox)
        self.branch = branch

    def git(self, *args, data=None, index=None, check=True):
        env = os.environ.copy()
        if index:
            env["GIT_INDEX_FILE"] = str(index)
        command = ["git", "-c", "user.name=vdvasina-life", "-c",
                   "user.email=vdvasina-life@users.noreply.github.com", *args]
        run = subprocess.run(command, cwd=self.root, env=env, input=data,
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
        if check and run.returncode:
            raise RuntimeError(f"Git operation failed: {args[0]}")
        return run if not check else run.stdout

    @contextmanager
    def transaction(self, write=True):
        self.git("fetch", "--quiet", "origin", f"refs/heads/{self.branch}")
        base = self.git("rev-parse", "FETCH_HEAD").decode().strip()
        tx = {"base":base, "changed":{}, "loaded":{}}
        yield tx
        if not write:
            return
        artifacts = [file for file in self.inbox.rglob("*") if file.is_file()]
        for file in artifacts:
            relative = file.relative_to(self.inbox).as_posix()
            tx["changed"][f"inbox/{relative}"] = file.read_bytes()
        if not tx["changed"]:
            return
        with TemporaryDirectory() as working:
            index = Path(working) / "index"
            self.git("read-tree", base, index=index)
            for path, data in tx["changed"].items():
                sha = self.git("hash-object", "-w", "--stdin", data=data).decode().strip()
                self.git("update-index", "--add", "--cacheinfo", f"100644,{sha},{path}", index=index)
            tree = self.git("write-tree", index=index).decode().strip()
            old_tree = self.git("rev-parse", f"{base}^{{tree}}").decode().strip()
            if tree != old_tree:
                commit = self.git("commit-tree", tree, "-p", base, "-m",
                                  "vdvasina life: синхронизация Telegram").decode().strip()
                push = self.git("push", "origin", f"{commit}:refs/heads/{self.branch}", check=False)
                if push.returncode:
                    ref = self.git("ls-remote", "origin", f"refs/heads/{self.branch}").decode().strip()
                    remote = ref.split()[0] if ref else ""
                    if remote != commit:
                        if remote != base:
                            raise Conflict
                        raise RuntimeError("The unified branch could not be updated")
        for file in artifacts:
            file.unlink()

    def get(self, tx, name):
        if name not in tx["loaded"]:
            path = DOCUMENTS[name]
            pin = f"{tx['base']}:{path}"
            rev = self.git("rev-parse", pin).decode().strip()
            data = self.git("show", pin)
            tx["loaded"][name] = (rev, data)
        rev, data = tx["loaded"][name]
        return {"rev":rev, "data":json.loads(tx["changed"].get(DOCUMENTS[name], data))}

    def put(self, tx, name, rev, data):
        previous = self.get(tx,name)
        if rev != previous["rev"]:
            raise Conflict
        if data != previous["data"]:
            tx["changed"][DOCUMENTS[name]] = (json.dumps(data, ensure_ascii=False, indent=2,
                                                        allow_nan=False) + "\n").encode()


def archive(day, when, text, photo, update_id):
    """Use one path per update so retries cannot duplicate a message in Git."""
    location = legacy.INBOX / "telegram" / day.isoformat() / f"{update_id}.md"
    location.parent.mkdir(parents=True, exist_ok=True)
    suffix = f"\n\n[Скриншот](../../files/{photo.name})" if photo else ""
    location.write_text(f"{when.isoformat()}\n\n{text.strip()}{suffix}\n", encoding="utf-8")


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--legacy-state", required=True, type=Path)
    args = parser.parse_args()
    if not legacy.TOKEN:
        raise SystemExit("BOT_TOKEN is required")
    old = json.loads(args.legacy_state.read_text(encoding="utf-8"))
    owner = configured_owner(os.getenv("TELEGRAM_OWNER_ID"), args.legacy_state)
    with TemporaryDirectory() as tmp:
        legacy.INBOX = Path(tmp) / "inbox"
        store = GitStore(legacy.ROOT, legacy.INBOX)
        with store.transaction() as con:
            r = store.get(con,"state")
            state = r["data"]
            if not state.get("life_runner_initialized"):
                state["offset"] = max(state.get("offset",0), old.get("offset",0))
                published = store.get(con,"days")
                source_days = args.legacy_state.with_name("days.json")
                if source_days.exists():
                    historic = json.loads(source_days.read_text(encoding="utf-8"))["days"]
                    for day, fields in historic.items():
                        active = published["data"]["days"].setdefault(day,{})
                        for field, value in fields.items():
                            active.setdefault(field,value)
                    store.put(con,"days",published["rev"],published["data"])
                state["life_runner_initialized"] = True
                store.put(con,"state",r["rev"],state)
        cycle(store,owner,inbox_write=archive)
    print("Unified Telegram cycle completed")


if __name__ == "__main__":
    try:
        run()
    except Conflict:
        raise SystemExit("Concurrent Github change. No stale records were written; the next cycle can retry.") from None
    except Exception as error:
        raise SystemExit(f"Telegram cycle failed: {type(error).__name__}") from None
