/**
 * What people actually press in this app, per user and per device.
 *
 * Every press on a control (button, link, tab, menu item…) is noted with its
 * name and the screen area around it, plus once per page the controls that
 * were *visible* (kind "seen"), so a report can tell "never pressed" from
 * "never shown". Never anything typed, never page text beyond a control's
 * own label. Batches go to POST /api/telemetry; the server stamps WHO pressed
 * (from the session) — the browser never sends an identity.
 *
 * Wire-up: call startTelemetry() once after login (client side only).
 * Name icon-only buttons with aria-label or data-track; name screen regions
 * with data-area="…"; put data-track-ignore on anything private.
 */

type UiEvent = {
  at: number;
  device: "mobile" | "desktop";
  width: number;
  route: string;
  area: string;
  label: string;
  kind: "click" | "seen";
};

const ENDPOINT = "/api/telemetry";
const FLUSH_MS = 15_000;
const SEEN_DELAY_MS = 1_500;
const CONTROL =
  "button, a[href], [role=button], [role=menuitem], [role=tab], [role=option], [role=switch], select, summary, input[type=checkbox], input[type=radio], [data-track]";

let queue: UiEvent[] = [];
const seenRoutes = new Set<string>();

const device = (): UiEvent["device"] => (matchMedia("(pointer: coarse)").matches ? "mobile" : "desktop");

/** The page, ids folded (uuids, numbers, long slugs) so pages group together. */
function route(): string {
  const raw = location.pathname + (location.hash.startsWith("#/") ? location.hash : "");
  return raw
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, "/:id")
    .replace(/\/\d+(?=\/|$)/g, "/:n")
    .replace(/\/[A-Za-z0-9_-]{20,}/g, "/:id")
    .slice(0, 80);
}

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** What a control is called, as a person would read it. Numbers are folded
 *  so "Inbox 3" and "Inbox 12" count as one control. */
function labelOf(el: Element): string {
  const named =
    el.getAttribute("data-track") ||
    el.getAttribute("aria-label") ||
    el.getAttribute("title") ||
    clean(el.textContent).replace(/\d+/g, "#").slice(0, 40);
  if (named) return named;
  const icon = el.querySelector("svg")?.getAttribute("class") ?? "";
  const m = icon.match(/lucide-([a-z0-9-]+)/);
  return m ? `icon:${m[1]}` : el.tagName.toLowerCase();
}

/** The region of the screen: the nearest data-area, else a landmark. */
function areaOf(el: Element): string {
  const marked = el.closest("[data-area]");
  if (marked) return marked.getAttribute("data-area")!;
  if (el.closest("[role=dialog]")) return "dialog";
  if (el.closest("[data-sonner-toast], [role=status]")) return "toast";
  if (el.closest("header")) return "header";
  if (el.closest("nav, aside")) return "nav";
  if (el.closest("footer")) return "footer";
  return "page";
}

const ignored = (el: Element) => !!el.closest("[data-track-ignore]");

function push(label: string, area: string, kind: UiEvent["kind"]) {
  queue.push({ at: Date.now(), device: device(), width: innerWidth, route: route(), area, label, kind });
}

function onPress(target: EventTarget | null) {
  if (!(target instanceof Element) || ignored(target)) return;
  const control = target.closest(CONTROL);
  if (control) push(labelOf(control), areaOf(control), "click");
}

/** Once per route per page load: the controls actually on screen. */
function noteSeen() {
  const r = route();
  if (seenRoutes.has(r)) return;
  seenRoutes.add(r);
  const unique = new Set<string>();
  for (const el of Array.from(document.querySelectorAll(CONTROL))) {
    if (ignored(el) || !(el as HTMLElement).offsetParent) continue; // hidden
    const key = `${areaOf(el)}\u0000${labelOf(el)}`;
    if (unique.has(key) || unique.size >= 150) continue;
    unique.add(key);
    const [area, label] = key.split("\u0000");
    push(label, area, "seen");
  }
}

function flush() {
  if (!queue.length) return;
  const events = queue;
  queue = [];
  void fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ events }),
    keepalive: true, // the last batch still leaves when the tab closes
    credentials: "same-origin",
  }).catch(() => {}); // a tally, not a ledger: lost batches are fine
}

let started = false;
export function startTelemetry() {
  if (started || typeof window === "undefined") return;
  started = true;
  document.addEventListener("pointerdown", (e) => onPress(e.target), { capture: true, passive: true });
  // keyboard activation counts too (Enter/Space on a focused control)
  document.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && onPress(e.target), { capture: true });
  let seenTimer: ReturnType<typeof setTimeout> | undefined;
  const scheduleSeen = () => {
    clearTimeout(seenTimer);
    seenTimer = setTimeout(noteSeen, SEEN_DELAY_MS);
  };
  // SPA navigations: patch pushState/replaceState, listen to popstate/hashchange
  for (const m of ["pushState", "replaceState"] as const) {
    const orig = history[m].bind(history);
    history[m] = ((...a: Parameters<History["pushState"]>) => {
      orig(...a);
      scheduleSeen();
    }) as History[typeof m];
  }
  addEventListener("popstate", scheduleSeen);
  addEventListener("hashchange", scheduleSeen);
  scheduleSeen();
  setInterval(flush, FLUSH_MS);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  addEventListener("pagehide", flush);
}
