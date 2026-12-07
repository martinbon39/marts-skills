---
name: usage-tracker
description: Add a first-party, user-aware click tracker to a web app (SaaS) — every press on a control plus the controls shown per page, stamped server-side with user/org/role/plan, stored in the app's own DB — and read it back with a report (what gets pressed and by how many people, what is shown and never pressed, per segment, per user). Use when asked to track what users actually do or click, to add usage analytics to a project, to find unused features or buttons, or to get insights on how a SaaS is used before a redesign.
---

# usage-tracker

This skill installs a first-party click tracker (table `usage_events`) and a report. It answers "what do people actually press, and what do they never press", per device, per user, per segment. It is NOT product analytics (no funnels, no revenue, no session replay) and it never sees what people type.

## Rules that don't bend

- **Identity comes from the server session, never from the browser.** The client posts anonymous events; the endpoint looks up the logged-in user and stamps `user_id` (internal id, not the email), `org_id`, `role`, `plan`, `staff`. Not logged in → 401, nothing stored. Public marketing pages are out of scope.
- **Never typed text.** No input values, no free page text: only a control's own label (`data-track` > `aria-label` > `title` > its text, digits folded to `#`). Anything private gets `data-track-ignore`.
- **Staff and impersonation are flagged** (`staff = true`): the team clicking around its own app would otherwise drown the customers. Reports exclude them by default.
- **Telemetry never hurts the request path:** batched every 15 s with `keepalive`, failures swallowed, one multi-row insert, no awaits in user-facing handlers.
- **Own DB, own domain.** No third-party script. That keeps it first-party (and lets the ad-blockers leave it alone).

## 1. Read the app before writing anything

Find: the framework (Next App/Pages, Vite SPA, Remix…), the auth/session helper and what it exposes (user id, org/workspace, role, plan, an impersonation or admin flag), the DB and how migrations are done (Prisma, Drizzle, raw SQL, SQLite), whether the app is multi-tenant. Map those to the `Actor` type in `templates/ingest.ts`; leave fields null when the app has no such notion — don't invent them.

## 2. Install (three pieces, copied and adapted from `templates/`)

1. **Table**: `templates/schema.sql` → the app's migration system (Prisma model, Drizzle table, or a SQL migration). Add the retention purge (180 days) to an existing cron/job if the app has one; otherwise purge opportunistically on insert.
2. **Endpoint** `POST /api/telemetry`: `templates/ingest.ts` (`sanitizeBatch` + the adapter for the framework), using the app's session helper to build the `Actor`. Exclude the route from CSRF only if the app's CSRF scheme would block a same-origin JSON POST — otherwise leave it alone.
3. **Client**: `templates/tracker.ts` → `lib/telemetry.ts`; call `startTelemetry()` once, client side, inside the authenticated layout (Next: a `"use client"` component with `useEffect` in the app layout).

Then mark the screen:
- `data-area="…"` on the main regions (sidebar, editor, settings, billing, onboarding…): it is what makes the report readable.
- `aria-label` (or `data-track`) on every icon-only button — the fallback `icon:<lucide-name>` works but reads poorly.
- `data-track="Stable name"` where the visible text is dynamic (project names, counts, user names): otherwise every value counts as a separate control. **The label must never carry personal data** (a customer's name, an email).

## 3. Verify — maker ≠ checker

- Typecheck/build the app.
- In the running app (dev server with a memory limit, or a preview), log in, press a few controls, wait 15 s or switch tabs, then query the table: rows exist, `user_id`/`org_id` match the logged-in account, `kind='seen'` rows exist for the page, no typed text anywhere (type into a field, confirm nothing of it lands).
- POST without a session → 401. POST with a forged `user_id` in the body → ignored (the stored id is the session's).
- Run the report (below) and paste its head.

## 4. Privacy

Tying clicks to an account is personal data: say so in the privacy policy ("we record which features of the app you use, to improve it; kept 180 days"), keep it first-party, and don't use it for anything but product decisions. For a customer-facing SaaS, propose an opt-out in the account settings (a `telemetry_opt_out` flag the endpoint checks). Internal tools used only by your own team need nothing more than a line to the team. Flag this to the user rather than deciding the legal wording yourself.

## 5. Reading it — the report

From the app's folder (it loads `pg` or `better-sqlite3` from there):

```bash
node ~/.claude/skills/usage-tracker/scripts/usage-report.mjs --pg "$DATABASE_URL" --days 14
node ~/.claude/skills/usage-tracker/scripts/usage-report.mjs --sqlite data/app.db --by plan --users
# a differently named table or user column: --table my_events --user-col user
```

`--by role|plan|org_id` compares segments, `--users` gives one block per person, `--staff` includes the team, `--json` for further processing.

How to turn it into insights (not a dump):
- **Rank by pressers, not presses.** A control 3 people of 40 press 500 times is a power-user feature, not a core one. The report sorts by distinct users first for that reason.
- **"Shown, never pressed"** (seen by many, pressed by nobody) = candidates to remove, hide behind a menu, or rename — a wrong label looks exactly like a useless feature, so look at the control before recommending a cut.
- **Mobile vs desktop separately**: the same feature can be core on one and dead on the other.
- **Wait for data**: below ~1 week or ~5 active users, report tendencies, not verdicts.
- Bad labels in the report (concatenated text, counts, names) are tracking bugs: fix them with `data-track` in the app, mention it.
- Deliver the reading as a short HTML page when it's for the team; in chat when it's for the user alone.
