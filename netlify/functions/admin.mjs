// GET  /api/admin?days=30   -> { leads, analytics }   (header x-storey-key must match STOREY_ADMIN_KEY)
// POST /api/admin { action: "update", id, patch: { status, assignedTo, note } }
import { store, json, readBody, authorised, str, STATUSES } from "../lib/store.mjs";

const DAY = 864e5;
const ROOM = { living: "Living room", master: "Main bedroom", dining: "Dining", open: "Open workspace" };

async function all(s, prefix) {
  const { blobs } = await s.list({ prefix });
  const out = [];
  for (let i = 0; i < blobs.length; i += 25) out.push(...(await Promise.all(blobs.slice(i, i + 25).map((b) => s.get(b.key, { type: "json" })))));
  return out.filter(Boolean);
}

function shapeLead(l, v) {
  const evs = (v?.events || []).filter((e) => Date.parse(e.ts) <= Date.parse(l.createdAt) + 6e4);
  const last = [...evs].reverse().find((e) => e.unit || e.floor) || {};
  return { id: l.id, name: l.name, phone: l.phone, email: l.email, createdAt: l.createdAt, status: l.status, assignedTo: l.assignedTo, notes: l.notes || [],
    request: l.kind, home: l.home, extra: l.extra || {}, source: v?.source || "Direct", visits: v ? v.sessions.length || 1 : 1, sample: false,
    tower: last.tower || "", floor: last.floor || "", unit: last.unit || "", config: last.unit || last.floor ? "4 BHK" : "", events: [...evs, { type: l.kind, ts: l.createdAt }] };
}

function analytics(visitors, leads, days) {
  const since = Date.now() - days * DAY, inWin = (ts) => Date.parse(ts) >= since;
  const vs = visitors.filter((v) => inWin(v.last));
  const evs = vs.flatMap((v) => v.events.filter((e) => inWin(e.ts)).map((e) => ({ ...e, vid: v.vid })));
  const ls = leads.filter((l) => inWin(l.createdAt));
  const sessions = new Set(evs.map((e) => e.session)).size;
  const floors = Array.from({ length: 23 }, (_, i) => ({ floor: i + 1, A: 0, B: 0 }));
  evs.filter((e) => e.type === "floor_explored" && e.floor >= 1 && e.floor <= 23 && (e.tower === "A" || e.tower === "B")).forEach((e) => floors[e.floor - 1][e.tower]++);
  const rooms = {}; evs.filter((e) => e.type === "room_360_opened").forEach((e) => (rooms[ROOM[e.room] || e.room] = (rooms[ROOM[e.room] || e.room] || 0) + 1));
  const rTot = Object.values(rooms).reduce((a, b) => a + b, 0) || 1;
  const towers = ["A", "B"].map((t) => ({ tower: t, visits: evs.filter((e) => e.type === "tower_selected" && e.tower === t).length }));
  const did = (types) => new Set(evs.filter((e) => types.includes(e.type)).map((e) => e.vid)).size;
  const funnel = [["Visited the site", vs.length], ["Opened a project", did(["project_viewed"])], ["Explored a floor or home", did(["floor_explored", "unit_viewed"])],
    ["Opened a room in 360°", did(["room_360_opened"])], ["Enquired", ls.length]].map(([step, n]) => ({ step, n }));
  const daily = Array.from({ length: days }, (_, i) => {
    const d0 = new Date(Date.now() - (days - 1 - i) * DAY); d0.setHours(0, 0, 0, 0); const d1 = d0.getTime() + DAY;
    const inDay = (ts) => { const t = Date.parse(ts); return t >= d0.getTime() && t < d1; };
    return { day: d0.toISOString(), visitors: new Set(evs.filter((e) => inDay(e.ts)).map((e) => e.vid)).size, enquiries: ls.filter((l) => inDay(l.createdAt)).length };
  });
  const src = {}; vs.forEach((v) => { const k = v.source || "Direct"; src[k] = src[k] || { source: k, visitors: 0, enquiries: 0 }; src[k].visitors++; src[k].enquiries += ls.filter((l) => l.vid === v.vid).length; });
  return {
    kpi: { visitors: sessions, unique: vs.length, enquiries: ls.length, conversion: vs.length ? +((ls.length / vs.length) * 100).toFixed(1) : 0,
      siteVisits: ls.filter((l) => l.kind === "site_visit_requested").length, returning: vs.length ? Math.round((vs.filter((v) => v.sessions.length > 1).length / vs.length) * 100) : 0 },
    floors, configs: Object.entries(rooms).sort((a, b) => b[1] - a[1]).map(([config, n]) => ({ config, share: n / rTot })), towers, funnel, daily,
    campaigns: Object.values(src).sort((a, b) => b.visitors - a.visitors),
  };
}

export default async (req) => {
  const auth = authorised(req);
  if (auth === "unset") return json({ error: "Set STOREY_ADMIN_KEY (8+ characters) in Netlify environment variables, then redeploy." }, 503);
  if (auth !== "ok") return json({ error: "Wrong key" }, 401);
  const s = store();
  if (req.method === "POST") {
    let b; try { b = await readBody(req, 6000); } catch { return json({ error: "bad body" }, 400); }
    if (b.action !== "update" || !/^L[A-Z0-9]{6,20}$/.test(b.id || "")) return json({ error: "bad request" }, 400);
    const l = await s.get(`l/${b.id}`, { type: "json" }); if (!l) return json({ error: "not found" }, 404);
    const p = b.patch || {};
    if (STATUSES.includes(p.status)) l.status = p.status;
    if (p.assignedTo) l.assignedTo = str(p.assignedTo, 60);
    if (p.note) l.notes = [...(l.notes || []), { text: str(p.note, 600), by: str(p.by, 60) || "Team", at: new Date().toISOString() }];
    await s.setJSON(`l/${b.id}`, l);
    return json({ ok: true });
  }
  const days = [7, 30, 90].includes(Number(new URL(req.url).searchParams.get("days"))) ? Number(new URL(req.url).searchParams.get("days")) : 30;
  const [visitors, leads] = await Promise.all([all(s, "v/"), all(s, "l/")]);
  const byVid = Object.fromEntries(visitors.map((v) => [v.vid, v]));
  leads.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return json({ leads: leads.map((l) => shapeLead(l, byVid[l.vid])), analytics: analytics(visitors, leads, days), counts: { visitors: visitors.length, leads: leads.length } });
};

export const config = { path: "/api/admin" };
