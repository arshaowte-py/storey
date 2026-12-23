// The two-line header and its full-screen menu (homepage, and developers.html on phones).
import { track } from "./data.js";

const root = document.documentElement, bar = document.querySelector(".hh"), menu = document.querySelector(".menu"), burger = bar.querySelector(".burger");
burger.addEventListener("click", () => {
  menu.showModal(); root.style.overflow = "hidden"; burger.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => menu.classList.add("is-open"));
});
const shut = () => { if (menu.open) menu.close(); };
menu.addEventListener("close", () => { menu.classList.remove("is-open"); root.style.overflow = ""; burger.setAttribute("aria-expanded", "false"); });
// capture: the menu is gone before the link jumps or the explorer opens
menu.addEventListener("click", (e) => { if (e.target.closest(".is-x, nav > *")) shut(); }, true);
menu.querySelector(".m-wa").addEventListener("click", () => track("whatsapp_opened", { project: "" }));

let lastY = scrollY;
addEventListener("scroll", () => {
  const y = scrollY;
  if (Math.abs(y - lastY) > 6) { bar.classList.toggle("away", y > lastY && y > 80); lastY = y; }
}, { passive: true });
