// POST /api/track  { vid, source, device, events: [...] }  -> appends this visitor's events (anonymous until they enquire)
import { store, json, readBody, cleanEvent, validVid, str } from "../lib/store.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let body;
  try { body = await readBody(req); } catch { return json({ error: "bad body" }, 400); }
  if (!validVid(body.vid)) return json({ error: "bad visitor" }, 400);
  const events = (Array.isArray(body.events) ? body.events : []).slice(0, 60).map(cleanEvent).filter(Boolean);
  if (!events.length) return json({ ok: true, stored: 0 });
  const s = store(), key = `v/${body.vid}`;
  const v = (await s.get(key, { type: "json" })) || { vid: body.vid, first: events[0].ts, source: str(body.source, 40) || "Direct", device: str(body.device, 20), sessions: [], events: [], leads: [] };
  v.last = events[events.length - 1].ts;
  for (const e of events) if (e.session && !v.sessions.includes(e.session)) v.sessions.push(e.session);
  v.events = v.events.concat(events).slice(-400);
  await s.setJSON(key, v);
  return json({ ok: true, stored: events.length });
};

export const config = { path: "/api/track" };
