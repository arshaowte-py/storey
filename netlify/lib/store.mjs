// Shared helpers for the Storey functions. Everything lives in one Netlify Blobs store:
//   v/<visitorId>  -> { vid, first, last, source, device, sessions: [], events: [], leads: [] }
//   l/<leadId>     -> { id, createdAt, name, phone, ..., status, assignedTo, notes: [] }
import { getStore } from "@netlify/blobs";
import { timingSafeEqual } from "node:crypto";

export const store = () => getStore({ name: "storey", consistency: "strong" });

export const EVENT_TYPES = new Set(["project_viewed", "tower_selected", "floor_explored", "floorplan_opened", "unit_viewed", "configuration_selected",
  "room_360_opened", "pricing_requested", "callback_requested", "site_visit_requested", "enquiry_submitted", "comparison_started", "home_saved", "whatsapp_opened"]);
export const LEAD_KINDS = new Set(["callback_requested", "site_visit_requested", "pricing_requested", "enquiry_submitted"]);
export const STATUSES = ["New", "Not contacted", "Contacted", "Follow-up required", "Qualified", "Site visit scheduled", "Negotiation", "Converted", "Lost"];

export const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const str = (v, n = 120) => (typeof v === "string" ? v.trim().slice(0, n) : typeof v === "number" ? String(v) : "");
export const validVid = (v) => typeof v === "string" && /^[a-z0-9-]{8,48}$/i.test(v);

// Only what the site sends, trimmed; nothing else from the request is stored.
export function cleanEvent(e) {
  if (!e || !EVENT_TYPES.has(e.type)) return null;
  const ts = Date.parse(e.ts); const now = Date.now();
  return { type: e.type, ts: new Date(Number.isFinite(ts) && Math.abs(now - ts) < 864e5 ? ts : now).toISOString(), session: str(e.session, 48),
    project: str(e.project, 40), tower: str(e.tower, 4), floor: Number(e.floor) || undefined, unit: str(e.unit, 16), room: str(e.room, 40) };
}

export async function readBody(req, max = 32000) {
  const text = await req.text();
  if (text.length > max) throw new Error("too large");
  return JSON.parse(text || "{}");
}

export function authorised(req) {
  const want = process.env.STOREY_ADMIN_KEY || "";
  const got = req.headers.get("x-storey-key") || "";
  if (!want || want.length < 8) return "unset";
  const a = Buffer.from(want), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b) ? "ok" : "no";
}
