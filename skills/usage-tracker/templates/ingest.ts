/**
 * Server side of the usage tracker: validate a batch from the browser and
 * stamp it with WHO sent it, from the authenticated session only.
 *
 * Framework-neutral: `sanitizeBatch(body)` returns clean rows; the adapter
 * for your framework (see the bottom) resolves the actor and inserts.
 */

export type Actor = {
  userId: string; // stable internal id — not an email
  orgId?: string | null; // workspace / team / tenant, when the app has them
  role?: string | null; // owner, admin, member… as the app names them
  plan?: string | null; // free, pro… — lets reports segment by plan
  staff?: boolean; // the app's own team, or an impersonated session: kept, flagged, excluded from customer stats
};

export type UsageRow = {
  at: number;
  device: string;
  width: number;
  route: string;
  area: string;
  label: string;
  kind: string;
};

const MAX_BATCH = 200;
const DAY = 86_400_000;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export function sanitizeBatch(body: unknown, now = Date.now()): UsageRow[] {
  const raw = (body as { events?: unknown })?.events;
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_BATCH).flatMap((r) => {
    if (!r || typeof r !== "object") return [];
    const e = r as Record<string, unknown>;
    const label = text(e.label, 80);
    if (!label) return [];
    const at = Number(e.at);
    const kind = e.kind === "seen" ? "seen" : "click";
    return [
      {
        at: Number.isFinite(at) && Math.abs(at - now) < DAY ? at : now, // a browser clock far off is not trusted
        device: e.device === "mobile" ? "mobile" : "desktop",
        width: Math.max(0, Math.min(10_000, Number(e.width) || 0)),
        route: text(e.route, 80),
        area: text(e.area, 60),
        label,
        kind,
      },
    ];
  });
}

/* ---------------------------------------------------------------------------
 * Adapters — keep the one matching the app, delete the others.
 *
 * Next.js App Router — app/api/telemetry/route.ts
 *
 *   export async function POST(req: Request) {
 *     const actor = await currentActor();            // the app's own session helper
 *     if (!actor) return new Response(null, { status: 401 });
 *     const rows = sanitizeBatch(await req.json().catch(() => null));
 *     if (rows.length) await insertUsage(actor, rows);
 *     return Response.json({ stored: rows.length });
 *   }
 *
 * Fastify / Express
 *
 *   app.post("/api/telemetry", async (req, reply) => {
 *     const actor = actorFrom(req);                  // from req.user / req.session
 *     if (!actor) return reply.code(401).send();
 *     const rows = sanitizeBatch(req.body);
 *     if (rows.length) await insertUsage(actor, rows);
 *     return { stored: rows.length };
 *   });
 *
 * insertUsage: ONE multi-row INSERT (or a transaction) into usage_events with
 * actor.userId / orgId / role / plan / staff on every row. Fire-and-forget is
 * fine: never let telemetry slow or fail a user request.
 * ------------------------------------------------------------------------- */
