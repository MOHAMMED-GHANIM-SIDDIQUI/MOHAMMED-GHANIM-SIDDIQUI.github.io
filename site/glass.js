// Panes of glass that float in front of the page, drawn with plain WebGL2.
//
// The page is a wall. One unit is one CSS pixel, and a pane with z = 0 would touch
// the wall. Light goes through each pane, picks up its tint and lands on the wall
// behind it. The pane then bends whatever is on the wall, including the big name.

const CAMERA = 1500; // how far the eye is from the wall, in pixels
const BEVEL = 5;

const HEAD = `#version 300 es
precision highp float;
uniform vec2 uView; uniform float uCam;
`;
const PROJECT = `vec4 project(vec3 p){ return vec4(p.x*2./uView.x*uCam, -p.y*2./uView.y*uCam, -p.z*.5, uCam-p.z); }
`;

// The wall: one flat colour per section, a little brighter where the sun comes in.
const WALL_V = `${HEAD}in vec2 a; out vec2 vP; uniform vec4 uRect;
void main(){ vP = mix(uRect.xy, uRect.zw, a); gl_Position = vec4(vP.x*2./uView.x, -vP.y*2./uView.y, 0., 1.); }`;
const WALL_F = `${HEAD}in vec2 vP; out vec4 o; uniform vec3 uColour; uniform vec3 uSun; uniform float uNight; uniform float uScroll;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 q = vP / max(uView.x, uView.y);
  float side = dot(q, normalize(uSun.xy + vec2(1e-4)));
  // Sunlight through a tall window, thrown across the wall.
  float slant = vP.x - (vP.y + uScroll) * (uSun.x * .9);
  float w = max(uView.x * .34, 300.);
  float bar = fract(slant / (w * 1.9));
  float beam = smoothstep(.0,.03,bar) * (1. - smoothstep(.50,.53,bar));
  beam *= 1. - .85 * smoothstep(.0,.012,.012 - abs(bar - .265));
  vec3 c = uColour * (1. - .07 * side * (1. - uNight));
  c *= mix(vec3(1.), mix(vec3(.953,.963,.970), vec3(1.034,1.020,.994), beam), 1. - uNight);
  c += (hash(gl_FragCoord.xy) - .5) / 255.;
  o = vec4(c, 1.);
}`;

const PIC_V = `${HEAD}in vec2 a; out vec2 vT; uniform vec4 uRect;
void main(){ vT = a; vec2 p = mix(uRect.xy, uRect.zw, a); gl_Position = vec4(p.x*2./uView.x, -p.y*2./uView.y, 0., 1.); }`;
const PIC_F = `${HEAD}in vec2 vT; out vec4 o; uniform sampler2D uPic; uniform float uFade;
void main(){ o = texture(uPic, vT) * uFade; }`;

// Light that went through a pane and landed on the wall.
const CAST_V = `${HEAD}in vec2 a; out vec2 vL; uniform vec2 uSize; uniform mat3 uTurn; uniform vec3 uAt; uniform vec3 uSun; uniform float uSoft;
void main(){
  vec2 grown = (a * 2. - 1.) * (uSize * .5 + uSoft * 2.5);
  vec3 p = uTurn * vec3(grown, 0.) + uAt;
  vec2 q = p.xy + uSun.xy * max(p.z, 0.);
  vL = grown; gl_Position = vec4(q.x*2./uView.x, -q.y*2./uView.y, 0., 1.);
}`;
const CAST_F = `${HEAD}in vec2 vL; out vec4 o; uniform vec2 uSize; uniform float uSoft; uniform vec3 uTint; uniform float uMode; uniform float uPower; uniform float uRound;
void main(){
  vec2 d2 = abs(vL) - uSize * .5 + uRound;
  float d = length(max(d2, 0.)) + min(max(d2.x, d2.y), 0.) - uRound;
  float inside = 1. - smoothstep(-uSoft, uSoft, d);
  if (uMode > 1.5) { // at night the pane is the lamp
    float halo = exp(-max(d, 0.) / (uSoft * .62)) * smoothstep(uSoft * 2.4, uSoft * .4, d);
    o = vec4(uTint * halo * uPower, 1.);
  } else if (uMode < .5) { // tinted shadow, darker along the edge where the glass throws light aside
    float rim = exp(-pow((d + uSoft * .4) / (uSoft * .8 + 2.), 2.));
    o = vec4(mix(vec3(1.), uTint * (1. - .09 * rim), inside * uPower), 1.);
  } else { // the light it threw aside lands just inside, as a bright line
    float line = exp(-pow((d + uSoft * 1.7 + 7.) / (uSoft * .5 + 2.2), 2.));
    float far = exp(-pow((d + uSoft * 2.6 + 26.) / (uSoft + 9.), 2.)) * .22;
    o = vec4((uTint * .5 + .5) * (line + far) * uPower, 1.);
  }
}`;

const PANE_V = `${HEAD}${PROJECT}
in vec2 aCorner; in vec2 aDir; in vec2 aEdge; in vec2 aNorm;
uniform vec2 uSize; uniform float uThick; uniform float uRound; uniform mat3 uTurn; uniform vec3 uAt;
out vec3 vN; out vec3 vP; out vec2 vL; out float vSide;
void main(){
  vec2 flatp = aCorner * (uSize * .5 - uRound) + aDir * (uRound - aEdge.x * ${BEVEL.toFixed(1)});
  float z = aEdge.y >= 0. ? uThick * .5 - (1. - aEdge.y) * ${BEVEL.toFixed(1)} : -uThick * .5 + (1. + aEdge.y) * ${BEVEL.toFixed(1)};
  vec3 p = uTurn * vec3(flatp, z) + uAt;
  vN = uTurn * vec3(aDir * aNorm.x, aNorm.y); vP = p; vL = flatp; vSide = abs(aNorm.x);
  gl_Position = project(p);
}`;
const PANE_F = `${HEAD}
in vec3 vN; in vec3 vP; in vec2 vL; in float vSide; out vec4 o;
uniform sampler2D uBack; uniform vec2 uPixels; uniform float uDpr;
uniform vec2 uSize; uniform float uThick; uniform vec3 uTint; uniform vec3 uSun; uniform float uNight; uniform float uGlow; uniform float uInner; uniform float uFade; uniform float uTime;
const vec3 GREEN = vec3(.075,.37,.31);
vec3 back(vec2 off){ vec2 uv = (gl_FragCoord.xy + vec2(off.x, -off.y) * uDpr) / uPixels; return texture(uBack, clamp(uv, .001, .999)).rgb; }
// A simple studio: soft sky above, floor below, and two long lamps. The lamps are the streaks you see slide over the glass.
vec3 room(vec3 r){
  vec3 sky = mix(vec3(.62,.72,.72), vec3(.95,.99,1.), smoothstep(-.5,.8,-r.y));
  sky = mix(sky, vec3(.10,.17,.19), uNight * .9);
  float s = fract(dot(r.xy, normalize(vec2(.86,.5))) * 1.05 + uSun.x * .12 + .18);
  float lamp = smoothstep(.10,.112,s) * (1. - smoothstep(.23,.242,s)) + .75 * smoothstep(.262,.270,s) * (1. - smoothstep(.290,.298,s));
  return sky + lamp * mix(4.4, 2.4, uNight);
}
void main(){
  vec3 N = normalize(vN), V = normalize(vec3(0.,0.,uCam) - vP);
  if (uInner > .5) { // the far edges, seen through the pane
    float up = .5 + .5 * -N.y;
    float run = .5 + .5 * sin(vL.x * .013 + vL.y * .021 + uSun.x * 3.);
    vec3 c = mix(GREEN * .42, GREEN * 1.45, up * .45 + .4 * run * run);
    o = vec4(mix(c, c * uTint * 1.4, .4), 1.) * (.92 * uFade); return;
  }
  float ct = clamp(dot(N, V), .02, 1.);
  vec3 R = refract(-V, N, 1. / 1.52);
  vec2 shift = (R.xy / max(abs(R.z), .2) + V.xy / max(abs(V.z), .2)) * uThick * 2.6;
  float side = smoothstep(.02, .9, vSide);
  shift -= N.xy * side * 54.;
  vec3 seen = vec3(back(shift * 1.07 + N.xy * side * 6.).r, back(shift).g, back(shift * .93 - N.xy * side * 6.).b);
  vec3 body = seen * pow(uTint, vec3(1. / ct));
  // Edges of real glass are green, because you look through a lot more of it.
  vec3 edge = seen * GREEN * 1.9 + GREEN * (.18 + .7 * pow(max(-N.y, 0.), 2.));
  body = mix(body, mix(edge, edge * uTint * 1.3, .35), side * .86);
  // Lit from within, for the night.
  float lamp = 1.04 - .42 * dot(vL / uSize, vL / uSize) * 2.;
  body += uTint * uGlow * lamp * (1. - side);
  float F = .045 + .955 * pow(1. - ct, 5.);
  vec3 H = normalize(V + normalize(vec3(-uSun.xy, 1.1)));
  float glint = pow(max(dot(N, H), 0.), 90.) * side;
  vec3 c = body * (1. - F) + room(reflect(-V, N)) * F * 1.15 + glint * vec3(1.,.94,.8) * mix(1.1, .5, uNight);
  o = vec4(c, 1.) * uFade;
}`;

// Score lines and sparks, drawn on top of the sheet.
const MARK_V = `${HEAD}${PROJECT}in vec3 aPos; in vec2 aUv; in vec4 aCol; out vec2 vU; out vec4 vC; void main(){ vU = aUv; vC = aCol; gl_Position = project(aPos); }`;
const MARK_F = `${HEAD}in vec2 vU; in vec4 vC; out vec4 o; void main(){
  float d = vU.x > 1.5 ? length(vU - vec2(3.,0.)) : abs(vU.y);
  float core = 1. - smoothstep(.10,.22,d); float halo = exp(-d*d*7.) * .55;
  float a = vC.a * clamp(core + halo, 0., 1.) * step(d, 1.);
  o = vec4(mix(vC.rgb, vec3(1.,.97,.85), core * .55) * a, a * .9); }`;

function paneMesh() {
  const v = [], idx = [];
  const arc = 7, ring = [];
  // Rings from the front face, round the bevel, down the side and on to the back.
  const steps = 5;
  for (let i = 0; i <= steps; i++) { const t = (i / steps) * Math.PI / 2; ring.push([1 - Math.sin(t), Math.cos(t), Math.sin(t), Math.cos(t)]); }
  for (let i = 0; i <= steps; i++) { const t = Math.PI / 2 - (i / steps) * Math.PI / 2; ring.push([1 - Math.sin(t), -Math.cos(t) || -1e-4, Math.sin(t), -Math.cos(t)]); }
  const around = [];
  [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([cx, cy, q]) => { for (let i = 0; i <= arc; i++) { const t = (q + i / arc) * Math.PI / 2; around.push([cx, cy, Math.cos(t), Math.sin(t)]); } });
  const n = around.length;
  for (const [inset, z, nr, nz] of ring) for (const [cx, cy, dx, dy] of around) v.push(cx, cy, dx, dy, inset, z, nr, nz);
  for (let r = 0; r + 1 < ring.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const front = v.length / 8;
  v.push(0, 0, 0, 0, 1, 1, 0, 1);
  for (let i = 0; i < n; i++) idx.push(front, (i + 1) % n, i);
  return { v: new Float32Array(v), idx: new Uint16Array(idx), caps: n * 3 };
}

export function turn(rx, ry, rz) {
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  // Rz, then Ry, then Rx. Stored by column for WebGL.
  return [c * e, a * f + b * d * e, b * f - a * d * e, -c * f, a * e - b * d * f, b * e + a * d * f, d, -b * c, a * c];
}
export const place = (m, x, y, z, at) => [m[0] * x + m[3] * y + m[6] * z + at[0], m[1] * x + m[4] * y + m[7] * z + at[1], m[2] * x + m[5] * y + m[8] * z + at[2]];
export { CAMERA };

export function createGlass(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  let W = 1, H = 1, dpr = 1, pw = 1, ph = 1;
  let prog, mesh, behind = null;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u, a: (n) => gl.getAttribLocation(p, n) };
  }

  function setup() {
    prog = { wall: program(WALL_V, WALL_F), pic: program(PIC_V, PIC_F), cast: program(CAST_V, CAST_F), pane: program(PANE_V, PANE_F), mark: program(MARK_V, MARK_F) };
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    for (const k of ["wall", "pic", "cast"]) {
      prog[k].vao = gl.createVertexArray();
      gl.bindVertexArray(prog[k].vao);
      const at = prog[k].a("a");
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    }
    const m = paneMesh();
    mesh = { count: m.idx.length, caps: m.caps };
    prog.pane.vao = gl.createVertexArray();
    gl.bindVertexArray(prog.pane.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
    ["aCorner", "aDir", "aEdge", "aNorm"].forEach((n, i) => { const at = prog.pane.a(n); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 32, i * 8); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    prog.mark.vao = gl.createVertexArray();
    prog.mark.buf = gl.createBuffer();
    gl.bindVertexArray(prog.mark.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, prog.mark.buf);
    [["aPos", 3, 0], ["aUv", 2, 12], ["aCol", 4, 20]].forEach(([n, size, off]) => { const at = prog.mark.a(n); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 36, off); });
    gl.bindVertexArray(null);
    behind = null;
    size(W, H, dpr);
  }

  function size(w, h, ratio) {
    W = w; H = h; dpr = ratio;
    pw = Math.max(1, Math.round(w * dpr));
    ph = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    if (behind) gl.deleteTexture(behind);
    behind = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, behind);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB8, pw, ph);
    smooth();
  }

  // Keeps a copy of a part of the picture so far, for the glass to look at.
  function copy([x0, y0, x1, y1]) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, behind);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x0, y0, x1 - x0, y1 - y0);
  }
  function smooth() {
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  const use = (k) => { gl.useProgram(prog[k].p); gl.bindVertexArray(prog[k].vao); gl.uniform2f(prog[k].u.uView, W, H); if (prog[k].u.uCam) gl.uniform1f(prog[k].u.uCam, CAMERA); return prog[k].u; };

  function picture(source, old) {
    const tex = old ?? gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    smooth();
    return tex;
  }

  // scene: { walls: [{ top, bottom, colour, night }], sun: [x, y], scroll, pictures: [{ tex, rect, fade }], panes: [...], marks: Float32Array }
  // Everything is measured from the middle of the screen, with y going down.
  function draw(scene) {
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, pw, ph);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(.04, .1, .11, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    let u = use("wall");
    gl.uniform3f(u.uSun, ...scene.sun, 1);
    gl.uniform1f(u.uScroll, scene.scroll);
    for (const w of scene.walls) {
      gl.uniform4f(u.uRect, -W / 2, w.top, W / 2, w.bottom);
      gl.uniform3f(u.uColour, ...w.colour);
      gl.uniform1f(u.uNight, w.night);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.enable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    if (scene.pictures.length) {
      u = use("pic");
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const p of scene.pictures) { gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.uniform4f(u.uRect, ...p.rect); gl.uniform1f(u.uFade, p.fade); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }

    const panes = scene.panes.sort((a, b) => a.at[2] - b.at[2]);
    u = use("cast");
    for (const p of panes) {
      if (p.cast <= 0) continue;
      gl.uniform2f(u.uSize, p.w, p.h);
      gl.uniformMatrix3fv(u.uTurn, false, p.turn);
      gl.uniform3f(u.uAt, ...p.at);
      const dark = p.night > .5;
      gl.uniform3f(u.uSun, dark ? 0 : scene.sun[0], dark ? 0 : scene.sun[1], 1);
      gl.uniform1f(u.uSoft, dark ? 70 : 1.5 + p.at[2] * .045);
      gl.uniform1f(u.uRound, 4);
      gl.uniform3f(u.uTint, ...p.tint);
      if (dark) {
        gl.uniform1f(u.uMode, 2);
        gl.uniform1f(u.uPower, p.cast * p.glow * .55);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        continue;
      }
      gl.uniform1f(u.uMode, 0);
      gl.uniform1f(u.uPower, p.cast);
      gl.blendFunc(gl.DST_COLOR, gl.ZERO);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.uniform1f(u.uMode, 1);
      gl.uniform1f(u.uPower, p.cast * .27);
      gl.blendFunc(gl.DST_COLOR, gl.ONE);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // The glass looks at a copy of what is behind it. Panes that do not cover each other share
    // one copy, so eight panes side by side cost no more than one. A pane in front of another
    // gets a fresh copy, so one can be seen through the other.
    gl.enable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const layers = [];
    for (const p of panes) {
      const box = bounds(p);
      if (!box) continue;
      const last = layers[layers.length - 1];
      const covers = !last || last.some((q) => box[0] < q.box[2] && box[2] > q.box[0] && box[1] < q.box[3] && box[3] > q.box[1]);
      if (covers) layers.push([]);
      layers[layers.length - 1].push({ p, box });
    }
    for (const layer of layers) {
      u = use("pane");
      gl.uniform2f(u.uPixels, pw, ph);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform1f(u.uRound, 7);
      gl.uniform3f(u.uSun, ...scene.sun, 1);
      for (const inner of [1, 0]) {
        if (!inner) {
          const pad = Math.ceil(90 * dpr), all = [Infinity, Infinity, -Infinity, -Infinity];
          for (const { box } of layer) { all[0] = Math.min(all[0], box[0]); all[1] = Math.min(all[1], box[1]); all[2] = Math.max(all[2], box[2]); all[3] = Math.max(all[3], box[3]); }
          copy([Math.max(0, all[0] - pad), Math.max(0, all[1] - pad), Math.min(pw, all[2] + pad), Math.min(ph, all[3] + pad)]);
        }
        gl.uniform1f(u.uInner, inner);
        gl.cullFace(inner ? gl.FRONT : gl.BACK);
        for (const { p } of layer) {
          gl.uniform2f(u.uSize, p.w, p.h);
          gl.uniform1f(u.uThick, p.thick);
          gl.uniformMatrix3fv(u.uTurn, false, p.turn);
          gl.uniform3f(u.uAt, ...p.at);
          gl.uniform3f(u.uTint, ...p.tint);
          gl.uniform1f(u.uNight, p.night);
          gl.uniform1f(u.uGlow, p.glow);
          gl.uniform1f(u.uFade, p.fade ?? 1);
          gl.drawElements(gl.TRIANGLES, mesh.count - (inner ? mesh.caps : 0), gl.UNSIGNED_SHORT, 0);
        }
      }
    }
    gl.disable(gl.CULL_FACE);

    if (scene.marks.length) {
      use("mark");
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, prog.mark.buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(scene.marks), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, scene.marks.length / 9);
    }
    gl.bindVertexArray(null);
  }

  // The part of the screen a pane covers, in device pixels.
  function bounds(p) {
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
    for (const sx of [-.5, .5]) for (const sy of [-.5, .5]) {
      const [x, y, z] = place(p.turn, sx * p.w, sy * p.h, 0, p.at);
      if (z > CAMERA - 60) return null;
      const k = CAMERA / (CAMERA - z);
      x0 = Math.min(x0, x * k); x1 = Math.max(x1, x * k); y0 = Math.min(y0, y * k); y1 = Math.max(y1, y * k);
    }
    const c = [Math.max(0, Math.floor((x0 + W / 2) * dpr)), Math.max(0, Math.floor((H / 2 - y1) * dpr)), Math.min(pw, Math.ceil((x1 + W / 2) * dpr)), Math.min(ph, Math.ceil((H / 2 - y0) * dpr))];
    return c[2] <= c[0] || c[3] <= c[1] ? null : c;
  }

  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { setup(); canvas.dispatchEvent(new Event("ready")); });
  setup();
  return { size, draw, picture };
}
