#!/usr/bin/env python3
"""Deterministic git stats for a repo recap. Read-only: never fetches, checks out or writes in the repo.

usage: repo_stats.py <repo> [--ref origin/main] [--alias "Alice=ali,alice@" --alias "Bots=claude,build agent"] [--exclude Bots]
                     [--code-ext ts,tsx,js,css,sql] [--blame] [--tz Europe/Paris  (IANA zone)]
Prints JSON on stdout. Identities are grouped by --alias (case-insensitive substring of name or email);
unmatched identities keep their author name. Hours/weekdays use the commit's own recorded offset
(what the author's clock said), unless --tz forces a zone.
"""
import argparse, collections, datetime, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

p = argparse.ArgumentParser()
p.add_argument("repo"); p.add_argument("--ref", default=None)
p.add_argument("--alias", action="append", default=[])
p.add_argument("--code-ext", default="ts,tsx,js,jsx,mjs,css,scss,sql,py,go,rs,sh")
p.add_argument("--blame", action="store_true", help="lines alive per person (slow on big repos)")
p.add_argument("--tz", default=None)
p.add_argument("--inherited", default=None, help="hash of a copy/import commit: its alive lines are counted apart")
p.add_argument("--exclude", action="append", default=[], help="alias name to drop entirely (bots): no tab, not in totals")
a = p.parse_args()

def git(*args):
    return subprocess.run(["git", "-C", a.repo, *args], capture_output=True, text=True, check=True).stdout

ref = a.ref or ("origin/main" if git("branch", "-r").find("origin/main") >= 0 else "HEAD")
aliases = []
for s in a.alias:
    name, _, keys = s.partition("=")
    aliases.append((name.strip(), [k.strip().lower() for k in keys.split(",") if k.strip()]))

def who(name, email):
    hay = f"{name} {email}".lower()
    for n, keys in aliases:
        if any(k in hay for k in keys):
            return n
    return name

tz = None
if a.tz:
    from zoneinfo import ZoneInfo
    tz = ZoneInfo(a.tz)

code_ext = tuple("." + e for e in a.code_ext.split(","))
SEP = "\x1e"
raw = git("log", ref, "--numstat", f"--format={SEP}%H|%P|%an|%ae|%aI|%(trailers:key=Co-authored-by,valueonly,separator=;)|%s")
commits = []
for block in raw.split(SEP)[1:]:
    head, *rest = block.strip("\n").split("\n")
    h, parents, an, ae, date, coauth, subj = head.split("|", 6)
    paths = []
    adds = dels = cadds = cdels = 0; files = 0
    for line in rest:
        m = re.match(r"(\d+|-)\t(\d+|-)\t(.+)", line)
        if not m: continue
        ad = int(m[1]) if m[1] != "-" else 0; de = int(m[2]) if m[2] != "-" else 0
        files += 1; adds += ad; dels += de; paths.append(m[3])
        if m[3].rstrip("}").endswith(code_ext): cadds += ad; cdels += de
    d = datetime.datetime.fromisoformat(date)
    if tz: d = d.astimezone(tz)
    commits.append(dict(h=h[:7], merge=len(parents.split()) > 1, who=who(an, ae), d=d, s=subj,
                        adds=adds, dels=dels, cadds=cadds, cdels=cdels, files=files, paths=paths,
                        ai=bool(re.search(r"claude|codex|openai|gpt|gemini|copilot", coauth, re.I)),
                        bookkeeping=bool(paths) and all(re.search(r"(^|/)(STATUS|LOG)\.md$", x) for x in paths)))
excluded = set(a.exclude)
commits = [c for c in commits if c["who"] not in excluded]
commits.reverse()
if not commits: sys.exit("no commits")

per = collections.defaultdict(lambda: dict(commits=0, non_merge=0, adds=0, dels=0, code_adds=0, code_dels=0,
                                           days=set(), first=None, last=None, night=0, ai_cosigned=0, bookkeeping_only=0))
weeks = collections.Counter(); hours = collections.Counter(); wdays = collections.Counter(); days = collections.Counter()
by = collections.defaultdict(collections.Counter)  # (dimension, person) -> Counter, all commits
for c in commits:
    x = per[c["who"]]; x["commits"] += 1; day = c["d"].date().isoformat(); x["days"].add(day)
    x["first"] = x["first"] or c["d"].isoformat(); x["last"] = c["d"].isoformat()
    hours[c["d"].hour] += 1; wdays[c["d"].strftime("%a")] += 1; days[day] += 1
    by[("day", c["who"])][day] += 1; by[("hour", c["who"])][c["d"].hour] += 1; by[("wday", c["who"])][c["d"].isoweekday()] += 1
    if c["d"].hour < 6: x["night"] += 1
    if not c["merge"]:
        x["non_merge"] += 1; x["ai_cosigned"] += c["ai"]; x["bookkeeping_only"] += c["bookkeeping"]; weeks[(c["d"].strftime("%G-W%V"), c["who"])] += 1
        for k, ck in (("adds", "adds"), ("dels", "dels"), ("code_adds", "cadds"), ("code_dels", "cdels")):
            x[k] += c[ck]

nm = [c for c in commits if not c["merge"]]
def brief(c): return dict(hash=c["h"], who=c["who"], date=c["d"].strftime("%Y-%m-%d %H:%M"), subject=c["s"],
                          adds=c["adds"], dels=c["dels"], code_adds=c["cadds"], files=c["files"])
# longest streak of consecutive active days, per person
def streak(ds):
    ds = sorted(datetime.date.fromisoformat(d) for d in ds); best = cur = 1
    for i in range(1, len(ds)):
        cur = cur + 1 if (ds[i] - ds[i-1]).days == 1 else 1; best = max(best, cur)
    return best if ds else 0
# fastest gap between two commits by the same person / longest silence of the whole repo
gaps = [(commits[i]["d"] - commits[i-1]["d"], commits[i-1], commits[i]) for i in range(1, len(commits))]
longest = max(gaps, key=lambda g: g[0]) if gaps else None
words = collections.Counter(w for c in nm for w in re.findall(r"[a-zà-ÿ0-9]{4,}", c["s"].lower()))
# stop-words and fix patterns cover English and French commit messages
STOP = set("dans pour avec plus sans sont fait faire leur leurs elle elles cette quand tout tous toute toutes "
           "from with that this into also merge pull request when the and lors entre depuis comme status".split())
kw = {k: sum(1 for c in nm if re.search(rx, c["s"], re.I)) for k, rx in
      dict(fix=r"\bfix|corrig|répar|repar", revert=r"\brevert", wip=r"\bwip\b", hotfix=r"hotfix",
           test=r"\btests?\b", refacto=r"refacto|refactor", status_log=r"STATUS|LOG").items()}

out = dict(
    repo=os.path.abspath(a.repo), ref=ref, range=[commits[0]["d"].isoformat(), commits[-1]["d"].isoformat()],
    span_days=(commits[-1]["d"].date() - commits[0]["d"].date()).days + 1,
    commits=len(commits), merges=len(commits) - len(nm), active_days=len(days),
    tracked_files=len(git("ls-tree", "-r", ref, "--name-only").splitlines()),
    people={k: dict(v, days=len(v["days"]), longest_streak=streak(v["days"])) for k, v in per.items()},
    weekly_non_merge={f"{w}|{n}": c for (w, n), c in sorted(weeks.items())},
    hours={h: hours.get(h, 0) for h in range(24)},
    weekdays=dict(wdays), busiest_days=days.most_common(5),
    # per person, all commits incl. merges: day -> n, hour 0-23 -> n, ISO weekday 1-7 -> n
    daily_by_person={n: dict(sorted(by[("day", n)].items())) for n in per},
    hours_by_person={n: [by[("hour", n)][h] for h in range(24)] for n in per},
    weekdays_by_person={n: [by[("wday", n)][d] for d in range(1, 8)] for n in per},
    biggest_code_commits=[brief(c) for c in sorted(nm, key=lambda c: -c["cadds"])[:5]],
    biggest_deletions=[brief(c) for c in sorted(nm, key=lambda c: -c["dels"])[:3]],
    first_commit=brief(commits[0]), last_commit=brief(commits[-1]),
    latest_night=[brief(c) for c in sorted((c for c in commits if 2 <= c["d"].hour < 6),
                                            key=lambda c: -(c["d"].hour * 60 + c["d"].minute))[:5]],
    longest_silence=dict(hours=round(longest[0].total_seconds() / 3600, 1), after=brief(longest[1]),
                         before=brief(longest[2])) if longest else None,
    keyword_counts=kw, top_words=[w for w in words.most_common(40) if w[0] not in STOP][:15],
    longest_subject=brief(max(nm, key=lambda c: len(c["s"]))),
    shortest_subjects=[brief(c) for c in sorted(nm, key=lambda c: len(c["s"]))[:5]],
)

out["prs_merged"] = sum(1 for c in commits if c["merge"] and c["s"].startswith("Merge pull request"))
out["inherited_commit"] = next((brief(c) for c in commits if a.inherited and c["h"].startswith(a.inherited[:7])), None)

# ---------- per person: records, habits, areas, words ----------
def late_key(c):  # the "day" ends at 5 am: 04:36 is later than 23:50
    h = c["d"].hour + (24 if c["d"].hour < 5 else 0); return h * 60 + c["d"].minute
def area(path):
    parts = re.sub(r"\{.*?=> (.*?)\}", r"\1", path).split("/")
    return "/".join(parts[:2]) if len(parts) > 2 else (parts[0] if len(parts) > 1 else "(root)")
WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
out["per_person"] = {}
for n in per:
    mine = [c for c in commits if c["who"] == n]; nmm = [c for c in mine if not c["merge"]]
    areas = collections.Counter()
    for c in nmm:
        for pth in c["paths"]:
            if pth.rstrip("}").endswith(code_ext): areas[area(pth)] += 1
    wc = collections.Counter(w for c in nmm for w in re.findall(r"[a-zà-ÿ0-9]{4,}", c["s"].lower()) if w not in STOP)
    dcount = collections.Counter(c["d"].date().isoformat() for c in mine)
    sizes = sorted(c["cadds"] + c["cdels"] for c in nmm)
    hrs = by[("hour", n)]; wds = by[("wday", n)]
    out["per_person"][n] = dict(
        latest=brief(max(mine, key=late_key)), earliest=brief(min(mine, key=lambda c: late_key(c) if c["d"].hour >= 5 else 10**9)),
        first=brief(mine[0]), last=brief(mine[-1]),
        busiest_day=dcount.most_common(1)[0], biggest_code_commit=brief(max(nmm, key=lambda c: -1 if a.inherited and c["h"].startswith(a.inherited[:7]) else c["cadds"])) if nmm else None,
        fav_hour=hrs.most_common(1)[0][0], fav_weekday=WD[wds.most_common(1)[0][0] - 1],
        merges_done=sum(c["merge"] for c in mine), median_code_churn=sizes[len(sizes) // 2] if sizes else 0,
        avg_subject_len=round(sum(len(c["s"]) for c in nmm) / max(1, len(nmm))),
        weekend_share=round(sum(c["d"].isoweekday() > 5 for c in mine) / len(mine), 3),
        top_areas=areas.most_common(8), top_words=wc.most_common(12),
        longest_subject=brief(max(nmm, key=lambda c: len(c["s"]))) if nmm else None,
    )

if a.blame:
    files = [f for f in git("ls-tree", "-r", ref, "--name-only").splitlines() if f.endswith(code_ext)]
    def bl(f):
        cnt = collections.Counter(); name = mail = ""; sha = ""
        try: txt = git("blame", "--line-porcelain", "-w", ref, "--", f)
        except subprocess.CalledProcessError: return cnt
        for line in txt.splitlines():
            if re.match(r"[0-9a-f]{40} ", line): sha = line[:40]
            elif line.startswith("author "): name = line[7:]
            elif line.startswith("author-mail "): mail = line[12:]
            elif line.startswith("\t"):
                cnt["(inherited)" if a.inherited and sha.startswith(a.inherited) else who(name, mail)] += 1
        return cnt
    tot = collections.Counter()
    with ThreadPoolExecutor(8) as ex:
        for c in ex.map(bl, files): tot.update(c)
    out["alive_code_lines"] = {n: v for n, v in tot.items() if n not in excluded}

print(json.dumps(out, ensure_ascii=False, indent=1, default=str))
