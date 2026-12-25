// One day, driven by the scroll. This file decides where every pane of glass is and
// where the sun stands. glass.js draws them.
import { CAMERA, createGlass, place, turn } from "./glass.js?2";
import { piecesAfter, planCuts } from "./planner.js";

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const still = matchMedia("(prefers-reduced-motion:reduce)");
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t) => 1 - (1 - t) ** 4;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

/* ---------- the sheet, cut by the same planner as the glass-cut-planner project ---------- */
const ORDER = {
  wide: { stock: [3000, 1700], panes: [[1250, 900], [650, 800], [600, 800], [900, 950], [900, 750], [850, 600], [850, 550], [850, 550]] },
  tall: { stock: [1600, 2200], panes: [[800, 900], [800, 500], [800, 400], [850, 800], [750, 400], [750, 400], [900, 500], [700, 500]] },
  // The window at the end: one big pane to write on, seven around it.
  litWide: { stock: [3000, 1700], panes: [[1750, 1080], [620, 560], [630, 560], [1250, 520], [700, 620], [800, 620], [740, 620], [760, 620]] },
  litTall: { stock: [1600, 2700], panes: [[1600, 1640], [560, 560], [520, 560], [520, 560], [420, 500], [380, 500], [400, 500], [400, 500]] },
};
function planSheet({ stock: [w, h], panes }) {
  const plan = planCuts({ panes: panes.map(([pw, ph], i) => ({ id: String(i), w: pw, h: ph, rotate: false })), stock: [{ id: "sheet", w, h }] });
  const sheet = plan.sheets[0];
  const unit = (r) => ({ x: r.x / w, y: r.y / h, w: r.w / w, h: r.h / h });
  const slots = [];
  // Panes of the same size are swapped freely by the planner, so hand them out from top to bottom.
  const taken = new Set();
  panes.forEach(([pw, ph], i) => {
    const spot = sheet.placements.filter((p) => p.w === pw && p.h === ph && !taken.has(p)).sort((a, b) => a.x - b.x || a.y - b.y)[0];
    taken.add(spot);
    slots[i] = unit(spot);
  });
  const cuts = sheet.cuts.map((c) => ({ x1: c.x1 / w, y1: c.y1 / h, x2: c.x2 / w, y2: c.y2 / h, up: c.x1 === c.x2 }));
  return { slots, cuts, after: cuts.map((_, k) => piecesAfter(sheet, k).map(unit)).concat([slots]) };
}
const SHEET = Object.fromEntries(Object.entries(ORDER).map(([k, order]) => [k, planSheet(order)]));
let tall = false;
const plan = () => (tall ? SHEET.tall : SHEET.wide);

/* ---------- the page ---------- */
const canvas = $("glass");
let glass = null;
try { glass = createGlass(canvas); } catch (error) { console.warn("Flat glass:", error.message); }
const shows = [...document.querySelectorAll(".show")].map((el, i) => ({
  el, slot: el.querySelector(".slot"), media: el.querySelector(".media"), video: el.querySelector("video"), i, p: 0, side: i % 2 ? -1 : 1,
  tint: getComputedStyle(el).getPropertyValue("--tint").split(",").map((v) => +v / 255),
}));
const walls = [...document.querySelectorAll("[data-wall]")].map((el) => ({ el, colour: hex(el.dataset.wall), night: el.classList.contains("night") ? 1 : 0 }));
const labels = [...document.querySelectorAll(".stage a")];
const CLEAR = [0.80, 0.93, 0.89];
const STEPS = [2, 1.25, 1, 0.8]; // device pixels for each CSS pixel, from best to fastest
let vw = 1, vh = 1, pad = 0, dpr = 1, tier = 0, named = null, nameRect = null;
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

function measure() {
  vw = root.clientWidth;
  vh = innerHeight;
  tall = vw / vh < 0.85;
  root.classList.toggle("tall", tall);
  const y = scrollY;
  const at = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + y, w: r.width, h: r.height }; };
  for (const w of walls) w.at = at(w.el);
  for (const s of shows) s.at = at(s.slot);
  $("sheet").at = at($("sheet"));
  $("name").at = at($("name"));
  for (const id of ["stage", "window"]) { // these stick, so remember where they sit inside their holder
    const hold = $(id).closest(".hold"), a = $(id).getBoundingClientRect(), b = hold.getBoundingClientRect();
    $(id).at = { x: a.left, y: a.top - b.top, w: a.width, h: a.height, section: at(hold.parentElement), hold: b.height };
  }
  plan().slots.forEach((s, i) => Object.assign(labels[i].style, { left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%`, height: `${s.h * 100}%` }));
  if (glass) {
    pad = Math.round(vh * 0.11);
    dpr = Math.min(devicePixelRatio || 1, STEPS[tier]);
    canvas.style.height = `${vh + pad * 2}px`;
    glass.size(vw, vh + pad * 2, dpr);
    drawName();
  }
  lights();
  wake();
}

// The big name is drawn on the wall, so the glass can bend it. It is the same outline the page shows without WebGL.
function drawName() {
  const svg = $("name"), box = svg.viewBox.baseVal, r = svg.at, k = Math.min(devicePixelRatio || 1, 2);
  const c = document.createElement("canvas");
  c.width = Math.ceil(r.w * k);
  c.height = Math.ceil(r.h * k);
  const g = c.getContext("2d");
  g.scale((r.w * k) / box.width, (r.h * k) / box.height);
  g.translate(-box.x, -box.y);
  g.fillStyle = "#0F2F2E";
  g.fill(new Path2D(svg.querySelector("path").getAttribute("d")));
  named = glass.picture(c, named);
  nameRect = r;
}

/* ---------- where each pane is ---------- */
// A pane of w x h that looks exactly that size on the screen when it floats at depth z.
const pose = (x, y, w, h, z, rx = 0, ry = 0, rz = 0) => { const k = (CAMERA - z) / CAMERA; return { x: x * k, y: y * k, w: w * k, h: h * k, z, rx, ry, rz }; };
const between = (a, b, t) => { const o = {}; for (const k in a) o[k] = mix(a[k], b[k], t); return o; };
const pane = (p, tint, more = {}) => ({ w: p.w, h: p.h, at: [p.x, p.y, p.z], turn: turn(p.rx, p.ry, p.rz), tint, thick: 15, cast: 1, night: 0, glow: 0, ...more });

function stuck(at) { // where a sticky box is on the screen right now
  const top = at.section.y - scrollY, end = top + at.section.h - at.hold;
  return { x: at.x, y: at.y + (top > 0 ? top : Math.min(end, 0)), w: at.w, h: at.h, q: clamp(-top / (at.section.h - at.hold)), top };
}
const middle = (r) => [r.x + r.w / 2 - vw / 2, r.y + r.h / 2 - vh / 2];

let last = 0, busy = false, born = 0;
function scene(now, dt) {
  const panes = [], marks = [];
  const t = still.matches ? 0 : now / 1000;
  const follow = still.matches ? 1 : 1 - Math.exp(-dt * 7);
  mouse.x += (mouse.tx - mouse.x) * follow;
  mouse.y += (mouse.ty - mouse.y) * follow;
  let moving = Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > 0.004;
  const [mx, my] = still.matches ? [0, 0] : [mouse.x, mouse.y];

  /* the sheet: first in front of the name, then flat on the table to be cut */
  const s = stuck($("stage").at), { cuts, after, slots } = plan();
  const flown = ease(clamp(1 - s.top / (vh * 0.9)));
  const cutting = clamp((s.q - 0.03) / 0.56) * cuts.length;
  const coloured = ease(clamp((s.q - 0.62) / 0.16));
  const [sx, sy] = middle(s);
  if (s.y + s.h > -vh * 0.4) {
    const h = $("sheet").at, [hx, hy] = middle({ ...h, y: h.y - scrollY });
    const arrive = still.matches ? 1 : out(clamp((now - born) / 1900));
    if (arrive < 1 || (flown < 0.98 && scrollY < vh * 1.4 && !still.matches)) moving = true;
    const float = 1 - flown;
    const start = pose(hx + (1 - arrive) * vw * 0.5, hy + Math.sin(t * 0.7) * 7, h.w, h.h, 210 + (1 - arrive) * 300,
      0.20 - my * 0.16 + Math.sin(t * 0.55) * 0.022, 0.50 + mx * 0.26 + Math.sin(t * 0.43) * 0.03 + (1 - arrive) * 1.2, 0.06 - (1 - arrive) * 0.3);
    const flat = pose(sx, sy, s.w, s.h, 26, -my * 0.035 * coloured, mx * 0.045 * coloured, 0);
    const whole = between(start, flat, flown);
    whole.z += Math.sin(flown * Math.PI) * 130;
    const m = turn(whole.rx, whole.ry, whole.rz);
    const n = Math.min(Math.floor(cutting), cuts.length), frac = cutting - n;
    const opening = ease(clamp((frac - 0.62) / 0.38));
    const list = after[Math.min(n + (opening > 0 ? 1 : 0), cuts.length)];
    const gap = tall ? 7 : 10;
    const open = (k) => (k < n ? 1 : k === n ? opening : 0);
    list.forEach((r, j) => {
      const inset = { l: 0, r: 0, t: 0, b: 0 };
      cuts.forEach((c, k) => {
        const g = open(k) * gap * 0.5;
        if (!g) return;
        const near = (a, b) => Math.abs(a - b) < 1e-6;
        if (c.up && r.y > c.y1 - 1e-6 && r.y + r.h < c.y2 + 1e-6) { if (near(r.x, c.x1)) inset.l = g; if (near(r.x + r.w, c.x1)) inset.r = g; }
        if (!c.up && r.x > c.x1 - 1e-6 && r.x + r.w < c.x2 + 1e-6) { if (near(r.y, c.y1)) inset.t = g; if (near(r.y + r.h, c.y1)) inset.b = g; }
      });
      const done = n >= cuts.length;
      const lift = done ? coloured * (22 + ((j * 37) % 5) * 12) : 0;
      const [w, hgt] = [r.w * whole.w - inset.l - inset.r, r.h * whole.h - inset.t - inset.b];
      const at = place(m, (r.x - 0.5) * whole.w + inset.l + w / 2, (r.y - 0.5) * whole.h + inset.t + hgt / 2, lift, [whole.x, whole.y, whole.z]);
      const tint = done ? mix3(CLEAR, soft(shows[j].tint), coloured) : CLEAR;
      panes.push({ w, h: hgt, at, turn: m, tint, thick: mix(34, 16, flown) * (vw < 700 ? 0.55 : 1), cast: 1, night: 0, glow: 0 });
    });
    if (cutting > 0 && n < cuts.length) score(marks, cuts[n], ease(clamp(frac / 0.6)), 1 - opening, whole, m);
  }
  $("stage").classList.toggle("ready", s.q > 0.68);

  /* the eight projects */
  for (const show of shows) {
    const r = { ...show.at, y: show.at.y - scrollY };
    const target = r.y < vh * 1.02 && r.y + r.h > -vh * 0.5 ? clamp((vh * 1.02 - r.y) / (vh * 0.62)) : r.y >= vh * 1.02 ? 0 : 1;
    show.p += (target - show.p) * (still.matches ? 1 : 1 - Math.exp(-dt * 9));
    if (Math.abs(target - show.p) > 0.002) moving = true; else show.p = target;
    const on = show.p > 0.86;
    show.media.classList.toggle("on", on || still.matches);
    if (show.p < 0.01 || r.y + r.h < -pad * 1.5) continue;
    const e = still.matches ? 1 : ease(clamp(show.p / 0.97));
    const [cx, cy] = middle(r);
    const gone = clamp((vh * 0.22 - (r.y + r.h)) / (vh * 0.5));
    const live = show.media.classList.contains("live");
    const calm = live ? 0 : 1;
    const start = pose(cx + show.side * vw * 0.34, cy - vh * 0.46, r.w * 0.8, r.h * 0.8, 620, -0.75, show.side * 1.15, show.side * 0.42);
    const end = pose(cx, cy, r.w, r.h, 64 + gone * 60, -my * 0.05 * calm + gone * 0.5, mx * 0.075 * calm, 0);
    const p = between(start, end, e);
    const night = walls.find((w) => w.at.y <= show.at.y + show.at.h / 2 && w.at.y + w.at.h > show.at.y + show.at.h / 2)?.night ?? 0;
    panes.push(pane(p, soft(show.tint), { night, glow: night * 0.22, cast: 1 }));
    // The film sits inside the glass, so it gets the very same turn.
    if (on) {
      show.media.style.transformOrigin = `${vw / 2 - r.x - padOf(show)}px ${vh / 2 - r.y - padOf(show)}px`;
      const k = (CAMERA - p.z) / CAMERA;
      show.media.style.transform = Math.abs(p.rx) + Math.abs(p.ry) + Math.abs(p.rz) < 1e-3 ? "none"
        : `perspective(${CAMERA}px) translate3d(${p.x}px,${p.y}px,${p.z}px) rotateZ(${p.rz}rad) rotateY(${p.ry}rad) rotateX(${p.rx}rad) scale(${k * (p.w / (r.w * k))}) translate(${-cx}px,${-cy}px)`;
    }
  }

  /* night: the eight panes come back together, lit from inside */
  const w = stuck($("window").at);
  if (w.top < vh) {
    const f = clamp((vh * 0.8 - w.top) / (vh * 1.72));
    const [wx, wy] = middle(w);
    (tall ? SHEET.litTall : SHEET.litWide).slots.forEach((r, j) => {
      const e = still.matches ? 1 : ease(clamp((f - j * 0.045) / 0.62));
      const gap = tall ? 5 : 7;
      const home = pose(wx + (r.x + r.w / 2 - 0.5) * w.w, wy + (r.y + r.h / 2 - 0.5) * w.h, r.w * w.w - gap, r.h * w.h - gap, 40, 0, 0, 0);
      const a = (j / 8) * Math.PI * 2 + 0.6;
      const away = pose(wx + Math.cos(a) * vw * 0.75, wy + Math.sin(a) * vh * 0.8 + vh * 0.2, r.w * w.w, r.h * w.h, 560, Math.sin(a * 2) * 1.2, Math.cos(a) * 1.4, Math.sin(a) * 0.9);
      const p = between(away, home, e);
      const lit = still.matches ? 1 : ease(clamp((f - 0.62 - (j ? ((j * 5) % 8) * 0.018 : 0.16)) / 0.09));
      panes.push(pane(p, mix3(soft(shows[j].tint), j ? [1, 0.86, 0.6] : [1, 0.70, 0.33], lit * (j ? 0.10 : 0.95)), { night: 1, glow: 0.07 + lit * (j ? 0.55 : 0.86), cast: 1 }));
      if (e > 0 && e < 1) moving = true;
    });
    $("contact").classList.toggle("lit", f > 0.82 || still.matches);
  }

  const day = clamp((scrollY + vh * 0.5) / (shows[7].at.y || 1));
  return { panes, marks, moving, day };
}
const soft = (tint) => mix3([1, 1, 1], tint, 0.62);
const padOf = (show) => (show.pad ??= parseFloat(getComputedStyle(show.slot).paddingLeft));

// The scoring wheel: an amber line with a spark at its tip.
function score(marks, c, along, fade, whole, m) {
  const at = [whole.x, whole.y, whole.z];
  const P = (u, v) => [(u - 0.5) * whole.w, (v - 0.5) * whole.h];
  const [a, b] = [P(c.x1, c.y1), P(mix(c.x1, c.x2, along), mix(c.y1, c.y2, along))];
  const col = [0.97, 0.66, 0.12, fade];
  const quad = (pts) => { for (const i of [0, 1, 2, 2, 1, 3]) marks.push(...place(m, pts[i][0], pts[i][1], 12, at), pts[i][2], pts[i][3], ...col); };
  const n = c.up ? [9, 0] : [0, 9];
  quad([[a[0] - n[0], a[1] - n[1], 0, -1], [a[0] + n[0], a[1] + n[1], 0, 1], [b[0] - n[0], b[1] - n[1], 0, -1], [b[0] + n[0], b[1] + n[1], 0, 1]]);
  if (along < 1) { const s = 46; quad([[b[0] - s, b[1] - s, 2, -1], [b[0] + s, b[1] - s, 4, -1], [b[0] - s, b[1] + s, 2, 1], [b[0] + s, b[1] + s, 4, 1]]); }
}

/* ---------- drawing ---------- */
let warm = false, sum = 0, count = 0, earlier = 0, settled = false;
function pace(dt) {
  if (settled || dt > 0.06 || last - born < 2500) return; // loading makes any device stutter, so do not judge it then
  sum += dt;
  if (++count < 45) return;
  const average = sum / count;
  sum = count = 0;
  if (earlier && average > earlier * 0.9) { tier--; settled = true; return measure(); } // fewer pixels did not help, so put them back
  earlier = 0;
  const now = Math.min(devicePixelRatio || 1, STEPS[tier]);
  while (average > 0.0215 && tier < STEPS.length - 1) { if (Math.min(devicePixelRatio || 1, STEPS[++tier]) < now) { earlier = average; return measure(); } }
}
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const { panes, marks, moving, day } = glass ? scene(now, dt) : { day: clamp((scrollY + vh * 0.5) / (shows[7].at.y || 1)) };
  const sun = [mix(-1.0, 1.3, day), 0.35 + 0.75 * Math.sin(Math.PI * day)];
  $("top").previousElementSibling.lastElementChild.style.transform = `translate(${mix(0.03, 0.97, day) * vw}px,0)`;
  if (glass) {
    const mid = scrollY + vh / 2;
    const seen = walls.filter((w) => w.at.y < scrollY + vh + pad && w.at.y + w.at.h > scrollY - pad).map((w) => ({ top: w.at.y - mid, bottom: w.at.y + w.at.h - mid, colour: w.colour, night: w.night }));
    const pictures = named && nameRect.y + nameRect.h > scrollY - pad ? [{ tex: named, rect: [nameRect.x - vw / 2, nameRect.y - mid, nameRect.x + nameRect.w - vw / 2, nameRect.y + nameRect.h - mid], fade: 1 }] : [];
    if (!warm) { // use every shader once now, so none of them has to be prepared in the middle of a scroll
      warm = true;
      const p = { ...pane(pose(0, 0, 40, 40, 20), CLEAR) };
      glass.draw({ walls: seen, sun, scroll: 0, pictures, panes: [p, { ...p, night: 1, glow: 1 }], marks: new Array(27).fill(0) });
    }
    glass.draw({ walls: seen, sun, scroll: scrollY, pictures, panes, marks });
    canvas.style.transform = `translate3d(0,${scrollY - pad}px,0)`;
    if (!root.classList.contains("named")) root.classList.add("gl", "named");
    // If a device cannot keep up, draw fewer pixels rather than fewer frames.
    if (busy && !navigator.webdriver) pace(dt);
  }
  busy = moving;
  if (moving) requestAnimationFrame(frame);
}
function wake() {
  if (busy) return;
  busy = true;
  requestAnimationFrame((now) => { last = now - 16; frame(now); });
}

/* ---------- films, and the real thing ---------- */
const watch = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
  if (still.matches) return void (target.controls = true);
  if (isIntersecting) target.play().catch(() => {}); else target.pause();
}), { threshold: 0.25 });

async function useIt(show) {
  const repo = show.slot.dataset.repo, base = new URL(`${repo}/`, document.baseURI).href, night = show.el.classList.contains("night");
  const button = show.media.querySelector(".try");
  button.textContent = "Opening";
  let page;
  try { const got = await fetch(base); if (!got.ok) throw 0; page = await got.text(); } catch { location.href = base; return; }
  // The real page, without its own heading, in this section's light.
  const patch = `<base href="${base}"><script>const real=window.matchMedia.bind(window);window.matchMedia=q=>/color-scheme/.test(q)?{matches:${night},media:q,addEventListener(){},addListener(){}}:real(q);addEventListener("load",()=>{for(const s of document.styleSheets)try{for(const r of s.cssRules)if(r.media&&/color-scheme/.test(r.media.mediaText))r.media.mediaText="${night ? "all" : "not all"}"}catch{}})<\/script><style>.top,.intro h1,.intro .lead,.series,section:not(.intro){display:none!important}.intro{padding-top:14px!important}.wrap{padding-inline:16px!important;max-width:none!important}</style>`;
  const live = document.createElement("iframe");
  live.title = `${repo}, live`;
  live.srcdoc = page.replace("<head>", `<head>${patch}`);
  const fit = () => { const k = show.media.clientWidth / 1280; Object.assign(live.style, { width: "1280px", height: `${show.media.clientHeight / k}px`, transform: `scale(${k})` }); };
  live.onload = () => { fit(); show.media.classList.add("live"); show.video.pause(); show.video.remove(); wake(); };
  addEventListener("resize", fit);
  fit();
  show.media.append(live);
}
for (const show of shows) {
  watch.observe(show.video);
  show.media.querySelector(".try").onclick = () => useIt(show);
}

/* ---------- 1,800 lights ---------- */
function lights() {
  const c = $("lights"), k = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * k), h = Math.round(w / 2);
  if (!w || c.width === w) return;
  c.width = w;
  c.height = h;
  const g = c.getContext("2d"), step = w / 60, size = step * 0.62;
  let seed = 9;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = new Set();
  while (stars.size < 12) stars.add(Math.floor(r() * 1800));
  for (let i = 0; i < 1800; i++) {
    const x = (i % 60) * step + step * 0.19, y = Math.floor(i / 60) * step + step * 0.19;
    g.fillStyle = `rgba(247,179,52,${0.34 + r() * 0.4})`;
    g.fillRect(x, y, size, size);
  }
  for (const i of stars) {
    const x = (i % 60 + 0.5) * step, y = (Math.floor(i / 60) + 0.5) * step;
    const glow = g.createRadialGradient(x, y, 0, x, y, step * 2.3);
    glow.addColorStop(0, "rgba(255,226,150,.85)");
    glow.addColorStop(1, "rgba(255,200,90,0)");
    g.fillStyle = glow;
    g.fillRect(x - step * 2.3, y - step * 2.3, step * 4.6, step * 4.6);
    g.fillStyle = "#FFF3D2";
    g.fillRect(x - size * 0.62, y - size * 0.62, size * 1.24, size * 1.24);
  }
}

/* ---------- wiring ---------- */
let before = 0;
function scrolled() {
  const bar = document.querySelector(".bar"), y = scrollY + 30;
  bar.classList.toggle("night", Boolean(walls.find((w) => w.at.y <= y && w.at.y + w.at.h > y)?.night));
  bar.classList.toggle("first", scrollY < vh * 0.7);
  bar.classList.toggle("away", scrollY > before && scrollY > vh * 0.6);
  before = scrollY;
  wake();
}
addEventListener("scroll", scrolled, { passive: true });
addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; mouse.tx = (e.clientX / vw) * 2 - 1; mouse.ty = (e.clientY / vh) * 2 - 1; wake(); }, { passive: true });
canvas.addEventListener("ready", () => { named = null; measure(); });
new ResizeObserver(measure).observe(document.body);
addEventListener("resize", measure);
born = performance.now();
measure();
scrolled();
window.__glass = { step: (now) => { last = now - 16; frame(now); }, frameAt: (y) => { scrollTo(0, y); } };
