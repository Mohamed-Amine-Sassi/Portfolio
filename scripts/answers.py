"""Records the suggested questions with the real graph, so they cost nothing when a visitor taps them. Run: npm run answers"""
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
for line in (ROOT / ".env").read_text().splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip("\"'"))

from agent.graph import build, run  # noqa: E402
from agent.knowledge import Knowledge, fingerprint  # noqa: E402
import yaml  # noqa: E402

info = yaml.safe_load((ROOT / "content/agent/agent.yaml").read_text())
graph, saved = build(Knowledge()), {}
for q in sys.argv[1:] or [*info["examples"], *info["suggestions"]]:
    t = time.time()
    events = list(run(graph, q, []))
    saved[q] = {"steps": [[e["node"], e["note"]] for e in events[:-1] if e["note"] or e["node"] == "NoAnswer"], **events[-1]}
    print(f"\n? {q}  ({time.time() - t:.1f} s)\n ", " > ".join(f"{n} ({w})" if w else n for n, w in saved[q]["steps"]), "\n ", saved[q]["answer"], "\n ", [s["label"] for s in saved[q]["sources"]])
    time.sleep(4)
if not sys.argv[1:]:
    (ROOT / "src/stage/answers.json").write_text(json.dumps({"version": fingerprint(), "answers": saved}, ensure_ascii=False, indent=1) + "\n")
