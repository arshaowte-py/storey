// POST /api/lead  { vid, name, phone, email, kind, home, consent, extra }  -> stores the enquiry with what this visitor explored
import { store, json, readBody, validVid, str, LEAD_KINDS } from "../lib/store.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let b;
  try { b = await readBody(req, 8000); } catch { return json({ error: "bad body" }, 400); }
  const name = str(b.name, 80), phone = str(b.phone, 24).replace(/[^\d+ ]/g, "");
  if (!name || phone.replace(/\D/g, "").length < 10) return json({ error: "Name and phone are required" }, 400);
  if (b.consent !== true) return json({ error: "Consent is required" }, 400);
  const s = store();
  const id = "L" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
  const extra = Object.fromEntries(Object.entries(b.extra || {}).slice(0, 10).map(([k, v]) => [str(k, 20), str(v, 400)]));
  const lead = { id, createdAt: new Date().toISOString(), name, phone, email: str(b.email, 120), kind: LEAD_KINDS.has(b.kind) ? b.kind : "enquiry_submitted",
    home: str(b.home, 120), page: str(b.page, 200), vid: validVid(b.vid) ? b.vid : "", extra, status: "New", assignedTo: "Unassigned", notes: [] };
  await s.setJSON(`l/${id}`, lead);
  if (lead.vid) {
    const v = await s.get(`v/${lead.vid}`, { type: "json" });
    if (v) { v.leads = [...(v.leads || []), id]; await s.setJSON(`v/${lead.vid}`, v); }
  }
  return json({ ok: true, id });
};

export const config = { path: "/api/lead" };
