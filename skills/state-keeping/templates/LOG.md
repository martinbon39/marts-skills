# LOG — <project>

Append-only. Newest at the top. One entry per unit of work (a PR, a campaign phase, a loop run, a decision).
Never edit or delete past entries; if one was wrong, add a new entry that says so.

Entry format (keep it to 3–8 lines):

```
## YYYY-MM-DD · <who> · <feat|fix|decision|loop-run|verify|revert> · <one-line title>
- What: <what changed / what was decided>
- Why: <the reason, in one line>
- Verified: <RAN/PASSED/CORRECT summary, or "not verified — why">
- Result: <kept | discarded | partial> · <link: PR #, commit, evidence path>
```

---
