/* ============================================================
   TAF — Logo d'ouverture en volume · by Majin
   WebGL écrit à la main : aucune bibliothèque, aucun fichier externe.
   window.TAFIntro3D.create(canvas, { force }) → scène, ou null si le
   poste ne peut pas l'afficher confortablement.
   scène.draw(t) dessine l'instant t (en secondes) ; elle ne garde aucun état.
   window.TAFIntro3D.burst(x, y) → éclats de cubes à ce point de l'écran ;
   renvoie false si la 3D n'est pas disponible. prepare() la met en place d'avance.
   ============================================================ */
(function () {
"use strict";

/* Mêmes points d'ancrage que la partition de intro.js */
const SQUARES = [0.20, 0.275, 0.35, 0.425, 0.50, 0.575, 0.65, 0.725, 0.80];
const BURST = 1.1;                            // durée d'une gerbe, en secondes
const CONVERGE = 1.55, MARK = 2.25, FINALE = 8.60, COVER = 9.20;
const GRID = [[-1,1],[0,1],[1,1],[-1,0],[0,0],[1,0],[-1,-1],[0,-1],[1,-1]];

const DOMINANTE = [1, .475, 0], WHITE = [1, 1, 1], BLACK = [.035, .035, .035];

/* La couleur dominante suit le jeu de couleurs choisi dans les réglages */
function teinte() {
  const m = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(document.documentElement).getPropertyValue("--brand").trim());
  if (!m || m[1].toUpperCase() === "FF7900") { DOMINANTE[0] = 1; DOMINANTE[1] = .475; DOMINANTE[2] = 0; return; }
  for (let i = 0; i < 3; i++) DOMINANTE[i] = parseInt(m[1].substr(i * 2, 2), 16) / 255;
}

/* ---------- petites mathématiques ---------- */
const clamp = (x, a, b) => Math.min(b === undefined ? 1 : b, Math.max(a || 0, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const outCubic = x => 1 - Math.pow(1 - x, 3);
const inOut = x => x * x * (3 - 2 * x);
const outBack = x => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);

const mul = (a, b) => {                       // matrices 4x4, rangées par colonnes
  const r = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++)
    r[c*4+l] = a[l]*b[c*4] + a[4+l]*b[c*4+1] + a[8+l]*b[c*4+2] + a[12+l]*b[c*4+3];
  return r;
};
const move = (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
const size = (x, y, z) => [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1];
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; };
const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; };
const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; };
const chain = (...m) => m.reduce(mul);

/* ---------- formes ---------- */
/* Pavé aux arêtes arrondies, demi-dimensions hx hy hz, rayon r */
function roundedBox(hx, hy, hz, r) {
  const out = [], h = [hx, hy, hz];
  const ticks = e => [-e, -e + r*.15, -e + r*.5, -e + r, e - r, e - r*.5, e - r*.15, e];
  const point = p => {
    const inner = p.map((v, i) => clamp(v, -(h[i] - r), h[i] - r));
    const d = p.map((v, i) => v - inner[i]), n = Math.hypot(...d) || 1;
    return [...inner.map((v, i) => v + d[i] / n * r), ...d.map(v => v / n)];
  };
  for (let ax = 0; ax < 3; ax++) for (const side of [-1, 1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, tu = ticks(h[u]), tv = ticks(h[v]);
    const at = (i, j) => { const p = []; p[ax] = side * h[ax]; p[u] = tu[i]; p[v] = tv[j]; return point(p); };
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++)
      out.push(...at(i,j), ...at(i+1,j), ...at(i+1,j+1), ...at(i,j), ...at(i+1,j+1), ...at(i,j+1));
  }
  return out;
}
/* Lettre extrudée de z=0 à z=1 : contours pour les flancs, morceaux convexes pour les faces */
function extrude(contours, pieces) {
  const out = [];
  for (const p of pieces) for (const z of [0, 1]) for (let i = 1; i < p.length - 1; i++)
    for (const q of [p[0], p[i], p[i+1]]) out.push(q[0], q[1], z, 0, 0, z ? 1 : -1);
  for (const c of contours) c.forEach((a, i) => {
    const b = c[(i + 1) % c.length], dx = b[0]-a[0], dy = b[1]-a[1], l = Math.hypot(dx, dy);
    const n = [dy / l, -dx / l, 0];
    for (const [q, z] of [[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]]) out.push(q[0], q[1], z, ...n);
  });
  return out;
}
const rect = (x0, y0, x1, y1) => [[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const LETTERS = [
  { w:.80, mesh: extrude(
      [[[.285,0],[.515,0],[.515,.79],[.80,.79],[.80,1],[0,1],[0,.79],[.285,.79]]],
      [rect(.285,0,.515,.79), rect(0,.79,.80,1)]) },
  { w:.90, mesh: extrude(
      [[[0,0],[.24,0],[.306,.2],[.594,.2],[.66,0],[.90,0],[.57,1],[.33,1]],
       [[.3654,.38],[.45,.636],[.5346,.38]]],
      [[[0,0],[.24,0],[.45,.636],[.45,1],[.33,1]], [[.90,0],[.57,1],[.45,1],[.45,.636],[.66,0]],
       [[.306,.2],[.594,.2],[.5346,.38],[.3654,.38]]]) },
  { w:.70, mesh: extrude(
      [[[0,0],[.23,0],[.23,.39],[.64,.39],[.64,.59],[.23,.59],[.23,.79],[.70,.79],[.70,1],[0,1]]],
      [rect(0,0,.23,1), rect(.23,.39,.64,.59), rect(.23,.79,.70,1)]) }
];

/* ---------- programme graphique ---------- */
const VS = `
attribute vec3 p; attribute vec3 n;
uniform mat4 M, VP; uniform float sol;
varying vec3 N, W; varying float H, S;
void main(){
  S = 1. - abs(n.z);
  vec4 w = M * vec4(p, 1.);
  H = w.y - sol;
  N = mat3(M) * n; W = w.xyz;
  gl_Position = VP * w;
}`;
const FS = `
precision mediump float;
uniform vec3 color, eye; uniform float flash, alpha, mirror, flat_, dim, side;
varying vec3 N, W; varying float H, S;
void main(){
  vec3 n = normalize(N), v = normalize(eye - W);
  vec3 key = normalize(vec3(-.45, .75, .85)), rim = normalize(vec3(.9, .15, -.35));
  float d = max(dot(n, key), 0.);
  float light = .36 + .92 * d + .12 * max(n.y, 0.);
  float spec = pow(max(dot(n, normalize(key + v)), 0.), 42.) * .34;
  float edge = pow(1. - max(dot(n, v), 0.), 3.) * max(dot(n, rim), 0.);
  vec3 base = mix(color, vec3(.36, .33, .31), S * side);   // flancs des lettres, plus clairs que leur face
  vec3 c = base * light + vec3(1., .93, .86) * spec + vec3(1., .48, .05) * edge * .8;
  c = mix(c, color, flat_) * dim;
  c += flash * vec3(1., .62, .25);
  if (mirror > 0.) c *= mirror * exp(-max(-H, 0.) * 1.7);
  gl_FragColor = vec4(c * alpha, alpha);
}`;

function create(canvas, opts) {
  teinte();
  const force = !!(opts && opts.force);
  /* lift : hauteur finale du bloc ; zoom : taille, pour un usage en vignette */
  const lift = (opts && opts.lift) != null ? opts.lift : 1.24, zoom = (opts && opts.zoom) || 1;
  /* failIfMajorPerformanceCaveat : le navigateur refuse de lui-même les
     postes sans carte graphique exploitable. */
  const gl = canvas.getContext("webgl", { antialias:true, alpha:true, failIfMajorPerformanceCaveat: !force });
  if (!gl) return null;

  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const U = {};
  ["M","VP","sol","color","eye","flash","alpha","mirror","flat_","dim","side"].forEach(k => U[k] = gl.getUniformLocation(prog, k));
  const aP = gl.getAttribLocation(prog, "p"), aN = gl.getAttribLocation(prog, "n");
  gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aN);
  gl.enable(gl.DEPTH_TEST);

  const upload = data => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return { b, n: data.length / 6 };
  };
  const cube = upload(roundedBox(.37, .37, .37, .05));
  const slab = upload(roundedBox(1.2, 1.2, .3, .07));
  const letters = LETTERS.map(l => ({ w: l.w, mesh: upload(l.mesh) }));

  let cssW = 0, cssH = 0, ratio = Math.min(window.devicePixelRatio || 1, 2), k = 1, dist = 10, VP;

  function resize() {
    cssW = canvas.clientWidth || innerWidth; cssH = canvas.clientHeight || innerHeight;
    canvas.width = Math.round(cssW * ratio); canvas.height = Math.round(cssH * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    /* k : échelle partagée avec les textes HTML (voir --k dans la feuille de style) */
    k = cssW < 720 ? Math.min(1, cssH / 600) : clamp(Math.min(cssH / 600, cssW / 760), .6, 1.5);
    k *= zoom;
    if (opts && opts.scale) k = opts.scale;          // taille fixe, quelle que soit la fenêtre
    /* La caméra recule pour qu'une unité vaille toujours 95 px × k */
    const tan = Math.tan(.30);
    dist = cssH / (2 * tan * 95 * k);
    const f = 1 / tan, a = cssW / cssH, near = .1, far = dist + 30;
    const P = [f/a,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0];
    VP = mul(P, move(0, 0, -dist));
    gl.uniform3f(U.eye, 0, 0, dist);
  }

  let pass = { mirror:0, sol:0, flash:0 };
  function put(mesh, M, color, o) {
    o = o || {};
    if (pass.mirror) M = chain(move(0, 2 * pass.sol, 0), size(1, -1, 1), M);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.b);
    gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 24, 12);
    gl.uniformMatrix4fv(U.M, false, M);
    gl.uniform3fv(U.color, color);
    gl.uniform1f(U.flash, pass.flash * (o.flat ? 0 : 1));
    gl.uniform1f(U.alpha, 1);
    gl.uniform1f(U.flat_, o.flat || 0);
    gl.uniform1f(U.dim, o.dim || 1);
    gl.uniform1f(U.side, o.side || 0);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
  }

  /* ---------- la chorégraphie ---------- */
  function cubes(t) {
    if (t > MARK + .05) return;
    const suck = seg(t, CONVERGE, MARK), pull = suck * suck * suck;
    const puff = Math.sin(Math.min(suck * 2.2, 1) * Math.PI) * .35;     // inspiration avant la chute au centre
    const whole = chain(move(0, .4, 0), rotX(.16), rotY(mix(-.75, .35, inOut(seg(t, 0, CONVERGE))) + pull * 4.5));
    GRID.forEach(([gx, gy], i) => {
      const hit = SQUARES[i], go = clamp((t - hit + .30) / .36);
      if (go <= 0) return;
      const e = outCubic(go), shock = t > hit ? Math.exp(-(t - hit) * 9) * Math.sin((t - hit) * 34) * .10 : 0;
      const spread = .84 * (1 + puff) * (1 - pull);
      const s = mix(1, .25, pull);
      put(cube, chain(whole,
        move(gx * spread + gx * (1 - e) * 1.8, gy * spread + (1 - e) * 3.2, (1 - e) * 7 - shock * 2),
        rotX((1 - e) * 3.4 + pull * 3), rotY((1 - e) * (i % 2 ? -2.6 : 2.6)), rotZ(pull * 2),
        size(s * (1 + shock), s * (1 + shock), s * (1 - shock))),
        i % 2 ? WHITE : DOMINANTE);
    });
  }

  function sparks(t) {                       // éclats projetés quand le bloc naît
    const a = t - MARK;
    if (a < 0 || a > 1.5) return;
    for (let i = 0; i < 22; i++) {
      const an = i * 2.399, v = 3.1 + (i * 37 % 11) * .28, s = .17 * (1 - a / 1.5) * (.6 + (i % 4) * .2);
      const r = (1 - Math.exp(-a * 2.6)) * v * 1.05;
      put(cube, chain(move(Math.cos(an) * r, .4 + Math.sin(an) * r * .8 - a * a * 1.1, ((i * 53 % 10) / 10 - .3) * r),
        rotX(a * (4 + i % 5)), rotY(a * (3 + i % 4)), size(s, s, s)), i % 3 ? DOMINANTE : WHITE);
    }
  }

  function block(t) {
    if (t < MARK) return;
    const born = seg(t, MARK, MARK + .62), up = inOut(seg(t, 3.0, 3.75));
    const dive = seg(t, FINALE + .12, COVER), plunge = dive * dive * dive;
    const settle = 1 - outCubic(seg(t, MARK, 4.1));
    const calm = 1 - inOut(seg(t, FINALE - .5, FINALE + .1));
    const sway = Math.sin((t - MARK) * 1.05) * .36 * seg(t, 3, 4.4);
    const cover = Math.hypot(cssW, cssH) / (95 * k) * .62;       // de quoi remplir l'écran de couleur
    const stamp = t > 7.02 ? Math.exp(-(t - 7.02) * 7) * Math.sin((t - 7.02) * 30) * .07 : 0;
    const s = mix(mix(outBack(born) * .98 + .02, .70, up), cover, plunge) * (1 + stamp);
    const body = chain(
      move(0, mix(mix(.4, lift, up), 0, plunge), -s * .3 * plunge),
      rotX((.13 + Math.sin(t * .8) * .05) * calm), rotY((-settle * 7.6 + sway) * calm), size(s, s, mix(s, .7, plunge)));
    put(slab, body, DOMINANTE);

    /* Les trois lettres sortent de la face, l'une après l'autre, et y rentrent à la fin */
    const sc = .66, gap = .12, total = letters.reduce((a, l) => a + l.w, 0) * sc + gap * 2;
    let x = -total / 2;
    letters.forEach((l, i) => {
      const inn = outBack(seg(t, 2.72 + i * .14, 3.14 + i * .14));
      const depth = .26 * inn * (1 - inOut(seg(t, FINALE - .05, FINALE + .2)));
      if (depth > .002) {
        const at = chain(body, move(x, -sc / 2, .3), size(sc, sc, depth));
        /* Ombre portée : la lettre écrasée sur la face et décalée selon la lumière */
        put(l.mesh, chain(body, move(x, -sc / 2, .303), [sc,0,0,0, 0,sc,0,0, depth*.42,-depth*.5,0.0001,0, 0,0,0,1]),
          DOMINANTE, { flat:1, dim:.66 });
        put(l.mesh, at, BLACK, { side:1 });
      }
      x += l.w * sc + gap;
    });
  }

  function begin() {
    if (canvas.clientWidth !== cssW || canvas.clientHeight !== cssH) resize();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.VP, false, VP);
  }

  /* Gerbes de fin de tâche : [{ x, y, age }], x et y en pixels d'écran */
  function shards(list) {
    begin();
    pass.mirror = 0; pass.flash = 0;
    gl.uniform1f(U.mirror, 0);
    for (const b of list) {
      const a = b.age, px = (b.x - cssW / 2) / (95 * k), py = (cssH / 2 - b.y) / (95 * k);
      const lean = (.5 - b.x / cssW) * 2.4;          // près d'un bord, la gerbe penche vers l'intérieur
      for (let i = 0; i < 18; i++) {
        const an = i * 2.399, force = 1.1 + (i * 7 % 18) / 17 * 1.5;      // angle d'or : une gerbe bien ronde
        const vx = Math.cos(an) * force + lean, vy = 1.9 + Math.sin(an) * force, vz = (i * 5 % 9) / 9 * 1.6 - .4;
        const s = (.15 + (i % 4) * .045) * Math.min(1, a * 10) * (1 - seg(a, .65, BURST));
        if (s <= 0) continue;
        put(cube, chain(move(px + vx * a, py + vy * a - 3.9 * a * a, vz * a),
          rotX(a * (5 + i % 5) + i), rotY(a * (4 + i % 4) + i * 2), size(s, s, s)),
          i % 6 === 2 ? WHITE : i % 6 === 5 ? BLACK : DOMINANTE);
      }
    }
  }

  function draw(t) {
    begin();

    const up = inOut(seg(t, 3.0, 3.75)), a = t - MARK;
    pass.flash = a > 0 ? Math.exp(-a * 5.5) * .75 : Math.pow(seg(t, 1.8, MARK), 4) * .55;
    pass.sol = mix(-1.22, lift - 1.02, up);
    const reflet = .36 * (1 - seg(t, FINALE - .2, FINALE));
    if (reflet > .01) {
      pass.mirror = reflet;
      gl.uniform1f(U.mirror, reflet);
      gl.uniform1f(U.sol, pass.sol);
      cubes(t); block(t);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    }
    pass.mirror = 0;
    gl.uniform1f(U.mirror, 0);
    cubes(t); block(t); sparks(t);
  }

  /* Petit chronométrage avant de commencer : au-delà de 40 ms par image,
     on renonce à la 3D plutôt que de montrer une ouverture saccadée. */
  resize();
  if (!force) {
    const px = new Uint8Array(4), read = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    draw(2.9); read();                       // première image : compilation, non comptée
    const t0 = performance.now();
    for (let i = 0; i < 3; i++) { draw(2.9); read(); }
    if ((performance.now() - t0) / 3 > 40) { free(); return null; }
  }
  function free() { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }

  return {
    draw, shards, free,
    lost: () => gl.isContextLost(),
    lighten() { if (ratio > 1) { ratio = 1; resize(); } },   // appelé si les images tardent
    scale: () => k, COVER
  };
}

/* ---------- éclats de fin de tâche ----------
   Un seul canevas pour toute la session, masqué au repos. */
let veil = null, stage = null, refused = false, bursts = [], running = false;

function prepare() {
  if (stage && stage.lost()) { veil.remove(); stage = null; }   // carte graphique réinitialisée
  if (stage || refused) return !!stage;
  veil = document.createElement("canvas");
  veil.className = "burst-3d";
  veil.setAttribute("aria-hidden", "true");
  document.body.appendChild(veil);
  try { stage = create(veil, { scale:1 }); } catch (e) { stage = null; }
  if (stage) veil.style.display = "none";
  else { veil.remove(); refused = true; }
  return !!stage;
}

function burst(x, y) {
  if (!prepare()) return false;
  teinte();
  bursts.push({ x, y, start: performance.now() });
  veil.style.display = "";
  if (!running) { running = true; requestAnimationFrame(frame); }
  return true;
}

function frame() {
  const now = performance.now();
  bursts.forEach(b => { b.age = Math.max(0, (now - b.start) / 1000); });
  bursts = bursts.filter(b => b.age < BURST);
  if (!bursts.length || stage.lost()) { bursts = []; running = false; veil.style.display = "none"; return; }
  stage.shards(bursts);
  requestAnimationFrame(frame);
}

window.TAFIntro3D = { create, prepare, burst };
})();
