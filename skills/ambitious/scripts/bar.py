#!/usr/bin/env python3
"""The ambition bar: criteria with checks, rounds, raise-the-bar passes, and a stop verdict."""
import argparse, json, os, subprocess, sys, time
from pathlib import Path


def git(*args):
    try:
        return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout.strip()
    except (subprocess.CalledProcessError, FileNotFoundError):
        return None


TOP = git("rev-parse", "--show-toplevel")
DIR = Path(os.environ.get("AMBITION_DIR") or Path(TOP or ".") / ".ambition").resolve()
MIN_EVIDENCE = 8


def path(slug):
    return DIR / f"{slug}.json"


def load(slug):
    p = path(slug)
    if not p.exists():
        sys.exit(f"no bar '{slug}' in {DIR} — run init first")
    return json.loads(p.read_text())


def save(bar):
    DIR.mkdir(parents=True, exist_ok=True)
    tmp = path(bar["slug"]).with_suffix(".tmp")
    tmp.write_text(json.dumps(bar, indent=2, ensure_ascii=False))
    tmp.replace(path(bar["slug"]))


def git_exclude():
    if not TOP:
        return
    try:
        rel = DIR.relative_to(Path(TOP).resolve())
    except ValueError:
        return
    ex = Path(git("rev-parse", "--git-path", "info/exclude"))
    if not ex.is_absolute():
        ex = Path.cwd() / ex
    ex.parent.mkdir(parents=True, exist_ok=True)
    lines = ex.read_text().splitlines() if ex.exists() else []
    entry = f"/{rel.as_posix()}/"
    if entry not in lines:
        ex.write_text("\n".join(lines + [entry]) + "\n")


def evidence(text, what="evidence"):
    if text is None or len(text.strip()) < MIN_EVIDENCE:
        sys.exit(f"{what} must be the real output (a number, a test summary, a verdict line), not a word")
    return text.strip()


def now():
    return time.strftime("%Y-%m-%d %H:%M")


def passing_ids(bar):
    return sorted(c["id"] for c in bar["criteria"] if c["state"] == "PASS")


def added_by(bar, raise_no):
    """Criteria added or retargeted after raise number raise_no (1-based) and before the next one."""
    return sum(1 for c in bar["criteria"] for s in c["stamps"] if s == raise_no)


def verdict(bar):
    crit = bar["criteria"]
    open_ = [c for c in crit if c["state"] != "PASS"]
    blocked = [c for c in open_ if c["state"] == "BLOCKED"]
    n = len(bar["raises"])
    quiet = n >= 2 and added_by(bar, n) == 0 and added_by(bar, n - 1) == 0
    v = bar["verifications"][-1] if bar["verifications"] else None
    verified = bool(v) and v["verdict"] == "PASS" and v["rev"] == bar["rev"]
    if crit and not open_ and verified and quiet:
        return "DONE", "every criterion PASS, verifier PASS on this exact state, last two raise-the-bar passes added nothing"
    if bar["round"] >= bar["max_rounds"]:
        return "STOPPED", f"round cap reached ({bar['max_rounds']})"
    if bar["stalled"] >= 2:
        return "STOPPED", "two rounds in a row without measurable progress"
    if open_ and len(blocked) == len(open_):
        return "STOPPED", "blocked — every open criterion needs something only the user can give: " + \
            "; ".join(f"#{c['id']} {c['block_reason']}" for c in blocked)
    todo = []
    if open_:
        todo.append(f"{len(open_)} criteria not PASS")
    if not verified:
        todo.append("no fresh-verifier PASS on the current state")
    if not open_ and not quiet:
        todo.append(f"run a raise-the-bar pass (need two in a row adding nothing; {n} so far)")
    if not crit:
        todo.append("add criteria")
    return "CONTINUE", "; ".join(todo)


def show(bar):
    print(f"BAR {bar['slug']} — {bar['goal']}  (rung {bar['rung']}, round {bar['round']}/{bar['max_rounds']})")
    for c in bar["criteria"]:
        mark = {"PASS": "✓", "FAIL": "✗", "BLOCKED": "⊘"}.get(c["state"], "·")
        print(f"  {mark} #{c['id']} {c['text']}  [target {c['target']}]  baseline: {c['baseline'] or '—'}")
        print(f"       check: {c['check']}")
        if c["history"]:
            print(f"       last evidence: {c['history'][-1]['evidence']}")
        if c["state"] == "BLOCKED":
            print(f"       blocked: {c['block_reason']}")
    for i, r in enumerate(bar["raises"][-3:], start=max(1, len(bar["raises"]) - 2)):
        print(f"  raise {i} (round {r['round']}): +{added_by(bar, i)} — {r['note']} | reviewer: {r['evidence']}")
    if bar["verifications"]:
        v = bar["verifications"][-1]
        stale = "" if v["rev"] == bar["rev"] else " (stale: the bar changed since)"
        print(f"  verifier: {v['verdict']}{stale} — {v['evidence']}")
    state, why = verdict(bar)
    print(f"VERDICT: {state} — {why}")


def criterion(bar, cid):
    c = next((c for c in bar["criteria"] if c["id"] == cid), None)
    if not c:
        sys.exit(f"no criterion #{cid}")
    return c


def main():
    ap = argparse.ArgumentParser(prog="bar.py")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("init"); p.add_argument("slug"); p.add_argument("goal")
    p.add_argument("--rung", default="a", choices="abc"); p.add_argument("--max-rounds", type=int, default=8)
    p = sub.add_parser("add"); p.add_argument("slug"); p.add_argument("text")
    p.add_argument("--check", required=True); p.add_argument("--target", required=True)
    for name in ("pass", "fail"):
        p = sub.add_parser(name); p.add_argument("slug"); p.add_argument("id", type=int)
        p.add_argument("--evidence", required=True)
    p = sub.add_parser("block"); p.add_argument("slug"); p.add_argument("id", type=int)
    p.add_argument("--reason", required=True)
    p = sub.add_parser("retarget"); p.add_argument("slug"); p.add_argument("id", type=int)
    p.add_argument("--target", required=True)
    p = sub.add_parser("round", help="close a round (the first close is the baseline and never counts)")
    p.add_argument("slug"); p.add_argument("--improved", metavar="BEFORE_TO_AFTER",
                                           help="a measured number improved without a criterion flipping: 'LCP 3.4 s → 2.1 s'")
    p = sub.add_parser("raise"); p.add_argument("slug")
    p.add_argument("--evidence", required=True, help="the fresh reviewer's verdict line")
    p.add_argument("--note", required=True)
    p = sub.add_parser("verify"); p.add_argument("slug"); p.add_argument("verdict", choices=["PASS", "FAIL"])
    p.add_argument("--evidence", required=True)
    p = sub.add_parser("rung"); p.add_argument("slug"); p.add_argument("rung", choices="abc")
    for name in ("show", "status"):
        p = sub.add_parser(name); p.add_argument("slug")
    a = ap.parse_args()

    if a.cmd == "init":
        if path(a.slug).exists():
            sys.exit(f"bar '{a.slug}' exists — use show, or pick another slug")
        if a.max_rounds < 1:
            sys.exit("--max-rounds must be at least 1")
        bar = {"slug": a.slug, "goal": a.goal, "rung": a.rung, "max_rounds": a.max_rounds, "round": 0,
               "baseline_closed": False, "stalled": 0, "snapshot": [], "rev": 0, "criteria": [], "raises": [],
               "verifications": [], "created": now()}
        save(bar); git_exclude(); show(bar); return

    bar = load(a.slug)
    if a.cmd in ("add", "pass", "fail", "block", "retarget"):
        bar["rev"] += 1
    if a.cmd == "add":
        bar["criteria"].append({"id": len(bar["criteria"]) + 1, "text": a.text, "check": a.check, "target": a.target,
                                "state": "TODO", "baseline": None, "history": [], "block_reason": None,
                                "stamps": [len(bar["raises"])] if bar["raises"] else []})
    elif a.cmd in ("pass", "fail"):
        ev = evidence(a.evidence)
        c = criterion(bar, a.id)
        if c["baseline"] is None:
            c["baseline"] = ev
        c["state"] = a.cmd.upper()
        c["block_reason"] = None
        c["history"].append({"at": now(), "round": bar["round"], "state": c["state"], "evidence": ev})
    elif a.cmd == "block":
        c = criterion(bar, a.id)
        c["state"], c["block_reason"] = "BLOCKED", evidence(a.reason, "the reason")
    elif a.cmd == "retarget":
        c = criterion(bar, a.id)
        c["history"].append({"at": now(), "round": bar["round"], "state": "RETARGET",
                             "evidence": f"target {c['target']} → {a.target}"})
        c["target"], c["state"] = a.target, "TODO"
        if bar["raises"]:
            c["stamps"].append(len(bar["raises"]))
    elif a.cmd == "round":
        now_ids = passing_ids(bar)
        if not bar["baseline_closed"]:
            bar["baseline_closed"] = True
        else:
            gained = set(now_ids) - set(bar["snapshot"])
            improved = evidence(a.improved, "--improved") if a.improved is not None else None
            bar["stalled"] = 0 if (gained or improved) else bar["stalled"] + 1
            bar["round"] += 1
        bar["snapshot"] = now_ids
    elif a.cmd == "raise":
        if any(c["state"] != "PASS" for c in bar["criteria"]) or not bar["criteria"]:
            sys.exit("raise the bar only when every current criterion passes")
        if bar["raises"] and bar["raises"][-1]["round"] == bar["round"]:
            sys.exit("close a round (do the work the last raise asked for, re-measure, `round`) before raising again")
        bar["raises"].append({"at": now(), "round": bar["round"], "note": a.note,
                              "evidence": evidence(a.evidence, "the reviewer's verdict")})
    elif a.cmd == "verify":
        bar["verifications"].append({"at": now(), "round": bar["round"], "verdict": a.verdict,
                                     "evidence": evidence(a.evidence), "rev": bar["rev"]})
    elif a.cmd == "rung":
        bar["rung"] = a.rung
    if a.cmd not in ("status", "show"):
        save(bar)
    if a.cmd == "status":
        state, why = verdict(bar)
        print(f"VERDICT: {state} — {why}")
        sys.exit(0 if state != "CONTINUE" else 3)
    show(bar)


if __name__ == "__main__":
    main()
