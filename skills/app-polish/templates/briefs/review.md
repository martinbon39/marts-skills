Independent read-only code reviewer: do NOT edit, commit, run e2e or start servers. Repo <REPO>. Review `git diff <BASE> HEAD -- <PATHS>` (agents refactored into modules and added <FEATURES>). Find REAL defects only, each with a concrete failure scenario and confidence:
1. Behaviour changes hidden in "pure moves": lost routes/handlers, hook/registration order, auth or rate-limit semantics, env read at import vs call time, removed exports still imported (grep scripts/evals/tests too). For UI reducers: compare event kind by event kind with `git show <BASE>:<old file>`; stale closures, refs↔state, effect deps loops.
2. Security: auth gates, admin endpoints, identity from the session never from the body, constant-time secret compare, client-IP trust only behind the local proxy, sandbox guards, telemetry capturing typed text / user content / prompts.
3. Migrations: new ones appended at the end of the list only; compare with `git show <BASE>:<db file>`.
4. Telemetry: never blocks the request path or the agent loop; bounded buffers; NUL/surrogates in jsonb; error floods in the browser; erasure vs flush race; double baselines with budget code.
5. Limiters: overflow policy (refusing everyone above N keys = global lockout).
6. Duplicated abstractions, defensive-fallback creep, leftover dead code, language residue.
You may run the typecheck and unit tests. Output: ranked findings (file:line, defect, scenario, confidence), then "checked and fine".
