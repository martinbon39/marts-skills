#!/usr/bin/env python3
"""Render the recap dashboard (Global tab + one tab per person) from repo_stats.py output.

usage: render_recap.py stats.json extras.json out.html
extras.json (all optional): {"title", "tz_label", "footer", "inherited_label",
  "milestones": [["YYYY-MM-DD", "short label"]], "factcheck": [["ko|mid|ok", "one sentence"]],
  "quotes": [["verbatim subject", "hash"]], "records": [["big value", "caption"]],
  "people": {"Name": {"note": "one line", "quotes": [["verbatim subject", "hash"]]}}}
"""
import json, os, sys

stats_p, extras_p, out_p = sys.argv[1:4]
stats = json.load(open(stats_p)); stats.pop("repo", None)  # page is shared: no local paths
extras = json.load(open(extras_p)) if os.path.exists(extras_p) else {}
tpl = open(os.path.join(os.path.dirname(__file__), "..", "assets", "template.html")).read()
data = json.dumps({"stats": stats, "extras": extras}, ensure_ascii=False).replace("</", "<\\/")
html = tpl.replace("__TITLE__", (extras.get("title") or "Recap") + " · recap").replace("__DATA__", data)
open(out_p, "w").write(html)
print(out_p, f"{len(html)//1024} KB")
