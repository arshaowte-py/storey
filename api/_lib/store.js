// Shared helpers for the Storey functions on Vercel. Data lives in Upstash Redis (added from the Vercel Marketplace):
//   v:<visitorId> -> { vid, first, last, source, device, sessions: [], events: [], leads: [] }   (set "visitors" lists the ids)
//   l:<leadId>    -> { id, createdAt, name, phone, ..., status, assignedTo, notes: [] }          (set "leads" lists the ids)
import { Redis } from "@upstash/redis";
import { timingSafeEqual } from "node:crypto";

let client;
export const db = () => (client ||= Redis.fromEnv());   // reads KV_REST_API_URL / KV_REST_API_TOKEN set by the integration
export const ready = () => !!((process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) && (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN));

export const EVENT_TYPES = new Set(["project_viewed", "tower_selected", "floor_explored", "floorplan_opened", "unit_viewed", "configuration_selected",
  "room_360_opened", "pricing_requested", "callback_requested", "site_visit_requested", "enquiry_submitted", "comparison_started", "home_saved", "whatsapp_opened"]);
export const LEAD_KINDS = new Set(["callback_requested", "site_visit_requested", "pricing_requested", "enquiry_submitted"]);
export const STATUSES = ["New", "Not contacted", "Contacted", "Follow-up required", "Qualified", "Site visit scheduled", "Negotiation", "Converted", "Lost"];

export const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const str = (v, n = 120) => (typeof v === "string" ? v.trim().slice(0, n) : typeof v === "number" ? String(v) : "");
export const validVid = (v) => typeof v === "string" && /^[a-z0-9-]{8,48}$/i.test(v);
export const noStore = () => json({ error: "Storage isn't connected yet. Add Upstash Redis to this Vercel project, then redeploy." }, 503);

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

// Optional email to the sales team for each new lead (Resend). Needs RESEND_API_KEY and NOTIFY_EMAIL; skipped otherwise.
export async function notify(lead) {
  const key = process.env.RESEND_API_KEY, to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return;
  const KIND = { site_visit_requested: "Site visit request", callback_requested: "Call-back request", pricing_requested: "Price request", enquiry_submitted: "Website enquiry" };
  const lines = [`Name: ${lead.name}`, `Phone: ${lead.phone}`, lead.email && `Email: ${lead.email}`, lead.home && `Looking at: ${lead.home}`,
    ...Object.entries(lead.extra || {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), `Page: ${lead.page}`, "", "Open the dashboard: /app"].filter((x) => x !== undefined && x !== false && x !== "");
  try {
    await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.NOTIFY_FROM || "Storey <onboarding@resend.dev>", to: [to], subject: `${KIND[lead.kind] || "New lead"}: ${lead.name}`, text: lines.join("\n") }) });
  } catch { /* the lead is already stored; email is best-effort */ }
}
