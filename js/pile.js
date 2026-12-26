// The pile at the top of the page. As you scroll, every sheet flies out of the pile
// and lands in its own place in the index. You can also pick sheets up and throw them.
import { createSheets, CAMERA } from "./sheets.js";

const RATIOS = [2, 1.5, 1.2, 1, 0.8];
// Where each sheet lies: across, down, turn. First is at the bottom of the pile.
const WIDE = {
  film: [0.82, 0.27, 11], law: [0.56, 0.27, -9], leads: [0.32, 0.36, -13], churn: [0.4, 0.86, 7], plan: [0.75, 0.9, -8], dsa: [0.95, 0.77, 13], academy: [0.2, 0.3, 8],
  price: [0.85, 0.62, 5], register: [0.25, 0.8, -6], photo: [0.93, 0.27, -12], meters: [0.63, 0.74, 16], lesson: [0.735, 0.4, -15], resume: [0.47, 0.62, 6], chat: [0.155, 0.68, -11], order: [0.585, 0.41, -4], sticky: [0.355, 0.5, 12],
};
const TALL = {
  film: [0.76, 0.30, 11], law: [0.5, 0.34, -9], leads: [0.26, 0.35, -14], churn: [0.3, 0.85, 7], plan: [0.72, 0.89, -9], dsa: [0.9, 0.73, 13], academy: [0.1, 0.53, 8],
  price: [0.84, 0.56, 6], register: [0.2, 0.75, -7], photo: [0.93, 0.37, -12], meters: [0.62, 0.73, 16], lesson: [0.68, 0.44, -14], resume: [0.44, 0.65, 7], chat: [0.12, 0.73, -9], order: [0.52, 0.49, -5], sticky: [0.32, 0.51, 13],
};
const TINT = { order: "#ffb3cb", chat: "#bfead0", register: "#f6f3e4", meters: "#ffd93b", price: "#cfe6ff", law: "#fbf6e6", sticky: "#ff8f5a", academy: "#0f6b46", film: "#e9e9ee", dsa: "#d9ecff" };

const FOLDED = { order: [0, 0.8], lesson: [1, 0], leads: [0, 0.7], resume: [0.9, 0], law: [0, 0.6], plan: [0, 0.9] };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** Without WebGL, or with motion turned off: the same pile as plain pictures. */
export function flatPile(heap, sizes) {
  const lay = () => {
    const b = heap.getBoundingClientRect(), narrow = b.left < 10, plan = narrow ? TALL : WIDE;
    const scale = narrow ? clamp(b.width / 720, 0.42, 1) : clamp(Math.min(b.width / 1130, b.height / 640), 0.5, 1.15) * 0.78;
    heap.replaceChildren(...Object.entries(plan).map(([id, [x, y, r]]) => {
      const img = new Image(), [w, h] = sizes[id], a = (r * Math.PI) / 180, half = ((Math.abs(h * Math.cos(a)) + Math.abs(w * Math.sin(a))) * scale) / 2;
      img.src = `sheets/${id}.webp`; img.alt = "";
      img.style.cssText = `left:${x * 100}%;top:${Math.max(y * b.height, half + 4)}px;--w:${w * scale}px;--r:${r}deg`;
      return img;
    }));
  };
  lay();
  let was = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== was) { was = innerWidth; lay(); } });
}

export async function startPile({ root, heap, canvas, tag, slots, sizes }) {
  const view = createSheets(canvas);
  if (!view) return false;

  let W = 0, H = 0, pad = 0, step = 0, box = null, shown = true, ready = false, last = 0, awake = 0, born = 0, slow = 0, counted = 0, frame = 0;
  const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, at: 0, inside: false };
  let held = null, over = null;

  const all = slots.map((el, i) => {
    const id = el.dataset.sheet, [w, h] = sizes[id], r = (k) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); };
    return {
      id, el, natural: [w, h], r: [r(12.9), r(78.2), r(39.3), r(91.7), r(27.1)], order: 0, p: 0, moved: [0, 0, 0], drift: [0, 0, 0],
      x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, vx: 0, vy: 0, up: 0, vup: 0, free: 0, gust: [0, 0], vgust: [0, 0], grab: null, ready: false,
      bend: 0, bendAt: 0, fold: FOLDED[id] ?? [0, 0], curlX: 0.7, curlY: 0.7, curlFrom: 0, curlR: 0, w, h,
    };
  });
  const byId = new Map(all.map((s) => [s.id, s]));

  function measure() {
    const top = scrollY, el = document.documentElement;
    W = el.clientWidth; H = innerHeight;
    pad = Math.round(H * 0.12);
    const b = heap.getBoundingClientRect();
    box = { x: b.left, y: b.top + top, w: b.width, h: b.height };
    const narrow = b.left < 10, plan = narrow ? TALL : WIDE;
    const scale = narrow ? clamp(b.width / 720, 0.42, 1) : clamp(Math.min(b.width / 1130, b.height / 640), 0.5, 1.15) * 0.78;
    Object.keys(plan).forEach((id, i) => { const s = byId.get(id); if (s && !s.touched) s.order = i; });
    for (const s of all) {
      const [x, y, r] = plan[s.id], q = s.el.getBoundingClientRect();
      const a = (r * Math.PI) / 180, half = ((Math.abs(s.natural[1] * Math.cos(a)) + Math.abs(s.natural[0] * Math.sin(a))) * scale) / 2;
      s.heapAt = { x: box.x + x * box.w, y: box.y + Math.max(y * box.h, half + 4), r: a, s: scale }; // never over the name
      const fit = Math.min(q.width / s.natural[0], q.height / s.natural[1]);
      s.slotAt = { x: q.left + q.width / 2, y: q.bottom + top - (s.natural[1] * fit) / 2, r: ((s.r[0] - 0.5) * 3.4 * Math.PI) / 180, s: fit };
      s.row = q.top + top;
    }
    // The first two rows come out of the pile. The rest are already sorted by then,
    // so they come up from below and never fly over words you are reading.
    const rows = [...new Set(all.map((s) => Math.round(s.row / 40)))].sort((a, b) => a - b);
    const sorted = document.getElementById("work").getBoundingClientRect().top + top - 6; // done by the time you jump here
    const firstRow = Math.min(...all.map((s) => s.slotAt.y));
    for (const s of all) {
      const row = rows.indexOf(Math.round(s.row / 40)), late = narrow ? row > 1 : row > 1;
      if (late) {
        const land = s.slotAt.y - H * (0.8 - 0.1 * s.r[1]);
        s.when = [land - H * 0.62, land];
        s.from = { x: s.slotAt.x + (s.r[4] - 0.5) * W * 0.3, y: s.slotAt.y + H * 0.52, r: (s.r[0] - 0.5) * 2.4, s: s.slotAt.s * 1.1 };
      } else {
        const land = Math.max(Math.min(firstRow - H * 0.62, sorted) - s.r[1] * H * 0.06, 200);
        s.when = [Math.max(6, land - H * (0.52 + 0.14 * s.r[3]) - s.r[2] * 40), land];
        s.from = null;
      }
    }
    canvas.style.width = `${W}px`; canvas.style.height = `${H + 2 * pad}px`;
    view.size(W, H + 2 * pad, Math.min(devicePixelRatio || 1, RATIOS[step]));
    wake(400);
  }

  const covered = (s, px, py) => all.some((o) => {
    if (o === s || o.order <= s.order || o.hidden || o.p > 0.2 || !o.h) return false;
    const c = Math.cos(-o.rz), n = Math.sin(-o.rz), dx = px - o.x, dy = py - o.y;
    return Math.abs(dx * c - dy * n) < o.w / 2 + 6 && Math.abs(dx * n + dy * c) < o.h / 2 + 6;
  });

  // One step of the little physics: every sheet leans towards where it should be.
  function move(s, dt, now) {
    const goal = clamp((scrollY - s.when[0]) / (s.when[1] - s.when[0]), 0, 1);
    s.p += (goal - s.p) * (1 - Math.exp(-dt * 9));
    if (Math.abs(goal - s.p) < 0.0004) s.p = goal;
    const e = ease(s.p), fly = Math.sin(Math.PI * s.p), a = s.from && scrollY > s.when[0] ? s.from : s.heapAt, b = s.slotAt;
    const away = 1 - e;
    let x = mix(a.x + s.moved[0], b.x, e) + fly * (s.r[4] - 0.5) * W * 0.16;
    let y = mix(a.y + s.moved[1], b.y, e);
    let rz = mix(a.r + s.moved[2], b.r, e) + fly * (s.r[1] - 0.5) * 2.2;
    let z = s.order * 0.4 * away + fly * (150 + 190 * s.r[0]);
    let rx = fly * (s.r[2] - 0.5) * 1.5, ry = fly * (s.r[3] - 0.5) * 1.7;
    s.scale = mix(a.s, b.s, e);

    // The sheets rain down once, when the page opens.
    const drop = clamp((now - born - 90 - s.order * 62) / 900, 0, 1);
    if (drop < 1) {
      const f = 1 - drop, sway = Math.sin(drop * 7 + s.r[0] * 6) * f;
      z += f * f * 430 + f * 30; x += sway * 90; y -= f * f * 160;
      rx += sway * 0.5; ry += Math.cos(drop * 6 + s.r[1] * 6) * f * 0.6; rz += f * (s.r[2] - 0.5) * 2.6;
      s.hidden = drop <= 0; s.falling = true;
    } else { s.hidden = false; s.falling = false; }

    // Held in the hand: the sheet hangs from the point where it was picked up.
    const lift = held === s ? 1 : over === s ? 0.34 : 0;
    s.vup += ((lift - s.up) * 190 - s.vup * 21) * dt; s.up += s.vup * dt;
    if (held === s) {
      const c = Math.cos(rz), n = Math.sin(rz), gx = s.grab[0] * s.scale, gy = s.grab[1] * s.scale;
      const tx = pointer.x - (gx * c - gy * n), ty = pointer.y + scrollY - (gx * n + gy * c);
      const k = 1 - Math.exp(-dt * 26);
      const ox = x, oy = y;
      s.hx = mix(s.hx ?? s.x, tx, k); s.hy = mix(s.hy ?? s.y, ty, k);
      s.moved[0] += s.hx - ox; s.moved[1] += s.hy - oy;
      s.drift = [(s.hx - s.x) / dt, (s.hy - s.y) / dt, 0];
      s.moved[2] += clamp((s.grab[0] * s.drift[1] - s.grab[1] * s.drift[0]) * -0.0000022, -0.03, 0.03);
      x = s.hx; y = s.hy;
    } else if (Math.abs(s.drift[0]) + Math.abs(s.drift[1]) > 2) { // thrown: it glides, then settles
      const slip = Math.exp(-dt * 3.4);
      s.moved[0] += s.drift[0] * dt; s.moved[1] += s.drift[1] * dt; s.moved[2] += s.drift[0] * dt * 0.0006;
      s.drift[0] *= slip; s.drift[1] *= slip;
      const x1 = a.x + s.moved[0], y1 = a.y + s.moved[1];
      if (x1 < 40 || x1 > W - 40) { s.drift[0] *= -0.5; s.moved[0] = clamp(x1, 40, W - 40) - a.x; }
      if (y1 < box.y - 40 || y1 > box.y + box.h) { s.drift[1] *= -0.5; s.moved[1] = clamp(y1, box.y - 40, box.y + box.h) - a.y; }
      x = mix(a.x + s.moved[0], b.x, e); y = mix(a.y + s.moved[1], b.y, e);
    }
    const speed = Math.hypot(s.drift[0], s.drift[1]);
    z += s.up * (held === s ? 120 : 62) + clamp(speed * 0.05, 0, 70);
    if (held === s || speed > 20) { rx += clamp(s.drift[1] * -0.00022, -0.4, 0.4); ry += clamp(s.drift[0] * 0.00022, -0.4, 0.4); }

    // A passing hand moves the air, and corners flutter.
    for (const i of [0, 1]) { s.vgust[i] += (-s.gust[i] * 120 - s.vgust[i] * 7.5) * dt; s.gust[i] += s.vgust[i] * dt; }

    s.w = s.natural[0] * s.scale; s.h = s.natural[1] * s.scale;
    const half = [s.w / 2, s.h / 2], wind = Math.hypot(...s.gust);
    // Which corner curls: the one near the hand, or its own habit.
    let cx = s.r[4] > 0.5 ? 1 : -1, cy = s.r[3] > 0.35 ? 1 : -1;
    if (held === s || (over === s && s.near)) { [cx, cy] = held === s ? [-Math.sign(s.grab[0]) || 1, -Math.sign(s.grab[1]) || 1] : s.near; }
    const len = Math.hypot(half[0], half[1]) || 1, want = [(cx * half[1]) / len, (cy * half[0]) / len];
    const n = Math.hypot(...want), k = 1 - Math.exp(-dt * 12);
    s.curlX += (want[0] / n - s.curlX) * k; s.curlY += (want[1] / n - s.curlY) * k;
    const m = Math.hypot(s.curlX, s.curlY) || 1; s.curlX /= m; s.curlY /= m;
    const corner = Math.abs(s.curlX) * half[0] + Math.abs(s.curlY) * half[1];
    // A corner with other paper lying on it stays down.
    const c1 = Math.cos(rz), n1 = Math.sin(rz), ex = Math.sign(s.curlX) * half[0], ey = Math.sign(s.curlY) * half[1];
    const free = fly > 0.05 || held === s || ![0.62, 0.8, 0.97].some((f) => covered(s, x + (ex * c1 - ey * n1) * f, y + (ex * n1 + ey * c1) * f));
    s.free += ((free ? 1 : 0) - s.free) * k;
    const amount = clamp((0.3 + 0.22 * s.r[1] + s.up * 0.45 + wind * 0.55 + fly * 0.3) * mix(0.1, 1, s.free), 0, 0.85);
    s.curlFrom = corner - corner * 0.95 * amount; s.curlR = mix(230, 80, clamp(amount * 1.1, 0, 1)) * clamp(s.scale * 1.25, 0.55, 1.2);
    s.bendAt = s.r[2] * Math.PI;
    s.bend = (0.00022 + fly * 0.0021 * (s.r[0] > 0.5 ? 1 : -0.8) + (held === s ? -0.0011 : 0) + (drop < 1 ? (1 - drop) * 0.0024 : 0)) / clamp(s.scale, 0.5, 1.2);
    z += Math.max(0, -s.bend) * s.w * s.h * 0.16;

    const still = Math.abs(x - s.x) + Math.abs(y - s.y) + Math.abs(z - s.z) < 0.05 && Math.abs(s.vup) < 0.004 && wind < 0.002 && drop >= 1 && s.p === goal && speed < 2;
    Object.assign(s, { x, y, z, rx, ry, rz });
    if (speed <= 2) s.drift = [0, 0, 0];
    return !still;
  }

  function draw(now) {
    const dt = clamp((now - last) / 1000, 0.001, 0.034);
    const top = scrollY - pad;
    let busy = false;
    for (const s of all) busy = move(s, dt, now) || busy;
    canvas.style.transform = `translate3d(0,${top - root.offsetTop}px,0)`;
    const seen = all.filter((s) => !s.hidden && s.y + s.h > top - 260 && s.y - s.h < top + H + 2 * pad + 260);
    const rank = (s) => s.order * 0.9 + (s.z - s.order * 0.4 * (1 - ease(s.p))) * 1.4 + (held === s ? 1e4 : 0);
    seen.sort((a, b) => rank(a) - rank(b));
    view.draw(seen.map((s, i) => ({ ...s, x: s.x - W / 2, y: s.y - top - (H + 2 * pad) / 2, z: s.z + i * 1.9 })), [0.07, 0.08, 0.27, 0.5]);
    return busy;
  }

  function tick(now) {
    frame = 0;
    if (!shown || !ready) return;
    const gap = now - last;
    if (!born) { born = now; last = now - 16; }
    const busy = draw(now);
    last = now;
    if (busy) awake = Math.max(awake, now + 120);
    // If frames keep coming late, draw fewer pixels.
    if (now - born > 2500 && gap < 200 && gap > 0) {
      counted += 1; if (gap > 22) slow += 1;
      if (counted >= 45) { if (slow > 24 && step < RATIOS.length - 1) { step = Math.max(step + 1, RATIOS.findIndex((r) => r < (devicePixelRatio || 1))); view.size(W, H + 2 * pad, Math.min(devicePixelRatio || 1, RATIOS[step])); } counted = slow = 0; }
    } else counted = slow = 0;
    if (now < awake || held) frame = requestAnimationFrame(tick);
  }
  function wake(ms = 200) {
    awake = Math.max(awake, performance.now() + ms);
    if (!frame && shown && ready) { if (performance.now() - last > 60) last = performance.now() - 16; frame = requestAnimationFrame(tick); }
  }

  /** The topmost sheet under a point on the screen, and where on the sheet that is. */
  function find(px, py) {
    const eye = [W / 2, scrollY + H / 2];
    let best = null;
    for (const s of all) {
      if (s.hidden) continue;
      const k = (CAMERA - s.z) / CAMERA, dx = eye[0] + (px - eye[0]) * k - s.x, dy = eye[1] + (py + scrollY - eye[1]) * k - s.y;
      const c = Math.cos(-s.rz), n = Math.sin(-s.rz), lx = dx * c - dy * n, ly = dx * n + dy * c;
      if (Math.abs(lx) < s.w / 2 && Math.abs(ly) < s.h / 2 && (!best || s.order + s.z > best.s.order + best.s.z)) best = { s, lx: lx / s.scale, ly: ly / s.scale };
    }
    return best;
  }
  const inPile = (s) => s.p < 0.12 && !(s.from && scrollY > s.when[0]);
  const toTop = (s) => { const at = s.order; for (const o of all) if (o.order > at) o.order -= 1; s.order = all.length - 1; s.touched = true; };

  function say(s) {
    if (!s) { tag.hidden = true; return; }
    tag.textContent = s.el.closest(".card").querySelector("h4").textContent;
    tag.hidden = false;
    tag.style.transform = `translate(${clamp(pointer.x + 16, 8, W - tag.offsetWidth - 8)}px,${pointer.y + 22}px)`;
  }

  addEventListener("pointermove", (e) => {
    const now = performance.now(), dt = Math.max(8, now - pointer.at);
    const vx = (e.clientX - pointer.x) / dt, vy = (e.clientY - pointer.y) / dt;
    Object.assign(pointer, { x: e.clientX, y: e.clientY, at: now });
    if (!shown) return;
    if (held) { say(null); wake(); if (Math.hypot(e.clientX - held.downAt[0], e.clientY - held.downAt[1]) > 5) held.dragged = true; return; }
    if (e.pointerType !== "mouse") return;
    const speed = Math.hypot(vx, vy);
    if (speed > 0.25 && dt < 60) for (const s of all) {
      const d = Math.hypot(s.x - e.clientX, s.y - scrollY - e.clientY), near = clamp(1 - d / 330, 0, 1);
      if (near > 0 && !s.falling) { s.vgust[0] += vx * near * 1.3; s.vgust[1] += vy * near * 1.3; }
    }
    const hit = e.target.closest?.("a,button,input,textarea") && !e.target.closest(".card") ? null : find(e.clientX, e.clientY);
    const next = hit && (inPile(hit.s) || (hit.s.p > 0.96 && e.target.closest?.(".card") === hit.s.el.closest(".card"))) ? hit : null;
    if (next) next.s.near = [Math.sign(next.lx) || 1, Math.sign(next.ly) || 1];
    over = next?.s ?? null;
    heap.style.cursor = root.style.cursor = over && inPile(over) ? "grab" : "";
    say(over && inPile(over) ? over : null);
    if (over || speed > 0.25) wake();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { over = null; pointer.x = -1e4; say(null); wake(); });

  root.addEventListener("pointerdown", (e) => {
    if (e.button || e.target.closest("a,button")) return;
    const hit = find(e.clientX, e.clientY);
    if (!hit || !inPile(hit.s)) return;
    held = hit.s; held.grab = [hit.lx, hit.ly]; held.downAt = [e.clientX, e.clientY]; held.dragged = false; held.hx = held.x; held.hy = held.y; held.drift = [0, 0, 0];
    Object.assign(pointer, { x: e.clientX, y: e.clientY, at: performance.now() });
    toTop(held); root.style.cursor = "grabbing";
    if (e.pointerType === "mouse") e.preventDefault();
    wake();
  });
  const drop = (e) => {
    if (!held) return;
    const s = held; held = null; root.style.cursor = "";
    s.drift = s.drift.map((v) => clamp(v, -1700, 1700));
    if (e.type === "pointerup" && !s.dragged) { s.drift = [0, 0, 0]; s.el.closest(".card").scrollIntoView({ behavior: "smooth", block: "center" }); }
    wake();
  };
  addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
  addEventListener("scroll", () => { if (shown) { over = held ? over : null; say(null); wake(260); } }, { passive: true });

  let wait = 0;
  new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(measure, 60); }).observe(root);
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) wake(300); }, { rootMargin: "20% 0px" }).observe(root);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(300); });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); shown = false; });
  canvas.addEventListener("webglcontextrestored", () => { view.restore(); load().then(() => { shown = true; measure(); }); });

  const load = () => Promise.all(all.map(async (s) => {
    const img = s.el.querySelector("img");
    img.loading = "eager";
    const copy = new Image(); copy.src = img.src; await copy.decode();
    view.picture(s.id, copy, rgb(TINT[s.id] ?? "#ffffff"));
  }));
  if (scrollY > innerHeight * 0.5) born = -1e5; // opened half way down: no rain
  measure();
  await load();
  ready = true;
  root.classList.add("live");
  measure();
  return { view, all, wake, debug: () => ({ step, awake: awake > performance.now() }) };
}
