// Storey demo data layer. One source of truth for the showroom (index.html) and the developer dashboard (/app).
// Everything here is SAMPLE data for demonstrations. Live data (this browser only, until Phase 2 adds a backend)
// is kept in localStorage under "storey.*" and is always labelled "Live (this browser)".
// Phase 2 swaps the store functions below for Supabase calls with the same shapes.

export const DEMO = true;
const LS = (k, d) => { try { return JSON.parse(localStorage.getItem("storey." + k)) ?? d; } catch { return d; } };
const SAVE = (k, v) => { try { localStorage.setItem("storey." + k, JSON.stringify(v)); } catch {} };

/* ---------- tenants and projects ---------- */
export const DEVELOPERS = [{ id: "dev-demo", name: "Storey demo developer" }];
export const PROJECTS = [
  { id: "twin-towers", developerId: "dev-demo", name: "Twin towers", place: "Kalyani Nagar, Pune", kind: "Apartments", concept: "concept-01" },
  { id: "villa-enclave", developerId: "dev-demo", name: "The villa enclave", place: "Hinjewadi, Pune", kind: "Villas", concept: "concept-02" },
  { id: "park-plots", developerId: "dev-demo", name: "Plots around a park", place: "Wagholi, Pune", kind: "Plots", concept: "concept-03" },
  { id: "workspace", developerId: "dev-demo", name: "The workspace", place: "Kharadi, Pune", kind: "Workspace", concept: "concept-04" },
  { id: "township", developerId: "dev-demo", name: "A riverside township", place: "Mahalunge, Pune", kind: "Township", concept: "concept-05" },
];

/* ---------- towers, floors, units (Twin towers) ---------- */
export const TOWERS = ["A", "B"];
export const FLOORS = 23;
// Four homes around the central core. Position = where the unit sits on the floor plan.
export const UNIT_TYPES = {
  // Concept 01 has one 4-bedroom home per floor; area is the sum of its rooms in the model (hotspots.json)
  "01": { pos: "FULL", config: "4 BHK", carpet: 3490, extras: "Deck, multipurpose room, private lift lobby",
    rooms: ["living", "dining", "kitchen", "master", "bed2", "bed3", "bed4", "multi", "deck", "lobby"] },
};
// Unit outlines on the roof-off image (projected from the Blender camera, normalised 0..1)
export const UNIT_POLYS = {
  FULL: [[0.4533, 0.9338], [0.8099, 0.5201], [0.5368, 0.1377], [0.2091, 0.4148]],
};
export const STATUSES = ["available", "reserved", "on-hold", "sold", "unavailable"];
export const STATUS_LABEL = { available: "Available", reserved: "Reserved", "on-hold": "On hold", sold: "Sold", unavailable: "Unavailable" };
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
const unitNo = (tower, floor, u) => `${tower}-${floor}${u}`;
function seedStatus(tower, floor, u) {
  const r = hash(unitNo(tower, floor, u));
  if (floor > 20) return r < 0.8 ? "sold" : "reserved";
  return r < 0.52 ? "available" : r < 0.7 ? "reserved" : r < 0.75 ? "on-hold" : "sold";
}
export function units(project = "twin-towers") {
  if (project !== "twin-towers") return [];
  const edits = LS("inventory", {});
  const out = [];
  for (const t of TOWERS) for (let f = 1; f <= FLOORS; f++) for (const [u, ty] of Object.entries(UNIT_TYPES)) {
    const id = unitNo(t, f, u);
    out.push({ id, tower: t, floor: f, unit: u, ...ty, status: edits[id]?.status || seedStatus(t, f, u), edited: !!edits[id], updatedAt: edits[id]?.at });
  }
  return out;
}
export const unitById = (id) => units().find((u) => u.id === id);
export function floorUnits(tower, floor) { return units().filter((u) => u.tower === tower && u.floor === floor); }
// One status per floor for the tower view: available if any home is available, else reserved, else sold
export function floorStatus(tower, floor) {
  const s = floorUnits(tower, floor).map((u) => u.status);
  return s.includes("available") ? "available" : s.some((x) => x === "reserved" || x === "on-hold") ? "booked" : "sold";
}
export function setUnitStatus(id, status) {
  const e = LS("inventory", {}); e[id] = { status, at: new Date().toISOString() }; SAVE("inventory", e);
  track("inventory_updated", { project: "twin-towers", unit: id, status });
}
export function resetDemo() { ["inventory", "events", "leads", "leadEdits", "session"].forEach((k) => localStorage.removeItem("storey." + k)); }

/* ---------- event tracking (first-party) ---------- */
export const EVENT_LABEL = {
  project_viewed: "Opened the project", tower_selected: "Selected a tower", floor_explored: "Explored a floor", unit_viewed: "Viewed a unit",
  configuration_selected: "Selected a configuration", floorplan_opened: "Opened the floor plan", room_360_opened: "Looked around a room in 360°",
  pricing_requested: "Requested pricing", comparison_started: "Compared options", enquiry_submitted: "Submitted an enquiry",
  callback_requested: "Requested a callback", site_visit_requested: "Requested a site visit", home_saved: "Saved a home to the shortlist", whatsapp_opened: "Opened WhatsApp", inventory_updated: "Inventory updated",
};
function session() {
  let s = LS("session", null);
  if (!s || Date.now() - s.last > 30 * 60 * 1000) s = { id: "s" + Date.now().toString(36), started: Date.now(), source: sourceFromUrl(), device: matchMedia("(max-width: 760px)").matches ? "Mobile" : "Desktop" };
  s.last = Date.now(); SAVE("session", s); return s;
}
function sourceFromUrl() {
  const p = new URLSearchParams(location.search), u = (p.get("utm_source") || "").toLowerCase();
  if (u.includes("google")) return "Google Ads"; if (u.includes("meta") || u.includes("facebook")) return "Meta Ads"; if (u.includes("insta")) return "Instagram";
  if (u.includes("whatsapp")) return "WhatsApp"; return document.referrer ? "Referral" : "Direct";
}
/* ---------- sending activity to the Storey server (/api functions + Redis on Vercel) ----------
   An anonymous visitor ID in this browser; no name or phone until the buyer enquires and agrees. */
const LIVE = typeof location !== "undefined" && /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export function visitorId() {
  let v = LS("vid", "");
  if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).toLowerCase(); SAVE("vid", v); }
  return v;
}
let queue = [], flushT = null;
function flush(beacon = false) {
  clearTimeout(flushT); flushT = null;
  if (!LIVE || !queue.length) return;
  const s = session(), body = JSON.stringify({ vid: visitorId(), source: s.source, device: s.device, events: queue.splice(0, 60) });
  try {
    if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {}
}
if (typeof addEventListener !== "undefined") addEventListener("pagehide", () => flush(true));
export function track(type, ctx = {}) {
  const s = session();
  const ev = { id: "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type, ts: new Date().toISOString(), session: s.id, source: s.source, device: s.device, ...ctx };
  const all = LS("events", []); all.push(ev); SAVE("events", all.slice(-2000));
  if (type !== "inventory_updated") { queue.push(ev); if (!flushT) flushT = setTimeout(flush, 4000); }
  // Vercel Analytics custom events for the moments that matter (no personal data)
  const VA = { project_viewed: "Demo opened", room_360_opened: "360 room opened", floor_explored: "Floor explored", enquiry_submitted: "Enquiry sent",
    site_visit_requested: "Site visit requested", callback_requested: "Callback requested", pricing_requested: "Price requested", home_saved: "Home saved", whatsapp_opened: "WhatsApp opened" };
  // Inside a client's page, tell the host which moment happened (never names or numbers) so their own analytics and ad pixel can count it
  if (typeof window !== "undefined" && window.parent !== window && type !== "inventory_updated")
    try { window.parent.postMessage({ source: "storey", event: type, data: { project: ctx.project || "", tower: ctx.tower || "", floor: ctx.floor || "", room: ctx.room || "" } }, "*"); } catch {}
  // Google Analytics, only when js/analytics.js has loaded it (no names or numbers)
  if (typeof window !== "undefined" && window.gtag && type !== "inventory_updated") {
    const data = { project: ctx.project || "" };
    if (ctx.floor) data.floor = ctx.floor;
    if (ctx.unit) data.unit = ctx.unit;
    try { window.gtag("event", type, data); } catch {}
  }
  if (VA[type] && typeof window !== "undefined" && window.va) try { window.va("event", { name: VA[type], data: { project: ctx.project || "" } }); } catch {}
  return ev;
}
export const liveEvents = () => LS("events", []);

/* ---------- leads ---------- */
export const TEAM = ["Priya Nair", "Rohit Kale", "Sameer Patil", "Anjali Mehta"];
export const LEAD_STATUSES = ["New", "Not contacted", "Contacted", "Follow-up required", "Qualified", "Site visit scheduled", "Negotiation", "Converted", "Lost"];
export const SOURCES = ["Google Ads", "Meta Ads", "Instagram", "Organic", "Direct", "WhatsApp", "Referral"];
const FIRST = ["Neha", "Aditya", "Pooja", "Rahul", "Sneha", "Vikram", "Ananya", "Karan", "Meera", "Arjun", "Ishita", "Nikhil", "Riya", "Siddharth", "Tanvi", "Omkar", "Aditi", "Varun", "Shruti", "Harsh"];
const LAST = ["Sharma", "Kulkarni", "Deshpande", "Joshi", "Patil", "Iyer", "Shah", "Gokhale", "Bhosale", "Menon", "Rao", "Kapoor"];
const DAY = 86400000;
let _sample;
function sampleLeads() {
  if (_sample) return _sample;
  const now = Date.now(), list = [];
  for (let i = 0; i < 48; i++) {
    const r = (k) => hash("lead" + i + k);
    const tower = r("t") < 0.6 ? "A" : "B", floor = 3 + Math.floor(r("f") * 18), u = "01";
    const ty = UNIT_TYPES[u], created = now - Math.floor(r("d") * 30 * DAY) - Math.floor(r("h") * DAY);
    const name = i === 0 ? "Neha Sharma" : `${FIRST[(i * 7) % FIRST.length]} ${LAST[(i * 5) % LAST.length]}`;
    const status = i === 0 ? "Follow-up required" : LEAD_STATUSES[Math.floor(r("s") ** 1.4 * LEAD_STATUSES.length)];
    const source = SOURCES[Math.floor(r("src") ** 1.2 * SOURCES.length)];
    const unit = `${tower}-${floor}${u}`, steps = [];
    let t = created - (20 + Math.floor(r("len") * 40)) * 60000;
    const push = (type, extra = {}) => { steps.push({ type, ts: new Date(t).toISOString(), project: "twin-towers", tower, floor, unit, ...extra }); t += (1 + Math.floor(r(type) * 5)) * 60000; };
    push("project_viewed"); push("tower_selected"); push("floor_explored"); push("floorplan_opened"); push("unit_viewed");
    if (r("360") < 0.7) push("room_360_opened", { room: ["living", "master", "dining"][Math.floor(r("rm") * 3)] });
    if (r("cmp") < 0.35) push("comparison_started");
    if (r("pr") < 0.55) push("pricing_requested");
    const visits = 1 + Math.floor(r("v") ** 2 * 4);
    const kind = r("k") < 0.5 ? "callback_requested" : r("k") < 0.8 ? "enquiry_submitted" : "site_visit_requested";
    t = created; push(kind);
    list.push({ id: "L" + (1001 + i), sample: true, name, phone: "+91 98" + String(Math.floor(r("p") * 1e8)).padStart(8, "0"), email: "",
      project: "twin-towers", tower, floor, unit, config: ty.config, source, assignedTo: TEAM[Math.floor(r("a") * TEAM.length)], status,
      createdAt: new Date(created).toISOString(), visits, events: steps, notes: [], request: kind });
  }
  // the brief's example buyer, with her exact journey
  Object.assign(list[0], { tower: "A", floor: 12, unit: "A-1201", config: "4 BHK", source: "Meta Ads", assignedTo: "Priya Nair", visits: 3,
    events: list[0].events.map((e) => ({ ...e, tower: "A", floor: 12, unit: "A-1201" })) });
  return (_sample = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}
export function leads() {
  const edits = LS("leadEdits", {});
  return [...LS("leads", []), ...sampleLeads()].map((l) => ({ ...l, ...(edits[l.id] || {}) }));
}
export const leadById = (id) => leads().find((l) => l.id === id);
export function updateLead(id, patch) {
  const live = LS("leads", []), i = live.findIndex((l) => l.id === id);
  if (i >= 0) { live[i] = { ...live[i], ...patch }; SAVE("leads", live); return; }
  const e = LS("leadEdits", {}); e[id] = { ...(e[id] || {}), ...patch }; SAVE("leadEdits", e);
}
// A live lead from this browser: its timeline is this session's real events
// the client site this explorer is embedded in, if any (from /embed?client=...)
const EMBED_CLIENT = typeof location !== "undefined" ? (new URLSearchParams(location.search).get("client") || "").replace(/[^a-z0-9.-]/gi, "").slice(0, 60) : "";

// Sends an enquiry to the site's own back end and resolves with the response, so forms can show a failure.
export async function submitLead(p) {
  if (!LIVE) return { ok: true };
  flush();
  return fetch("/api/lead", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ vid: visitorId(), consent: true, page: location.pathname, ...p, extra: { ...(p.extra || {}), ...(EMBED_CLIENT ? { client: EMBED_CLIENT } : {}) } }) });
}

export function createLead({ name, phone, email = "", kind = "callback_requested", ctx = {}, extra = {}, home = "", send = true }) {
  const s = session(), ev = track(kind, ctx);
  const evs = liveEvents().filter((e) => e.session === s.id && e.type !== "inventory_updated");
  const u = ctx.unit ? unitById(ctx.unit) : null;
  const visits = new Set(liveEvents().map((e) => e.session)).size;
  const lead = { id: "W" + Date.now().toString(36).toUpperCase(), sample: false, name, phone, email, project: ctx.project || "twin-towers",
    tower: ctx.tower || u?.tower || "", floor: ctx.floor || u?.floor || "", unit: ctx.unit || "", config: u?.config || "", source: s.source,
    assignedTo: "Unassigned", status: "New", createdAt: ev.ts, visits, events: evs, notes: [], request: kind };
  const all = LS("leads", []); all.unshift(lead); SAVE("leads", all);
  if (LIVE && send) {
    flush();
    fetch("/api/lead", { method: "POST", headers: { "content-type": "application/json" }, keepalive: true,
      body: JSON.stringify({ vid: visitorId(), name, phone, email, kind, home, consent: true, page: location.pathname, extra }) }).catch(() => {});
  }
  return lead;
}

/* ---------- engagement indicator: transparent rules, never a purchase probability ---------- */
export const ENGAGEMENT_RULES = [
  ["Returned to the showroom", (l) => (l.visits > 1 ? 15 + 5 * Math.min(l.visits - 2, 3) : 0)],
  ["Opened a floor plan", (l) => (l.events.some((e) => e.type === "floorplan_opened") ? 15 : 0)],
  ["Looked around a room in 360°", (l) => (l.events.some((e) => e.type === "room_360_opened") ? 10 : 0)],
  ["Requested pricing", (l) => (l.events.some((e) => e.type === "pricing_requested") ? 20 : 0)],
  ["Compared options", (l) => (l.events.some((e) => e.type === "comparison_started") ? 10 : 0)],
  ["Saved homes to a shortlist", (l) => (l.events.some((e) => e.type === "home_saved") ? 15 : 0)],
  ["Asked for a callback or site visit", (l) => (l.events.some((e) => e.type === "callback_requested" || e.type === "site_visit_requested") ? 20 : 0)],
];
export function engagement(l) {
  const parts = ENGAGEMENT_RULES.map(([why, f]) => [why, f(l)]).filter(([, p]) => p > 0);
  const score = Math.min(100, parts.reduce((s, [, p]) => s + p, 0));
  return { score, level: score >= 60 ? "High" : score >= 35 ? "Medium" : "Low", parts };
}

/* ---------- sample analytics (illustrative values from the brief) ---------- */
export function analytics(days = 30) {
  const k = days / 30;
  const kpi = { visitors: Math.round(2480 * k), unique: Math.round(1920 * k), enquiries: Math.round(186 * k), conversion: 7.5, siteVisits: Math.round(42 * k), returning: 31 };
  const floors = Array.from({ length: FLOORS }, (_, i) => ({ floor: i + 1, A: Math.round((40 + 140 * hash("fa" + i) + (i > 9 && i < 18 ? 90 : 0)) * k), B: Math.round((30 + 110 * hash("fb" + i) + (i > 11 ? 60 : 0)) * k) }));
  const configs = [["Living room", 0.46], ["Main bedroom", 0.31], ["Dining", 0.23]].map(([c, s]) => ({ config: c, share: s }));
  const towers = [{ tower: "A", visits: Math.round(1460 * k) }, { tower: "B", visits: Math.round(1020 * k) }];
  const funnel = [["Project visit", 2480], ["Tower selection", 1740], ["Floor exploration", 1210], ["Unit view", 820], ["Pricing request", 304], ["Enquiry", 186], ["Qualified lead", 74], ["Site visit request", 42]].map(([s, n]) => ({ step: s, n: Math.round(n * k) }));
  const daily = Array.from({ length: days }, (_, i) => ({ day: new Date(Date.now() - (days - 1 - i) * DAY).toISOString().slice(0, 10), visitors: Math.round(62 + 16 * Math.sin(i / 2.7) + 9 * Math.sin(i * 1.9 + 1) + 6 * Math.cos(i * 4.3) + i * 0.9 + (i % 7 > 4 ? 18 : 0)), enquiries: Math.max(1, Math.round(5 + 2.5 * Math.sin(i / 2.1 + 2) + 1.5 * Math.cos(i * 3.1))) }));
  const campaigns = [["Meta Ads", 820, 58], ["Google Ads", 640, 52], ["Instagram", 360, 21], ["Organic", 280, 19], ["WhatsApp", 210, 24], ["Direct", 120, 8], ["Referral", 50, 4]].map(([s, v, e]) => ({ source: s, visitors: Math.round(v * k), enquiries: Math.round(e * k) }));
  return { kpi, floors, configs, towers, funnel, daily, campaigns };
}
