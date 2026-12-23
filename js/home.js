// Homepage motion. One rAF loop drives the film, the concept panels, the insight card and the talk
// backdrop from one eased scroll position, and stops when nothing is moving. Layout is read only in measure().
import { track } from "./data.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const embed = root.classList.contains("embed");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (v, a, b) => clamp((v - a) / (b - a));
const out = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);

const bar = $(".hh");
$(".talk-wa").addEventListener("click", () => track("whatsapp_opened", { project: "" }));

const want = new URLSearchParams(location.search).get("package");
if (["Pilot", "Project", "Township", "Not sure yet"].includes(want)) $(".talk-form [name=package]").value = want;

/* ---------- metrics ---------- */
const film = $(".film"), stage = $(".stage"), cam = $(".cam"), breathe = $(".breathe"), canvas = $("canvas", stage), ctx = canvas.getContext("2d");
const head = $(".head"), headLines = $$(".head i"), fine = $(".fine"), scrim = $(".scrim"), wash = $(".wash"), bloom = $(".bloom"), dim = $(".dim"), sky = $(".sky"), end = $(".end"), fill = $(".fill");
const caps = $$(".cap").map((el) => ({ el, i: $$("i", el), a: Number(el.dataset.a), b: Number(el.dataset.b) }));
const panels = $$(".panel").map((el) => ({ el, card: $(".pcard", el), pics: $(".pics", el), night: $(".night", el), shade: $(".c-shade", el), top: 0 }));
const insight = $("#insight"), second = $$("#ins-h .second i"), glass = $(".glass"), rows = $$(".row"), link = $(".dash-link");
const talk = $("#talk"), talkImg = $(".talk-bg img");
let vw = 0, vh = 0, filmDist = 1, insTop = 0, insDist = 1, talkTop = 0, portrait = true, drop = 0;   // drop: how far the opening picture sits low so the headline has clean sky

/* ---------- frames ---------- */
const N = 111, PLAN = 74, ROOM = 75, INTRO = 10;
const next = $(".next");   // first room frame, laid over the plan while the camera drops in
let set = "", imgs = [], full = false, inflight = 0, at = 0, drawn = -1;
const ok = (j) => imgs[j] && imgs[j].ready;
function pump() {
  while (inflight < 4) {
    let j = -1;
    for (let i = 0; i <= INTRO && j < 0; i++) if (!imgs[i]) j = i;
    for (let i = 16; i < N && j < 0; i += 8) if (!imgs[i]) j = i;
    if (j < 0 && !imgs[N - 1]) j = N - 1;
    // after the first touch: everything else, from where the camera is now outwards
    if (full) for (let d = 0; d < N && (j < 0 || Math.abs(j - at) > d); d++) { const k = !imgs[at + d] && at + d < N ? at + d : !imgs[at - d] && at - d >= 0 ? at - d : -1; if (k >= 0) { j = k; break; } }
    if (j < 0) return;
    const im = new Image(), mine = set;
    imgs[j] = im; inflight++;
    im.decoding = "async";
    const done = (good) => { inflight--; if (mine === set) { im.ready = good; if (good && Math.abs(j - at) <= 8) { drawn = -1; kick(); } } pump(); };
    im.onload = () => done(true); im.onerror = () => done(false);
    im.src = `renders/concept-01/shot/${set}/${String(j + 1).padStart(3, "0")}.webp`;
  }
}
const fillIn = () => { if (!full) { full = true; pump(); } };

function paint(im, alpha) {
  const s = Math.max(canvas.width / im.naturalWidth, canvas.height / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
  ctx.globalAlpha = alpha; ctx.drawImage(im, (canvas.width - w) / 2, portrait ? 0 : (canvas.height - h) / 2, w, h);   // phones keep the sky
}
function frame(f) {
  if (f > PLAN && f < ROOM) f = PLAN;   // the plan and the room are laid over each other, never blended here
  // only the middle of the step is a mix, so most positions are one sharp picture
  const k = Math.floor(f), m = smooth(span(f - k, 0.35, 0.65)), t = m < 0.01 ? 0 : m > 0.99 ? 1 : m;
  if (Math.abs(k + t - drawn) < 0.004) return;
  at = Math.round(f);
  if (ok(t === 1 ? k + 1 : k)) { if (t === 1) paint(imgs[k + 1], 1); else { paint(imgs[k], 1); if (t && !ok(k + 1)) return; if (t) paint(imgs[k + 1], t); } drawn = k + t; return; }
  for (let d = 0; d < N; d++) for (const j of [k - d, k + d]) if (ok(j)) { paint(imgs[j], 1); return; }
}

function measure() {
  const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight;
  vw = w; vh = h; portrait = w / innerHeight < 0.9;
  // 265: highest tower corner under the headline, in the 600x1266 frame
  drop = portrait ? Math.max(0, head.offsetTop + head.offsetHeight + 14 - 265 * Math.max(w / 600, h / 1266) * 1.07) : 0;
  sky.style.height = `${drop + 80}px`;
  sky.style.setProperty("--solid", `${drop}px`);
  filmDist = Math.max(1, film.offsetHeight - h);
  const y = scrollY;
  const pos = (el) => el.getBoundingClientRect().top + y;
  const c = pos($("#concepts"));
  panels.forEach((p, i) => { p.top = c + i * (p.el.offsetHeight * 1.35); });
  insTop = pos(insight); insDist = Math.max(1, insight.offsetHeight - h); talkTop = pos(talk);
  const d = Math.min(devicePixelRatio || 1, 2), cw = Math.round(w * d), ch = Math.round(h * d);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; drawn = -1; }
  const s = portrait ? "p" : "w";
  if (s !== set) { set = s; imgs = []; drawn = -1; pump(); }
}

/* ---------- film ---------- */
let intro = 0, snap = 0, scrolledAt = 0;
// the camera drops in between 60% and 67% of the film
const DROP = 0.605, IN = 0.625, FULL = 0.665, LAND = 0.67;
function position(p) {
  return p < 0.64 ? intro + (PLAN - intro) * (p / 0.64) : p < LAND ? PLAN : ROOM + (N - 1 - ROOM) * span(p, LAND, 0.86);
}
function renderFilm(p, rest) {
  const f = position(p);
  // at rest, settle on a whole frame: never a doubled edge
  const to = rest ? Math.round(f) - f : 0;
  snap += (to - snap) * 0.22;
  if (Math.abs(to - snap) < 0.01) snap = to;
  frame(f + snap);

  // camera: opening offset keeps the towers under the headline; the drop through the roof; settling in the room
  let s = 1, tx = 0, ty = 0;
  const open = portrait ? 1 - smooth(span(p, 0, 0.1)) : 0;
  if (p < LAND) {
    const t = smooth(span(p, DROP, LAND));
    if (t > 0) {
      const iw = portrait ? 600 : 1600, ih = portrait ? 1266 : 900, k = Math.max(vw / iw, vh / ih);
      const px = (vw - iw * k) / 2 + iw * k * (portrait ? 0.72 : 0.61), py = portrait ? ih * k * 0.6 : (vh - ih * k) / 2 + ih * k * 0.64;
      s = 1 + 0.9 * t;
      tx = clamp(px * (1 - s) + (vw / 2 - px) * t, vw * (1 - s), 0);
      ty = clamp(py * (1 - s) + (vh / 2 - py) * t, vh * (1 - s), 0);
    } else if (open > 0) { s = 1 + 0.07 * open; tx = vw * (1 - s) / 2; ty = drop * open; }
    sky.style.opacity = open;
  } else {
    s = 1 + 0.04 * (1 - out(span(p, LAND, 0.72)));
    tx = vw * (1 - s) / 2; ty = vh * (1 - s) / 2;
    sky.style.opacity = 0;
  }
  cam.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${s})`;
  const over = p < LAND ? smooth(span(p, IN, FULL)) : 0;
  next.style.opacity = over;
  if (over > 0) { const z = 1.12 - 0.08 * span(p, IN, LAND); next.style.transform = `scale(${z})`; }
  bloom.style.opacity = 0.55 * (p < 0.645 ? smooth(span(p, DROP, 0.645)) : 1 - smooth(span(p, 0.645, 0.685)));
  const gone = span(p, 0.008, 0.07);
  headLines.forEach((el, i) => (el.style.transform = `translate3d(0,${-gone * (36 + i * 22)}px,0)`));
  head.style.opacity = fine.style.opacity = 1 - gone;
  for (const c of caps) {
    const inn = out(span(p, c.a, c.a + 0.04)), away = smooth(span(p, c.b - 0.03, c.b));
    const y = away > 0 ? -115 * away : 115 * (1 - inn);
    c.i.forEach((el) => (el.style.transform = `translate3d(0,${y}%,0)`));
    c.el.style.opacity = inn > 0 && away < 1 ? 1 : 0;
  }
  const last = smooth(span(p, 0.87, 0.93));
  const inRoom = p > 0.645;
  wash.style.opacity = inRoom ? 1 - last : 0;
  scrim.style.opacity = inRoom ? 0 : span(p, 0.08, 0.13);
  dim.style.opacity = 0.56 * last;
  end.style.opacity = last;
  end.style.visibility = last > 0.02 ? "visible" : "hidden";
  end.style.transform = `translate3d(0,${24 * (1 - last)}px,0)`;
  fill.style.transform = `scaleY(${p})`;
  stage.classList.toggle("moved", p > 0.012);
  const ink = inRoom && last < 0.35;
  stage.classList.toggle("ink", ink);
  return ink;
}

/* ---------- the rest of the page ---------- */
function renderPanels(y) {
  panels.forEach((p, i) => {
    if (y < p.top - vh * 1.2 || y > p.top + vh * 1.9) return;
    const day = span(y, p.top - vh * 0.6, p.top + vh * 0.35);
    if (p.night) { p.night.style.opacity = smooth(span(day, 0.3, 0.9)); p.pics.style.transform = `scale(${1.12 - 0.12 * day})`; }
    else p.pics.style.transform = `scale(${1 + 0.14 * span(y, p.top - vh, p.top + vh * 0.35)})`;
    const covered = i < panels.length - 1 ? span(y, p.top + vh * 0.35, p.top + vh * 1.35) : 0;
    p.card.style.transform = `scale(${1 - 0.06 * covered})`;
    p.card.style.borderRadius = `${28 * clamp(covered * 3)}px`;
    p.shade.style.opacity = 0.65 * covered;
  });
}
function renderInsight(y) {
  if (y < insTop - vh || y > insTop + insight.h) return;
  const q = clamp((y - insTop) / insDist, -1, 1);
  const two = out(span(q, 0.08, 0.24));
  second.forEach((el) => (el.style.transform = `translate3d(0,${115 * (1 - two)}%,0)`));
  const card = out(span(q, 0.18, 0.32));
  glass.style.opacity = card; glass.style.transform = `translate3d(0,${40 * (1 - card)}px,0)`;
  rows.forEach((row, i) => {
    const t = out(span(q, 0.28 + i * 0.14, 0.44 + i * 0.14)), img = row.firstElementChild.tagName === "IMG" ? row.firstElementChild : null;
    if (img) {
      img.style.opacity = clamp(t * 2); img.style.transform = `translate3d(${(i % 2 ? 1 : -1) * (1 - t) * vw * 0.6}px,0,0) scale(${1 + 0.6 * (1 - t)})`;
      row.lastElementChild.style.opacity = span(t, 0.6, 1);
    } else { row.style.opacity = t; row.style.transform = `scale(${0.9 + 0.1 * t})`; }
  });
  link.style.opacity = span(q, 0.82, 0.9);
}

/* ---------- loop ---------- */
let shown = 0, raf = 0, then = 0, started = 0, overInk = false;
function tick(now) {
  raf = 0;
  const dt = then ? Math.min(64, now - then) : 16.7; then = now;
  let moving = false;
  if (started) {   // the camera moves before it is touched
    const t = span(now - started, 0, 3000);
    intro = INTRO * out(t);
    if (t < 1) moving = true; else started = 0;
  }
  const y = scrollY;
  shown += (y - shown) * (1 - Math.pow(0.88, dt / 16.7));
  if (Math.abs(y - shown) < 0.4) shown = y; else moving = true;
  const inFilm = shown < filmDist + vh;
  const rest = !started && shown === y && now - scrolledAt > 140;
  overInk = inFilm ? renderFilm(clamp(shown / filmDist), rest) && shown < filmDist + vh * 0.9 : false;
  // keep the loop alive until the picture has settled
  if (inFilm && !rest && !started && now - scrolledAt < 400) moving = true;
  if (inFilm && rest) { const f = position(clamp(shown / filmDist)); if (Math.abs(Math.round(f) - f - snap) > 0.001) moving = true; }
  renderPanels(shown);
  renderInsight(shown);
  if (shown > talkTop - vh) talkImg.style.transform = `translate3d(0,${clamp((shown - talkTop) / vh, -1, 1) * vh * 0.06}px,0)`;
  bar.classList.toggle("ink", overInk);
  if (moving) kick(); else then = 0;
}
function kick() { if (!raf && !reduce) raf = requestAnimationFrame(tick); }

addEventListener("scroll", () => {
  scrolledAt = performance.now();
  breathe.classList.add("still");
  fillIn(); kick();
}, { passive: true });

if (embed) { /* the explorer alone: no film, no frames */ }
else if (reduce) {
  $(".still-head").setAttribute("role", "heading"); $(".still-head").setAttribute("aria-level", "1");
} else {
  insight.h = 0;
  const remeasure = () => { measure(); insight.h = insight.offsetHeight; drawn = -1; kick(); };
  remeasure();
  shown = scrollY;
  if (scrollY < 10) started = performance.now(); else intro = INTRO;
  addEventListener("resize", remeasure);
  addEventListener("load", remeasure);
  document.fonts?.ready.then(remeasure);
  ["pointerdown", "touchstart", "wheel", "keydown"].forEach((t) => addEventListener(t, fillIn, { passive: true, once: true }));
  setTimeout(fillIn, 12000);
  kick();
}
