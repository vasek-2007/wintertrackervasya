"""Exchange selected assistant jobs through Git without staging private data."""
import argparse
import json
from pathlib import Path
import re

from life_server import Store

SAFE_ID = re.compile(r"[A-Za-z0-9-]{1,80}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, required=True)
    parser.add_argument("--exchange", type=Path, required=True,
                        help="Directory inside a separate Git working copy")
    parser.add_argument("action", choices=("export", "import"))
    parser.add_argument("id", nargs="*")
    args = parser.parse_args()
    if not args.db.is_file():
        parser.error("Database does not exist")
    if any(not SAFE_ID.fullmatch(key) for key in args.id) or (args.action == "export" and not args.id):
        parser.error("Choose explicit assistant job IDs")
    store = Store(args.db)
    if args.action == "export":
        with store.transaction(write=False) as con:
            life = Store.get(con, "life")["data"]
        selected = {n["id"]: n for n in life["notes"] if n.get("kind") == "assistant"}
        if any(key not in selected for key in args.id):
            parser.error("An ID does not match an assistant job")
        path = args.exchange / "inbox"
        path.mkdir(parents=True, exist_ok=True)
        for key in args.id:
            job = selected[key]
            (path / f"{key}.json").write_text(json.dumps(
                {field: job[field] for field in ("id", "date", "value")},
                ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        path = args.exchange / "outbox"
        keys = args.id or [p.stem for p in path.glob("*.md") if SAFE_ID.fullmatch(p.stem)]
        with store.transaction() as con:
            record = Store.get(con, "life")
            notes = record["data"]["notes"]
            allowed = {n["id"] for n in notes if n.get("kind") == "assistant"}
            imported = {n["id"] for n in notes}
            for key in keys:
                if key not in allowed or f"result-{key}" in imported:
                    continue
                result = path / f"{key}.md"
                if not result.is_file() or result.stat().st_size > 32_000:
                    continue
                text = result.read_text(encoding="utf-8").strip()
                if not text:
                    continue
                from life_core import local_now
                from life_bot import enqueue
                state = Store.get(con, "state")
                enqueue(state["data"], f"Результат поручения\n{text}")
                Store.put(con, "state", state["rev"], state["data"])
                notes.append({"id":f"result-{key}", "kind":"note", "value":text,
                              "date":local_now(record["data"]).date().isoformat(),
                              "stage":"Результат поручения", "source":key})
                imported.add(f"result-{key}")
            Store.put(con, "life", record["rev"], record["data"])


if __name__ == "__main__":
    main()
