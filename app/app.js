// Storey developer dashboard (demo). Reads the same data layer as the showroom: ../js/data.js
import * as Demo from "../js/data.js";
// D starts as the demo data layer; signing in with the admin key swaps in live data from /api/admin.
const D = { ...Demo };
let LIVE = null;   // { key, leads, analytics, counts } once signed in
const SV = (s = "Sample values") => (LIVE ? "Live data" : s);
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = (n) => Number(n).toLocaleString("en-IN");
const when = (iso) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const day = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const view = $("#view"), tip = $(".tip");
const state = { project: "twin-towers", days: 30 };

$("#f-project").innerHTML = D.PROJECTS.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
$("#f-project").addEventListener("change", (e) => { state.project = e.target.value; route(); });
$("#f-days").addEventListener("change", async (e) => { state.days = Number(e.target.value); if (LIVE) await loadLive(LIVE.key).catch(() => {}); route(); });
$("#reset").addEventListener("click", () => { if (confirmReset()) { D.resetDemo(); route(); } });
function confirmReset() { const b = $("#reset"); if (b.dataset.armed) return true; b.dataset.armed = 1; b.textContent = "Click again to reset"; setTimeout(() => { delete b.dataset.armed; b.textContent = "Reset demo"; }, 3000); return false; }

// Tooltips for anything with data-tip
document.addEventListener("pointermove", (e) => {
  const t = e.target.closest?.("[data-tip]");
  if (!t) { tip.hidden = true; return; }
  tip.innerHTML = t.dataset.tip; tip.hidden = false;
  tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = e.clientY + 14 + "px";
});

/* ---------- live data: the admin key stays in this tab only ---------- */
async function loadLive(key) {
  const r = await fetch(`/api/admin?days=${state.days}`, { headers: { "x-storey-key": key } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
  LIVE = { key, ...d };
  D.leads = () => LIVE.leads;
  D.leadById = (id) => LIVE.leads.find((l) => l.id === id);
  D.analytics = () => LIVE.analytics;
  D.liveEvents = () => [];
  D.updateLead = (id, patch) => {
    const l = D.leadById(id); if (!l) return;
    const body = { action: "update", id, patch: { status: patch.status, assignedTo: patch.assignedTo } };
    if (patch.notes && patch.notes.length > (l.notes || []).length) { const n = patch.notes[patch.notes.length - 1]; body.patch.note = n.text; body.patch.by = n.by; }
    Object.assign(l, patch);
    fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json", "x-storey-key": LIVE.key }, body: JSON.stringify(body) })
      .then((r) => { if (!r.ok) alertLine("Couldn’t save that change. Try again."); }).catch(() => alertLine("Couldn’t save that change. Try again."));
  };
  try { sessionStorage.setItem("storey.key", key); } catch {}
  $(".demo-badge").textContent = "Live data"; $(".demo-badge").classList.add("is-live");
  $("#reset").hidden = true; $("#live-form").hidden = true; $("#live-out").hidden = false;
}
function signOut() {
  LIVE = null; Object.assign(D, Demo);
  try { sessionStorage.removeItem("storey.key"); } catch {}
  $(".demo-badge").textContent = "Demo data"; $(".demo-badge").classList.remove("is-live");
  $("#reset").hidden = false; $("#live-form").hidden = false; $("#live-out").hidden = true; route();
}
function alertLine(t) { const el = $("#live-msg"); el.textContent = t; el.hidden = false; setTimeout(() => (el.hidden = true), 5000); }
$("#live-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const key = $("#live-key").value.trim(); if (!key) return;
  const b = $("#live-form button"); b.disabled = true; b.textContent = "Loading…";
  try { await loadLive(key); $("#live-key").value = ""; route(); } catch (err) { alertLine(err.message === "Wrong key" ? "That key didn’t work." : err.message); }
  b.disabled = false; b.textContent = "Show live data";
});
$("#live-out").addEventListener("click", signOut);

function route() {
  view.oninput = view.onclick = null;
  const [r, id] = (location.hash.slice(1) || "overview").split("/");
  $$(".nav nav a").forEach((a) => a.setAttribute("aria-current", a.dataset.r === r || (r === "lead" && a.dataset.r === "leads") ? "page" : "false"));
  const noData = state.project !== "twin-towers" && r !== "integrations";
  if (noData) { view.innerHTML = `<h1>${esc(D.PROJECTS.find((p) => p.id === state.project).name)}</h1><div class="card empty">No buyer data yet for this concept. The demo data covers Twin towers.</div>`; return; }
  ({ overview, leads: leadsView, lead: leadView, inventory, integrations }[r] || overview)(id);
  scrollTo(0, 0);
}
addEventListener("hashchange", route);

/* ---------------- Overview ---------------- */
function overview() {
  const a = D.analytics(state.days), ev = D.liveEvents().filter((e) => e.project === "twin-towers" || !e.project);
  const live = D.leads().filter((l) => !l.sample), liveFloors = {};
  ev.filter((e) => e.type === "floor_explored").forEach((e) => (liveFloors[e.tower + e.floor] = (liveFloors[e.tower + e.floor] || 0) + 1));
  const K = [["Total visitors", fmt(a.kpi.visitors)], ["Unique visitors", fmt(a.kpi.unique)], ["Enquiries", fmt(a.kpi.enquiries)], ["Conversion rate", a.kpi.conversion + "%"], ["Site visit requests", fmt(a.kpi.siteVisits)], ["Returning visitors", a.kpi.returning + "%"]];
  view.innerHTML = `
  <h1>Buyer intelligence</h1><p class="sub">Twin towers, last ${state.days} days. What buyers explore before they enquire.</p>
  <div class="grid kpis">${K.map(([k, v]) => `<div class="card kpi"><p>${k}</p><b>${v}</b><small>${LIVE ? "Live" : "Sample value"}</small></div>`).join("")}</div>
  ${LIVE ? `<div class="live"><b>Live data</b><span>${LIVE.counts.visitors} visitors stored</span><span>${LIVE.counts.leads} enquiries</span><span>Last ${state.days} days</span></div>` : ""}
  <div class="live" ${LIVE ? "hidden" : ""}><b>Live in this browser</b><span>${ev.length} events</span><span>${new Set(ev.map((e) => e.session)).size} sessions</span><span>${live.length} enquiries</span><span>Add yours: explore the showroom and request a callback.</span></div>
  <div class="grid two">
    <div class="card"><h2>Most explored floors</h2><p class="meta">Floor views by tower. ${SV()}${Object.keys(liveFloors).length ? ", plus your live views" : ""}.</p>
      <div class="legend"><span><i style="background:var(--a)"></i>Tower A</span><span><i style="background:var(--b)"></i>Tower B</span></div>${floorsChart(a.floors, liveFloors)}</div>
    <div class="card"><h2>Buyer journey</h2><p class="meta">From opening the project to asking for a site visit.</p>${funnel(a.funnel)}</div>
  </div>
  <div class="grid three" style="margin-top:16px">
    <div class="card"><h2>Most opened rooms</h2><p class="meta">Share of 360° room views. ${SV()}.</p>${a.configs.map((c) => hbar(c.config, c.share, Math.round(c.share * 100) + "%")).join("")}</div>
    <div class="card"><h2>Tower interest</h2><p class="meta">Tower selections.</p>${a.towers.map((t) => hbar("Tower " + t.tower, t.visits / (a.towers[0].visits + a.towers[1].visits), fmt(t.visits), t.tower === "B" ? "var(--b)" : "var(--a)")).join("")}</div>
    <div class="card"><h2>Recent enquiries</h2><p class="meta">Newest first.</p>${D.leads().slice(0, 5).map((l) => `<a href="#lead/${l.id}" style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #f0ede7;text-decoration:none"><span>${esc(l.name)} ${l.sample ? "" : '<span class="pill live-p">Live</span>'}<br><small style="color:var(--muted)">${esc(l.unit || "Project")} ${esc(l.config)}</small></span><small style="color:var(--muted)">${day(l.createdAt)}</small></a>`).join("")}</div>
  </div>
  <div class="grid two" style="margin-top:16px">
    <div class="card"><h2>Visitors per day</h2><p class="meta">${SV()}.</p>${lineChart(a.daily.map((d) => [d.day, d.visitors]), "var(--a)", "visitors")}
      <h2 style="margin-top:14px">Enquiries per day</h2><p class="meta">${SV()}.</p>${lineChart(a.daily.map((d) => [d.day, d.enquiries]), "var(--b)", "enquiries", 90)}</div>
    <div class="card"><h2>Campaign performance</h2><p class="meta">Visitors and enquiries by source. ${SV()}.</p>
      <table><thead><tr><th>Source</th><th class="num">Visitors</th><th class="num">Enquiries</th><th class="num">Conversion</th></tr></thead><tbody>
      ${a.campaigns.map((c) => `<tr><td>${c.source}</td><td class="num">${fmt(c.visitors)}</td><td class="num">${fmt(c.enquiries)}</td><td class="num">${((c.enquiries / c.visitors) * 100).toFixed(1)}%</td></tr>`).join("")}</tbody></table></div>
  </div>`;
}
function hbar(label, frac, val, color = "var(--a)", extra = "") {
  return `<div class="hbar" data-tip="${esc(label)}: ${esc(val)}"><span>${esc(label)}</span><span class="tr"><span class="fl" style="width:${Math.max(1, frac * 100)}%;background:${color}"></span></span><span class="v">${val}${extra}</span></div>`;
}
function funnel(f) {
  return f.map((s, i) => hbar(s.step, s.n / f[0].n, fmt(s.n), "var(--a)", i ? `<span class="drop">${Math.round((s.n / f[i - 1].n) * 100)}% of previous</span>` : "")).join("");
}
function floorsChart(rows, live) {
  const W = 640, H = 220, L = 34, B = 22, max = Math.max(...rows.map((r) => Math.max(r.A + (live["A" + r.floor] || 0), r.B + (live["B" + r.floor] || 0))));
  const step = (W - L) / rows.length, bw = Math.max(3, step / 2 - 2), y = (v) => H - B - ((H - B - 8) * v) / max;
  let g = "";
  [0, 0.5, 1].forEach((t) => { const v = Math.round(max * t), yy = y(v); g += `<line x1="${L}" x2="${W}" y1="${yy}" y2="${yy}" stroke="#eee9e1"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end">${v}</text>`; });
  rows.forEach((r, i) => {
    const x = L + i * step + 1;
    ["A", "B"].forEach((t, j) => { const v = r[t] + (live[t + r.floor] || 0), top = y(v), lv = live[t + r.floor] ? ` (${live[t + r.floor]} live)` : "";
      g += `<path d="M${x + j * (bw + 2)},${H - B} V${top + 3} q0,-3 3,-3 h${bw - 6} q3,0 3,3 V${H - B} Z" fill="${t === "A" ? "var(--a)" : "var(--b)"}"/><rect x="${x + j * (bw + 2) - 1}" y="8" width="${bw + 2}" height="${H - B - 8}" fill="transparent" data-tip="Tower ${t}, floor ${r.floor}: ${v} views${lv}"/>`; });
    if (r.floor % 2) g += `<text x="${x + bw}" y="${H - 6}" text-anchor="middle">${r.floor}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Floor views by tower">${g}</svg>`;
}
function lineChart(pts, color, unit, H = 130) {
  const W = 640, L = 34, B = 20, max = Math.max(...pts.map((p) => p[1])) * 1.1, x = (i) => L + (i * (W - L - 8)) / (pts.length - 1), y = (v) => H - B - ((H - B - 8) * v) / max;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ");
  let g = [0, Math.round(max / 2), Math.round(max)].map((v) => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#eee9e1"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("");
  g += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
  g += pts.map((p, i) => `<rect x="${x(i) - (W - L) / pts.length / 2}" y="0" width="${(W - L) / pts.length}" height="${H - B}" fill="transparent" data-tip="${day(p[0])}: ${p[1]} ${unit}"/>`).join("");
  [0, Math.floor(pts.length / 2), pts.length - 1].forEach((i) => (g += `<text x="${x(i)}" y="${H - 4}" text-anchor="middle">${day(pts[i][0])}</text>`));
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${unit} per day">${g}</svg>`;
}

/* ---------------- Leads ---------------- */
const lf = { q: "", status: "", source: "", config: "", owner: "", level: "" };
function leadsView() {
  const all = D.leads();
  const opt = (k, list) => `<select data-f="${k}"><option value="">${{ status: "Any status", source: "Any source", config: "Any configuration", owner: "Anyone", level: "Any engagement" }[k]}</option>${list.map((v) => `<option ${lf[k] === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
  view.innerHTML = `<h1>Leads</h1><p class="sub">Every enquiry, with the home the buyer was looking at.</p>
  <div class="filters"><input type="search" placeholder="Search name, phone or unit" value="${esc(lf.q)}" data-f="q" aria-label="Search leads">
  ${opt("status", D.LEAD_STATUSES)}${opt("source", D.SOURCES)}${opt("owner", [...D.TEAM, "Unassigned"])}${opt("level", ["High", "Medium", "Low"])}<span class="count"></span></div>
  <div class="card" style="padding:0;overflow:auto"><table class="lead-table"><thead><tr><th>Buyer</th><th>Phone</th><th>Unit</th><th>Configuration</th><th>Source</th><th>Assigned to</th><th>Status</th><th>Engagement</th><th>Last activity</th><th>Created</th></tr></thead><tbody></tbody></table></div>`;
  const draw = () => {
    const q = lf.q.toLowerCase();
    const rows = all.filter((l) => (!q || `${l.name} ${l.phone} ${l.unit}`.toLowerCase().includes(q)) && (!lf.status || l.status === lf.status) && (!lf.source || l.source === lf.source) && (!lf.config || l.config === lf.config) && (!lf.owner || l.assignedTo === lf.owner) && (!lf.level || D.engagement(l).level === lf.level));
    $(".count").textContent = `${rows.length} of ${all.length}`;
    $("tbody", view).innerHTML = rows.length ? rows.map((l) => { const last = l.events[l.events.length - 1];
      return `<tr class="click" data-id="${l.id}"><td><b style="font-weight:500">${esc(l.name)}</b> ${l.sample ? "" : '<span class="pill live-p">Live</span>'}</td><td>${esc(l.phone)}</td><td>${esc(l.unit || "-")}</td><td>${esc(l.config || "-")}</td><td>${esc(l.source)}</td><td>${esc(l.assignedTo)}</td><td><span class="pill st-${esc(l.status.split(" ")[0])}">${esc(l.status)}</span></td><td>${D.engagement(l).level}</td><td>${last ? esc(D.EVENT_LABEL[last.type] || last.type) : "-"}</td><td>${day(l.createdAt)}</td></tr>`; }).join("") : `<tr><td colspan="10" class="empty">No leads match these filters.</td></tr>`;
  };
  view.oninput = (e) => { const k = e.target.dataset?.f; if (k) { lf[k] = e.target.value; draw(); } };
  view.onclick = (e) => { const tr = e.target.closest("tr[data-id]"); if (tr) location.hash = "lead/" + tr.dataset.id; };
  draw();
}

/* ---------------- Buyer profile ---------------- */
function leadView(id) {
  const l = D.leadById(id);
  if (!l) { view.innerHTML = `<h1>Lead not found</h1><p class="sub"><a href="#leads">Back to leads</a></p>`; return; }
  const e = D.engagement(l), wa = l.phone.replace(/\D/g, "");
  const KEY = new Set(["pricing_requested", "callback_requested", "site_visit_requested", "enquiry_submitted"]);
  view.innerHTML = `<p class="sub" style="margin-top:18px"><a href="#leads">Leads</a> / ${esc(l.name)}</p>
  <div class="ph"><h1>${esc(l.name)}</h1>${l.sample ? '<span class="pill">Sample lead</span>' : '<span class="pill live-p">Live, from this browser</span>'}<span class="pill st-${esc(l.status.split(" ")[0])}">${esc(l.status)}</span></div>
  <div class="acts"><a href="tel:${wa}">Call</a><a href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>
    <label class="ghost" style="display:flex;gap:6px;align-items:center;font-size:13px">Assign <select id="p-owner">${["Unassigned", ...D.TEAM].map((t) => `<option ${t === l.assignedTo ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="ghost" style="display:flex;gap:6px;align-items:center;font-size:13px">Status <select id="p-status">${D.LEAD_STATUSES.map((t) => `<option ${t === l.status ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <button type="button" id="p-visit">Schedule site visit</button>
    <button type="button" disabled title="No CRM is connected yet. See Integrations.">Push to CRM</button></div>
  <div class="grid prof" style="margin-top:16px">
    <div class="grid">
      <div class="card"><h2>Contact and request</h2><p class="meta">Enquired ${when(l.createdAt)} via ${esc(l.source)}</p>
        <dl class="kv"><dt>Phone</dt><dd>${esc(l.phone)}</dd><dt>Request</dt><dd>${esc(D.EVENT_LABEL[l.request] || "Enquiry")}</dd><dt>Project</dt><dd>Twin towers</dd><dt>Assigned to</dt><dd>${esc(l.assignedTo)}</dd><dt>CRM sync</dt><dd>Not connected</dd></dl></div>
      <div class="card"><h2>What they are looking for</h2><p class="meta">Observed in the showroom.</p>
        <dl class="kv"><dt>Configuration</dt><dd>${esc(l.config || "Not chosen")}</dd><dt>Tower</dt><dd>${esc(l.tower || "-")}</dd><dt>Floor</dt><dd>${esc(l.floor || "-")}</dd><dt>Home</dt><dd>${esc(l.unit || "-")}</dd><dt>Visits</dt><dd>${l.visits}</dd></dl></div>
      <div class="card"><h2>Engagement</h2><div class="eng"><b>${e.level}</b><span>${e.score} points</span></div>
        <ul class="why">${e.parts.map(([w, p]) => `<li><span>${esc(w)}</span><span>+${p}</span></li>`).join("") || "<li>No signals yet</li>"}</ul>
        <p class="fine">Points come from the rules listed above. This shows interest, not how likely they are to buy.</p></div>
    </div>
    <div class="grid">
      <div class="card"><h2>Activity timeline</h2><p class="meta">${l.events.length} steps${l.sample ? ", sample" : ", recorded in this browser"}.</p>
        <ol class="tl">${l.events.map((ev) => `<li class="${KEY.has(ev.type) ? "key" : ""}"><time>${when(ev.ts)}</time>${esc(D.EVENT_LABEL[ev.type] || ev.type)}${ev.tower ? `, Tower ${esc(ev.tower)}` : ""}${ev.floor ? `, floor ${esc(ev.floor)}` : ""}${ev.unit && (ev.type === "unit_viewed" || KEY.has(ev.type)) ? `, ${esc(ev.unit)}` : ""}${ev.room ? `, ${esc(ev.room)}` : ""}</li>`).join("")}</ol></div>
      <div class="card notes"><h2>Notes and follow-ups</h2><div id="p-notes" style="margin:10px 0">${(l.notes || []).map((n) => `<div class="note">${esc(n.text)}<small>${esc(n.by)}, ${when(n.at)}</small></div>`).join("") || '<p class="fine">No notes yet.</p>'}</div>
        <textarea id="p-note" placeholder="Add a note, for example: called, asked about a Saturday site visit"></textarea><button class="primary" id="p-add" type="button" style="margin-top:8px">Add note</button></div>
    </div>
  </div>`;
  $("#p-owner").addEventListener("change", (ev) => { D.updateLead(l.id, { assignedTo: ev.target.value }); leadView(id); });
  $("#p-status").addEventListener("change", (ev) => { D.updateLead(l.id, { status: ev.target.value }); leadView(id); });
  $("#p-visit").addEventListener("click", () => { D.updateLead(l.id, { status: "Site visit scheduled", notes: [...(l.notes || []), { text: "Site visit scheduled.", by: l.assignedTo, at: new Date().toISOString() }] }); leadView(id); });
  $("#p-add").addEventListener("click", () => { const t = $("#p-note").value.trim(); if (!t) return; D.updateLead(l.id, { notes: [...(l.notes || []), { text: t, by: l.assignedTo === "Unassigned" ? "You" : l.assignedTo, at: new Date().toISOString() }] }); leadView(id); });
}

/* ---------------- Inventory ---------------- */
let invTower = "A";
function inventory() {
  const us = D.units().filter((u) => u.tower === invTower), cnt = {};
  us.forEach((u) => (cnt[u.status] = (cnt[u.status] || 0) + 1));
  view.innerHTML = `<h1>Inventory</h1><p class="sub">Manual inventory for Twin towers. Changes show in the public showroom straight away (in this demo, in the same browser). Live sync with your sheet or system: not connected.</p>
  <div class="tabs">${D.TOWERS.map((t) => `<button type="button" data-t="${t}" aria-pressed="${t === invTower}">Tower ${t}</button>`).join("")}</div>
  <p class="legend" style="margin-bottom:12px">${D.STATUSES.map((s) => `<span><i class="u-${s}" style="border:1px solid #ddd"></i>${D.STATUS_LABEL[s]} ${cnt[s] || 0}</span>`).join("")}</p>
  <div class="card inv" style="padding:8px"><table><thead><tr><th>Floor</th>${Object.entries(D.UNIT_TYPES).map(([u, t]) => `<th>Home<br><small style="font-weight:400">${t.config}, about ${fmt(t.carpet)} sq ft, one per floor</small></th>`).join("")}</tr></thead><tbody>
  ${Array.from({ length: D.FLOORS }, (_, i) => D.FLOORS - i).map((f) => `<tr><td>${f}</td>${us.filter((u) => u.floor === f).map((u) => `<td><label class="cell u-${u.status}">${u.id}<small><select data-u="${u.id}" aria-label="Status of ${u.id}">${D.STATUSES.map((s) => `<option value="${s}" ${s === u.status ? "selected" : ""}>${D.STATUS_LABEL[s]}</option>`).join("")}</select>${u.edited ? " · edited" : ""}</small></label></td>`).join("")}</tr>`).join("")}
  </tbody></table></div>`;
  $$(".tabs button").forEach((b) => b.addEventListener("click", () => { invTower = b.dataset.t; inventory(); }));
  $$("select[data-u]").forEach((s) => s.addEventListener("change", () => { D.setUnitStatus(s.dataset.u, s.value); inventory(); }));
}

/* ---------------- Integrations ---------------- */
function integrations() {
  const I = [["Zoho CRM", "REST API with OAuth"], ["Salesforce", "REST API with OAuth"], ["LeadSquared", "API key and webhook"], ["Sell.Do", "API key"], ["Custom webhook", "Signed JSON POST to your endpoint"]];
  view.innerHTML = `<h1>Integrations</h1><p class="sub">Send each enquiry, with what the buyer explored, to the system your sales team already uses.</p>
  <div class="flow"><span>Showroom</span><i>→</i><span>Buyer activity</span><i>→</i><span>Lead</span><i>→</i><span>Your CRM</span></div>
  <div class="grid ints">${I.map(([n, t]) => `<div class="card int"><h2>${n}</h2><p>${t}</p><p class="status-off">Not connected</p><p class="fine">Last sync: never</p><button class="ghost" type="button" disabled title="Connections are built in Phase 2">Set up (Phase 2)</button></div>`).join("")}</div>
  <p class="fine" style="margin-top:16px">Nothing is shown as connected until a real connection has been set up and tested.</p>`;
}
(async () => {
  const k = (() => { try { return sessionStorage.getItem("storey.key"); } catch { return null; } })();
  if (k) { try { await loadLive(k); } catch { try { sessionStorage.removeItem("storey.key"); } catch {} } }
  route();
})();
