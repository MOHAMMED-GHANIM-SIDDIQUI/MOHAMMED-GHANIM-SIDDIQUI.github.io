import { flatPile, startPile } from "./pile.js";
import * as rooms from "./rooms.js";
import { films } from "./films.js";
const $ = (id) => document.getElementById(id);

const soon = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 500 }) : (f) => setTimeout(f, 1);

// Each room wakes up a little before you reach it.
const starts = { orders: rooms.orders, messages: rooms.messages, gate: rooms.gate, leads: rooms.leads, solar: rooms.solar, films, teaching: rooms.stack, practice: rooms.practice };
const near = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { near.unobserve(e.target); soon(() => Promise.resolve().then(starts[e.target.id]).catch(console.error)); } }, { rootMargin: "60% 0px" });
Object.keys(starts).forEach((id) => near.observe($(id)));

// The recordings play while they are on screen.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const watch = new IntersectionObserver((list) => { for (const { target, isIntersecting } of list) isIntersecting ? target.play().catch(() => {}) : target.pause(); }, { threshold: 0.35 });
  document.querySelectorAll(".tour").forEach((v) => watch.observe(v));
}

// The small bar shows when you scroll back up, between the index and the last section.
const jump = $("jump");
let before = scrollY;
addEventListener("scroll", () => {
  const up = scrollY < before - 2, down = scrollY > before + 2;
  if (!up && !down) return;
  before = scrollY;
  jump.classList.toggle("on", up && $("desk").getBoundingClientRect().bottom < innerHeight * 0.6 && $("contact").getBoundingClientRect().top > innerHeight * 0.7);
}, { passive: true });

// The contact form opens the visitor's mail app with their message filled in.
$("blank").addEventListener("submit", (e) => {
  e.preventDefault();
  const words = $("note").value.trim();
  location.href = `mailto:mgs18112001@gmail.com?subject=${encodeURIComponent("Message from your portfolio")}&body=${encodeURIComponent(words ? `${words}\n\n` : "Hi Ghanim,\n\n")}`;
});

const sizes = await (await fetch("sheets/size.json")).json();
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pile = !calm && await startPile({ root: $("desk"), heap: $("heap"), canvas: $("sheets"), tag: $("tag"), slots: [...document.querySelectorAll(".slot")], sizes }).catch((e) => { console.error(e); return null; });
if (!pile) { $("desk").classList.remove("live"); flatPile($("heap"), sizes); }
if (location.search.includes("debug")) window.pile = pile;
