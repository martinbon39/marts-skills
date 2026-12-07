# FEATURE MAP — <repo>

> What the product does and where each thing lives. Used to turn a vague report ("screenshot + ???") into a feature,
> its code and a command that reproduces it. Kept current: a diff that adds, removes or moves a feature updates its row
> in the same commit. Last checked: YYYY-MM-DD.

| Feature | Surface (route · screen · command · unit) | Key elements (what you'd see, ids, modules) | How to reach it (local, no prod) | Covered by |
|---|---|---|---|---|
| <name> | `GET /x` · screen "…" · `cli foo` | text "…", `#id`, `src/x.ts` | `verify.sh probe x` / steps | `test/x.test.ts` |

## Reading a vague report
1. Match what's visible (text, layout, error string) against "Key elements" → the row.
2. Reproduce with the row's "How to reach" (prefer `verify.sh probe <feature>`), keep the evidence in `.verify/`.
3. Not in the map → the map is stale: add the row with the fix.
