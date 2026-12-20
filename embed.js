/*! Storey embed: puts a Storey 3D property explorer inside any website.
 *
 * 1. Paste once, anywhere on the page:
 *      <script src="https://storeyspaces.vercel.app/embed.js" async></script>
 *
 * 2a. Inline, where the explorer should appear:
 *      <div data-storey data-project="concept-01" data-client="yourbrand" data-accent="#2f5d50"></div>
 *
 * 2b. Or as a button that opens it full screen:
 *      <button data-storey data-mode="button" data-project="concept-01">Explore in 3D</button>
 *
 * Options (data-*): project, client, accent (hex), view (0 = first level), poster (image URL),
 *   load ("visible" = when scrolled near, default; "click" = only after a tap), height (CSS, inline only).
 *
 * Events: every key moment (project opened, floor explored, 360 room opened, site visit or callback
 * requested, enquiry sent) is passed to the page as a "storey" DOM event, pushed to dataLayer, sent to
 * gtag if present, and enquiries are sent to the Meta Pixel as Lead (site visits also as Schedule).
 * No names or phone numbers are ever passed to the page.
 */
(() => {
  if (window.__storeyEmbed) return;
  window.__storeyEmbed = true;
  const script = document.currentScript || document.querySelector('script[src*="embed.js"]');
  const HOST = script ? new URL(script.src, location.href).origin : "https://storeyspaces.vercel.app";
  const POSTERS = { "concept-01": "/renders/concept-01/stills/towers_dusk.webp" };

  const css = `
.storey-box{position:relative;width:100%;height:var(--storey-h,min(78vh,720px));min-height:460px;border-radius:16px;overflow:hidden;background:#101012;isolation:isolate}
.storey-box iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.storey-poster{position:absolute;inset:0;display:grid;place-items:center;border:0;padding:0;cursor:pointer;background:#101012 center/cover no-repeat;color:#fff;font:600 15px/1 system-ui,sans-serif}
.storey-poster::before{content:"";position:absolute;inset:0;background:linear-gradient(transparent 40%,rgba(0,0,0,.55))}
.storey-poster span{position:relative;padding:14px 22px;border-radius:999px;background:var(--storey-accent,#c9a25a);box-shadow:0 10px 30px rgba(0,0,0,.35)}
.storey-overlay{position:fixed;inset:0;z-index:2147483000;background:#0c0c0d}
.storey-overlay iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.storey-close{position:absolute;top:12px;right:12px;z-index:1;width:40px;height:40px;border-radius:50%;border:0;background:rgba(12,12,13,.7);color:#fff;font:400 24px/1 system-ui,sans-serif;cursor:pointer}
@media (max-width:640px){.storey-box{height:var(--storey-h,82vh);border-radius:12px}}`;
  const style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);

  const opts = (el) => ({
    project: el.dataset.project || "concept-01",
    client: el.dataset.client || location.hostname,
    accent: (el.dataset.accent || "").replace("#", ""),
    view: el.dataset.view || "0",
  });
  const src = (o) => `${HOST}/embed?${new URLSearchParams({ project: o.project, client: o.client, accent: o.accent, view: o.view })}`;
  const frame = (o) => {
    const f = document.createElement("iframe");
    f.src = src(o); f.title = "Explore the project in 3D";
    f.allow = "fullscreen; gyroscope; accelerometer"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    return f;
  };

  function inline(el) {
    const o = opts(el), box = document.createElement("div");
    box.className = "storey-box";
    if (el.dataset.height) box.style.setProperty("--storey-h", el.dataset.height);
    if (o.accent) box.style.setProperty("--storey-accent", "#" + o.accent);
    const poster = document.createElement("button");
    poster.type = "button"; poster.className = "storey-poster";
    poster.style.backgroundImage = `url("${el.dataset.poster || HOST + (POSTERS[o.project] || POSTERS["concept-01"])}")`;
    poster.innerHTML = "<span>Explore in 3D</span>";
    box.appendChild(poster); el.replaceChildren(box);
    const start = () => { if (box.querySelector("iframe")) return; box.appendChild(frame(o)); setTimeout(() => poster.remove(), 1200); };
    poster.addEventListener("click", start);
    if (el.dataset.load !== "click" && "IntersectionObserver" in window)
      new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: "200px" }).observe(box);
  }

  function button(el) {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const o = opts(el), ov = document.createElement("div"), x = document.createElement("button"), prev = document.documentElement.style.overflow;
      ov.className = "storey-overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Explore the project in 3D");
      x.className = "storey-close"; x.type = "button"; x.setAttribute("aria-label", "Close"); x.textContent = "\u00d7";
      const close = () => { closeOpen = null; ov.remove(); document.documentElement.style.overflow = prev; removeEventListener("keydown", esc); el.focus(); };
      const esc = (k) => k.key === "Escape" && close();
      x.addEventListener("click", close); addEventListener("keydown", esc); closeOpen = close;
      ov.append(frame(o), x); document.body.appendChild(ov); document.documentElement.style.overflow = "hidden"; x.focus();
    });
  }

  let closeOpen = null;   // closes the open full-screen overlay, if any
  // Key moments from the explorer, handed to the host page's own analytics and ad pixel
  const LEADS = new Set(["callback_requested", "site_visit_requested", "pricing_requested", "enquiry_submitted"]);
  addEventListener("message", (m) => {
    if (m.origin !== HOST || !m.data || m.data.source !== "storey") return;
    const { event, data = {} } = m.data;
    if (event === "escape") { if (closeOpen) closeOpen(); return; }
    document.dispatchEvent(new CustomEvent("storey", { detail: { event, ...data } }));
    try { (window.dataLayer = window.dataLayer || []).push({ event: "storey_" + event, ...data }); } catch (e) {}
    try { if (window.gtag) window.gtag("event", "storey_" + event, data); } catch (e) {}
    try {
      if (window.fbq && LEADS.has(event)) {
        window.fbq("track", "Lead", { content_name: data.project, content_category: event });
        if (event === "site_visit_requested") window.fbq("track", "Schedule", { content_name: data.project });
      }
    } catch (e) {}
  });

  const init = () => document.querySelectorAll("[data-storey]:not([data-storey-ready])").forEach((el) => {
    el.setAttribute("data-storey-ready", "");
    (el.dataset.mode === "button" ? button : inline)(el);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.Storey = { init };
})();
