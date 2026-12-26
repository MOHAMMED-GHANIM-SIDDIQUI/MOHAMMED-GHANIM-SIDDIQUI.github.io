// Sheets of paper that bend, lift and throw soft shadows, drawn with plain WebGL2.
//
// The page is the desk. One unit is one CSS pixel, z = 0 is the desk and z grows
// towards the reader. The canvas is see-through: it only paints the sheets and
// their shadows, so the words on the page stay real, selectable text.

export const CAMERA = 1700; // how far the eye is from the desk, in pixels
const TALL = 640; // no sheet is ever lifted higher than this
const ACROSS = 22;
const DOWN = 30;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uView;
const vec2 LEAN = vec2(.40, .58);            // where a shadow goes as its sheet rises
const vec3 SUN = vec3(-.332, -.481, .811);   // the same light, as a direction
`;

// Paper does not stretch, so both of these roll it around a cylinder.
const SHAPE = `
uniform vec2 uSize; uniform vec3 uAt; uniform mat3 uTurn; uniform vec3 uBend; uniform vec4 uCurl;
vec3 shape(vec2 p) {
  vec3 q = vec3(p, 0.);
  float s = dot(p, uCurl.xy) - uCurl.z;
  if (s > 0. && uCurl.w > 0.) {              // a corner peels up
    float a = min(s / uCurl.w, 2.4), rest = s - a * uCurl.w;
    q.xy += uCurl.xy * (sin(a) * uCurl.w + cos(a) * rest - s);
    q.z += (1. - cos(a)) * uCurl.w + sin(a) * rest;
  }
  if (abs(uBend.z) > 1e-5) {                 // the whole sheet bows
    float r = 1. / uBend.z, t = dot(q.xy, uBend.xy), a = t * uBend.z;
    q.xy += uBend.xy * (sin(a) * (r - q.z) - t);
    q.z = r - cos(a) * (r - q.z);
  }
  return uTurn * q + uAt;
}`;

const SHEET_V = `${HEAD}${SHAPE}
in vec2 a; out vec2 vT; out vec3 vP; out vec3 vN;
void main() {
  vec2 p = (a - .5) * uSize;
  vP = shape(p);
  vN = cross(shape(p + vec2(3., 0.)) - vP, shape(p + vec2(0., 3.)) - vP);
  vT = a;
  float w = ${CAMERA.toFixed(1)} - vP.z;
  gl_Position = vec4(vP.x * 2. / uView.x * ${CAMERA.toFixed(1)}, -vP.y * 2. / uView.y * ${CAMERA.toFixed(1)}, -vP.z / ${TALL.toFixed(1)} * w * .9, w);
}`;

const LIGHT = `
uniform sampler2D uHigh;
// How much light reaches a point. The map holds the height of the topmost paper;
// the further that is above the point, the softer the edge.
float reach(vec3 p, float slack) {
  vec2 uv = (p.xy + LEAN * p.z) / uView; uv = vec2(uv.x + .5, .5 - uv.y);
  float here = p.z / ${TALL.toFixed(1)};
  float gap = max(textureLod(uHigh, uv, 3.).x - here, 0.) * ${TALL.toFixed(1)};
  float lod = clamp(log2(1. + gap * .05), 0., 4.5);
  vec2 px = exp2(lod) / vec2(textureSize(uHigh, 0)) * 1.15, m = vec2(0.);
  float fine = max(lod - .8, 0.);
  for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .39, r = i % 2 == 0 ? 1. : .55; m += textureLod(uHigh, uv + px * r * vec2(cos(a), sin(a)), fine).xy; }
  m *= .125;
  float d = m.x - here - slack / ${TALL.toFixed(1)};
  if (d <= 0.) return 1.;
  float spread = max(m.y - m.x * m.x, 1e-6);
  return mix(1., smoothstep(.12, 1., spread / (spread + d * d)), 1. - .5 * smoothstep(20., 260., gap));
}`;

const SHEET_F = `${HEAD}${LIGHT}
in vec2 vT; in vec3 vP; in vec3 vN; out vec4 o;
uniform sampler2D uPic; uniform vec3 uTint; uniform float uFade; uniform vec2 uFold;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec4 t = texture(uPic, vT);
  if (t.a < .5) discard;
  vec3 n = normalize(vN);
  // Some sheets were folded to fit a pocket. The creases still catch the light.
  float a = vT.y * 3., line = a - floor(a + .5);
  float crease = uFold.x * step(.5, a) * step(a, 2.5) * line * exp(-abs(line) * 13.) * 5.;
  float c2 = vT.x - .5; float cross2 = uFold.y * c2 * exp(-abs(c2) * 26.) * 11.;
  n = normalize(n + vec3(cross2, crease, 0.));
  bool back = n.z < 0.;
  if (back) n = -n;
  vec3 ink = t.rgb / max(t.a, .01);
  vec3 paper = back ? mix(uTint, ink, .10) * .95 : ink;
  float sun = max(dot(n, SUN), 0.) * reach(vP, 1.6);
  float through = max(-dot(n, SUN), 0.) * .3;
  vec3 c = paper * (vec3(.585, .61, .68) + vec3(.52, .49, .41) * (sun + through));
  c *= 1. + (hash(floor(vT * 620.)) - .5) * .022;
  c += smoothstep(.985, 1., dot(n, normalize(SUN + vec3(0., 0., 1.)))) * .012;
  o = vec4(c, 1.) * uFade;
}`;

const HIGH_V = `${HEAD}${SHAPE}
in vec2 a; out float vZ; out vec2 vT;
void main() {
  vec3 p = shape((a - .5) * uSize); vec2 q = p.xy + LEAN * p.z;
  vZ = p.z / ${TALL.toFixed(1)}; vT = a;
  gl_Position = vec4(q.x * 2. / uView.x, -q.y * 2. / uView.y, -vZ, 1.);
}`;
const HIGH_F = `${HEAD}in float vZ; in vec2 vT; out vec4 o; uniform sampler2D uPic;
void main() { if (texture(uPic, vT).a < .5) discard; o = vec4(vZ, vZ * vZ, 0., 1.); }`;

const FULL_V = `${HEAD}in vec2 a; out vec2 vT; void main() { vT = a; gl_Position = vec4(a * 2. - 1., 0., 1.); }`;
const BLUR_F = `${HEAD}in vec2 vT; out vec4 o; uniform sampler2D uPic; uniform vec2 uStep;
void main() {
  vec2 c = texture(uPic, vT).xy * .227;
  c += (texture(uPic, vT + uStep * 1.385).xy + texture(uPic, vT - uStep * 1.385).xy) * .316;
  c += (texture(uPic, vT + uStep * 3.231).xy + texture(uPic, vT - uStep * 3.231).xy) * .0703;
  o = vec4(c, 0., 1.);
}`;
const DESK_F = `${HEAD}${LIGHT}in vec2 vT; out vec4 o; uniform vec4 uShade;
void main() {
  float a = (1. - reach(vec3((vT.x - .5) * uView.x, (.5 - vT.y) * uView.y, 0.), 0.)) * uShade.a;
  o = vec4(uShade.rgb * a, a);
}`;

/** Turn around x, then y, then z. Column order, as WebGL wants it. */
export function turn(rx, ry, rz) {
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  return [e * c, f * c, -d, e * d * b - f * a, f * d * b + e * a, c * b, e * d * a + f * b, f * d * a - e * b, c * a];
}

export function createSheets(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: true, premultipliedAlpha: true });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  const soft = gl.getExtension("EXT_texture_filter_anisotropic");
  const pictures = new Map();
  let W = 1, H = 1, pw = 1, ph = 1, mw = 1, mh = 1, prog, mesh, high;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }

  function setup() {
    prog = { sheet: program(SHEET_V, SHEET_F), high: program(HIGH_V, HIGH_F), blur: program(FULL_V, BLUR_F), desk: program(FULL_V, DESK_F) };
    const points = [], idx = [];
    for (let y = 0; y <= DOWN; y++) for (let x = 0; x <= ACROSS; x++) points.push(x / ACROSS, y / DOWN);
    for (let y = 0; y < DOWN; y++) for (let x = 0; x < ACROSS; x++) { const i = y * (ACROSS + 1) + x; idx.push(i, i + 1, i + ACROSS + 1, i + 1, i + ACROSS + 2, i + ACROSS + 1); }
    const vao = (data, index) => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); }
      return v;
    };
    mesh = { sheet: vao(points, idx), count: idx.length, full: vao([0, 0, 1, 0, 0, 1, 1, 1]) };
    high = null;
    gl.bindVertexArray(null);
  }

  function target(depth) {
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, depth ? 1 : 6, gl.RGBA16F, mw, mh);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, depth ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let r = null;
    if (depth) { r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mw, mh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
    return { t, f, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); if (r) gl.deleteRenderbuffer(r); } };
  }

  function size(w, h, ratio) {
    W = w; H = h;
    pw = Math.max(1, Math.round(w * ratio)); ph = Math.max(1, Math.round(h * ratio));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    const [a, b] = [Math.max(32, Math.round(w / 2)), Math.max(32, Math.round(h / 2))];
    if (high && a === mw && b === mh) return;
    if (high) { high.a.free(); high.b.free(); }
    [mw, mh] = [a, b];
    high = { a: target(true), b: target(false) };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function picture(id, source, tint) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (soft) gl.texParameterf(gl.TEXTURE_2D, soft.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    pictures.set(id, { t, tint });
  }

  const pose = (u, s) => {
    gl.uniform2f(u.uSize, s.w, s.h);
    gl.uniform3f(u.uAt, s.x, s.y, s.z);
    gl.uniformMatrix3fv(u.uTurn, false, turn(s.rx, s.ry, s.rz));
    gl.uniform3f(u.uBend, Math.cos(s.bendAt), Math.sin(s.bendAt), s.bend);
    gl.uniform4f(u.uCurl, s.curlX, s.curlY, s.curlFrom, s.curlR);
    gl.bindTexture(gl.TEXTURE_2D, pictures.get(s.id).t);
  };

  /** Sheets come sorted, lowest first. */
  function draw(sheets, shade) {
    sheets = sheets.filter((s) => pictures.has(s.id));
    // 1. How high is the paper, seen from the sun?
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthRange(0, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, high.a.f);
    gl.viewport(0, 0, mw, mh);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(prog.high.p); gl.uniform2f(prog.high.u.uView, W, H); gl.bindVertexArray(mesh.sheet);
    for (const s of sheets) { pose(prog.high.u, s); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0); }
    // 2. Blur it once, then keep smaller and smaller copies for the soft shadows.
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(prog.blur.p); gl.bindVertexArray(mesh.full);
    gl.bindFramebuffer(gl.FRAMEBUFFER, high.b.f);
    gl.bindTexture(gl.TEXTURE_2D, high.a.t); gl.uniform2f(prog.blur.u.uStep, .8 / mw, .8 / mh);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindTexture(gl.TEXTURE_2D, high.b.t); gl.generateMipmap(gl.TEXTURE_2D);
    // 3. Shadows on the desk, then the sheets from the bottom up.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!sheets.length) return;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, high.b.t); gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(prog.desk.p); gl.uniform2f(prog.desk.u.uView, W, H); gl.uniform1i(prog.desk.u.uHigh, 1); gl.uniform4f(prog.desk.u.uShade, ...shade);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST);
    const u = prog.sheet.u;
    gl.useProgram(prog.sheet.p); gl.uniform2f(u.uView, W, H); gl.uniform1i(u.uHigh, 1); gl.uniform1i(u.uPic, 0); gl.uniform1f(u.uFade, 1);
    gl.bindVertexArray(mesh.sheet);
    sheets.forEach((s, i) => {
      // Each sheet gets its own slice of depth, so paper never pokes through paper.
      const n = sheets.length;
      gl.depthRange(1 - (i + 1) / n, 1 - i / n);
      gl.uniform3f(u.uTint, ...pictures.get(s.id).tint);
      gl.uniform2f(u.uFold, ...(s.fold ?? [0, 0]));
      pose(u, s);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    });
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  }

  setup();
  return { size, picture, draw, gl, restore() { pictures.clear(); setup(); } };
}
