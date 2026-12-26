// The five rooms you can play in. Each one starts only when it comes near the screen.
import { createLedger } from "./ledger.js";
import { createOutbox } from "./outbox.js";
const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, still ? Math.min(ms, 60) : ms));
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const press = (group, on) => group.forEach((b) => b.setAttribute("aria-pressed", String(b === on)));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const sharp = () => Math.min(2, devicePixelRatio || 1);

/* Orders: checks each value against its source text in the order. */
export function orders() {
  const text = ["Saket showroom, urgent!!", "12mm clear, 900 x 2100, 4 pcs", "holes same as last time", "8mm frosted 600 x 1200, 2 nos", "for washroom", "table top 12mm extra clear", "5 ft by 3 ft i think", "need by 14th"];
  const base = [
    { glass: "12 mm clear", size: "900 × 2100", qty: "4", quote: "12mm clear, 900 x 2100, 4 pcs" },
    { glass: "8 mm frosted", size: "600 × 1200", qty: "2", quote: "8mm frosted 600 x 1200, 2 nos" },
    { glass: "12 mm extra clear", size: "", qty: "", quote: "table top 12mm extra clear", ask: "The size is uncertain and the quantity is missing." },
  ];
  const lies = {
    none: base,
    invent: [...base.slice(0, 2), { glass: "10 mm mirror", size: "750 × 900", qty: "6", quote: "10mm mirror 750 x 900, 6 pcs" }, base[2]],
    change: [{ ...base[0], qty: "40" }, base[1], base[2]],
    guess: [base[0], base[1], { ...base[2], size: "1524 × 914", qty: "1" }],
  };
  const whole = text.join("\n");
  // Compares every value with the source text.
  function check(row) {
    if (!whole.includes(row.quote)) return { bad: "Not in the order", why: "This text does not appear in the order.", wrong: ["glass", "size", "qty"] };
    const there = row.quote.match(/\d+/g) ?? [];
    const wrong = ["glass", "size", "qty"].filter((k) => (row[k].match(/\d+/g) ?? []).some((n) => !there.includes(n)));
    if (wrong.length) return { bad: "Does not match", why: `The number ${row[wrong[0]].match(/\d+/g).find((n) => !there.includes(n))} does not appear in the source text.`, wrong };
    if (!row.size || !row.qty) return { ask: "Ask the customer", why: row.ask };
    return { ok: "Found in the order" };
  }
  const slip = $("slip"), rows = $("rows"), buttons = [...document.querySelectorAll("[data-lie]")];
  const lines = [...slip.querySelectorAll("span")];
  const point = (quote, on) => lines.forEach((l) => l.classList.toggle("lit", on && l.textContent === quote));
  let run = 0;
  async function show(kind) {
    const me = ++run;
    rows.style.minHeight = `${rows.offsetHeight}px`; // so the page does not jump
    rows.replaceChildren(); point("", false);
    for (const row of lies[kind]) {
      const r = check(row), state = r.ok ? "ok" : r.bad ? "bad" : "ask";
      const li = make("li", { className: state, tabIndex: 0 },
        ...[["glass", row.glass], ["size", row.size || "Size?"], ["qty", row.qty ? `${row.qty} pcs` : "Quantity?"]].map(([k, v]) => make("b", { className: r.wrong?.includes(k) ? "no" : "", textContent: v })),
        make("p", { textContent: r.ok ? `Source: ${row.quote}` : r.why }));
      li.addEventListener("pointerenter", () => { if (me === run) point(row.quote, true); });
      li.addEventListener("focus", () => point(row.quote, true));
      li.addEventListener("pointerleave", () => point("", false)); li.addEventListener("blur", () => point("", false));
      rows.append(li); point(row.quote, true);
      await wait(520); if (me !== run) return;
      li.append(make("strong", { className: "stamp", textContent: r.ok ?? r.bad ?? r.ask }));
      li.classList.add("done");
      await wait(r.ok ? 260 : 760); if (me !== run) return;
    }
    point("", false);
  }
  buttons.forEach((b) => b.addEventListener("click", () => { press(buttons, b); show(b.dataset.lie); }));
  show("none");
}

/* Messages: what happens when a send times out. */
export function messages() {
  const people = [
    { name: "Ravi", got: true, angry: "Why did I get this twice?" },
    { name: "Meera", got: false, angry: "" },
    { name: "Farid", got: true, angry: "STOP" },
  ];
  const chat = $("chat"), who = $("who"), ask = $("ask"), tally = $("tally"), again = $("again"), hold = $("hold");
  const said = "Hi! Our new range is in. Want a price?";
  let at = 0, twice = 0, over = false;
  const bubble = (t, mine, note) => { const p = make("p", { className: mine ? "mine" : "", textContent: t }); if (note) p.append(make("small", { textContent: note })); chat.append(p); return p; };
  async function turn() {
    const p = people[at];
    who.textContent = p.name; chat.replaceChildren();
    again.disabled = hold.disabled = true; again.hidden = hold.hidden = false; again.textContent = "Send again"; hold.textContent = "Check first";
    ask.textContent = `Sending to ${p.name}…`;
    await wait(700);
    if (p.got) bubble(said, true);
    else chat.append(make("i", { textContent: `Nothing on ${p.name}’s phone yet` }));
    chat.classList.add("fog");
    ask.textContent = `The message to ${p.name} timed out. What would you do?`;
    again.disabled = hold.disabled = false;
  }
  async function choose(resend) {
    if (over) { at = twice = 0; over = false; tally.replaceChildren(); return turn(); }
    const p = people[at];
    again.disabled = hold.disabled = true; chat.classList.remove("fog");
    let line;
    if (resend) {
      if (!p.got) chat.replaceChildren();
      bubble(said, true); await wait(500);
      if (p.got) { twice += 1; bubble(p.angry, false); line = [`${p.name} received it twice`, "bad"]; } else { bubble("Yes, 3 windows please", false); line = [`${p.name} received it once, but only by chance`, "luck"]; }
    } else if (p.got) line = [`${p.name} had already received it, so nothing was sent`, "ok"];
    else { chat.replaceChildren(); bubble(said, true); await wait(500); bubble("Yes, 3 windows please", false); line = [`${p.name} had not received it, so it was sent once`, "ok"]; }
    tally.append(make("li", { textContent: line[0], className: line[1] }));
    at += 1; await wait(1500);
    if (at < people.length) return turn();
    over = true;
    ask.textContent = twice ? `${twice === 1 ? "One customer" : `${twice} customers`} received the message twice. The sender guard avoids this by holding unclear sends for a person to check.` : "No one received a duplicate. The sender guard works the same way: unclear sends are held for a person to check.";
    hold.hidden = true; again.disabled = false; again.textContent = "Start again";
  }
  again.addEventListener("click", () => choose(true)); hold.addEventListener("click", () => choose(false));
  turn();
}

/* The gate: the same ledger and outbox as the full project. */
export function gate() {
  const names = [...$("names").children].map((b) => b.textContent);
  const start = new Date(); start.setHours(8, 0, 0, 0);
  let clock = start.getTime(), signal = true, lose = 0, repeats = 0, inside = new Set();
  const ledger = createLedger({ workers: names.map((name, i) => ({ id: `w${i}`, name })), now: () => clock });
  const log = $("log"), counts = $("counts"), button = $("signal");
  const time = (ms) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const box = createOutbox({
    async send(batch) {
      await wait(260);
      if (!signal) throw new Error("no signal");
      const results = ledger.record(batch, { id: "gate-1", role: "guard" });
      repeats += results.filter((r) => r.status === "already_saved").length;
      if (lose > 0) { lose -= 1; throw new Error("the answer got lost on the way back"); } // saved, but the phone cannot know
      return results;
    },
    makeId: () => `t-${Math.random().toString(36).slice(2, 10)}`, batchSize: 4, onChange: paint,
  });
  const row = (e, saved) => make("li", { className: saved ? "" : "held" }, make("span", { textContent: time(e.at) }), make("b", { textContent: names[+e.workerId.slice(1)] }), make("span", { textContent: e.direction === "in" ? "in" : "out" }), make("i", { textContent: saved ? "in the register" : "on the phone" }));
  function paint() {
    const saved = ledger.events(), waiting = box.waiting().filter((w) => !saved.some((e) => e.workerId === w.workerId && e.at === w.at));
    counts.replaceChildren(make("span", {}, make("b", { textContent: saved.length }), " saved to the register"), make("span", {}, make("b", { textContent: waiting.length }), " waiting on the phone"), make("span", {}, make("b", { textContent: repeats }), " duplicates ignored"));
    log.replaceChildren(...[...waiting.map((e) => [e, false]), ...saved.map((e) => [e, true])].sort((a, b) => b[0].at - a[0].at).slice(0, 9).map(([e, s]) => row(e, s)));
  }
  const pump = async () => { for (let i = 0; i < 9 && signal && box.waiting().length; i++) { await box.flush(); await wait(220); } };
  [...$("names").children].forEach((b, i) => {
    b.addEventListener("click", () => {
      clock += 60_000;
      const direction = inside.has(i) ? "out" : "in";
      inside[direction === "in" ? "add" : "delete"](i); b.setAttribute("aria-pressed", String(inside.has(i)));
      box.tap({ workerId: `w${i}`, direction, at: clock }); pump();
    });
  });
  button.addEventListener("click", () => {
    signal = !signal; button.setAttribute("aria-checked", String(signal));
    $("sigword").textContent = signal ? "Signal on" : "Signal off"; $("sigdo").textContent = signal ? "Turn off" : "Turn on";
    if (signal) { lose = box.waiting().length ? 1 : 0; pump(); }
  });
  (async () => { for (const i of [0, 1, 4]) { $("names").children[i].click(); await wait(500); } })();
  paint();
}

/* Leads: 60,000 dots drawn by the graphics card. */
export function leads() {
  const canvas = $("dots"), room = $("leads"), marks = $("marks"), N = 60000;
  const teams = [["North", 0.2, 0.88], ["South", 0.18, 0.91], ["East", 0.12, 0.82], ["West", 0.17, 0.85], ["Online", 0.23, 0.95], ["Dealers", 0.1, 0.7]];
  let seed = 7; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const team = new Uint8Array(N), missed = new Uint8Array(N), total = teams.map(() => 0), lost = teams.map(() => 0);
  for (let i = 0; i < N; i++) { let x = rnd(), k = 0; while (k < 5 && (x -= teams[k][1]) > 0) k++; team[i] = k; total[k]++; const m = rnd() > teams[k][2] && rnd() < 0.55; missed[i] = +m; if (m) lost[k]++; }
  const all = lost.reduce((a, b) => a + b), num = (n) => n.toLocaleString("en-IN");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  const buttons = [...document.querySelectorAll("[data-sort]")];
  let from = 0, to = 0, t = 1, began = 0, frame = 0, seen = false, W = 0, H = 0, box, prog, u, buf = [];

  // Fills a box with dots, row by row, and returns where the next one goes.
  const fill = (x, y, w, h, n) => { const cell = Math.sqrt((w * h) / Math.max(n, 1)), cols = Math.max(1, Math.floor(w / cell)); let k = 0; return () => { const c = k % cols, r = Math.floor(k / cols); k++; return [x + (c + 0.5) * (w / cols), y + (r + 0.5) * cell]; }; };
  function layouts() {
    const { x, y, w, h } = box, out = [0, 1, 2].map(() => new Float32Array(N * 2)), narrow = w < 700;
    let next = fill(x, y, w, h, N);
    for (let i = 0; i < N; i++) out[0].set(next(), i * 2);
    // Missed leads move to the side, spaced so each one is visible.
    const side = narrow ? { a: [x, y, w, h * 0.54], b: [x, y + h * 0.7, w, h * 0.3] } : { a: [x, y, w * 0.6, h], b: [x + w * 0.66, y, w * 0.34, h] };
    const rest = fill(...side.a, N - all), out1 = fill(...side.b, all);
    for (let i = 0; i < N; i++) out[1].set(missed[i] ? out1() : rest(), i * 2);
    const gap = narrow ? 10 : 22, per = narrow ? 3 : 6, bw = (w - gap * (per - 1)) / per, bh = (h - (narrow ? 44 : 0)) / (narrow ? 2 : 1), most = Math.max(...total);
    const cells = teams.map((_, k) => { const cx = x + (k % per) * (bw + gap), cy = y + Math.floor(k / per) * (bh + 44), full = (total[k] / most) * bh, part = (lost[k] / most) * bh; return { x: cx, y: cy + bh, m: fill(cx, cy + bh - full, bw, part, lost[k]), o: fill(cx, cy + bh - full + part, bw, full - part, total[k] - lost[k]) }; });
    for (let i = 0; i < N; i++) out[2].set(missed[i] ? cells[team[i]].m() : cells[team[i]].o(), i * 2);
    layouts.at = { side, cells, bw };
    return out;
  }
  function setup() {
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, `#version 300 es
      in vec2 a, b; in float m; uniform vec2 uV; uniform float uT, uS, uM; out float vM;
      float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
      void main(){ float r = h(float(gl_VertexID)), t = clamp(uT * 1.5 - r * .5, 0., 1.); t = t * t * (3. - 2. * t);
        vec2 p = mix(a, b, t); float d = sin(t * 3.14159); p += d * vec2(h(r * 91.) - .5, h(r * 37.) - .7) * 190.;
        gl_Position = vec4(p.x / uV.x * 2. - 1., 1. - p.y / uV.y * 2., 0., 1.); gl_PointSize = uS * (m > .5 ? uM : 1.) * (1. + d * .4); vM = m; }`));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `#version 300 es
      precision mediump float; in float vM; out vec4 o; void main(){ o = vec4(mix(vec3(.545, .075, .043), vec3(1.), vM), 1.); }`));
    ["a", "b", "m"].forEach((n, i) => gl.bindAttribLocation(prog, i, n));
    gl.linkProgram(prog); gl.useProgram(prog);
    u = Object.fromEntries(["uV", "uT", "uS", "uM"].map((n) => [n, gl.getUniformLocation(prog, n)]));
    const m = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m); gl.bufferData(gl.ARRAY_BUFFER, missed, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 0, 0);
    buf = [0, 1, 2].map(() => gl.createBuffer());
    gl.clearColor(0.847, 0.188, 0.122, 1);
  }
  function measure() {
    W = canvas.clientWidth; H = canvas.clientHeight; const r = sharp(), a = canvas.getBoundingClientRect(), m = marks.getBoundingClientRect();
    canvas.width = W * r; canvas.height = H * r;
    box = { x: m.left - a.left, y: m.top - a.top, w: m.width, h: m.height };
    layouts().forEach((data, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[i]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); });
    label(); draw();
  }
  function draw() {
    const r = sharp();
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
    [from, to].forEach((k, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[k]); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 0, 0); });
    gl.uniform2f(u.uV, W, H); gl.uniform1f(u.uT, t); gl.uniform1f(u.uM, [1.35, 1.5, 1.08][from] + ([1.35, 1.5, 1.08][to] - [1.35, 1.5, 1.08][from]) * t); gl.uniform1f(u.uS, Math.max(1.4, Math.sqrt((box.w * box.h) / N) * 0.68) * r);
    gl.drawArrays(gl.POINTS, 0, N);
  }
  function label() {
    const at = layouts.at, put = (x, y, big, small, below) => { const li = make("li", {}, make("b", { textContent: big }), make("span", { textContent: small })); li.style.cssText = `left:${x - box.x}px;top:${y - box.y}px`; li.className = below ? "below" : ""; return li; };
    marks.replaceChildren(...(to === 0 ? [] : to === 1 ? [put(at.side.b[0], at.side.b[1], num(all), "never called")] : at.cells.map((c, k) => put(c.x, c.y, teams[k][0], `${num(lost[k])} never called`, true))));
  }
  function go(now) { frame = 0; t = Math.min(1, (now - began) / (still ? 1 : 1900)); draw(); if (t < 1 && seen) frame = requestAnimationFrame(go); else if (t < 1) t = 1; }
  function sort(k) { if (k === to) return; from = to; to = k; t = 0; began = performance.now(); label(); if (!frame) frame = requestAnimationFrame(go); }
  if (!gl) { canvas.hidden = true; room.classList.add("plain"); return; }
  setup();
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { setup(); measure(); });
  new ResizeObserver(() => measure()).observe(canvas);
  buttons.forEach((b) => b.addEventListener("click", () => { press(buttons, b); touched = true; sort(+b.dataset.sort); }));
  let touched = false;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) { if (frame) cancelAnimationFrame(frame); frame = 0; t = 1; } }).observe(canvas);
  // Runs once automatically when the chart is in view.
  const once = new IntersectionObserver(([e]) => { if (e.isIntersecting) { once.disconnect(); setTimeout(() => { if (!touched) { press(buttons, buttons[1]); sort(1); } }, 900); } }, { threshold: 0.6 });
  once.observe(marks);
}

/* Solar: the same readings with gaps kept, or counted as zero. */
export async function solar() {
  const data = await (await fetch("data/solar.json")).json();
  const canvas = $("roofs"), ctx = canvas.getContext("2d"), send = $("send"), buttons = [...document.querySelectorAll("[data-zero]")];
  const ids = data.plants.map((p) => p.id), byId = new Map(data.plants.map((p) => [p.id, p]));
  const right = new Map(data.right.map((id, i) => [id, i])), wrong = new Map(data.wrong.map((id, i) => [id, i]));
  let mix = 0, goal = 0, began = 0, start = 0, W = 0, row = 0;
  const stops = [[0, [46, 18, 6]], [0.45, [122, 44, 8]], [0.75, [214, 116, 10]], [0.95, [250, 178, 22]], [1.2, [255, 200, 60]]];
  const shade = (v) => { let i = stops.findIndex(([s]) => s >= v); if (i < 1) i = i ? stops.length - 1 : 1; const [a, ca] = stops[i - 1], [b, cb] = stops[i], t = Math.min(1, Math.max(0, (v - a) / (b - a))); return `rgb(${ca.map((c, k) => Math.round(c + (cb[k] - c) * t))})`; };
  const paint = new Map(data.plants.map((p) => [p.id, p.ratios.map((r) => (r === null ? null : shade(r)))]));
  function size() { W = canvas.clientWidth; row = canvas.clientHeight / 75; const r = sharp(); canvas.width = W * r; canvas.height = row * 75 * r; ctx.setTransform(r, 0, 0, r, 0, 0); draw(); }
  function draw() {
    const e = ease(mix), cell = W / data.days, gx = cell > 6 ? 1.4 : 0.5, gy = row > 6 ? 1.4 : 0.7, hole = e > 0.02 ? `rgba(46,18,6,${e})` : null;
    ctx.clearRect(0, 0, W, row * 75);
    const far = (id) => Math.abs(right.get(id) - wrong.get(id));
    for (const id of [...ids].sort((a, b) => far(a) - far(b))) {
      const y = (right.get(id) + (wrong.get(id) - right.get(id)) * e) * row, c = paint.get(id);
      if (e > 0 && e < 1) { ctx.fillStyle = "#ffd93b"; ctx.fillRect(0, y, W, row); }
      for (let d = 0; d < data.days; d++) { const f = c[d] ?? hole; if (f) { ctx.fillStyle = f; ctx.fillRect(d * cell, y, cell - gx, row - gy); } }
    }
  }
  function say() {
    const four = (goal ? data.wrong : data.right).slice(0, 4).map((id) => byId.get(id)), real = four.filter((p) => p.truth).length;
    send.replaceChildren(make("b", { textContent: "Plants to inspect" }), ...four.map((p) => make("span", { className: p.truth ? "" : "waste" }, make("b", { textContent: p.id }), ` ${p.truth ?? "No fault"}`)), make("em", { textContent: real === 4 ? "All four have a real fault." : real === 0 ? "None of these plants has a fault." : `Only ${real} of the four ${real === 1 ? "has" : "have"} a real fault.` }));
  }
  function step(now) { const t = Math.min(1, (now - began) / (still ? 1 : 1300)); mix = start + (goal - start) * t; draw(); if (t < 1) requestAnimationFrame(step); }
  buttons.forEach((b) => b.addEventListener("click", () => { press(buttons, b); start = mix; goal = +b.dataset.zero; began = performance.now(); say(); requestAnimationFrame(step); }));
  new ResizeObserver(size).observe(canvas.parentElement); size(); say();
}

/* Teaching: 1,800 sheets, one for each lesson. */
export function stack() {
  const canvas = $("stack"), ctx = canvas.getContext("2d"), N = 1800;
  const r = (i, k) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); };
  const paper = ["#fff", "#fff", "#f3f4f8", "#fff", "#cfe0fb", "#fbf6e6", "#fff", "#ffc6d8", "#fff", "#ffe57a", "#fff", "#c9efd8"];
  const flags = Array.from({ length: 12 }, (_, i) => Math.round(90 + i * 142 + r(i, 7.7) * 80));
  let grown = still ? 1 : 0, began = 0;
  function draw() {
    const W = canvas.clientWidth, H = canvas.clientHeight, s = sharp();
    if (canvas.width !== Math.round(W * s) || canvas.height !== Math.round(H * s)) { canvas.width = Math.round(W * s); canvas.height = Math.round(H * s); }
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.clearRect(0, 0, W, H);
    const foot = H - 26, each = (H - 90) / N, w = Math.min(W * 0.74, 560), x = (W - w) / 2 - 10, n = Math.round(N * grown);
    ctx.fillStyle = "rgba(18,20,70,.13)"; ctx.beginPath(); ctx.moveTo(x + 10, foot); ctx.lineTo(x + w + 60, foot + 18); ctx.lineTo(x + w, foot - Math.min(170, n * each * 0.24)); ctx.closePath(); ctx.fill();
    for (let i = 0; i < n; i++) {
      const y = foot - (i + 1) * each, lean = Math.sin(i / 260) * 9 + Math.sin(i / 71) * 4, off = (r(i, 12.9) - 0.5) * (r(i, 3.3) > 0.94 ? 22 : 5);
      ctx.fillStyle = paper[Math.floor(r(i, 5.1) * paper.length)]; ctx.fillRect(x + lean + off, y, w + (r(i, 9.1) - 0.5) * 6, each + 0.35);
      if (i % 3 === 0) { ctx.fillStyle = `rgba(20,24,80,${0.1 + r(i, 2.7) * 0.26})`; ctx.fillRect(x + lean + off, y + each * 0.6, w, Math.max(0.3, each * 0.5)); }
    }
    // The light comes from the left, so the right side falls into shade.
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, "rgba(20,24,80,0)"); g.addColorStop(0.7, "rgba(20,24,80,.03)"); g.addColorStop(1, "rgba(20,24,80,.2)");
    ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = g; ctx.fillRect(0, 0, W, foot); ctx.globalCompositeOperation = "source-over";
    for (const f of flags) if (f < n) { const y = foot - f * each, lean = Math.sin(f / 260) * 9 + Math.sin(f / 71) * 4; ctx.fillStyle = "#d8301f"; ctx.fillRect(x + w + lean - 4, y - 6, 46, 12); ctx.fillStyle = "rgba(70,0,0,.25)"; ctx.fillRect(x + w + lean - 4, y - 6, 7, 12); }
  }
  const step = (now) => { began ||= now; grown = ease(Math.min(1, (now - began) / 2400)); draw(); if (grown < 1) requestAnimationFrame(step); };
  new ResizeObserver(draw).observe(canvas); draw();
  if (!still) { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); requestAnimationFrame(step); } }, { threshold: 0.25 }); o.observe(canvas); }
}

/* Practice: the real dates, taken from the repository's history. */
export async function practice() {
  const { from, days } = await (await fetch("data/practice.json")).json();
  const canvas = $("days"), ctx = canvas.getContext("2d"), first = Date.parse(`${from}T00:00:00Z`), DAY = 864e5;
  const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), years = [2024, 2025, 2026];
  function draw() {
    const W = canvas.clientWidth, s = sharp(), cell = W / 53.4, head = Math.max(26, cell * 1.25), gap = cell * 0.9, block = head + cell * 7 + gap, g = Math.max(1, cell * 0.11), missed = [];
    canvas.style.height = `${block * 3 + cell * 0.2}px`;
    canvas.width = W * s; canvas.height = (block * 3 + cell * 0.2) * s; ctx.setTransform(s, 0, 0, s, 0, 0); ctx.textBaseline = "alphabetic";
    years.forEach((year, row) => {
      const start = Date.UTC(year, 0, 1), lead = (new Date(start).getUTCDay() + 6) % 7, top = row * block + head, size = Math.max(15, Math.min(21, cell * 0.82));
      const at = (t) => { const k = Math.round((t - start) / DAY) + lead; return [Math.floor(k / 7) * cell, top + (k % 7) * cell]; };
      ctx.fillStyle = "#1c2ba8";
      for (let m = 0; m < 12; m++) {
        const t = Date.UTC(year, m, 1), last = first + (days.length - 1) * DAY;
        if (t > last || Date.UTC(year, m + 1, 1) <= first) continue;
        const [x] = at(t); ctx.font = `${m === 0 || (row === 0 && m === 4) ? 800 : 600} ${size}px Anek`; ctx.fillText(m === 0 || (row === 0 && m === 4) ? `${months[m]} ${year}` : months[m], x + (m ? cell : 0), top - size * 0.45);
      }
      days.forEach((n, i) => {
        const t = first + i * DAY; if (new Date(t).getUTCFullYear() !== year) return;
        const [x, y] = at(t);
        ctx.fillStyle = n ? (n > 3 ? "#0e1666" : n > 1 ? "#1c2ba8" : "#4a5bdc") : "#fff"; ctx.fillRect(x, y, cell - g, cell - g);
        if (!n) missed.push([x + (cell - g) / 2, y + (cell - g) / 2, i]);
      });
    });
    // Circle the missed days in red.
    ctx.strokeStyle = "#d8301f"; ctx.lineWidth = Math.max(2, cell * 0.13); ctx.lineCap = "round";
    for (const [x, y, i] of missed) {
      ctx.beginPath();
      for (let k = 0; k <= 26; k++) { const a = -2.2 + i + k / 26 * 6.9, r = cell * (0.92 + 0.012 * k + 0.05 * Math.sin(a * 2 + i)); ctx.lineTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r); }
      ctx.stroke();
    }
  }
  let w = 0;
  new ResizeObserver(() => { if (canvas.clientWidth !== w) { w = canvas.clientWidth; draw(); } }).observe(canvas); document.fonts.ready.then(draw);
  const cal = canvas.parentElement; if (cal.scrollWidth > cal.clientWidth + 40) cal.scrollLeft = cal.scrollWidth * 0.4;
}
