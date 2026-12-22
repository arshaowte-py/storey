// Storey site. Plain ES modules, no build step. js/pano.js (the 360 viewer) loads only when a room is opened.

// Fill these in before going live; the WhatsApp / email line under "Talk to us" stays hidden while they are empty.
const CONFIG = { whatsapp: "917028154267", email: "arshaowte@gmail.com", ga4: "G-7YVP3J948M", clarity: "" };
// Embed mode: the explorer alone, full-frame inside a client's own website (see embed.js and /embed).
// ?project=concept-01&client=their-site&accent=2f5d50&view=0
const EMB = (() => {
  const q = new URLSearchParams(location.search);
  if (!/\/embed\/?$/.test(location.pathname) && !q.has("embed")) return null;
  const hex = (q.get("accent") || "").replace("#", "");
  return { project: q.get("project") || "concept-01", view: Math.max(0, parseInt(q.get("view")) || 0),
    client: (q.get("client") || "").replace(/[^a-z0-9.-]/gi, "").slice(0, 60), accent: /^[0-9a-f]{6}$/i.test(hex) ? "#" + hex : "" };
})();
soundDefault(!EMB);
if (EMB) {
  document.documentElement.classList.add("embed");
  if (EMB.accent) { document.documentElement.style.setProperty("--client", EMB.accent); document.documentElement.classList.add("embed-accent"); }
}
import { floorStatus, floorUnits, UNIT_POLYS, STATUS_LABEL, track, createLead, liveEvents, EVENT_LABEL, engagement, leadById, analytics, submitLead, leads } from "./data.js";
import { initAnalytics } from "./analytics.js";
import { play, setSound, soundOn, soundDefault, tapLater } from "./sound.js";
const PROJ = { "concept-01": "twin-towers", "concept-02": "villa-enclave", "concept-03": "park-plots", "concept-04": "workspace", "concept-05": "township" };

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const SVGNS = "http://www.w3.org/2000/svg";
const fmt = (n) => Number(n).toLocaleString("en-IN");
const c01status = (t, floor) => floorStatus(t, floor);
const sample = (seed) => ["available", "available", "booked", "available", "sold", "available", "booked"][seed % 7];

/* ======================= Concepts ======================= */
// Renders ship as WebP (about a quarter of the JPEG size); .json and other files keep their names.
const W = (p) => p.replace(/\.jpg$/, ".webp");
const R = (c, f) => W(`renders/${c}/${f}`);
// Hero shots can have a photoreal version in renders/<concept>/photo/ (made by pipeline/polish.py); use it when present.
const POLISHED = new Set(["cut_day.jpg", "cut_night.jpg", "hero_day.jpg", "hero_night.jpg", "interior.jpg", "interior_home.jpg", "aerial.jpg", "plan.jpg", "plan_first.jpg", "street.jpg", "park.jpg", "highstreet.jpg"]);
// View images are a bare filename inside the concept folder, or a full path starting with "renders/".
const P = (c, f) => (f.startsWith("renders/") ? W(f) : R(c, f));
function setPic(img, c, f, fallback, raw) {
  const last = () => { img.onerror = null; if (fallback) img.src = P(c, fallback); };
  if (raw || !POLISHED.has(f)) { img.onerror = fallback ? last : null; img.src = P(c, f); return; }
  img.onerror = () => { img.onerror = fallback ? last : null; img.src = R(c, f); };
  img.src = R(c, "photo/" + f);
}
// 360 files are still being rendered for some concepts, so check before offering one.
const exists = {};
// Photoreal 360s are rolled half a turn (polish seam sits behind the start view); list each one once checked.
const PANO_CHECKED = new Set(["renders/concept-02/pano_living.jpg", "renders/concept-03/pano_home.jpg", "renders/concept-04/pano_workspace.jpg"]);
const fileExists = (path) => (exists[path] ||= fetch(path, { method: "HEAD" }).then((r) => r.ok).catch(() => false));

const CONCEPTS = [
  {
    id: "concept-01", num: "Concept 01", title: "Twin towers", place: "Kalyani Nagar, Pune", type: "Apartments",
    text: "Two 23-storey towers over a landscaped podium. Buyers pick a tower and a floor, then step inside the home.",
    facts: [["Towers", "2"], ["Floors", "23 each"], ["Homes", "4-bedroom, one per floor"]],
    card: { day: "hero_day.jpg", night: "hero_night.jpg" },
    views: [
      { label: "Pick a floor", day: "hero_day.jpg", night: "hero_night.jpg", overlay: "c01floors", hint: "Tap a floor on either tower." },
      { label: "Inside", day: "cut_day.jpg", night: "cut_night.jpg", spots: "c01rooms", hint: "Tap a brass dot to stand in that room.",
        pano: { name: "Living room", file: "renders/concept-01/pano_living.jpg", night: "renders/concept-01/pano_living_night.jpg" } },
      { label: "Podium", day: "site_day.jpg" },
    ],
  },
  {
    id: "concept-02", num: "Concept 02", title: "The villa enclave", place: "Hinjewadi, Pune", type: "Villas",
    text: "Twenty-two contemporary villas on a jacaranda boulevard, with a clubhouse and pool. Buyers choose a villa on the map.",
    facts: [["Villas", "22"], ["Plot", "5,167 sq ft"], ["Home", "4 bedrooms, roof terrace"]],
    card: { day: "hero_day.jpg", night: "hero_night.jpg" },
    views: [
      { label: "Pick a villa", day: "aerial.jpg", overlay: "c02villas", raw: true, hint: "Tap any plot to see the villa." },
      { label: "The street", day: "hero_day.jpg", night: "hero_night.jpg" },
      { label: "Floor plan", day: "plan.jpg", spots: "plan", floors: [{ name: "Ground floor", day: "plan.jpg", json: "plan.json", hint: "Ground floor, roof off." }, { name: "First floor", day: "plan_first.jpg", json: "plan_first.json", hint: "First floor, roof off." }] },
      { label: "Inside a villa", day: "interior.jpg", pano: { name: "Villa living room", file: "renders/concept-02/pano_living.jpg" } },
    ],
  },
  {
    id: "concept-03", num: "Concept 03", title: "Plots around a park", place: "Wagholi, Pune", type: "Plotted development",
    text: "Eighty gated plots on tree-lined roads around a central park and lake. Every plot shows its size, facing and status.",
    facts: [["Plots", "80"], ["Typical plot", "2,580 sq ft"], ["Amenities", "Park, lake, clubhouse"]],
    card: { day: "hero_day.jpg", night: "hero_night.jpg" },
    views: [
      { label: "Pick a plot", day: "aerial.jpg", overlay: "c03plots", raw: true, hint: "Tap a plot. Colours show sample availability." },
      { label: "Entrance", day: "hero_day.jpg", night: "hero_night.jpg" },
      { label: "Inner street", day: "street.jpg" },
      { label: "Sample home", day: "interior_home.jpg", fallback: "renders/concept-02/interior.jpg", hint: "A home you could build on any plot here.",
        pano: { name: "Sample home, living room", file: "renders/concept-03/pano_home.jpg" } },
    ],
  },
  {
    id: "concept-04", num: "Concept 04", title: "The workspace", place: "Kharadi, Pune", type: "Coworking and offices",
    text: "A ten-storey managed workspace in the IT district. Tenants pick a floor, then see desks, cabins and meeting rooms.",
    facts: [["Floors", "10"], ["Per floor", "About 19,000 sq ft"], ["Seats", "About 80 in the sample layout"]],
    card: { day: "hero_day.jpg", night: "hero_night.jpg" },
    views: [
      { label: "Pick a floor", day: "hero_day.jpg", night: "hero_night.jpg", overlay: "c04floors", raw: true, hint: "Tap a floor to see its size and leasing status." },
      { label: "Floor plate", day: "plan.jpg", spots: "plan", floorDefault: 5, floors: Array.from({ length: 10 }, (_, i) => ({ name: `Floor ${i + 1}`, day: "plan.jpg", json: "plan.json", hint: `Floor ${i + 1}, roof off. Sample layout, the same on every floor.` })) },
      { label: "Inside", day: "interior.jpg", pano: { name: "Open workspace", file: "renders/concept-04/pano_workspace.jpg" } },
    ],
  },
  {
    id: "concept-05", num: "Concept 05", title: "A riverside township", place: "Mahalunge, Pune", type: "Township and mixed use",
    text: "Sixty acres on the Mula river: towers, a high street, a central park and lake, villas and a school, released in three phases.",
    facts: [["Area", "60 acres"], ["Phases", "3"], ["Homes", "About 1,100"]],
    card: { day: "hero_day.jpg", night: "hero_night.jpg" },
    views: [
      { label: "Phases", day: "hero_day.jpg", night: "hero_night.jpg", overlay: "c05phases", raw: true, hint: "Tap a phase." },
      { label: "The park", day: "park.jpg" },
      { label: "High street", day: "highstreet.jpg" },
      { label: "Sample apartment", day: "renders/concept-01/cut_day.jpg", night: "renders/concept-01/cut_night.jpg", hint: "Phase 1 sample apartment.",
        pano: { name: "Phase 1 apartment, living room", file: "renders/concept-01/pano_living.jpg", night: "renders/concept-01/pano_living_night.jpg" } },
    ],
  },
];

/* Overlay loaders: each returns { items: [{id, label, kicker, poly, status, facts, text}], legend } */
const cache = {};
async function json(path) {
  if (!cache[path]) cache[path] = fetch(path).then((r) => { if (!r.ok) throw new Error(path); return r.json(); });
  return cache[path];
}

const OVERLAYS = {
  async c01floors() {
    const [fl, hs] = await Promise.all([json(R("concept-01", "floors.json")), json(R("concept-01", "hotspots.json")).catch(() => null)]);
    const sqft = hs ? hs.rooms.reduce((s, r) => s + (r.sqft || 0), 0) : 0;
    const items = [];
    for (const [t, list] of Object.entries(fl.towers)) {
      for (const { floor, poly } of list) {
        const status = c01status(t, floor);
        items.push({ id: `${t}-${floor}`, kicker: `Tower ${t}`, label: `Floor ${floor}`, poly, status,
          facts: [["Home", "4 bedrooms, one per floor"], ["Carpet area", sqft ? `About ${fmt(Math.round(sqft / 10) * 10)} sq ft` : "On request"], ["Floor", `${floor} of 23`]] });
      }
    }
    return { items, legend: true, defaultId: "A-18" };
  },
  async c02villas() {
    const d = await json(R("concept-02", "villas.json"));
    return { legend: true, items: d.villas.map((v, i) => ({ id: v.id, kicker: v.row === "north" ? "North row" : "South row", label: `Villa ${v.id.slice(1)}`, poly: v.poly,
      status: sample(i * 5 + 1), facts: [["Plot", `${fmt(v.plot_sqft)} sq ft`], ["Built-up", `${fmt(v.built_sqft)} sq ft`], ["Bedrooms", String(v.beds)], ["Private pool", v.pool ? "Yes" : "No"]] })) };
  },
  async c03plots() {
    const d = await json(R("concept-03", "plots.json"));
    return { legend: true, statusVisible: true, items: d.plots.map((p) => ({ id: p.id, kicker: p.corner ? "Corner plot" : "Plot", label: `Plot ${p.id.slice(1)}`, poly: p.poly,
      status: p.status, facts: [["Area", `${fmt(p.sqft)} sq ft`], ["Road side", p.facing[0].toUpperCase() + p.facing.slice(1)], ["Corner", p.corner ? "Yes" : "No"]] })) };
  },
  async c04floors() {
    const d = await json(R("concept-04", "floors.json"));
    return { legend: true, items: d.floors.map((f) => ({ id: `F${f.floor}`, kicker: "Workspace", label: `Floor ${f.floor}`, poly: f.poly,
      status: sample(f.floor * 2 + 3), facts: [["Carpet area", `${fmt(Math.round(f.sqft / 100) * 100)} sq ft`], ["Seats", "About 80 in the sample layout"], ["Fit-out", f.floor % 3 ? "Managed, plug and play" : "Bare shell"]] })) };
  },
  async c05phases() {
    const d = await json(R("concept-05", "phases.json"));
    return { legend: false, items: d.phases.map((p) => ({ id: p.id, kicker: p.status, label: p.name, poly: p.poly, status: "none", text: p.detail, facts: [["Status", p.status]] })) };
  },
};

const SPOTS = {
  async c01rooms() {
    const d = await json(R("concept-01", "hotspots.json"));
    const PANOS = { living: { name: "Living room", file: "renders/concept-01/pano_living.jpg", night: "renders/concept-01/pano_living_night.jpg" }, master: { name: "Master bedroom", file: "renders/concept-01/pano_master.jpg" }, dining: { name: "Dining", file: "renders/concept-01/pano_dining.jpg" } };
    return d.rooms.map((r) => ({ x: r.x, y: r.y, label: PANOS[r.id] ? `${r.name}, 360°` : `${r.name}, ${r.sqft} sq ft`, major: !!PANOS[r.id], pano: PANOS[r.id] }));
  },
  async c04zones() {
    const d = await json(R("concept-04", "zones.json"));
    return d.zones.map((z) => ({ x: z.x, y: z.y, label: `${z.name}, ${z.seats} seats`, major: true }));
  },
};

/* ======================= Sample enquiry ======================= */
const NONE = "Not chosen";
const pickState = { project: "Twin towers", home: "Tower A · Floor 18", room: "Living room" };
function setSample(p) {
  Object.assign(pickState, p);
  renderProfile();
}

/* ======================= What your team sees: a buyer profile from this visit ======================= */
const PNAME = { "twin-towers": "Twin towers", "villa-enclave": "The villa enclave", "park-plots": "Plots around a park", workspace: "The workspace", township: "The township" };
const ROOMNAME = { living: "Living room", master: "Main bedroom", dining: "Dining", open: "Open workspace" };
let profMode = "you";
const ago = (iso) => { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); };
function evText(e) {
  const where = [e.tower && `Tower ${e.tower}`, e.floor && `Floor ${e.floor}`, e.unit && e.type !== "floor_explored" && `Home ${e.unit}`, e.room && (ROOMNAME[e.room] || e.room)].filter(Boolean).join(" · ");
  const what = e.type === "project_viewed" ? `Opened ${PNAME[e.project] || "a project"}` : EVENT_LABEL[e.type] || e.type;
  return [what, where];
}
function renderProfile() {
  const prof = $(".prof"); if (!prof) return;
  const mine = liveEvents();
  const you = profMode === "you" && mine.length > 0;
  let name, sub, facts, events, lead;
  if (you) {
    const rooms = [...new Set(mine.filter((e) => e.type === "room_360_opened").map((e) => ROOMNAME[e.room] || e.room))];
    const floors = [...new Set(mine.filter((e) => e.floor).map((e) => `${e.tower ? e.tower + "-" : ""}${e.floor}`))];
    const asked = mine.filter((e) => /callback|site_visit|pricing|enquiry/.test(e.type)).pop();
    lead = { events: mine, visits: new Set(mine.map((e) => e.session)).size };
    name = "You, on this visit"; sub = asked ? EVENT_LABEL[asked.type] : "Exploring, has not enquired yet";
    facts = [["Looked at", sampleText() || "Not chosen"], ["Floors explored", floors.slice(-4).join(", ") || "None yet"], ["Rooms in 360°", rooms.join(", ") || "None yet"],
             ["Came from", mine[0].source || "Direct"], ["Device", mine[0].device || "Desktop"]];
    events = mine.slice(-6).reverse();
  } else {
    lead = leadById("L1001");
    name = lead.name; sub = "Sample buyer · not a real person";
    const seen = [...new Set(lead.events.filter((e) => e.type === "room_360_opened").map((e) => ROOMNAME[e.room] || e.room))];
    facts = [["Looked at", `Twin towers · Tower ${lead.tower} · Floor ${lead.floor} · Home ${lead.unit}`], ["Home", "4 BHK · about 3,490 sq ft"], ["Rooms in 360°", seen.join(", ") || "None yet"],
             ["Came from", lead.source], ["Visits", `${lead.visits} in 5 days`], ["Status", lead.status], ["Owner", lead.assignedTo]];
    events = [...lead.events].reverse().slice(0, 6);
  }
  const eng = engagement(lead);
  $(".prof-av", prof).textContent = you ? "You" : name.split(" ").map((w) => w[0]).join("");
  $(".prof-name", prof).textContent = name; $(".prof-sub", prof).textContent = sub;
  $(".prof-tag", prof).textContent = `${eng.level} interest`; $(".prof-tag", prof).dataset.level = eng.level;
  $(".prof-facts", prof).innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  $(".prof-tl", prof).innerHTML = events.map((e) => { const [w, d] = evText(e); return `<li><time>${ago(e.ts)}</time><b>${w}</b>${d ? `<span>${d}</span>` : ""}</li>`; }).join("");
  const asked = events.some((e) => /callback|site_visit|pricing|enquiry/.test(e.type));
  $(".prof-next b", prof).textContent = asked ? "Call back today and offer a site visit" : events.some((e) => e.type === "room_360_opened") ? "Send the floor plan on WhatsApp" : "Invite them to explore a floor";
  $(".prof-note", prof).textContent = you ? "Built from what you did on this page. It stays in your browser." : "Sample data · Original Storey concept";
  $$(".team-mode [data-pm]").forEach((b) => b.setAttribute("aria-checked", String((b.dataset.pm === "you") === (profMode === "you"))));
  if (profMode === "you" && !mine.length) $(".prof-note", prof).textContent = "Explore a floor above and your own visit appears here. Showing a sample buyer until then.";
}
$$(".team-mode [data-pm]").forEach((b) => b.addEventListener("click", () => { profMode = b.dataset.pm; renderProfile(); }));
// Sample sales view: illustrative numbers from data.js; this visitor's floor views are added on top
function renderDash() {
  const dash = $(".dash"); if (!dash) return;
  const a = analytics(30), n = (x) => x.toLocaleString("en-IN");
  const mine = liveEvents().filter((e) => e.type === "floor_explored" && e.tower);
  mine.forEach((e) => { const f = a.floors[e.floor - 1]; if (f) f[e.tower] += 1; });
  $$("[data-k]", dash).forEach((el) => { const k = el.dataset.k; el.textContent = k === "returning" ? a.kpi[k] + "%" : k === "conversion" ? `${a.kpi[k]}% of visitors` : n(a.kpi[k]); });
  const top = [...a.floors].flatMap((f) => [["A", f.floor, f.A], ["B", f.floor, f.B]]).sort((x, y) => y[2] - x[2]);
  $(".dash-top-floor", dash).textContent = `Tower ${top[0][0]} · Floor ${top[0][1]}`;
  const max = top[0][2];
  $(".dash-bars", dash).innerHTML = top.slice(0, 5).map(([t, f, v]) => `<div title="${n(v)} views"><span>${t} · Floor ${f}</span><i class="${t === "B" ? "b" : ""}" style="width:${Math.round((v / max) * 100)}%"></i></div>`).join("");
  const pick = ["Project visit", "Floor exploration", "Enquiry", "Qualified lead", "Site visit request"], NAMES = { "Project visit": "Visited", "Floor exploration": "Explored a floor", Enquiry: "Enquired", "Qualified lead": "Qualified", "Site visit request": "Asked for a site visit" };
  const fun = pick.map((p) => a.funnel.find((f) => f.step === p)).filter(Boolean), f0 = fun[0].n;
  $(".funnel", dash).innerHTML = fun.map((f) => `<li><span>${NAMES[f.step]}</span><i style="width:${Math.max(3, Math.round((f.n / f0) * 100))}%"></i><b>${n(f.n)}</b></li>`).join("");
  const top5all = leads().filter((l) => l.sample).map((l) => ({ l, e: engagement(l) })).filter((x) => !/Converted|Lost/.test(x.l.status)).sort((x, y) => y.e.score - x.e.score);
  const top5 = [...top5all.filter((x) => x.e.level === "High").slice(0, 2), ...top5all.filter((x) => x.e.level === "Medium").slice(0, 2), ...top5all.filter((x) => x.e.level === "Low").slice(0, 1)];
  $(".leads-t tbody", dash).innerHTML = top5.map(({ l, e }) => `<tr><td><b>${l.name}</b><small>${l.source} · Home ${l.unit}</small></td><td><span class="lvl" data-level="${e.level}">${e.level}</span></td><td>${l.status}</td><td>${l.assignedTo}</td></tr>`).join("");
  const d = a.daily.map((x) => x.visitors), hi = Math.max(...d) * 1.1, W = 400, H = 120;
  const pts = d.map((v, i) => [(i / (d.length - 1)) * W, H - (v / hi) * H]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  $(".dash-svg", dash).innerHTML = `<defs><linearGradient id="dg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d9b46a" stop-opacity=".35"/><stop offset="1" stop-color="#d9b46a" stop-opacity="0"/></linearGradient></defs>
    <path d="${line} L${W},${H} L0,${H} Z" fill="url(#dg)"/><path d="${line}" fill="none" stroke="#d9b46a" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
    ${pts.map((p, i) => `<rect x="${p[0] - W / d.length / 2}" y="0" width="${W / d.length}" height="${H}" fill="transparent"><title>${new Date(a.daily[i].day).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: ${d[i]} visitors</title></rect>`).join("")}`;
}
if ($(".prof")) {
  queueMicrotask(() => { renderProfile(); renderDash(); });
  new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (renderProfile(), renderDash())), { threshold: 0.1 }).observe($(".dash"));
}
const sampleText = () => [pickState.project, pickState.home, pickState.room].filter((x) => x && x !== NONE).join(" · ");

/* ======================= Header ======================= */
const bar = $(".bar");
const onScrollBar = () => bar.classList.toggle("solid", scrollY > innerHeight * 0.6);
addEventListener("scroll", onScrollBar, { passive: true });
onScrollBar();

/* ======================= Turn-around helpers, shared by the hero and the explorer ======================= */
const orbSrc = (i) => `renders/concept-01/orbit/${String(i).padStart(2, "0")}.webp`;
const orbPre = {};
function orbPreload(src) { if (src && !orbPre[src]) { const im = new Image(); im.src = src; orbPre[src] = im; } return orbPre[src]; }
// Waits for one camera angle's picture, and fetches the next two in the direction of travel
async function orbLoad(src, pos, d, n) {
  const im = orbPreload(src);
  [1, 2].forEach((k) => orbPreload(orbSrc((pos + d * k + n) % n)));
  if (im && !im.complete) await new Promise((res) => { im.addEventListener("load", res, { once: true }); im.addEventListener("error", res, { once: true }); });
}
// Moves every floor outline to camera angle `pos`; returns the floors farthest tower first, so the nearer one is on top
function orbLayout(items, angles, pos) {
  items.forEach((it) => { it.heroPoly ||= it.poly; it.poly = it.heroPoly; });
  if (pos) for (const [t, o] of Object.entries(angles[pos].towers)) for (const f of o.floors) { const it = items.find((x) => x.id === `${t}-${f.floor}`); if (it) it.poly = f.poly; }
  const rank = (it) => -(angles[pos].towers[it.id.split("-")[0]]?.depth ?? 0);
  return items.slice().sort((p, q) => rank(p) - rank(q) || items.indexOf(p) - items.indexOf(q));
}
// Horizontal drag on `el`: one step every 40px, and the click that ends a drag is swallowed
function dragTurn(el, active, step, turning) {
  let sx = null, id = null, moved = false;
  el.addEventListener("pointerdown", (e) => { if (!active(e) || (e.pointerType === "mouse" && e.button !== 0)) return; sx = e.clientX; id = e.pointerId; moved = false; });
  addEventListener("pointermove", (e) => {
    if (sx === null || e.pointerId !== id) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 8) { moved = true; turning(true); }
    if (Math.abs(dx) >= 40) { sx = e.clientX; step(dx > 0 ? -1 : 1); }
  });
  const end = (e) => { if (e.pointerId !== id) return; sx = null; turning(false); if (moved) setTimeout(() => { moved = false; }, 0); };
  addEventListener("pointerup", end); addEventListener("pointercancel", end);
  el.addEventListener("click", (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
}

/* ======================= Hero: live floor picker on Concept 01 ======================= */
const hero = $(".hero");
const hSvg = $(".hero-svg"), hCard = $(".hero-card"), hHint = $(".hero-hint"), hRot = $(".hero-rot"), hTurn = $(".hero-turn");
let hItems = [], hOn = null, hNight = true, hMaxX = 0, hMinX = 1, hMaxY = 0, hMinY = 1;
let hAngles = null, hPos = 0, hSeq = 0, hAttract = null, hQuiet = reduce || !!EMB;
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const fine = matchMedia("(pointer: fine)").matches;
hHint.querySelector("span").textContent = fine ? "Hover a floor" : "Tap a floor";

function heroShow(id) {
  const it = hItems.find((x) => x.id === id);
  if (!it) return;
  hOn = it;
  $$("polygon", hSvg).forEach((p) => p.classList.toggle("on", p.dataset.id === id));
  $(".hc-k", hCard).textContent = it.kicker;
  $(".hc-t", hCard).textContent = it.label;
  $(".hc-f", hCard).innerHTML = it.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("") +
    `<div><dt>Sample availability</dt><dd class="st-${it.status}">${cap(it.status)}</dd></div>`;
  $(".hc-s", hCard).textContent = `Sample availability · ${cap(it.status)}`;
  hCard.hidden = false;
  heroPlace();
}
function heroBounds() {
  const pts = hItems.flatMap((it) => it.poly), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  hMinX = Math.min(...xs); hMaxX = Math.max(...xs); hMinY = Math.min(...ys); hMaxY = Math.max(...ys);
}
function heroPlace() {
  if (!hOn) return;
  const r = hSvg.getBoundingClientRect(), H = hero.getBoundingClientRect();
  const ys = hOn.poly.map(([, y]) => y), cy = r.top + ((Math.min(...ys) + Math.max(...ys)) / 2) * r.height - H.top;
  const w = hCard.offsetWidth, h = hCard.offsetHeight;
  let left = r.left + hMaxX * r.width + 28 - H.left;
  const edge = H.width - w - 16;
  if (left > edge && edge >= r.left + hMaxX * r.width - H.left + 4) left = edge;   // tight fit: slide to the screen edge
  if (left + w > H.width - 16) left = r.left + hMinX * r.width - 28 - w - H.left;
  left = Math.max(16, left);
  const copy = $(".hero-copy").getBoundingClientRect(), copyTop = copy.top - H.top;
  let top = Math.min(Math.max(84, cy - h / 2), H.height - h - 96);
  if (left < copy.right - H.left && top + h > copyTop) top = Math.max(84, copyTop - h - 12);   // never sit on the headline
  hCard.style.left = `${left}px`;
  hCard.style.top = `${top}px`;
  // the hint and the turn buttons follow the towers
  const mid = r.left + ((hMinX + hMaxX) / 2) * r.width - H.left;
  const clampX = (el) => Math.min(Math.max(mid, el.offsetWidth / 2 + 12), H.width - el.offsetWidth / 2 - 12);
  hHint.style.left = `${clampX(hHint)}px`;
  const phone = innerWidth <= 640;
  const want = Math.max(150, r.top + (hMinY + (hMaxY - hMinY) * .42) * r.height - H.top);
  hHint.style.top = `${mid < copy.right - H.left || phone ? Math.min(want, copyTop - (phone ? 78 : 30)) : want}px`;
  const under = r.top + hMaxY * r.height - H.top + 14;
  hRot.style.left = `${phone ? H.width - hRot.offsetWidth / 2 - 12 : clampX(hRot)}px`;
  hRot.style.top = `${phone ? copyTop - hRot.offsetHeight - 6 : Math.min(under, H.height - hRot.offsetHeight - 84)}px`;
}
// Attract mode: floors light up one after another, up one tower then the other, until the visitor does anything
function heroStop() {
  hQuiet = true; clearInterval(hAttract); hAttract = null;
  hCard.setAttribute("aria-live", "polite");
}
function heroStart() {
  if (hQuiet) return;
  const seq = ["A", "B"].flatMap((t) => hItems.filter((it) => it.id.startsWith(t)).map((it) => it.id));
  let k = 0;
  hCard.setAttribute("aria-live", "off");
  heroShow(seq[0]);
  hAttract = setInterval(() => { if (!document.hidden && !$(".sr").open) heroShow(seq[(k = (k + 1) % seq.length)]); }, 700);
}
const heroTouched = () => { heroStop(); hHint.hidden = true; };
["pointermove", "pointerdown", "touchstart", "wheel"].forEach((t) => hero.addEventListener(t, heroStop, { passive: true }));
addEventListener("keydown", heroStop);
addEventListener("scroll", heroStop, { passive: true, once: true });

OVERLAYS.c01floors().then(({ items }) => {
  hItems = items;
  for (const it of items) {
    const p = document.createElementNS(SVGNS, "polygon");
    p.setAttribute("points", it.poly.map(([x, y]) => `${x},${y}`).join(" "));
    p.setAttribute("class", it.status);
    p.setAttribute("tabindex", "0");
    p.setAttribute("role", "button");
    p.setAttribute("aria-label", `${it.kicker}, ${it.label}, ${it.status}`);
    p.dataset.id = it.id;
    const show = () => { heroTouched(); heroShow(it.id); };
    const pick = () => { play("pick"); show(); track("floor_explored", { project: "twin-towers", tower: it.id.split("-")[0], floor: Number(it.id.split("-")[1]) }); openExplorer(0, 1, { picked: it, night: hNight }); };
    p.addEventListener("click", pick);
    p.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    p.addEventListener("focus", show);
    p.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(); });
    it.el = p;
    hSvg.appendChild(p);
  }
  heroBounds();
  hHint.hidden = false;
  heroShow("A-18");
  heroStart();
  json(R("concept-01", "orbit.json")).then((d) => {
    hAngles = d.angles; hRot.hidden = false; heroPlace();
    orbPreload(orbSrc(1)); orbPreload(orbSrc(hAngles.length - 1));
  }).catch(() => {});
}).catch(() => {});

// Turn the towers: the same 24 camera angles as the explorer
function heroDraw() {
  for (const it of orbLayout(hItems, hAngles, hPos)) { it.el.setAttribute("points", it.poly.map(([x, y]) => `${x},${y}`).join(" ")); hSvg.appendChild(it.el); }
  hTurn.hidden = hPos === 0;
  if (hPos) hTurn.src = orbSrc(hPos);
  hero.classList.toggle("is-turned", hPos !== 0);
  heroBounds(); heroPlace();
}
async function heroGo(d) {
  if (!hAngles) return;
  heroStop();
  const n = hAngles.length, seq = ++hSeq;
  hPos = (hPos + d + n) % n;
  if (hPos && !hNight) heroTime(true);   // the turn-around pictures are dusk only
  await orbLoad(hPos ? orbSrc(hPos) : null, hPos, d, n);
  if (seq === hSeq) heroDraw();
}
hRot.addEventListener("click", (e) => { const b = e.target.closest("[data-hr]"); if (b) { play("pick"); heroGo(Number(b.dataset.hr)); } });
dragTurn(hero, (e) => hAngles && !e.target.closest(".hero-copy, .hero-foot, .hero-rot"), heroGo, (on) => hero.classList.toggle("turning", on));
addEventListener("resize", heroPlace);
document.fonts?.ready.then(heroPlace);
function heroTime(night) {
  hNight = night;
  $$("[data-ht]").forEach((x) => x.setAttribute("aria-checked", String((x.dataset.ht === "night") === night)));
  hero.classList.toggle("is-day", !night);
}
$$("[data-ht]").forEach((b) => b.addEventListener("click", () => {
  heroTime(b.dataset.ht === "night");
  if (!hNight && hPos) { hPos = 0; hSeq++; heroDraw(); }
}));
// Concept strip under the hero buttons
const STRIP = { "concept-01": "Twin towers", "concept-02": "Villas", "concept-03": "Park plots", "concept-04": "Workspace", "concept-05": "Township" };
$(".hero-strip").innerHTML = CONCEPTS.map((c, i) => `<li><button type="button" data-i="${i}" aria-label="Explore ${c.title}"><img alt="" width="88" height="56" decoding="async" src="renders/thumbs/${c.id}.webp"><span>${STRIP[c.id]}</span></button></li>`).join("");
$(".hero-strip").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) openExplorer(Number(b.dataset.i)); });

/* ======================= Work grid ======================= */
const KIND = { "concept-01": "Apartments", "concept-02": "Villas", "concept-03": "Plots", "concept-04": "Workspace", "concept-05": "Township" };
// Concepts: a list on the left, one large preview on the right. Hover previews (after a short pause), click or arrows select.
const cxList = $(".cx-list"), cxView = $(".cx-view");
let cxCur = -1, cxHover;
cxList.innerHTML = CONCEPTS.map((c, i) => `<button type="button" role="tab" id="cx-${i}" aria-selected="false" tabindex="-1" data-i="${i}">
  <span class="cx-n">${String(i + 1).padStart(2, "0")}</span><span class="cx-t"><b>${c.title}</b><small>${KIND[c.id]}, ${c.place.split(",")[0]}</small></span></button>`).join("");
const cxBtns = $$("button", cxList);
function showConcept(i, focus) {
  if (i === cxCur) return;
  cxCur = i;
  const c = CONCEPTS[i];
  cxBtns.forEach((b, j) => { b.setAttribute("aria-selected", String(j === i)); b.tabIndex = j === i ? 0 : -1; });
  if (focus) cxBtns[i].focus();
  cxView.setAttribute("aria-labelledby", `cx-${i}`);
  cxView.classList.remove("in"); void cxView.offsetWidth; cxView.classList.add("in");
  cxPics = () => { setPic($(".p-day", cxView), c.id, c.card.day); setPic($(".p-night", cxView), c.id, c.card.night); $(".p-day", cxView).alt = c.title; };
  if (cxNear) cxPics();
  $(".cx-media", cxView).setAttribute("aria-label", `Explore ${c.title}`);
  $(".p-tag", cxView).textContent = KIND[c.id];
  $(".p-title", cxView).textContent = c.title;
  $(".p-num", cxView).textContent = c.num;
  $(".p-place", cxView).textContent = c.place;
  $(".p-text", cxView).textContent = c.text;
  $(".p-facts", cxView).innerHTML = c.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  $(".cx-jump", cxView).innerHTML = `<button class="btn btn-brass" type="button" data-k="0">Explore</button>` +
    LEVELS[c.id].slice(1).map((l, k) => `<button class="cx-chip" type="button" data-k="${k + 1}">${l}</button>`).join("");
}
cxList.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showConcept(Number(b.dataset.i)); });
cxList.addEventListener("pointerover", (e) => {
  const b = e.target.closest("button"); if (!b || e.pointerType !== "mouse") return;
  clearTimeout(cxHover); cxHover = setTimeout(() => showConcept(Number(b.dataset.i)), 140);
});
cxList.addEventListener("pointerleave", () => clearTimeout(cxHover));
cxList.addEventListener("keydown", (e) => {
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (d) { e.preventDefault(); showConcept((cxCur + d + CONCEPTS.length) % CONCEPTS.length, true); }
});
$(".cx-media").addEventListener("click", () => openExplorer(cxCur));
$(".cx-jump").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) openExplorer(cxCur, Number(b.dataset.k)); });
let cxNear = false, cxPics = () => {};
// Phones: one swipeable card per concept, all five in reach
const cxCards = $(".cx-cards");
function buildCards() {
  if (!cxCards || cxCards.childElementCount) return;
  cxCards.innerHTML = CONCEPTS.map((c, i) => `<article class="cc" role="listitem">
    <button class="cc-media" type="button" data-i="${i}" aria-label="Explore ${c.title}"><img alt="" loading="lazy" decoding="async"><span class="p-tag">${KIND[c.id]}</span></button>
    <div class="cc-body"><p class="cc-num">${c.num}</p><h3>${c.title}</h3><p class="cc-place">${c.place}</p><p class="cc-text">${c.text.split(". ")[0]}.</p>
    <div class="cc-acts"><button class="btn btn-brass" type="button" data-i="${i}">Explore</button>${LEVELS[c.id].slice(1, 3).map((l, k) => `<button class="cx-chip" type="button" data-i="${i}" data-k="${k + 1}">${l}</button>`).join("")}</div></div></article>`).join("");
  $$(".cc", cxCards).forEach((el, i) => setPic($("img", el), CONCEPTS[i].id, CONCEPTS[i].card.day));
  $$("button[data-i]", cxCards).forEach((b) => b.addEventListener("click", () => openExplorer(Number(b.dataset.i), Number(b.dataset.k || 0))));
  const dots = $(".cx-dots"); dots.innerHTML = CONCEPTS.map(() => "<i></i>").join("");
  const mark = () => { const w = cxCards.firstElementChild.offsetWidth + 12; const k = Math.round(cxCards.scrollLeft / w); $$("i", dots).forEach((d, i) => d.classList.toggle("on", i === k)); };
  cxCards.addEventListener("scroll", mark, { passive: true }); mark();
}
queueMicrotask(() => showConcept(0)); // LEVELS is defined further down
new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { cxNear = true; cxPics(); if (innerWidth <= 640) queueMicrotask(buildCards); io.disconnect(); } }, { rootMargin: "700px 0px" }).observe($("#work"));
addEventListener("resize", () => { if (cxNear && innerWidth <= 640) buildCards(); });
CONCEPTS.forEach((c, i) => {
  const f = document.createElement("li");
  f.innerHTML = `<button type="button">${c.title}, ${c.place.split(",")[0]}</button>`;
  $("button", f).addEventListener("click", () => openExplorer(i));
  $(".foot-concepts").appendChild(f);
});

// "Built for villas" and the like select that concept
$$(".built-for button").forEach((b) => b.addEventListener("click", () => {
  showConcept(Object.values(KIND).indexOf(b.dataset.filter));
  $("#work").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
}));

// Images marked data-photo use the photoreal version when it exists
$$("img[data-photo]").forEach((img) => {
  const [c, f] = img.dataset.photo.split("/");
  if (img.classList.contains("hero-day")) {
    const later = () => setTimeout(() => !img.src && setPic(img, c, f), 1200);
    document.readyState === "complete" ? later() : addEventListener("load", later, { once: true });
    $$("[data-ht]").forEach((b) => b.addEventListener("click", () => !img.src && setPic(img, c, f)));
  } else setPic(img, c, f);
});

$$("[data-open-concept]").forEach((b) => b.addEventListener("click", () => openExplorer(Number(b.dataset.openConcept), Number(b.dataset.view || 0))));
$$("[data-demo]").forEach((b) => b.addEventListener("click", () => openExplorer(0, 0, { night: hNight, picked: hOn })));

/* ======================= What your buyer does: a short film from the Concept 01 model, then the booking sheet ======================= */
const phone = $(".phone");
if (phone) {
  const film = $(".ph-film", phone), chip = $(".ph-chip", phone), bar = $(".ph-bar i", phone), steps = $$(".bsteps button");
  // where each step starts in buyer.mp4 (seconds); step 4 is the booking sheet after the film ends
  const STARTS = [0, 2.2, 4.6], SHEET_MS = 4200;
  const CHIPS = ["Tower A · Floor 18 · Available", "4 BHK · about 3,490 sq ft", "Living room · step inside", "Saturday · 11 AM · Site visit booked"];
  let step = -1, visible = false, sheetTimer = null;
  const setStep = (k) => {
    if (k === step) return; step = k;
    phone.dataset.step = k;
    steps.forEach((b, i) => b.setAttribute("aria-current", String(i === k)));
    chip.classList.remove("in"); void chip.offsetWidth; chip.textContent = CHIPS[k]; chip.classList.add("in");
  };
  const tick = () => { if (!film.duration) return; bar.style.transform = `scaleX(${film.currentTime / film.duration})`; setStep(film.currentTime >= STARTS[2] ? 2 : film.currentTime >= STARTS[1] ? 1 : 0); };
  const playFrom = (t) => {
    clearTimeout(sheetTimer); phone.classList.remove("sheet");
    if (!film.src) film.src = film.dataset.src;
    film.currentTime = t; film.play().catch(() => {});
  };
  const showSheet = () => {
    film.pause(); setStep(3); bar.style.transform = "scaleX(1)";
    phone.classList.remove("sheet"); void phone.offsetWidth; phone.classList.add("sheet");
    clearTimeout(sheetTimer); if (!reduce && visible) sheetTimer = setTimeout(() => playFrom(0), SHEET_MS);
  };
  film.addEventListener("timeupdate", tick);
  film.addEventListener("ended", showSheet);
  steps.forEach((b) => b.addEventListener("click", () => { const k = Number(b.dataset.s); k === 3 ? showSheet() : playFrom(STARTS[k]); }));
  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    if (visible && !reduce) {
      if (phone.classList.contains("sheet")) { clearTimeout(sheetTimer); sheetTimer = setTimeout(() => playFrom(0), SHEET_MS); }   // back on screen during the sheet: carry on looping
      else playFrom(step > 0 && step < 3 ? film.currentTime : 0);
    }
    if (!visible) { film.pause(); clearTimeout(sheetTimer); }
  }, { threshold: 0.35 }).observe(phone);
  setStep(0);
}

/* ======================= Mobile menu ======================= */
const menuBtn = $(".menu-btn"), nav = $("#nav");
menuBtn.addEventListener("click", () => {
  const open = !nav.classList.contains("open");
  nav.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.textContent = open ? "Close" : "Menu";
});
$$("a", nav).forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); menuBtn.textContent = "Menu"; }));

/* ======================= Showroom ======================= */
// Every project opens full screen: a level switcher on top, numbered pins and room cards, a time-of-day slider,
// and rooms that open as a 360 card with a compass. Levels are each concept's `views`.
const LEVELS = {
  "concept-01": ["Residences", "Floor plan", "Podium"],
  "concept-02": ["Villas", "Arrival", "Floor plan", "Living room"],
  "concept-03": ["Masterplan", "Gate", "Inner street", "Sample home"],
  "concept-04": ["Floors", "Floor plan", "Inside"],
  "concept-05": ["Phases", "Central park", "High street", "Sample apartment"],
};
const PICK_HINT = { "concept-01": "Tap a floor", "concept-02": "Choose a villa", "concept-03": "Choose a plot", "concept-04": "Tap a floor", "concept-05": "Choose a phase" };
// Where to go after a pick, and what the button says
const NEXT = { "concept-01": [1, "Lift the roof"], "concept-02": [1, "View the villa exterior"], "concept-03": [3, "See a sample home"], "concept-04": [1, "View floor plan"], "concept-05": [1, "Explore the park"] };
const FX = { "concept-01": [0.66, 0.5, 0.5], "concept-04": [0.45, 0.5, 0.5] };
const ROOMS = {
  "concept-01": [
    { id: "living", thumb: "renders/concept-01/thumb_living.jpg", name: "Living room", line: "820 sq ft", file: "renders/concept-01/pano_living.jpg", night: "renders/concept-01/pano_living_night.jpg" },
    { id: "master", thumb: "renders/concept-01/thumb_master.jpg", name: "Main bedroom", line: "300 sq ft", file: "renders/concept-01/pano_master.jpg" },
    { id: "dining", thumb: "renders/concept-01/thumb_dining.jpg", name: "Dining", line: "306 sq ft", file: "renders/concept-01/pano_dining.jpg" },
    { id: "kitchen", thumb: "renders/concept-01/thumb_kitchen.jpg", name: "Kitchen", line: "221 sq ft", file: "renders/concept-01/pano_kitchen.jpg", yaw: 162 },
    { id: "deck", thumb: "renders/concept-01/thumb_deck.jpg", name: "Deck", line: "286 sq ft", file: "renders/concept-01/pano_deck.jpg", yaw: 180 },
    { id: "multi", thumb: "renders/concept-01/thumb_multi.jpg", name: "Multipurpose room", line: "250 sq ft", file: "renders/concept-01/pano_multi.jpg", yaw: 162 },
    { id: "closet", thumb: "renders/concept-01/thumb_closet.jpg", name: "Walk-in closet", line: "89 sq ft", file: "renders/concept-01/pano_closet.jpg", yaw: 262 },
    { id: "mbath", thumb: "renders/concept-01/thumb_mbath.jpg", name: "Main bathroom", line: "127 sq ft", file: "renders/concept-01/pano_mbath.jpg", yaw: 180 },
    { id: "bed4", thumb: "renders/concept-01/thumb_bed4.jpg", name: "Bedroom 4", line: "235 sq ft", file: "renders/concept-01/pano_bed4.jpg", yaw: 108 },
    { id: "lobby", thumb: "renders/concept-01/thumb_lobby.jpg", name: "Private lift lobby", line: "59 sq ft", file: "renders/concept-01/pano_lobby.jpg", yaw: 180 },
  ],
  "concept-02": [{ id: "living", thumb: "renders/concept-02/thumb_living.jpg", name: "Living room", line: "Double height, opens to the pool", file: "renders/concept-02/pano_living.jpg" }],
  "concept-03": [{ id: "living", thumb: "renders/concept-03/thumb_living.jpg", name: "Living room", line: "Show home interior", file: "renders/concept-03/pano_home.jpg" }],
  "concept-04": [{ id: "open", thumb: "renders/concept-04/thumb_open.jpg", name: "Open workspace", line: "Sample office layout · Floor 6", file: "renders/concept-04/pano_workspace.jpg" }],
  "concept-05": [{ id: "living", thumb: "renders/concept-01/thumb_living.jpg", name: "Living room", line: "Phase 1 apartment", file: "renders/concept-01/pano_living.jpg", night: "renders/concept-01/pano_living_night.jpg" }],
};
const panoSrc = (f) => W(PANO_CHECKED.has(f) ? f.replace(/\/([^/]+)$/, "/photo/$1") : f);
const pad = (n) => String(n).padStart(2, "0");

const sr = $(".sr"), stage = $(".sr-stage"), art = $(".sr-art");
const sA = $(".sr-a"), sB = $(".sr-b"), sSvg = $(".sr-svg"), sSpots = $(".sr-spots");
const sCard = $(".sr-card"), sHint = $(".sr-hint"), sLevels = $(".sr-levels"), sRooms = $(".sr-rooms");
const sTime = $(".sr-time"), sRange = $("input", sTime), sClock = $(".sr-clock");
// On phones the slider becomes one sun / moon button
$$("svg", sTime).forEach((svg) => svg.addEventListener("click", () => { if (innerWidth <= 640) setTod(tod > 50 ? 0 : 100); }));
const sProjects = $(".sr-projects"), sRoom = $(".sr-room");
let concept = null, ci = 0, viewIdx = 0, overlayData = null, selected = null, picked = null, pendingSel = null, tod = 100;

function layoutArt() {
  const sw = stage.clientWidth, sh = stage.clientHeight;
  const W = Math.max(sw, sh * 16 / 9), H = W * 9 / 16;
  art.style.width = `${W}px`; art.style.height = `${H}px`; art.style.top = `${(sh - H) / 2}px`;
  stage.scrollLeft = (W - sw) * ((FX[concept?.id] || [])[viewIdx] ?? 0.5);
}
addEventListener("resize", () => sr.open && layoutArt());

function setTod(v) {
  tod = v; sRange.value = v; sr.classList.toggle("dusk", v > 50);
  sB.style.opacity = sB.getAttribute("src") ? v / 100 : 0;
  const m = Math.round(16.5 * 60 + (v / 100) * 165); // 4:30 PM to 7:15 PM
  const hh = Math.floor(m / 60), mm = m % 60;
  sClock.textContent = `${hh > 12 ? hh - 12 : hh}:${pad(mm)} PM`;
}
sRange.addEventListener("input", () => setTod(Number(sRange.value)));

function openExplorer(i, k = 0, opts = {}) {
  if (!sr.open) { sr.showModal(); if (!EMB && history.state?.sr !== 1) history.pushState({ sr: 1 }, ""); if (!EMB || soundOn()) play("open"); }
  loadProject(i, k, opts);
}
function loadProject(i, k = 0, opts = {}) {
  ci = i; concept = CONCEPTS[i]; picked = null;
  $(".sr-pt").textContent = concept.title;
  $(".sr-ps").textContent = `${concept.place}, ${KIND[concept.id]} · Original Storey concept · Not for sale`;
  picked = opts.picked || null;
  track("project_viewed", { project: PROJ[concept.id] });
  setSample({ project: concept.title, home: picked ? `${picked.kicker} · ${picked.label}` : NONE, room: NONE });
  sLevels.innerHTML = LEVELS[concept.id].map((l, j) => `<button type="button" data-k="${j}">${l}</button>`).join("");
  $$(".sr-pj button").forEach((b, j) => b.setAttribute("aria-current", String(j === i)));
  pendingSel = opts.sel || null;
  if (opts.night !== undefined) setTod(opts.night ? 100 : 0);
  showView(k, null, true);
}
sLevels.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showView(Number(b.dataset.k), e); });

// Leave with a zoom toward where they clicked, arrive with a soft settle
function drawItems(items) {
  sSvg.innerHTML = items.map((it) => `<polygon class="${it.status || "none"}" data-id="${it.id}" tabindex="0" role="button" aria-label="${it.kicker ? it.kicker + ", " : ""}${it.label}" points="${it.poly.map(([x, y]) => `${x},${y}`).join(" ")}"/>`).join("");
}
async function showView(k, ev, instant) {
  if (ev) play("pick");
  if (!instant && !reduce) {
    const r = art.getBoundingClientRect();
    const x = ev?.clientX ?? innerWidth / 2, y = ev?.clientY ?? innerHeight / 2;
    art.style.setProperty("--ox", `${((x - r.left) / r.width) * 100}%`); art.style.setProperty("--oy", `${((y - r.top) / r.height) * 100}%`);
    sr.classList.add("out");
    await new Promise((res) => setTimeout(res, 420));
  }
  viewIdx = k;
  const v = concept.views[k];
  const fv = v.floors ? v.floors[floorPick[concept.id] ?? v.floorDefault ?? 0] : null;
  $$("button", sLevels).forEach((b, j) => b.setAttribute("aria-current", String(j === k)));
  sCard.hidden = true; sCard.classList.remove("pinned"); selected = null; overlayData = null; unitSel = null; sSvg.classList.remove("show-status"); $(".sr-find").hidden = true; sSvg.classList.remove("filtering");
  sSvg.innerHTML = ""; sSpots.innerHTML = "";
  orbitReset();
  const loaded = new Promise((res) => { sA.onload = res; sA.addEventListener("error", res, { once: true }); setTimeout(res, 8000); });
  const slow = setTimeout(() => sr.classList.add("loading"), 200);
  loaded.then(() => { clearTimeout(slow); sr.classList.remove("loading"); });
  setPic(sA, concept.id, fv?.day || v.day, v.fallback, v.raw);
  sA.alt = `${concept.title}: ${LEVELS[concept.id][k]}`;
  if (v.night) { setPic(sB, concept.id, v.night, undefined, v.raw); sTime.hidden = false; } else { sB.removeAttribute("src"); sTime.hidden = true; }
  setTod(tod);
  await loaded;
  layoutArt();
  if (innerWidth <= 640 && !(concept.id === "concept-01" && v.overlay) && !sessionStorage.getItem("storey.cue") && art.offsetWidth > stage.clientWidth * 1.3) {
    try { sessionStorage.setItem("storey.cue", "1"); } catch {}
    const cue = document.createElement("span"); cue.className = "sr-cue"; cue.textContent = "Swipe to look across"; sr.append(cue); setTimeout(() => cue.remove(), 3400);
  }
  sr.classList.remove("out");
  if (!reduce) { sr.classList.add("in"); void art.offsetWidth; sr.classList.remove("in"); }

  const pickLevel = !!v.overlay;
  sHint.textContent = pickLevel ? PICK_HINT[concept.id] : concept.id === "concept-01" && k === 1 ? "Tap the home to see its size and availability." : fv ? fv.hint : "";
  renderFloorPicker(k, v);
  $(".sr-k").textContent = pickLevel ? `${concept.num}, ${concept.type}` : picked ? `${concept.title}, ${LEVELS[concept.id][k]}` : `${concept.num}, ${LEVELS[concept.id][k]}`;
  $(".sr-title").textContent = pickLevel || !picked ? concept.title : `Explore ${picked.label}`;
  renderRooms(pickLevel);

  if (v.overlay) {
    try {
      overlayData = await OVERLAYS[v.overlay]();
      if (concept.views[viewIdx] !== v) return;
      sSvg.classList.toggle("show-status", !!overlayData.statusVisible);
      drawItems(overlayData.items);
      const first = pendingSel || picked?.id;
      if (first) select(first, true);
      pendingSel = null;
      renderFind();
      if (v.overlay === "c01floors") orbitInit(v);
    } catch { sHint.textContent = "This view is still rendering."; }
  }
  if (concept.id === "concept-01" && k === 1) {
    drawUnits();
    const d = await json(R("concept-01", "hotspots.json")).catch(() => ({ rooms: [] }));
    d.rooms.forEach((r, n) => addPin(r.x, r.y, n + 1, `${r.name}, ${fmt(r.sqft)} sq ft`, ROOMS["concept-01"].find((x) => x.id === r.id)));
  } else if (v.spots === "plan") {
    // pins, seat counts and areas all come from the same Blender model as the image (plan.json)
    const d = await json(R(concept.id, fv?.json || "plan.json")).catch(() => ({ pins: [] }));
    const link = { desks: ROOMS["concept-04"]?.[0], living: ROOMS["concept-02"]?.[0] };
    d.pins.forEach((z, n) => addPin(z.x, z.y, n + 1, z.name + (z.seats ? `, ${z.seats} seats` : z.sqft ? `, about ${fmt(z.sqft)} sq ft` : ""), link[z.id] || null));
  }
}
/* Twin towers: turn around the towers (24 camera angles, floor polygons re-projected per angle) */
const sTurn = $(".sr-turn");
let orbit = null, orbPos = 0, orbSeq = 0, orbHero = "";
function orbitReset() {
  orbit = null; orbPos = 0; orbSeq++; sr.classList.remove("turn-on", "orbiting", "turning"); sTurn.hidden = true;
}
async function orbitInit(v) {
  try {
    const d = await json(R("concept-01", "orbit.json"));
    if (concept.views[viewIdx] !== v || !overlayData) return;
    orbit = d.angles; orbHero = sA.getAttribute("src") || "";
    sr.classList.add("turn-on"); sTurn.hidden = false;
    orbPreload(orbSrc(1)); orbPreload(orbSrc(orbit.length - 1));
  } catch { orbit = null; }
}
function orbitDraw() {
  drawItems(orbLayout(overlayData.items, orbit, orbPos));
  $$("polygon", sSvg).forEach((p) => p.classList.toggle("sel", !!selected && p.dataset.id === selected.id));
  if (selected && !sCard.hidden) { const [x, y] = polyPoint(selected); placeCard(x, y); }
  applyFind();
}
async function orbitGo(d) {
  if (!orbit) return;
  const n = orbit.length, seq = ++orbSeq;
  orbPos = (orbPos + d + n) % n;
  sTurn.classList.add("used");
  const pos = orbPos, src = pos === 0 ? orbHero : orbSrc(pos);
  await orbLoad(src, pos, d, n);
  if (seq !== orbSeq || !orbit) return;
  sA.removeAttribute("srcset"); sA.src = src;
  sr.classList.toggle("orbiting", pos !== 0);
  if (pos === 0) setTod(tod);
  orbitDraw();
}
sTurn.addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { play("pick"); orbitGo(Number(b.dataset.t)); } });
dragTurn(stage, () => !!orbit, orbitGo, (on) => sr.classList.toggle("turning", on));
sr.addEventListener("keydown", (e) => {
  if (!orbit || e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  if (e.target.closest("input, select, textarea")) return;
  e.preventDefault(); orbitGo(e.key === "ArrowRight" ? 1 : -1);
});
/* "Choose a floor": towers by tower and floor, the villa by storey, the workspace by floor */
const floorPick = {};
async function renderFloorPicker(k, v) {
  const box = $(".sr-floor"), sel = $("select", box);
  let html = "";
  if (concept.id === "concept-01" && k === 1) {
    const items = (await OVERLAYS[concept.views[0].overlay]().catch(() => ({ items: [] }))).items;
    html = ["A", "B"].map((t) => `<optgroup label="Tower ${t}">${items.filter((it) => it.id.startsWith(t + "-")).sort((a, b) => parseInt(b.id.slice(2)) - parseInt(a.id.slice(2)))
      .map((it) => `<option value="${it.id}"${it.id === (picked?.id || floorCtxId()) ? " selected" : ""}>Tower ${t} · ${it.label}${it.status ? " · " + cap(it.status) : ""}</option>`).join("")}</optgroup>`).join("");
    sel.onchange = () => { play("pick"); picked = items.find((it) => it.id === sel.value); const [tw, fl] = sel.value.split("-"); track("floor_explored", { project: "twin-towers", tower: tw, floor: Number(fl) }); showView(1); };
  } else if (v.floors) {
    const cur = floorPick[concept.id] ?? v.floorDefault ?? 0;
    html = v.floors.map((f, i) => `<option value="${i}"${i === cur ? " selected" : ""}>${f.name}</option>`).join("");
    sel.onchange = () => { play("pick"); floorPick[concept.id] = Number(sel.value); showView(viewIdx); };
  }
  if (concept.views[viewIdx] !== v) return;
  sel.innerHTML = html; box.hidden = !html;
  if (html && concept.id === "concept-04") $(".sr-title").textContent = `Explore ${v.floors[floorPick[concept.id] ?? v.floorDefault].name}`;
}

/* One home per floor: its outline, its card, and requests that create a lead */
const floorCtxId = () => picked?.id || "A-12";   // the floor shown when none is picked; the picker and the heading both use it
const floorCtx = () => { const [tower, floor] = floorCtxId().split("-"); return { project: "twin-towers", tower, floor: Number(floor) }; };
let unitSel = null;
function drawUnits() {
  const { tower, floor } = floorCtx();
  track("floorplan_opened", floorCtx());
  if (!picked) $(".sr-title").textContent = `Explore Floor ${floor}`;
  sSvg.classList.add("show-status");
  sSvg.innerHTML = floorUnits(tower, floor).map((u) => `<polygon class="unit ${u.status}" data-unit="${u.id}" tabindex="0" role="button" aria-label="Home ${u.id}, ${u.config}, ${STATUS_LABEL[u.status]}" points="${UNIT_POLYS[u.pos].map(([x, y]) => `${x},${y}`).join(" ")}"/>`).join("");
}
function unitCard(u, pinned) {
  const room = (ROOMS["concept-01"] || []).find((r) => u.rooms.includes(r.id));
  return `<p class="sc-k">Tower ${u.tower}, floor ${u.floor}</p>
    <p class="sc-t"><span class="sc-name">Home</span><span class="sc-big">${u.id}</span></p>
    <dl class="sc-f"><div><dt>Configuration</dt><dd>${u.config}</dd></div><div><dt>Carpet area</dt><dd>About ${fmt(u.carpet)} sq ft</dd></div><div><dt>Also</dt><dd>${u.extras}</dd></div></dl>
    <p class="sc-st ${u.status === "available" ? "available" : u.status === "sold" ? "sold" : "booked"}">Sample availability · ${STATUS_LABEL[u.status]}</p>
    ${pinned ? `<div class="sc-acts">${room ? `<button type="button" class="go" data-room="${room.id}">Step inside</button>` : ""}${saveBtn(`concept-01:${u.id}`, `Twin towers · Home ${u.id}`)}<button type="button" data-ask="pricing_requested">Request price</button></div>
    <div class="sc-acts"><button type="button" data-ask="callback_requested">Request a callback</button><button type="button" data-ask="site_visit_requested">Book a site visit</button></div>` : ""}`;
}
function selectUnit(id, ev) {
  if (ev) play("pick");
  const u = floorUnits(...Object.values(floorCtx()).slice(1)).find((x) => x.id === id); if (!u) return;
  unitSel = u;
  $$("polygon", sSvg).forEach((p) => p.classList.toggle("sel", p.dataset.unit === id));
  sCard.innerHTML = unitCard(u, true); sCard.hidden = false; sCard.classList.add("pinned");
  const r = art.getBoundingClientRect(), pts = UNIT_POLYS[u.pos];
  placeCard(r.left + Math.max(...pts.map((p) => p[0])) * r.width, r.top + (pts.reduce((a, p) => a + p[1], 0) / 4) * r.height);
  setSample({ project: "Twin towers", home: `Tower ${u.tower} · ${u.id} · ${u.config}`, room: NONE });
  track("unit_viewed", { ...floorCtx(), unit: u.id, config: u.config });
  track("configuration_selected", { ...floorCtx(), unit: u.id, config: u.config });
}
sCard.addEventListener("click", (e) => {
  const rm = e.target.closest("[data-room]");
  if (rm) { const room = ROOMS["concept-01"].find((r) => r.id === rm.dataset.room); openRoom(room, 1); return; }
  const ask = e.target.closest("[data-ask]");
  if (ask) openAsk(ask.dataset.ask);
});
/* Request sheet: name and phone, consent, creates a lead with this visit's activity */
const askEl = $(".sr-ask");
const ASK_TITLE = { pricing_requested: "Request the price", callback_requested: "Request a callback", site_visit_requested: "Book a site visit" };
function openAsk(kind) {
  askEl.dataset.kind = kind; askEl.hidden = false;
  $(".ask-t", askEl).textContent = ASK_TITLE[kind];
  $(".ask-u", askEl).textContent = unitSel ? `Home ${unitSel.id}, ${unitSel.config}, Tower ${unitSel.tower}, floor ${unitSel.floor}` : concept.title;
  $(".ask-form", askEl).hidden = false; $(".ask-done", askEl).hidden = true; $(".ask-err", askEl).textContent = "";
  if (kind === "pricing_requested") track("pricing_requested", { ...floorCtx(), unit: unitSel?.id });
  $("input[name=aname]", askEl).focus();
}
$(".ask-x").addEventListener("click", () => (askEl.hidden = true));
$(".ask-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, name = f.aname.value.trim(), phone = f.aphone.value.trim(), d = phone.replace(/\D/g, "");
  const err = !name ? "Enter your name." : d.length < 10 || d.length > 13 ? "Enter a phone number we can reach you on." : !f.aok.checked ? "Tick the box so we can contact you." : "";
  $(".ask-err", askEl).textContent = err; if (err) return;
  const kind = askEl.dataset.kind === "pricing_requested" ? "callback_requested" : askEl.dataset.kind;
  const home = $(".ask-u", askEl).textContent;
  // stored by /api/lead with what this visitor explored; the team sees it in /app (and by email if set up)
  const btn = $("button[type=submit]", f); btn.disabled = true;
  try {
    const res = await submitLead({ name, phone, kind, home });
    if (!res.ok) throw new Error(String(res.status));
  } catch { $(".ask-err", askEl).textContent = "Your request didn’t go through. Try again."; btn.disabled = false; return; }
  btn.disabled = false;
  createLead({ name, phone, kind, ctx: { ...floorCtx(), unit: unitSel?.id }, home, send: false });
  f.reset(); $(".ask-form", askEl).hidden = true; $(".ask-done", askEl).hidden = false; play("done");
});

function addPin(x, y, n, label, room) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "sr-pin" + (room ? " has360" : "");
  b.style.left = `${x * 100}%`; b.style.top = `${y * 100}%`;
  b.innerHTML = `${pad(n)}${room ? '<b class="b360">360°</b>' : ""}<span></span>`; b.lastChild.textContent = room ? `${label}, step inside` : label;
  b.setAttribute("aria-label", b.lastChild.textContent);
  b.addEventListener("click", () => (room ? openRoom(room, n) : b.classList.toggle("show")));
  sSpots.appendChild(b);
}
function renderRooms(pickLevel) {
  const rooms = pickLevel ? [] : ROOMS[concept.id] || [];
  sRooms.innerHTML = rooms.map((r, n) => `<button type="button" class="rm" role="listitem" data-n="${n}"><i style="background-image:url('${W(r.thumb)}')"></i><span><b>${r.name}</b><small>${r.line}</small></span></button>`).join("");
  $$(".rm", sRooms).forEach((b) => b.addEventListener("click", () => openRoom(rooms[Number(b.dataset.n)], Number(b.dataset.n) + 1)));
}

/* The floating card: follows the pointer over a floor, villa or plot; pins on click */
function cardHTML(it, pinned) {
  const m = it.label.match(/^(Floor|Villa|Plot)\s+(.+)$/);
  const big = m ? m[2] : "";
  const name = m ? m[1] : it.label;
  const nx = NEXT[concept.id];
  const st = it.status && it.status !== "none" ? it.status : "none";
  return `${pinned ? `<div class="sc-step"><button type="button" data-step="-1" aria-label="Previous">&lsaquo;</button><button type="button" data-step="1" aria-label="Next">&rsaquo;</button></div>` : ""}
    <p class="sc-k">${it.kicker || concept.title}</p>
    <p class="sc-t"><span class="sc-name">${big ? name : it.label}</span>${big ? `<span class="sc-big">${big}</span>` : ""}</p>
    ${it.text ? `<p class="sc-name" style="font-size:14px;margin-bottom:8px">${it.text}</p>` : ""}
    <dl class="sc-f">${it.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <p class="sc-st ${st}">${st === "none" ? "" : `Sample availability · ${cap(st)}`}</p>
    ${pinned ? `<div class="sc-acts">${nx ? `<button type="button" class="go" data-next>${nx[1]}</button>` : ""}${saveBtn(`${concept.id}:${it.id}`, `${concept.title} · ${it.kicker ? it.kicker + " · " : ""}${it.label}`)}</div>` : ""}`;
}
function placeCard(x, y) {
  const w = sCard.offsetWidth, h = sCard.offsetHeight;
  let l = x + 24, t = y - h / 2;
  if (l + w > innerWidth - 16) l = x - w - 24;
  sCard.style.left = `${Math.max(16, l)}px`; sCard.style.top = `${Math.min(Math.max(120, t), innerHeight - h - 24)}px`;
}
function polyPoint(it) {
  const r = art.getBoundingClientRect();
  const xs = it.poly.map((p) => p[0]), ys = it.poly.map((p) => p[1]);
  return [r.left + Math.max(...xs) * r.width, r.top + ((Math.min(...ys) + Math.max(...ys)) / 2) * r.height];
}
function select(id, quiet) {
  if (!quiet) play("pick");
  const it = overlayData?.items.find((x) => x.id === id);
  if (!it) return;
  selected = it; picked = it;
  if (concept.id === "concept-01") { const [tw, fl] = it.id.split("-"); track("tower_selected", { project: "twin-towers", tower: tw }); track("floor_explored", { project: "twin-towers", tower: tw, floor: Number(fl) }); }
  setSample({ project: concept.title, home: `${it.kicker ? it.kicker + " · " : ""}${it.label}`, room: NONE });
  $$("polygon", sSvg).forEach((p) => p.classList.toggle("sel", p.dataset.id === id));
  sCard.innerHTML = cardHTML(it, true); sCard.hidden = false; sCard.classList.add("pinned");
  const [x, y] = polyPoint(it); placeCard(x, y);
  if (!quiet) sHint.textContent = "";
}
sSvg.addEventListener("mousemove", (e) => {
  const p = e.target.closest("polygon");
  if (p?.dataset.unit) {
    if (unitSel?.id === p.dataset.unit) return;
    const u = floorUnits(...Object.values(floorCtx()).slice(1)).find((x) => x.id === p.dataset.unit);
    if (u) { sCard.classList.remove("pinned"); sCard.innerHTML = unitCard(u, false); sCard.hidden = false; placeCard(e.clientX, e.clientY); }
    return;
  }
  if (!p || selected?.id === p.dataset.id) return;
  if (sCard.classList.contains("pinned") && !e.target.closest("polygon")) return;
  const it = overlayData?.items.find((x) => x.id === p.dataset.id);
  if (!it) return;
  sCard.classList.remove("pinned"); sCard.innerHTML = cardHTML(it, false); sCard.hidden = false; placeCard(e.clientX, e.clientY);
});
sSvg.addEventListener("mouseleave", () => { if (unitSel) { selectUnit(unitSel.id); return; } if (selected) { sCard.innerHTML = cardHTML(selected, true); sCard.classList.add("pinned"); const [x, y] = polyPoint(selected); placeCard(x, y); } else sCard.hidden = true; });
sSvg.addEventListener("click", (e) => { const p = e.target.closest("polygon"); if (!p) return; if (p.dataset.unit) selectUnit(p.dataset.unit); else select(p.dataset.id); });
sSvg.addEventListener("keydown", (e) => { const p = e.target.closest("polygon"); if (p && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); select(p.dataset.id); } });
sCard.addEventListener("click", (e) => {
  const st = e.target.closest("[data-step]");
  if (st) { const items = overlayData.items; select(items[(items.indexOf(selected) + Number(st.dataset.step) + items.length) % items.length].id); return; }
  if (e.target.closest("[data-next]")) showView(NEXT[concept.id][0], e);
  if (e.target.closest("[data-book]")) book();
});

/* Projects menu */
$(".sr-pj").innerHTML = CONCEPTS.map((c, j) => `<li><button type="button" data-p="${j}"><img alt="" loading="lazy"><span><b>${c.title}</b><small>${KIND[c.id]}, ${c.place}</small></span></button></li>`).join("");
$$(".sr-pj img").forEach((img, j) => setPic(img, CONCEPTS[j].id, CONCEPTS[j].card.day));
const projBtn = $(".sr-proj");
function toggleProjects(on = sProjects.hidden) { if (EMB) on = false; sProjects.hidden = !on; projBtn.setAttribute("aria-expanded", String(on)); }
projBtn.addEventListener("click", () => toggleProjects());
$(".sr-pj").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { toggleProjects(false); loadProject(Number(b.dataset.p)); } });

/* Room card: 360 with a compass, and a way on to the next room */
let viewer = null, roomList = [], roomAt = 0;
async function openRoom(room, n) {
  play("open");
  roomList = ROOMS[concept.id]; roomAt = Math.max(0, roomList.indexOf(room));
  sRoom.hidden = false; toggleProjects(false);
  if (!viewer) {
    const { createViewer } = await import("./pano.js");
    viewer = createViewer($(".rc-view"));
    viewer.onTurn((deg) => { $(".rc-deg").textContent = `${Math.round(deg)}°`; $(".rc-cone").style.transform = `rotate(${deg}deg)`; });
  }
  showRoom(n);
  $(".rc-x").focus({ preventScroll: true });
}
function showRoom(n) {
  const r = roomList[roomAt];
  const where = picked ? `${concept.title}, ${picked.kicker ? picked.kicker + ", " : ""}${picked.label}` : concept.title;
  $(".rc-crumb").textContent = `${where}, room ${pad(n || roomAt + 1)} · Illustrative view`;
  setSample({ room: r.name });
  track("room_360_opened", { project: PROJ[concept.id], room: r.id, ...floorCtx() });
  $(".rc-name").textContent = r.name; $(".rc-line").textContent = r.line;
  const nxt = roomList[(roomAt + 1) % roomList.length];
  const nb = $(".rc-next"); nb.hidden = roomList.length < 2; nb.textContent = `Next room · ${nxt.name}`;
  viewer.reset(r.yaw || 0);
  viewer.load(panoSrc(r.night && tod > 50 ? r.night : r.file));
  viewer.autoTurn(reduce ? 0 : 4);
  viewer.start();
}
$(".rc-next").addEventListener("click", () => { roomAt = (roomAt + 1) % roomList.length; showRoom(); });
function closeRoom() { sRoom.hidden = true; viewer?.stop(); }
$(".rc-x").addEventListener("click", closeRoom);
sRoom.addEventListener("click", (e) => { if (e.target === sRoom) closeRoom(); });
$(".rc-book").addEventListener("click", () => book());

$(".sr-top .sr-book").addEventListener("click", () => book());
$(".sr-x").addEventListener("click", () => sr.close());
// Esc closes the room or the menu first, then the showroom
sr.addEventListener("cancel", (e) => {
  if (!sRoom.hidden) { e.preventDefault(); closeRoom(); }
  else if (!sProjects.hidden) { e.preventDefault(); toggleProjects(false); }
  else if (EMB) { e.preventDefault(); try { parent.postMessage({ source: "storey", event: "escape" }, "*"); } catch {} }   // lets the host page close its overlay
});
sr.addEventListener("close", () => { closeRoom(); toggleProjects(false); if (history.state?.sr === 1) history.back(); });
addEventListener("popstate", () => { if (sr.open) sr.close(); });

// The demo selection travels to the form as its own field, never into the visitor's notes
function setSelection(text) {
  $(".talk-form [name=selection]").value = text;
  $(".sel-text").textContent = text;
  $(".sel-line").hidden = !text;
}
$(".sel-x").addEventListener("click", () => setSelection(""));
function book() {
  if (EMB) { openAsk("site_visit_requested"); return; }
  sr.close();
  setSelection(sampleText());
  $("#talk").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  setTimeout(() => $(".talk-form input[name=name]").focus({ preventScroll: true }), 600);
}

// Package buttons pick the package in the form; the visitor's own notes are never overwritten.
$$("[data-package]").forEach((b) => b.addEventListener("click", (e) => {
  e.preventDefault();
  $(".talk-form select[name=package]").value = b.dataset.package;
  if (b.dataset.note) { const more = $(".talk-form details.more"); if (more) more.open = true; const n = $(".talk-form textarea[name=message]"); if (n && !n.value) n.value = b.dataset.note; }
  $("#talk").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  setTimeout(() => $(".talk-form input[name=name]").focus({ preventScroll: true }), 600);
}));

// Packages: swipe dots on phones
const tiers = $(".tiers"), tdots = $(".tier-dots");
if (tiers && tdots) {
  tdots.innerHTML = $$(".tier", tiers).map(() => "<i></i>").join("");
  const markT = () => { const w = tiers.firstElementChild.offsetWidth + 12; const k = Math.round(tiers.scrollLeft / w); $$("i", tdots).forEach((d, i) => d.classList.toggle("on", i === k)); };
  tiers.addEventListener("scroll", markT, { passive: true }); markT();
}

// "I'm interested in" chips keep the package field in step
const pkgSel = $(".talk-form select[name=package]");
const syncWant = () => $$(".want [data-want]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.want === pkgSel.value)));
$$(".want [data-want]").forEach((b) => b.addEventListener("click", () => { pkgSel.value = b.dataset.want; syncWant(); }));
pkgSel?.addEventListener("change", syncWant);
$$("[data-package]").forEach((b) => b.addEventListener("click", () => setTimeout(syncWant, 0)));
// Questions: five up front, the rest on request
$(".qs-toggle")?.addEventListener("click", (e) => {
  const more = $(".qs-more"), open = more.hidden; more.hidden = !open;
  e.currentTarget.setAttribute("aria-expanded", String(open));
  e.currentTarget.textContent = open ? "Show fewer questions" : `Show all ${$$(".qs details").length} questions`;
});

/* ======================= Talk to us (posts to /api/lead) ======================= */
const form = $(".talk-form");
const status = $(".form-status");
const CHECKS = {
  name: (v) => (v ? "" : "Enter your name."),
  company: (v) => (v ? "" : "Enter your company."),
  phone: (v) => { const d = v.replace(/\D/g, ""); return d.length >= 10 && d.length <= 13 && /^[+\d\s()-]+$/.test(v) ? "" : "Enter a phone number we can reach you on."; },
  email: (v) => (!v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Enter a valid email address, or leave it blank."),
};
function checkField(el) {
  const msg = CHECKS[el.name](el.value.trim());
  el.setAttribute("aria-invalid", String(!!msg));
  $("#e-" + el.name).textContent = msg;
  return !msg;
}
Object.keys(CHECKS).forEach((n) => form.elements[n].addEventListener("blur", (e) => { if (e.target.value) checkField(e.target); }));
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  status.className = "form-status"; status.textContent = "";
  const bad = Object.keys(CHECKS).map((n) => form.elements[n]).filter((el) => !checkField(el));
  if (bad.length) { if (bad[0].name === "email") $(".more").open = true; bad[0].focus(); return; }
  if (location.protocol === "file:") { status.textContent = "This form starts sending once the site is live."; status.classList.add("err"); return; }
  const btn = $("button[type=submit]", form);
  btn.disabled = true;
  status.textContent = "Sending…";
  try {
    const el = form.elements, val = (n) => (el[n] ? el[n].value : "");
    const lead = { name: val("name"), phone: val("phone"), email: val("email"), kind: "enquiry_submitted", home: val("selection"),
      extra: { company: val("company"), package: val("package"), type: val("property-type"), stage: val("stage"), location: val("location"), notes: val("message") } };
    const res = await submitLead({ ...lead, trap: val("company-website") });
    if (!res.ok) throw new Error(String(res.status));
    createLead({ ...lead, ctx: {}, send: false });
    form.reset(); setSelection("");
    status.textContent = "Thanks. We’ve received your details. We’ll contact you to discuss your project and quote."; play("done");
    status.classList.add("ok");
  } catch {
    // keep everything they typed
    status.textContent = "Your enquiry didn’t go through. Your details are still here. Try again.";
    status.classList.add("err");
  } finally { btn.disabled = false; }
});

if (CONFIG.whatsapp || CONFIG.email) {
  const direct = $(".talk-direct");
  direct.hidden = false;
  const wa = $(".wa-link"), mail = $(".mail-link"), sep = $(".mail-sep");
  if (CONFIG.whatsapp) wa.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent("Hi Storey, I'd like to talk about a project.")}`;
  else { wa.remove(); sep.remove(); direct.firstChild.textContent = "Prefer email? Write to "; }
  if (CONFIG.email) { mail.href = `mailto:${CONFIG.email}`; mail.textContent = CONFIG.email; } else { mail.remove(); sep.remove(); }
}

/* ======================= Embed: open the client's project at once ======================= */
if (EMB) {
  $$(".sr-book").forEach((b) => (b.textContent = "Book a site visit"));
  projBtn.tabIndex = -1;   // fixed to this project, so not a control
  const i = Math.max(0, CONCEPTS.findIndex((c) => c.id === EMB.project));
  openExplorer(i, Math.min(EMB.view, LEVELS[CONCEPTS[i].id].length - 1));
  requestAnimationFrame(() => document.activeElement?.blur());   // no focus ring on first view inside the host page
}

/* ======================= Sound: a soft tick for every other tap, and the mute buttons ======================= */
document.addEventListener("click", (e) => {
  const t = e.target.closest("button, a[href], summary, [role=button], [role=radio], [role=tab]");
  if (t && !t.matches(".snd")) tapLater();   // skipped when the click already made its own sound
}, true);
const sndBtns = $$(".snd");
const sndSync = () => sndBtns.forEach((b) => { b.setAttribute("aria-pressed", String(soundOn())); b.setAttribute("aria-label", soundOn() ? "Mute sounds" : "Turn sounds on"); });
sndBtns.forEach((b) => b.addEventListener("click", () => { setSound(!soundOn()); sndSync(); }));
sndSync();

/* ======================= WhatsApp everywhere, with what the visitor is looking at ======================= */
const waLink = (text) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
const waFloat = $(".wa-float"), srWa = $(".sr-wa");
if (!CONFIG.whatsapp || EMB) { waFloat?.remove(); srWa?.remove(); }
else {
  waFloat.href = waLink("Hi Storey, I'd like to talk about a project.");
  const upd = () => { srWa.href = waLink(`Hi Storey, I was exploring ${sampleText() || concept?.title || "your demo"} and would like to talk.`); };
  srWa.addEventListener("pointerdown", upd); srWa.addEventListener("focus", upd); upd();
  [srWa, waFloat].forEach((a) => a.addEventListener("click", () => track("whatsapp_opened", { project: concept ? PROJ[concept.id] || "" : "" })));
}

/* ======================= Floor stepper and tower locator in the floor picker ======================= */
const fBox = $(".sr-floor"), fSel = $("select", fBox), fLoc = $(".sr-loc", fBox);
const floorOf = (o) => Number((o.textContent.match(/Floor (\d+)/) || [])[1]);
function stepFloor(d) {
  const cur = fSel.selectedOptions[0]; if (!cur) return;
  const group = [...(cur.parentElement.tagName === "OPTGROUP" ? cur.parentElement.children : fSel.options)];
  const next = group.find((o) => floorOf(o) === floorOf(cur) + d);
  if (!next) return;
  fSel.value = next.value; fSel.dispatchEvent(new Event("change"));
}
$$(".sr-step", fBox).forEach((b) => b.addEventListener("click", () => stepFloor(Number(b.dataset.d))));
function drawLoc() {
  const groups = fSel.querySelector("optgroup") ? [...fSel.querySelectorAll("optgroup")] : [fSel];
  const cur = fSel.selectedOptions[0];
  const cols = groups.map((g) => [...g.querySelectorAll("option")].map(floorOf).filter(Boolean)).filter((c) => c.length);
  if (!cols.length || !cur) { fLoc.innerHTML = ""; return; }
  const n = Math.max(...cols.map((c) => c.length)), bh = 26 / n, w = 7, gap = 4;
  fLoc.setAttribute("viewBox", `0 0 ${cols.length * (w + gap) - gap} 28`);
  fLoc.innerHTML = cols.map((c, gi) => c.map((f) => {
    const on = groups[gi].contains(cur) && f === floorOf(cur);
    return `<rect x="${gi * (w + gap)}" y="${(28 - f * bh).toFixed(2)}" width="${w}" height="${Math.max(0.6, bh - 0.35).toFixed(2)}" rx=".4" class="${on ? "on" : ""}"/>`;
  }).join("")).join("");
}
fSel.addEventListener("change", drawLoc);
new MutationObserver(drawLoc).observe(fSel, { childList: true, subtree: true });

/* ======================= Shortlist: hearts on homes, floors, villas and plots ======================= */
const SAVE_KEY = "storey.saved";
let saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch { return []; } })();
const isSaved = (k) => saved.some((x) => x.k === k);
function saveBtn(k, label) {
  const on = isSaved(k);
  return `<button type="button" class="save" data-save="${k}" data-label="${label.replace(/"/g, "&quot;")}" aria-pressed="${on}">${on ? "Saved" : "Save"}</button>`;
}
const listBtn = $(".sr-list");
function syncList() {
  listBtn.hidden = !saved.length; $("b", listBtn).textContent = saved.length;
  listBtn.title = saved.map((x) => x.label).join("\n");
}
sCard.addEventListener("click", (e) => {
  const b = e.target.closest("[data-save]"); if (!b) return;
  const k = b.dataset.save;
  if (isSaved(k)) saved = saved.filter((x) => x.k !== k);
  else { saved.push({ k, label: b.dataset.label }); play("pick"); const [c, id] = k.split(":"); track("home_saved", { project: PROJ[c] || c, unit: id }); }
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved.slice(-12))); } catch {}
  b.setAttribute("aria-pressed", String(isSaved(k))); b.textContent = isSaved(k) ? "Saved" : "Save";
  syncList();
});
// the shortlist goes with a site-visit request, so the sales team sees every home the buyer kept
listBtn.addEventListener("click", () => {
  openAsk("site_visit_requested");
  $(".ask-u", askEl).textContent = `Shortlist: ${saved.map((x) => x.label.replace(/^[^·]+· /, "")).join(", ")}`;
});
syncList();

/* ======================= Find your home: filters that light up matching floors, villas or plots ======================= */
const findBox = $(".sr-find"), fRange = $(".sf-range", findBox), fAv = $(".sf-av input", findBox), fCount = $(".sf-count", findBox);
let fBand = "all";
const numOf = (it) => Number((it.label.match(/(\d+)/) || [])[1]);
function renderFind() {
  const items = overlayData?.items || [];
  const withStatus = items.filter((it) => it.status && it.status !== "none");
  if (items.length < 6 || !withStatus.length) { findBox.hidden = true; return; }
  const floors = items.every((it) => /^Floor/.test(it.label));
  const nums = items.map(numOf).filter(Boolean), lo = Math.min(...nums), hi = Math.max(...nums), third = Math.ceil((hi - lo + 1) / 3);
  const bands = floors ? [["all", "All floors"], ["low", `Low ${lo}–${lo + third - 1}`], ["mid", `Mid ${lo + third}–${lo + 2 * third - 1}`], ["high", `High ${lo + 2 * third}–${hi}`]] : [];
  fRange.innerHTML = bands.map(([k, t]) => `<button type="button" data-band="${k}" aria-pressed="${k === fBand}">${t}</button>`).join("");
  fRange.hidden = !bands.length;
  findBox.dataset.lo = lo; findBox.dataset.third = third; findBox.hidden = false;
  applyFind();
}
function applyFind() {
  const items = overlayData?.items || []; if (!items.length) return;
  const lo = Number(findBox.dataset.lo), t = Number(findBox.dataset.third);
  const inBand = (n) => fBand === "all" || (fBand === "low" ? n < lo + t : fBand === "mid" ? n >= lo + t && n < lo + 2 * t : n >= lo + 2 * t);
  const ok = (it) => inBand(numOf(it)) && (!fAv.checked || it.status === "available");
  const active = fBand !== "all" || fAv.checked;
  sSvg.classList.toggle("filtering", active);
  let n = 0;
  items.forEach((it) => { const m = ok(it); if (m) n++; sSvg.querySelector(`polygon[data-id="${it.id}"]`)?.classList.toggle("match", active && m); });
  const unit = /^Floor/.test(items[0].label) ? (concept.id === "concept-01" ? "homes" : "floors") : /^Villa/.test(items[0].label) ? "villas" : "plots";
  fCount.textContent = active ? `${n} of ${items.length} ${unit} match` : `${items.length} ${unit}`;
}
fRange.addEventListener("click", (e) => { const b = e.target.closest("[data-band]"); if (!b) return; fBand = b.dataset.band; $$("button", fRange).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); play("pick"); applyFind(); });
fAv.addEventListener("change", () => { play("pick"); applyFind(); });

initAnalytics({ ...CONFIG, embed: !!EMB });
