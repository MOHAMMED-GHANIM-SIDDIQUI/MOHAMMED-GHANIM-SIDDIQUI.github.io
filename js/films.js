// A wall of 45 films. One small video holds them all at once, so the browser only decodes one.
const $ = (id) => document.getElementById(id);

export function films() {
  const wall = $("wall"), all = wall.querySelector("video"), lift = $("lift"), pen = lift.getContext("2d"), tag = $("tag");
  const keys = [...wall.querySelectorAll("button")], calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cols = 0, seen = false, over = null;

  // Three shapes of the same wall: wide, tablet and phone. The stylesheet decides which.
  const fit = () => {
    const c = Number(getComputedStyle(wall).getPropertyValue("--c"));
    if (c === cols) return;
    cols = c;
    all.poster = `films/wall-${c}.webp`; all.src = `films/wall-${c}.mp4`;
    if (seen && !calm) all.play().catch(() => {});
  };
  fit(); addEventListener("resize", fit);
  const running = () => seen && !calm && !$("player").open;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; running() ? all.play().catch(() => {}) : all.pause(); if (!seen) drop(); }).observe(wall);

  // Point at one and it comes off the wall.
  function drop() { over = null; lift.hidden = true; tag.hidden = true; }
  function pick(b) {
    over = b;
    const i = keys.indexOf(b), w = wall.clientWidth / cols, h = wall.clientHeight / (45 / cols), W = Math.max(w * 1.9, 150), H = W * 16 / 9, s = Math.min(2, devicePixelRatio);
    const x = Math.min(Math.max((i % cols + 0.5) * w - W / 2, 14), wall.clientWidth - W - 14), y = (Math.floor(i / cols) + 0.5) * h - H / 2;
    lift.width = W * s; lift.height = H * s; Object.assign(lift.style, { width: `${W}px`, height: `${H}px`, left: `${x}px`, top: `${y}px` });
    paint(); lift.hidden = false;
    tag.textContent = b.ariaLabel.replace("Play ", ""); tag.hidden = false;
    const r = wall.getBoundingClientRect(), t = tag.offsetWidth, mid = r.left + x + W / 2 - t / 2, low = r.top + y + H + 14;
    tag.style.transform = `translate(${Math.min(Math.max(mid, 8), innerWidth - t - 8)}px,${low + tag.offsetHeight < innerHeight ? low : r.top + y - tag.offsetHeight - 14}px)`;
  }
  function paint() {
    if (!over) return;
    const i = keys.indexOf(over), w = all.videoWidth / cols, h = all.videoHeight / (45 / cols);
    if (w) pen.drawImage(all, (i % cols) * w, Math.floor(i / cols) * h, w, h, 0, 0, lift.width, lift.height);
    requestAnimationFrame(paint);
  }
  const hover = matchMedia("(hover: hover)").matches;
  keys.forEach((b, i) => {
    if (hover) b.addEventListener("pointerenter", () => pick(b));
    b.addEventListener("focus", () => b.matches(":focus-visible") && pick(b));
    b.addEventListener("blur", drop);
    b.addEventListener("click", () => show(i));
  });
  wall.addEventListener("pointerleave", drop); addEventListener("scroll", () => over && drop(), { passive: true });

  // The player. The next film starts by itself.
  const player = $("player"), film = player.querySelector("video");
  let at = 0;
  function show(i) {
    at = (i + 45) % 45; drop();
    const id = keys[at].dataset.film, n = Number(id.slice(1));
    film.src = `films/${id}.mp4`;
    $("film-name").textContent = keys[at].ariaLabel.replace("Play ", "");
    $("film-series").textContent = id[0] === "t" ? `The Birkan Times, page ${n} of 25` : `Real 3D, reel ${n} of 20`;
    if (!player.open) { player.showModal(); all.pause(); }
    film.play().catch(() => {});
  }
  $("playall").addEventListener("click", () => show(0));
  $("film-next").addEventListener("click", () => show(at + 1));
  $("film-prev").addEventListener("click", () => show(at - 1));
  $("film-close").addEventListener("click", () => player.close());
  film.addEventListener("ended", () => show(at + 1));
  player.addEventListener("click", (e) => e.target === player && player.close());
  player.addEventListener("keydown", (e) => { if (e.target !== film && (e.key === "ArrowRight" || e.key === "ArrowLeft")) show(at + (e.key === "ArrowRight" ? 1 : -1)); });
  player.addEventListener("close", () => { film.pause(); film.removeAttribute("src"); film.load(); if (running()) all.play().catch(() => {}); });
}
