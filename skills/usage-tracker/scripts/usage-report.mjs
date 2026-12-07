#!/usr/bin/env node
// Usage report for the usage-tracker skill: what gets pressed, by how many
// people, what is shown and never pressed, and how segments differ.
//
//   node usage-report.mjs --pg "$DATABASE_URL" [--days 14]
//   node usage-report.mjs --sqlite path/to/app.db [--days 14]
//   options: --table usage_events --user-col user_id --staff (include staff)
//            --by role|plan|org_id   --users (one block per user)   --json
//
// Drivers (pg / better-sqlite3) are loaded from the app in the CWD, so run it
// from the app's folder.
import { createRequire } from "node:module";
import path from "node:path";

const argv = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = argv.indexOf(`--${name}`);
  return i < 0 ? dflt : argv[i + 1];
};
const flag = (name) => argv.includes(`--${name}`);

const days = Number(opt("days", 14));
const table = opt("table", "usage_events");
const userCol = opt("user-col", "user_id");
const by = opt("by", null);
const since = Date.now() - days * 86_400_000;
const ident = (s) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw new Error(`bad identifier ${s}`);
  return s;
};

const req = createRequire(path.join(process.cwd(), "package.json"));

async function rows() {
  const full = `SELECT ${ident(userCol)} AS u, org_id, role, plan, staff, device, area, label, kind, COUNT(*) AS n
    FROM ${ident(table)} WHERE at > {P} GROUP BY 1,2,3,4,5,6,7,8,9`;
  const lean = `SELECT ${ident(userCol)} AS u, NULL AS org_id, NULL AS role, NULL AS plan, 0 AS staff, device, area, label, kind, COUNT(*) AS n
    FROM ${ident(table)} WHERE at > {P} GROUP BY 1,6,7,8,9`;
  if (opt("sqlite")) {
    const db = new (req("better-sqlite3"))(opt("sqlite"), { readonly: true });
    const run = (sql) => db.prepare(sql.replace("{P}", "?")).all(since);
    try { return run(full); } catch { return run(lean); } // a table without segments
  }
  const url = opt("pg", process.env.DATABASE_URL);
  if (!url) throw new Error("pass --pg <url> or --sqlite <file>");
  const { Client } = req("pg");
  const c = new Client({ connectionString: url });
  await c.connect();
  const run = async (sql) => (await c.query(sql.replace("{P}", "$1"), [since])).rows;
  try { return await run(full); } catch { return await run(lean); } finally { await c.end(); }
}

const all = (await rows()).map((r) => ({ ...r, n: Number(r.n), staff: !!Number(r.staff) || r.staff === true }));
const data = flag("staff") ? all : all.filter((r) => !r.staff);
const users = new Set(data.map((r) => r.u));
const key = (r) => `${r.area} › ${r.label}`;

function tally(list) {
  const m = new Map();
  for (const r of list) {
    const k = `${r.device}\u0000${key(r)}`;
    const t = m.get(k) ?? { device: r.device, control: key(r), presses: 0, pressers: new Set(), seen: 0, viewers: new Set() };
    if (r.kind === "seen") { t.seen += r.n; t.viewers.add(r.u); }
    else { t.presses += r.n; t.pressers.add(r.u); }
    m.set(k, t);
  }
  return [...m.values()];
}

const out = { days, users: users.size, devices: {}, dead: [], segments: {}, perUser: {} };
const t = tally(data);
for (const device of ["desktop", "mobile"]) {
  const clicks = data.filter((r) => r.device === device && r.kind !== "seen");
  const total = clicks.reduce((s, r) => s + r.n, 0);
  out.devices[device] = {
    presses: total,
    users: new Set(clicks.map((r) => r.u)).size,
    // ranked by HOW MANY PEOPLE press it, then by presses: one power user can't top the list alone
    top: t.filter((x) => x.device === device && x.presses)
      .sort((a, b) => b.pressers.size - a.pressers.size || b.presses - a.presses)
      .slice(0, 30)
      .map((x) => ({ control: x.control, presses: x.presses, pressers: x.pressers.size, seenBy: x.viewers.size })),
  };
}
// shown to people, pressed by nobody: candidates to cut or to move
out.dead = t.filter((x) => x.viewers.size && !x.presses)
  .sort((a, b) => b.viewers.size - a.viewers.size)
  .slice(0, 30)
  .map((x) => ({ device: x.device, control: x.control, seenBy: x.viewers.size, seen: x.seen }));

if (by) {
  const groups = Map.groupBy(data.filter((r) => r.kind !== "seen"), (r) => r[by] ?? "(none)");
  for (const [g, list] of groups)
    out.segments[g] = {
      users: new Set(list.map((r) => r.u)).size,
      top: tally(list).sort((a, b) => b.pressers.size - a.pressers.size || b.presses - a.presses).slice(0, 12)
        .map((x) => `${x.control} (${x.presses}, ${x.pressers.size}p)`),
    };
}
if (flag("users")) {
  for (const [u, list] of Map.groupBy(data.filter((r) => r.kind !== "seen"), (r) => r.u))
    out.perUser[u] = {
      presses: list.reduce((s, r) => s + r.n, 0),
      top: list.sort((a, b) => b.n - a.n).slice(0, 8).map((r) => `${r.device[0]} ${key(r)} (${r.n})`),
    };
}

if (flag("json")) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`${days} days · ${out.users} users${flag("staff") ? " (staff included)" : ""}`);
  for (const [d, v] of Object.entries(out.devices)) {
    console.log(`\n== ${d}: ${v.presses} presses by ${v.users} users`);
    for (const x of v.top)
      console.log(`${String(x.presses).padStart(6)}  ${String(x.pressers).padStart(3)}p  ${x.control}${x.seenBy ? `  (seen by ${x.seenBy})` : ""}`);
  }
  if (out.dead.length) {
    console.log(`\n== shown, never pressed`);
    for (const x of out.dead) console.log(`  ${x.device.padEnd(8)} seen by ${String(x.seenBy).padStart(3)}  ${x.control}`);
  }
  for (const [g, v] of Object.entries(out.segments)) console.log(`\n== ${by}=${g} (${v.users} users)\n  ${v.top.join("\n  ")}`);
  for (const [u, v] of Object.entries(out.perUser)) console.log(`\n== ${u}: ${v.presses}\n  ${v.top.join("\n  ")}`);
}
