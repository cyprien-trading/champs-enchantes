// Les styles des esprits. Un style s'applique à n'importe quelle forme :
// 1. il la recolore : chaque couleur d'origine prend, selon sa clarté, une teinte de la palette du style ;
// 2. il pose des décors sur la forme (flammes, cristaux, runes…), sur la vraie surface du corps ;
// 3. il ajoute un petit effet autour (braises, bulles, étoiles…).
import * as THREE from 'three';
import { G, toon, mesh, outline, glowTexture, starTexture } from './models.js';

const C = (c) => new THREE.Color(c);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rng = (seed) => { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

// ---------- recoloration ----------
export function recolor(pal, st) {
  if (!st.ramp) return (c) => c;
  const stops = st.ramp.map(C), memo = new Map();
  const fixed = { [pal.body]: st.body, [pal.belly]: st.belly, [pal.iris]: st.iris };
  return (c) => {
    if (typeof c !== 'string') return c;
    const k = c.toLowerCase();
    if (fixed[k]) return fixed[k];
    if (!memo.has(k)) {
      const hsl = {}; C(c).getHSL(hsl);
      const t = Math.min(1, Math.max(0, (hsl.l - 0.2) / 0.75)) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(t));
      memo.set(k, '#' + stops[i].clone().lerp(stops[i + 1], t - i).getHexString());
    }
    return memo.get(k);
  };
}

// ---------- petites textures ----------
let bubbleTex;
function bubbleTexture() {
  if (!bubbleTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 16, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(0.7, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,255,255,1)'; x.beginPath(); x.ellipse(22, 21, 7, 4, -0.7, 0, Math.PI * 2); x.fill();
    bubbleTex = new THREE.CanvasTexture(c);
  }
  return bubbleTex;
}

// ---------- se repérer sur la forme ----------
// un repère posé sur la surface : z sort du corps, y monte
function frameAt(p, n, parent) {
  const g = new THREE.Group(); g.position.copy(p);
  const z = n.clone().normalize(), up = Math.abs(z.y) > 0.95 ? V(0, 0, -1) : V(0, 1, 0);
  const x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  parent.add(g);
  return g;
}
// un repère sur le corps, à la hauteur y (de -0.5 en bas à 0.5 en haut) et à l'angle a (0 devant, π derrière)
function onBody(K, y, a, push = 0.004) {
  const h = K.onSkin(K.y0 + y * K.sy, a);
  return h ? frameAt(h.p.addScaledVector(h.n, push), h.n, K.g) : null;
}
// le dessus de la tête (point d'ancrage donné par la forme), décalé de (dx, dy, dz)
const head = (K, dx = 0, dy = 0, dz = 0) => { const h = K.anchors.head; return [h.parent, [h.pos[0] + dx, h.pos[1] + dy, h.pos[2] + dz]]; };
const flatOnHead = (K, dx, dz, dy = 0.006) => { const [par, p] = head(K, dx, dy, dz); return frameAt(V(...p), V(0, 1, 0), par); };

// ---------- outils communs aux styles ----------
// des particules qui montent (ou tombent), ou qui scintillent sur place
function particles(K, { n = 10, tex = glowTexture(), colors = ['#ffffff'], size = 0.07, r0 = 0.2, r1 = 0.55, y0 = K.bottom, y1 = K.top + 0.4,
  speed = 0.3, sway = 0.04, opacity = 1, grow = 0, twinkle = false, avoidFront = false, additive = false, turn = false, seed = 1 } = {}) {
  const grp = new THREE.Group(); grp.userData.noFrame = true; K.root.add(grp);
  const R = rng(seed * 7919 + 13), ps = [];
  for (let i = 0; i < n; i++) {
    let a = R() * Math.PI * 2;
    if (avoidFront) while (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.8) a = R() * Math.PI * 2;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: colors[i % colors.length], transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    grp.add(s);
    ps.push({ s, a, r: r0 + R() * (r1 - r0), off: i / n + R() * 0.1, sz: size * (0.7 + R() * 0.6), y: y0 + R() * (y1 - y0), rot: turn ? R() * 6.28 : 0, rs: turn ? R() * 2 - 1 : 0 });
  }
  const upd = (t) => {
    for (const p of ps) {
      if (turn) p.s.material.rotation = p.rot + t * p.rs;
      if (twinkle) {
        const k = 0.5 + 0.5 * Math.sin((t * speed + p.off) * Math.PI * 2);
        p.s.position.set(Math.cos(p.a) * p.r, p.y, Math.sin(p.a) * p.r);
        p.s.material.opacity = opacity * k * k; p.s.scale.setScalar(p.sz * (0.4 + k * 0.8));
      } else {
        const k = (((t * speed + p.off) % 1) + 1) % 1, w = Math.sin(t * 2.3 + p.a * 5) * sway;
        p.s.position.set(Math.cos(p.a) * p.r + w, y0 + (y1 - y0) * k, Math.sin(p.a) * p.r + w * 0.6);
        p.s.material.opacity = opacity * Math.sin(k * Math.PI);
        p.s.scale.setScalar(p.sz * (1 + grow * k));
      }
    }
  };
  upd(0.37); K.anim.push({ type: 'fn', fn: upd });
  return grp;
}
// une flamme en trois couches qui vacille
function flame(K, parent, pos, size = 1, dir = [0, 1, 0], phase = 0) {
  const f = new THREE.Group(); f.position.set(...pos); parent.add(f);
  f.quaternion.setFromUnitVectors(V(0, 1, 0), V(...dir).normalize());
  const inner = new THREE.Group(); f.add(inner); inner.scale.setScalar(size);
  for (const [c, s, z, e] of [['#ff9a1a', 0.2, 0, 0.75], ['#ffd23a', 0.14, 0.045, 0.9], ['#fff6b8', 0.085, 0.08, 1]]) {
    const m = mesh(G.drop(), toon(c, { emissive: c, emissiveIntensity: e }), [0, s * 0.5, z], null, s);
    inner.add(s > 0.1 ? outline(m, 0.012) : m);
  }
  K.anim.push({ type: 'fn', fn: (t) => { inner.scale.set(size * (1 - Math.sin(t * 11 + phase) * 0.05), size * (1 + Math.sin(t * 13 + phase) * 0.1), size); inner.rotation.z = Math.sin(t * 7 + phase) * 0.12; } });
  return f;
}
// un reflet brillant sur le corps (eau, cristal)
function shine(K, a = -0.55, y = 0.3) {
  const f = onBody(K, y, a, 0.006); if (!f) return;
  f.add(mesh(G.sphere(0.06, 12, 8), toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.9, transparent: true, opacity: 0.85 }), null, [0, 0, -0.5], [1.5, 0.6, 0.25]));
}
// un cristal hexagonal pointu
function crystal(K, parent, base, dir, len, w, mat) {
  const d = V(...dir).normalize();
  K.aim(G.cyl(w, w, len, 6), mat, base, dir, len, null, parent, 0.012);
  K.aim(G.cone(w, w * 1.8, 6), mat, [base[0] + d.x * len, base[1] + d.y * len, base[2] + d.z * len], dir, w * 1.8, null, parent, 0.012);
}
// une petite fleur à cinq pétales
function flower(K, parent, pos, rot, size, petal) {
  const f = new THREE.Group(); f.position.set(...pos); f.rotation.set(...rot); f.scale.setScalar(size); parent.add(f);
  const pm = K.mr(petal, 0.12);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; f.add(outline(mesh(G.sphere(0.05, 10, 8), pm, [Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0], [0, 0, a], [1.1, 0.7, 0.35]), 0.008)); }
  f.add(outline(mesh(G.sphere(0.032, 10, 8), K.mr('#ffd23a', 0.2), [0, 0, 0.012], null, [1, 1, 0.6]), 0.008));
  return f;
}
// des runes inventées et des fissures, tracées en petits bâtons (coordonnées de -1 à 1)
const RUNES = [
  [[0, -1, 0, 1], [0, 0.45, 0.6, 1], [0, -0.05, 0.6, 0.5]],
  [[0, -1, 0, 1], [0, 1, 0.55, 0.6], [0.55, 0.6, 0, 0.2], [0, 0.2, 0.55, -1]],
  [[0, -1, 0, 1], [0, 0.15, -0.55, 0.8], [0, 0.15, 0.55, 0.8]],
  [[0, 1, 0.5, 0], [0.5, 0, 0, -1], [0, -1, -0.5, 0], [-0.5, 0, 0, 1]],
  [[-0.5, 1, 0.5, -1], [0.5, 1, -0.5, -1], [0, -1, 0, 1]],
  [[-0.4, 1, -0.4, -1], [0.4, 1, 0.4, -1], [-0.4, 0.6, 0.4, 0.1]],
];
const CRACKS = [
  [[0, 1, 0.25, 0.45], [0.25, 0.45, -0.1, 0.05], [-0.1, 0.05, 0.2, -0.5], [-0.1, 0.05, -0.45, -0.2]],
  [[0, 1, -0.2, 0.3], [-0.2, 0.3, 0.15, -0.2], [0.15, -0.2, -0.05, -1], [0.15, -0.2, 0.5, -0.35]],
];
function glyph(parent, idx, pos, rot, size, mat, w = 0.016, set = RUNES) {
  if (!parent) return null;
  const g = new THREE.Group(); g.position.set(...pos); if (rot) g.rotation.set(...rot); parent.add(g);
  for (const [x1, y1, x2, y2] of set[idx % set.length]) {
    const L = Math.hypot(x2 - x1, y2 - y1) * size + w * 0.6;
    g.add(mesh(G.box(w, 1, 0.012), mat, [(x1 + x2) / 2 * size, (y1 + y2) / 2 * size, 0], [0, 0, Math.atan2(x1 - x2, y2 - y1)], [1, L, 1]));
  }
  return g;
}
// une plaque irrégulière (mousse) posée à plat dans un repère de surface
function patch(frame, r, mat, R) {
  if (!frame) return;
  for (let i = 0; i < 3; i++) frame.add(mesh(G.sphere(1, 12, 8), mat, [(R() - 0.5) * r * 1.3, (R() - 0.5) * r, 0], [0, 0, R() * 3], [r * (0.55 + R() * 0.45), r * (0.45 + R() * 0.35), 0.016]));
}
// le bout de la queue, ou une petite queue ajoutée dans le dos si la forme n'en a pas
function tailTip(K, color) {
  if (K.anchors.tail) return K.anchors.tail;
  const h = K.onSkin(K.y0 - 0.28 * K.sy, Math.PI);
  const tg = K.grp(h ? h.p.toArray() : [0, K.y0 - 0.28 * K.sy, -0.4]);
  const p = V(0, 0, 0), d = V(0, -0.15, -1).normalize(), m = K.mr(color, 0.06);
  for (let k = 0; k < 7; k++) { K.O(G.sphere(0.03, 8, 6), m, p.toArray(), null, null, tg, 0.01); p.addScaledVector(d, 0.05); d.y += 0.28; d.normalize(); }
  K.flap(tg, 'y', 0.3, 2);
  return { parent: tg, pos: p.toArray(), dir: d.toArray() };
}
// ---------- motifs peints sur la peau (petits programmes pour la carte graphique) ----------
// vSt : la position dans la pièce (environ -0.5 à 0.5) ; uTime : le temps, pour animer
const GLSL = `
varying vec3 vSt;
uniform float uTime;
float st_h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float st_n(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(st_h(i), st_h(i + vec3(1.0, 0.0, 0.0)), f.x), mix(st_h(i + vec3(0.0, 1.0, 0.0)), st_h(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(st_h(i + vec3(0.0, 0.0, 1.0)), st_h(i + vec3(1.0, 0.0, 1.0)), f.x), mix(st_h(i + vec3(0.0, 1.0, 1.0)), st_h(i + vec3(1.0)), f.x), f.y), f.z);
}
float st_fbm(vec3 p) { return 0.5 * st_n(p) + 0.3 * st_n(p * 2.03 + 1.7) + 0.2 * st_n(p * 4.1 + 3.1); }
vec3 st_hsv(float h, float s, float v) { vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
float st_cells(vec3 p) {
  vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 r = g + vec3(st_h(i + g), st_h(i + g + 11.3), st_h(i + g + 27.1)) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(d2) - sqrt(d1);
}
float st_dots(vec3 p, float dens, float r) {
  vec3 i = floor(p); float k = st_h(i);
  vec3 q = fract(p) - 0.5 - (vec3(st_h(i + 3.1), st_h(i + 7.7), st_h(i + 1.9)) - 0.5) * 0.5;
  return step(1.0 - dens, k) * (1.0 - smoothstep(r * 0.5, r, length(q)));
}
`;
// color agit sur la couleur (diffuseColor) ; emit, plus loin, sur la lumière propre (totalEmissiveRadiance),
// et voit la normale vue de la caméra (normal). Les variables de color restent visibles dans emit.
function skinFx(K, key, { color = '', emit = '', uniforms = {} }) {
  const U = { uTime: { value: 0 } }, decl = [];
  for (const [k, v] of Object.entries(uniforms)) { U[k] = { value: C(v) }; decl.push(`uniform vec3 ${k};`); }
  const patch = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vSt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSt = position;');
    sh.fragmentShader = GLSL + decl.join('\n') + '\n' + sh.fragmentShader
      .replace('#include <alphamap_fragment>', color + '\n#include <alphamap_fragment>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emit);
  };
  const done = new Map();
  for (const m of K.skin) {
    if (!done.has(m.material)) {
      // le corps a son propre matériau (ventre, liseré) : on complète son programme ; les autres pièces sont copiées
      const own = Object.prototype.hasOwnProperty.call(m.material, 'onBeforeCompile');
      let mat = m.material;
      if (own) { const prev = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { prev(sh, r); patch(sh); }; }
      else { mat = mat.clone(); mat.onBeforeCompile = patch; }
      const ck = `skinFx|${key}|${own ? 'body' : 'toon'}`; mat.customProgramCacheKey = () => ck;
      done.set(m.material, mat);
    }
    m.material = done.get(m.material);
  }
  K.anim.push({ type: 'fn', fn: (t) => { U.uTime.value = t; } });
}

// ---------- autres outils pour les styles des mondes ----------
let petalTex;
function petalTexture() {
  if (!petalTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); x.fillStyle = '#fff';
    x.beginPath(); x.ellipse(32, 32, 13, 27, 0.5, 0, Math.PI * 2); x.fill();
    petalTex = new THREE.CanvasTexture(c);
  }
  return petalTex;
}
// le dessus de la tête, dans le repère du corps
const headPoint = (K) => { const h = K.anchors.head; return h.parent.localToWorld(V(...h.pos)); };
// une suite de points qui fait le tour du corps à la hauteur y (null si la forme a un trou à cette hauteur)
function ringOn(K, y, n = 48, push = 0.004) {
  const pts = [];
  for (let i = 0; i < n; i++) { const h = K.onSkin(y, (i / n) * Math.PI * 2); if (!h) return null; pts.push(h.p.addScaledVector(h.n, push)); }
  return pts;
}
const tube = (pts, r, mat, parent, { closed = false, seg = 64, ol = 0 } = {}) => {
  const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), seg, r, 8, closed), mat);
  parent.add(ol ? outline(m, ol) : m); return m;
};
// une couche posée sur le dessus de la tête (neige, miel) : des bosses aplaties qui suivent la surface,
// et des coulures qui descendent depuis le bord
function topLayer(K, mat, { r = 0.2, lump = 0.075, drips = 0, seed = 1 } = {}) {
  const R = rng(seed), c = headPoint(K), down = V(0, -1, 0), edge = [];
  for (const [rr, n] of [[0, 1], [r * 0.42, 6], [r * 0.75, 9], [r, 12]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rr * 7;
      const h = K.hit(V(c.x + Math.sin(a) * rr, 3, c.z + Math.cos(a) * rr), down);
      if (!h || h.n.y < 0.3) continue;
      const f = frameAt(h.p, h.n, K.g);
      f.add(outline(mesh(G.sphere(lump * (0.8 + R() * 0.4), 12, 8), mat, null, null, [1, 1, 0.42]), 0.01));
      if (rr === r) edge.push(f);
    }
  }
  for (let i = 0; i < drips && edge.length; i++) {
    const f = edge[Math.floor((i + 0.5) * edge.length / drips) % edge.length], L = 0.05 + R() * 0.07, w = lump * 0.3;
    f.add(mesh(G.capsule(w, L), mat, [0, -L / 2 - 0.01, 0.006]));
    f.add(outline(mesh(G.sphere(w * 1.4, 10, 8), mat, [0, -L - 0.01, 0.008]), 0.008));
  }
}
// une couronne de fleurs autour du dessus de la tête, tournées vers l'extérieur
function crown(K, colors, { r = 0.19, n = 7, size = 0.85, seed = 1 } = {}) {
  const R = rng(seed), c = headPoint(K), down = V(0, -1, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.25;
    const h = K.hit(V(c.x + Math.sin(a) * r, 3, c.z + Math.cos(a) * r), down);
    if (!h) continue;
    const d = h.n.clone().add(V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.8)).normalize();
    flower(K, frameAt(h.p.addScaledVector(h.n, 0.012), d, K.g), [0, 0, 0], [0, 0, R() * 3], size * (0.85 + R() * 0.3), colors[i % colors.length]);
  }
}
// une petite spirale de vent, à plat dans un repère de surface
function curl(frame, mat, s = 1, size = 1) {
  if (!frame) return;
  const pts = [];
  for (let i = 0; i <= 30; i++) { const t = i / 30, r = (0.012 + 0.055 * t) * size, a = s * t * Math.PI * 2.6; pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); }
  tube(pts, 0.009 * size, mat, frame, { seg: 48 });
}
// un flocon et une alvéole d'abeille, tracés comme les runes
const FLAKE = [[[0, -1, 0, 1], [-0.87, -0.5, 0.87, 0.5], [-0.87, 0.5, 0.87, -0.5], [0, 0.62, -0.28, 0.88], [0, 0.62, 0.28, 0.88], [0, -0.62, -0.28, -0.88], [0, -0.62, 0.28, -0.88]]];
const HEX = [Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 6 + k * Math.PI / 3, b = a + Math.PI / 3; return [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]; })];
// une petite abeille qui tourne autour de l'esprit
function bee(K, { r = 0.58, y = K.y0 + 0.32 * K.sy, speed = 1.3 } = {}) {
  const orbit = new THREE.Group(); orbit.position.y = y; orbit.userData.noFrame = true; K.root.add(orbit);
  const b = new THREE.Group(); b.position.set(r, 0, 0); orbit.add(b);
  const yel = K.mr('#ffd23a', 0.15), blk = K.mr('#2a1a10', 0.02);
  const wm = toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.4, transparent: true, opacity: 0.85 });
  b.add(outline(mesh(G.sphere(0.05, 12, 10), yel, null, null, [1, 0.92, 1.3]), 0.01));
  for (const z of [-0.008, 0.03]) b.add(mesh(G.torus(0.047, 0.011, 6, 16), blk, [0, 0, z], null, [1, 0.92, 1]));
  b.add(outline(mesh(G.sphere(0.03, 10, 8), blk, [0, 0.005, -0.065]), 0.008));
  b.add(mesh(G.cone(0.012, 0.03, 6), blk, [0, 0, 0.078], [Math.PI / 2, 0, 0]));
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 0.02, 0.04, 0); b.add(w);
    w.add(outline(mesh(G.sphere(1, 10, 8), wm, [s * 0.035, 0.005, 0.005], null, [0.045, 0.012, 0.03]), 0.006));
    K.flap(w, 'z', 0.5, 22, s > 0 ? 0 : Math.PI);
  }
  K.anim.push({ type: 'fn', fn: (t) => { orbit.rotation.y = t * speed + 0.6; b.position.y = Math.sin(t * 3) * 0.035; } });
  orbit.rotation.y = 0.6;
}
// des voiles d'aurore qui ondulent derrière l'esprit
function auroraVeils(K) {
  const N = 44, grp = new THREE.Group(); grp.position.y = K.y0; grp.userData.noFrame = true; K.root.add(grp);
  const low = C('#4affb0'), high = C('#b070ff'), veils = [];
  for (const [rr, a0, a1, yb, hh, ph] of [[0.6, -2.9, -0.95, -0.2, 0.62, 0], [0.7, -2.25, -0.25, -0.1, 0.5, 2]]) {
    const pos = new Float32Array(N * 6), col = new Float32Array(N * 8), idx = [];
    for (let i = 0; i < N; i++) {
      const e = Math.sin((i / (N - 1)) * Math.PI);
      col.set([low.r, low.g, low.b, 0.7 * e, high.r, high.g, high.b, 0], i * 8);
      if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx);
    grp.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })));
    veils.push({ g, rr, a0, a1, yb, hh, ph });
  }
  const upd = (t) => {
    for (const v of veils) {
      const p = v.g.attributes.position;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), a = v.a0 + (v.a1 - v.a0) * u, r = v.rr + Math.sin(u * 9 + t * 1.5 + v.ph) * 0.05, h = v.hh * (0.8 + 0.2 * Math.sin(u * 7 - t * 2 + v.ph));
        p.setXYZ(i * 2, Math.cos(a) * r, v.yb, Math.sin(a) * r); p.setXYZ(i * 2 + 1, Math.cos(a) * r, v.yb + h, Math.sin(a) * r);
      }
      p.needsUpdate = true; v.g.computeBoundingSphere();
    }
  };
  upd(0.4); K.anim.push({ type: 'fn', fn: upd });
}
let rayGeom, domeGeom;
const DOME = () => domeGeom || (domeGeom = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2));

// ---------- les styles ----------
export const STYLES = {
  normal: { name: 'Normal' },

  feu: {
    name: 'Feu', body: '#e8462a', belly: '#ffc46a', iris: '#ffd21a', ramp: ['#4a0c04', '#c22e18', '#f27a2c', '#ffd27a'],
    rim: '#ffd27a', rimAmt: 0.45, glow: 0.12, aura: '#ff7a1a',
    deco(K) {
      const [par, p] = head(K, 0, -0.08, 0.04);
      flame(K, par, p, 1.45);
      if (K.anchors.tail) { const a = K.anchors.tail; flame(K, a.parent, a.pos, 0.95, a.dir, 2); }
      particles(K, { n: 12, colors: ['#ffb030', '#ff6a1a', '#ffe070'], size: 0.07, r0: 0.25, r1: 0.55, speed: 0.35, sway: 0.05, seed: 2 });
    },
  },

  eau: {
    name: 'Eau', body: '#4fb2f5', belly: '#c6ecff', iris: '#1b5fc0', ramp: ['#0c3672', '#2c82dc', '#86d2ff', '#eaf8ff'],
    rim: '#dff6ff', rimAmt: 0.75, glow: 0.08, aura: '#5fc4ff',
    deco(K) {
      const dm = K.mr('#d2f2ff', 0.3), sm = toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 });
      for (const [x, z, s] of [[-0.1, 0.06, 0.15], [0.09, -0.04, 0.17], [0.03, 0.16, 0.11]]) {
        const [par, p] = head(K, x, s * 0.35, z), [, q] = head(K, x - s * 0.18, s * 0.45, z + s * 0.4);
        K.O(G.drop(), dm, p, null, s, par, 0.01);
        K.P(G.sphere(0.012, 6, 4), sm, q, null, null, par);
      }
      shine(K);
      particles(K, { n: 10, tex: bubbleTexture(), colors: ['#5cc0ff', '#8fd6ff'], size: 0.1, r0: 0.35, r1: 0.62, speed: 0.18, sway: 0.06, grow: 0.3, seed: 3 });
    },
  },

  glace: {
    name: 'Glace', body: '#aedcf7', belly: '#eefaff', iris: '#2fa6e0', ramp: ['#2a6694', '#6cb6e4', '#b6e2fa', '#f4fcff'],
    rim: '#ffffff', rimAmt: 0.7, glow: 0.06, aura: '#bfe9ff',
    deco(K) {
      const cm = K.mr('#7cc6f2', 0.3), cm2 = K.mr('#a6dcfa', 0.3);
      const [par, hb] = head(K, 0, -0.04, -0.02);
      crystal(K, par, hb, [0, 1, 0.1], 0.14, 0.04, cm); crystal(K, par, hb, [-0.6, 1, 0], 0.08, 0.03, cm2); crystal(K, par, hb, [0.6, 1, -0.2], 0.07, 0.028, cm2);
      for (const [y, da, l, w] of [[0.12, 0, 0.12, 0.038], [0.0, 0.32, 0.08, 0.03], [-0.08, -0.28, 0.09, 0.032]]) {
        const h = K.onSkin(K.y0 + y * K.sy, Math.PI + da); if (!h) continue;
        const b = h.p.clone().addScaledVector(h.n, -0.02);
        crystal(K, K.g, b.toArray(), h.n.clone().add(V(0, 0.45, 0)).toArray(), l, w, y > 0.05 ? cm : cm2);
      }
      particles(K, { n: 14, tex: starTexture(), colors: ['#a8dcff', '#cdeeff', '#8fcdf5'], size: 0.075, r0: 0.25, r1: 0.62, y0: K.top + 0.55, y1: K.bottom - 0.05, speed: 0.14, sway: 0.08, seed: 4 });
    },
  },

  nature: {
    name: 'Nature', body: '#86cf5c', belly: '#eaf7c6', iris: '#3f8a24', ramp: ['#24501a', '#58a63a', '#a8e07c', '#f4ffd8'], aura: '#a8f070',
    deco(K) {
      const lf = (c) => toon(c, { emissive: c, emissiveIntensity: 0.1, side: THREE.DoubleSide });
      const [par, sp] = head(K, 0, -0.03, 0.02), sprout = K.grp(sp, null, par);
      K.O(G.cyl(0.012, 0.014, 0.06, 5), K.mr('#4f8f2a'), [0, 0.02, 0], null, null, sprout, 0.008);
      for (const s of [-1, 1]) K.P(G.leaf(0.08, 0.2), lf(s > 0 ? '#58b83a' : '#7fd85a'), [0, 0.04, 0], [0, s * 0.3, -s * 0.9], null, sprout);
      K.flap(sprout, 'z', 0.12, 2.2);
      const [par2, fp] = head(K, 0.14, -0.03, 0.12);
      flower(K, par2, fp, [-0.9, 0.5, 0], 1, '#ff8fc0');
      const f2 = onBody(K, -0.17, -1.05, 0.01); if (f2) flower(K, f2, [0, 0, 0], [0, 0, 0.4], 0.85, '#ffffff');
      const f3 = onBody(K, -0.24, -1.3, 0.004); if (f3) f3.add(mesh(G.leaf(0.06, 0.15), lf('#58b83a'), null, [0, 0, 2.4]));
      particles(K, { n: 12, colors: ['#f0dc3a', '#d4f06a', '#fff4a0'], size: 0.045, r0: 0.3, r1: 0.62, y0: K.bottom, y1: K.top + 0.35, speed: 0.12, sway: 0.1, seed: 5 });
    },
  },

  celeste: {
    name: 'Céleste', body: '#2e3c96', belly: '#4b5cc8', iris: '#ffd84a', ramp: ['#0d1238', '#2e3c96', '#8090ea', '#eef0ff'],
    rim: '#a8b8ff', rimAmt: 0.6, glow: 0.05, ink: '#eef0ff', brow: '#eef0ff', aura: '#7f8eff',
    deco(K) {
      const R = rng(61), sm = toon('#fff2a8', { emissive: '#fff2a8', emissiveIntensity: 0.9, side: THREE.DoubleSide }), dm = toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 });
      for (let i = 0; i < 18; i++) {
        const f = onBody(K, -0.38 + R() * 0.76, 0.95 + R() * (Math.PI * 2 - 1.9), 0.006); if (!f) continue;
        f.add(i % 2 ? mesh(G.star(5, 0.04, 0.017), sm, null, [0, 0, R() * 3]) : mesh(G.sphere(0.011, 6, 4), dm));
      }
      K.O(G.torus(0.13, 0.016, 8, 32), K.mr('#fff4c0', 0.9), [0, K.headTop + 0.08, -0.02], [Math.PI / 2 - 0.35, 0, 0], null, K.g, 0.008);
      const orbit = new THREE.Group(); orbit.position.y = K.y0 + 0.05; orbit.rotation.set(0.35, 0, 0.2); orbit.userData.noFrame = true; K.root.add(orbit);
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: i % 2 ? '#9fc4ff' : '#ffe680', transparent: true, depthWrite: false }));
        const a = (i / 6) * Math.PI * 2; s.position.set(Math.cos(a) * 0.64, 0, Math.sin(a) * 0.64); s.scale.setScalar(i % 2 ? 0.09 : 0.12); orbit.add(s);
      }
      K.spin(orbit, 'y', 1.4);
    },
  },

  runique: {
    name: 'Runique', body: '#8d9098', belly: '#8d9098', iris: '#86e4ff', ramp: ['#303238', '#62666e', '#a2a6ae', '#e2e5ea'],
    rim: '#d8ecff', rimAmt: 0.15, eyes: 'orb', ink: '#24262c', brow: '#24262c', aura: '#a8dcff',
    deco(K) {
      const R = rng(71);
      const rm = toon('#e8f8ff', { emissive: '#bff0ff', emissiveIntensity: 0.9 });
      const cm = toon('#b6bac2', { emissive: '#b6bac2', emissiveIntensity: 0.1 });
      const moss = toon('#72d84e', { emissive: '#72d84e', emissiveIntensity: 0.12 });
      // fissures claires dans la pierre
      [[0.12, 1.55, 0], [-0.2, -2.0, 1], [0.15, 2.7, 1]].forEach(([y, a, i]) => glyph(onBody(K, y, a, 0.003), i, [0, 0, 0], null, 0.07, cm, 0.008, CRACKS));
      // mousse sur la tête, les flancs et le dos
      patch(flatOnHead(K, -0.1, 0.04), 0.1, moss, R);
      patch(flatOnHead(K, 0.14, -0.12), 0.08, moss, R);
      for (const [y, a, r] of [[-0.18, 1.2, 0.1], [0.2, -1.55, 0.09], [0.05, Math.PI + 0.5, 0.11], [-0.3, -2.4, 0.085], [0.25, 1.9, 0.07]]) patch(onBody(K, y, a, 0.003), r, moss, R);
      // runes lumineuses : sur le ventre, les flancs, le dos et sur le dessus de la tête
      glyph(onBody(K, -0.27, 0, 0.006), 0, [0, 0, 0], null, 0.085, rm, 0.03);
      [[0.0, 1.45, 1], [-0.05, -1.3, 2], [0.12, Math.PI, 3], [-0.24, 2.4, 4]].forEach(([y, a, i]) => glyph(onBody(K, y, a, 0.006), i, [0, 0, 0], null, 0.1, rm, 0.03));
      glyph(flatOnHead(K, 0.03, -0.05, 0.008), 5, [0, 0, 0], [0, 0, 0.3], 0.08, rm, 0.03);
      // le cercle de runes qui tourne sous ses pieds
      const ring = new THREE.Group(); ring.position.y = K.bottom - 0.06; ring.userData.noFrame = true; K.root.add(ring);
      for (const r of [0.47, 0.37]) ring.add(mesh(G.torus(r, 0.01, 4, 56), rm, null, [Math.PI / 2, 0, 0]));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; glyph(ring, i, [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [-Math.PI / 2, 0, -a - Math.PI / 2], 0.032, rm); }
      K.spin(ring, 'y', 0.6);
    },
  },

  techno: {
    name: 'Technologique', body: '#d0d9e4', belly: '#eef3f8', iris: '#38e0ff', ramp: ['#323c4a', '#8592a4', '#d0d9e4', '#ffffff'],
    rim: '#9ff4ff', rimAmt: 0.45, eyes: 'screen', screen: '#4fe6ff', aura: '#5fe8ff',
    deco(K) {
      const cy = toon('#4fe6ff', { emissive: '#4fe6ff', emissiveIntensity: 1.1 }), dark = K.mr('#56616f', 0.05), panel = K.mr('#9aa6b6', 0.05);
      const [par, ap] = head(K, 0.05, -0.03, 0), ant = K.grp(ap, null, par);
      K.O(G.cyl(0.011, 0.014, 0.17, 6), dark, [0, 0.085, 0], null, null, ant, 0.008);
      K.O(G.sphere(0.038, 12, 8), cy, [0, 0.19, 0], null, null, ant, 0.01);
      K.flap(ant, 'z', 0.15, 3);
      // une ceinture lumineuse qui fait le tour du corps
      const y = K.y0 - 0.16 * K.sy, pts = [];
      for (let i = 0; i < 48; i++) { const h = K.onSkin(y, (i / 48) * Math.PI * 2); if (!h) { pts.length = 0; break; } pts.push(h.p.addScaledVector(h.n, 0.004)); }
      if (pts.length) K.P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.016, 6, true), cy);
      for (const s of [-1, 1]) {
        const pg = onBody(K, 0.04, s * 1.5, -0.008); if (!pg) continue;
        K.O(G.box(0.14, 0.18, 0.05), panel, null, null, null, pg, 0.01);
        for (const k of [-1, 1]) K.P(G.sphere(0.018, 8, 6), cy, [0.035 * k, 0.04, 0.027], null, null, pg);
        K.P(G.box(0.08, 0.016, 0.01), dark, [0, -0.04, 0.026], null, null, pg);
      }
    },
  },

  ombre: {
    name: 'Ombre', body: '#3a2652', belly: '#4f3769', iris: '#d070ff', ramp: ['#0f0816', '#2c1c3e', '#5a4278', '#9c84ba'],
    rim: '#b070ff', rimAmt: 0.5, eyes: 'glow', glowEye: '#c040ff', ink: '#dccaf4', brow: '#dccaf4', aura: '#8a3ac0', auraOp: 0.4,
    deco(K) {
      particles(K, { n: 16, colors: ['#2a1438', '#3a1a4e', '#1a0c24'], size: 0.2, grow: 0.9, opacity: 0.55, r0: 0.3, r1: 0.55, y0: K.bottom - 0.08, y1: K.y0 + 0.25, speed: 0.13, sway: 0.05, avoidFront: true, seed: 8 });
    },
  },

  cristal: {
    name: 'Cristal', body: '#c4a8ff', belly: '#ecdfff', iris: '#8a4ee0', ramp: ['#5e40a0', '#a688ec', '#dccfff', '#ffffff'],
    rim: '#b4fff2', rimAmt: 0.7, glow: 0.02, facet: true, mat: { flatShading: true }, aura: '#e6ccff',
    deco(K) {
      shine(K, -0.6, 0.28);
      particles(K, { n: 12, tex: starTexture(), colors: ['#ff8fb0', '#ffc65a', '#7fe8a0', '#6fc8ff', '#c49aff'], size: 0.11, r0: 0.42, r1: 0.62, y0: K.bottom, y1: K.top + 0.2, twinkle: true, speed: 0.55, seed: 9 });
    },
  },

  divin: {
    name: 'Divin', body: '#fffaf0', belly: '#fff1c4', iris: '#e0a818', ramp: ['#a87a18', '#eec04a', '#fff0c2', '#ffffff'],
    rim: '#ffe7a0', rimAmt: 0.6, glow: 0.1, aura: '#ffe680', auraOp: 0.45,
    deco(K) {
      K.O(G.torus(0.14, 0.022, 8, 32), K.mr('#ffd54a', 0.7), [0, K.headTop + 0.08, -0.02], [Math.PI / 2 - 0.35, 0, 0], null, K.g, 0.009);
      const wy = K.y0 + 0.12 * K.sy, back = K.onSkin(wy, Math.PI), wz = back ? back.p.z + 0.14 : -0.24;
      for (const s of [-1, 1]) K.wing(s, [s * 0.18, wy, wz], '#ffffff', ['#fff3d0', '#ffe39a'], { size: 0.8, raw: true, speed: 4, amp: 0.25 });
      if (!rayGeom) {
        const sh = new THREE.Shape(); sh.moveTo(-0.012, 0.3); sh.lineTo(0.012, 0.3); sh.lineTo(0.065, 0.95); sh.lineTo(-0.065, 0.95); sh.closePath();
        rayGeom = new THREE.ShapeGeometry(sh);
      }
      const rays = new THREE.Group(); rays.position.set(0, K.y0 + 0.05, Math.min(-0.3, wz - 0.12)); rays.userData.noFrame = true; K.root.add(rays);
      const rm = new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
      for (let i = 0; i < 12; i++) rays.add(mesh(rayGeom, rm, null, [0, 0, (i / 12) * Math.PI * 2], i % 2 ? 0.8 : 1));
      K.spin(rays, 'z', 0.25);
      particles(K, { n: 8, tex: starTexture(), colors: ['#ffd84a', '#fff0a0'], size: 0.09, r0: 0.45, r1: 0.62, y0: K.bottom + 0.1, y1: K.top + 0.25, twinkle: true, speed: 0.4, seed: 10 });
    },
  },

  demon: {
    name: 'Démoniaque', body: '#8e1c1c', belly: '#c8452e', iris: '#ff3a2a', ramp: ['#120305', '#46090e', '#a4221c', '#ff6a4a'],
    rim: '#ff5a3a', rimAmt: 0.45, eyes: 'glow', glowEye: '#ff2a12', aura: '#ff2a1a', auraOp: 0.35,
    deco(K) {
      const hm = K.mr('#24090c', 0.05);
      for (const s of [-1, 1]) {
        const [par, b] = head(K, s * 0.1, -0.07, 0.15), d = V(s * 0.3, 1, 0.3).normalize();
        K.aim(G.cyl(0.04, 0.055, 0.1, 8), hm, b, d.toArray(), 0.1, null, par, 0.014);
        const b2 = [b[0] + d.x * 0.1, b[1] + d.y * 0.1, b[2] + d.z * 0.1];
        K.P(G.sphere(0.04, 8, 6), hm, b2, null, null, par);
        K.aim(G.cone(0.04, 0.13, 8), hm, b2, [s, 0.8, 0.15], 0.13, null, par, 0.014);
      }
      const t = tailTip(K, '#8e1c1c');
      K.aim(G.octa(0.065), hm, t.pos, t.dir, 0.1, [1, 1.5, 0.35], t.parent, 0.012);
      particles(K, { n: 10, colors: ['#ff3a1a', '#ff7a2a', '#c01010'], size: 0.05, r0: 0.3, r1: 0.55, speed: 0.3, sway: 0.04, seed: 11 });
    },
  },

  // ===== les styles ajoutés pour les mondes (décidés le 17 décembre 2026) =====

  fleuri: {
    name: 'Fleuri', body: '#ffd0e2', belly: '#fff6fa', iris: '#c04a8a', ramp: ['#8a4a72', '#e888b4', '#ffd0e2', '#fff8fb'],
    rim: '#ffffff', rimAmt: 0.45, aura: '#ffc0dc',
    deco(K) {
      crown(K, ['#ff7fb4', '#fff3a0', '#b8a0ff', '#ffffff', '#ffb07a'], { n: 6, size: 1.1, seed: 12 });
      for (const [y, a, c] of [[-0.2, -1.1, '#ffffff'], [-0.05, 1.25, '#ff9fc8']]) { const f = onBody(K, y, a, 0.01); if (f) flower(K, f, [0, 0, 0], [0, 0, 0.4], 0.75, c); }
      particles(K, { n: 12, tex: petalTexture(), colors: ['#ff9cc6', '#ffffff', '#ffd6e8'], size: 0.07, r0: 0.3, r1: 0.62, y0: K.top + 0.5, y1: K.bottom - 0.05, speed: 0.12, sway: 0.1, turn: true, seed: 12 });
    },
  },

  peluche: {
    name: 'Peluche', body: '#e0b48a', belly: '#fff1de', iris: '#3a2216', ramp: ['#5a3a28', '#b0805a', '#e8c8a4', '#fff4e6'],
    rim: '#fff0dc', rimAmt: 0.55, eyes: 'button', aura: '#ffd8b0',
    deco(K) {
      skinFx(K, 'peluche', { color: 'diffuseColor.rgb *= 0.9 + 0.14 * st_n(vSt * 70.0);' });
      // les coutures sur les deux flancs
      const th = K.mr('#7a5236', 0.02);
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const f = onBody(K, -0.36 + i * 0.09, s * 1.57, 0.003); if (f) f.add(mesh(G.box(0.045, 0.011, 0.008), th)); }
      // une pièce de tissu cousue sur le ventre
      const f = onBody(K, -0.24, -0.8, 0.003);
      if (f) {
        const pg = new THREE.Group(); pg.rotation.z = 0.25; f.add(pg);
        pg.add(outline(mesh(G.box(0.13, 0.12, 0.012), K.mr('#f4a0b4', 0.05)), 0.008));
        const tm = K.mr('#fff4e0', 0.1);
        for (const k of [-1, 0, 1]) for (const s of [-1, 1]) {
          pg.add(mesh(G.box(0.008, 0.03, 0.006), tm, [k * 0.04, s * 0.06, 0.008]));
          pg.add(mesh(G.box(0.03, 0.008, 0.006), tm, [s * 0.065, k * 0.035, 0.008]));
        }
      }
      particles(K, { n: 8, colors: ['#ffffff', '#fff2e0'], size: 0.06, opacity: 0.8, r0: 0.35, r1: 0.6, speed: 0.1, sway: 0.08, seed: 13 });
    },
  },

  tricot: {
    name: 'Tricot', body: '#6fa8ec', belly: '#6fa8ec', iris: '#2a5aa0', ramp: ['#24447a', '#4a80c8', '#8cbcf0', '#fff4d8'],
    rim: '#e6f2ff', rimAmt: 0.3, aura: '#9cc8ff',
    deco(K) {
      skinFx(K, 'tricot', {
        uniforms: { uStripe: '#ffe48a' },
        color: `
  float stRow = (vSt.y + 0.6) * 15.0;
  float stV = abs(fract(atan(vSt.x, vSt.z) * 18.0 / 6.2832) - 0.5) * 2.0;
  float stR2 = stRow - stV * 0.55;
  diffuseColor.rgb = mix(diffuseColor.rgb, uStripe, mod(floor(stR2 / 3.0), 2.0));
  diffuseColor.rgb *= 0.74 + 0.3 * sin(fract(stR2) * 3.14159);
  diffuseColor.rgb *= 1.0 - 0.18 * smoothstep(0.75, 1.0, stV);`,
      });
      // le pompon
      const [par, p] = head(K, 0, 0.0, 0), pg = K.grp(p, null, par), pm = K.mr('#ffe48a', 0.08), R = rng(14);
      pg.add(outline(mesh(G.sphere(0.08, 14, 10), pm, [0, 0.07, 0]), 0.012));
      for (let i = 0; i < 12; i++) { const d = V(R() - 0.5, R() - 0.3, R() - 0.5).normalize(); pg.add(outline(mesh(G.sphere(0.034, 8, 6), pm, [d.x * 0.065, 0.07 + d.y * 0.065, d.z * 0.065]), 0.007)); }
      K.flap(pg, 'z', 0.1, 2.4);
      // l'écharpe
      const pts = ringOn(K, K.y0 - 0.17 * K.sy, 40, 0.02), sm = K.mr('#ff6a6a', 0.06);
      if (pts) {
        tube(pts, 0.04, sm, K.g, { closed: true, seg: 80, ol: 0.012 });
        const f = onBody(K, -0.21, 0.55, 0.03); if (f) f.add(outline(mesh(G.box(0.075, 0.17, 0.03), sm, [0, -0.08, 0.01], [0, 0, 0.12]), 0.012));
      }
    },
  },

  arcenciel: {
    name: 'Arc-en-ciel', body: '#ffffff', belly: '#ffffff', iris: '#e0408a', ramp: ['#7a4ab8', '#ff6a9a', '#ffd24a', '#a8f0d0'],
    rim: '#ffffff', rimAmt: 0.5, aura: '#ffb0f0',
    deco(K) {
      skinFx(K, 'arcenciel', {
        color: `
  vec3 stR = st_hsv(fract(vSt.y * 0.75 + uTime * 0.12 + 0.55), 0.6, 1.0);
  diffuseColor.rgb = stR * mix(0.86, 1.05, smoothstep(-0.5, 0.45, vSt.y));`,
        emit: 'totalEmissiveRadiance += stR * 0.12;',
      });
      // un petit arc-en-ciel sur la tête, entre deux nuages
      const [par, p] = head(K, 0, -0.03, -0.04), g = K.grp(p, null, par);
      ['#ff5a5a', '#ffa83a', '#ffe04a', '#5ad86a', '#4aa8ff', '#a86aff'].forEach((c, k) => g.add(outline(mesh(G.torus(0.26 - k * 0.027, 0.0145, 6, 28, Math.PI), K.mr(c, 0.25)), 0.006)));
      const cm = K.mr('#ffffff', 0.15);
      for (const s of [-1, 1]) for (const [dx, dy, r] of [[0, 0.01, 0.055], [s * 0.05, 0, 0.042], [-s * 0.04, -0.005, 0.04]]) g.add(outline(mesh(G.sphere(r, 12, 8), cm, [s * 0.19 + dx, dy, 0.02]), 0.01));
      particles(K, { n: 12, tex: starTexture(), colors: ['#ff6a8a', '#ffc04a', '#6ad86a', '#4ab0ff', '#b07aff'], size: 0.09, r0: 0.42, r1: 0.62, y0: K.bottom, y1: K.top + 0.2, twinkle: true, speed: 0.5, seed: 15 });
    },
  },

  magma: {
    name: 'Magma', body: '#241a16', belly: '#241a16', iris: '#ffb020', ramp: ['#0a0605', '#1e1512', '#42342e', '#ff9a3a'],
    rim: '#ff7a2a', rimAmt: 0.35, eyes: 'glow', glowEye: '#ffb020', ink: '#ffb060', brow: '#ffb060', aura: '#ff5a1a', auraOp: 0.35,
    deco(K) {
      skinFx(K, 'magma', {
        color: `
  float stL = 1.0 - smoothstep(0.015, 0.055, st_cells(vSt * 4.6));
  float stP = 0.7 + 0.3 * sin(uTime * 2.2 + vSt.y * 9.0);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.85 + 0.3 * st_n(vSt * 12.0)), vec3(1.0, 0.5, 0.1), stL);`,
        emit: 'totalEmissiveRadiance += vec3(1.0, 0.42, 0.06) * stL * stP * 1.2;',
      });
      // quelques blocs de roche sur la tête
      const rm = K.mr('#1a1210', 0.02);
      for (const [x, z, s] of [[-0.1, 0.02, 0.07], [0.08, -0.06, 0.06], [0.02, 0.1, 0.05]]) { const [par, p] = head(K, x, s * 0.2, z); K.O(G.ico(s, 0), rm, p, [x * 9, z * 7, 0.4], null, par, 0.012); }
      particles(K, { n: 10, colors: ['#ffb030', '#ff6a1a', '#ffe070'], size: 0.06, r0: 0.25, r1: 0.55, speed: 0.35, sway: 0.05, seed: 16 });
      particles(K, { n: 8, colors: ['#5a504c', '#3a3230'], size: 0.16, grow: 0.8, opacity: 0.4, r0: 0.05, r1: 0.25, y0: K.top, y1: K.top + 0.55, speed: 0.15, sway: 0.06, avoidFront: true, seed: 17 });
    },
  },

  neige: {
    name: 'Neige', body: '#dce8f6', belly: '#ffffff', iris: '#3a8ad0', ramp: ['#4f6f98', '#98b4d4', '#dce8f6', '#ffffff'],
    rim: '#cfe6ff', rimAmt: 0.5, aura: '#dff0ff',
    deco(K) {
      skinFx(K, 'neige', {
        color: `
  float stG = st_dots(vSt * 28.0, 0.12, 0.22) * (0.5 + 0.5 * sin(uTime * 4.0 + st_h(floor(vSt * 28.0)) * 30.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), stG * 0.5);`,
        emit: 'totalEmissiveRadiance += vec3(0.85, 0.95, 1.0) * stG;',
      });
      // un petit bonnet d'hiver avec son pompon, un peu de travers
      const [par, p] = head(K, 0, -0.05, 0), bg = K.grp(p, [0.08, 0, -0.18], par), bm = K.mr('#6fb0f0', 0.08), wm = K.mr('#ffffff', 0.25);
      bg.add(outline(mesh(DOME(), bm, null, null, [0.2, 0.18, 0.2]), 0.012));
      bg.add(outline(mesh(G.torus(0.195, 0.038, 8, 28), wm, [0, 0.012, 0], [Math.PI / 2, 0, 0]), 0.012));
      bg.add(outline(mesh(G.sphere(0.065, 12, 8), wm, [0, 0.2, 0]), 0.012));
      const fm = toon('#9cd0f4', { emissive: '#9cd0f4', emissiveIntensity: 0.4 });
      [[-0.05, 1.35], [-0.25, -1.4], [0.15, Math.PI + 0.3], [-0.3, 2.3]].forEach(([y, a], i) => glyph(onBody(K, y, a, 0.005), 0, [0, 0, 0], [0, 0, i], 0.055, fm, 0.014, FLAKE));
      particles(K, { n: 18, colors: ['#ffffff', '#eaf4ff'], size: 0.055, r0: 0.25, r1: 0.65, y0: K.top + 0.55, y1: K.bottom - 0.05, speed: 0.1, sway: 0.06, seed: 19 });
    },
  },

  luminescent: {
    name: 'Luminescent', body: '#12313f', belly: '#1c4a58', iris: '#6affd8', ramp: ['#04121a', '#0e2a36', '#2a6070', '#8ff0d8'],
    rim: '#4affd0', rimAmt: 0.5, ink: '#c8fff0', brow: '#c8fff0', aura: '#3affc0', auraOp: 0.35,
    deco(K) {
      // des taches qui s'allument et s'éteignent, chacune à son rythme
      const R = rng(81), cols = ['#6affd0', '#b8ff6a', '#6ad8ff'];
      for (let i = 0; i < 22; i++) {
        const y = -0.42 + R() * 0.84, a = R() * Math.PI * 2;
        if (y > -0.22 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.95) continue;   // pas sur le visage
        const f = onBody(K, y, a, 0.004); if (!f) continue;
        const c = cols[i % 3], m = toon(c, { emissive: c, emissiveIntensity: 1 }).clone(), ph = R() * 6.28, sp = 1.5 + R() * 1.5;
        f.add(mesh(G.sphere(0.028 + R() * 0.02, 10, 8), m, null, null, [1, 1, 0.3]));
        K.anim.push({ type: 'fn', fn: (t) => { m.emissiveIntensity = 0.25 + 0.95 * (0.5 + 0.5 * Math.sin(t * sp + ph)); } });
      }
      // une petite lanterne au bout d'une tige, devant la tête
      const [par, p] = head(K, 0, -0.03, 0.02), lg = K.grp(p, null, par);
      lg.add(outline(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(0, 0, 0), V(0, 0.3, 0.02), V(0, 0.24, 0.2)), 24, 0.012, 6, false), K.mr('#1c4a58', 0.1)), 0.008));
      lg.add(outline(mesh(G.sphere(0.045, 12, 10), K.mr('#d8ff7a', 1.1), [0, 0.2, 0.2]), 0.01));
      K.flap(lg, 'x', 0.12, 2);
      particles(K, { n: 10, colors: ['#d8ff6a', '#8affc8'], size: 0.07, r0: 0.45, r1: 0.7, y0: K.bottom, y1: K.top + 0.3, twinkle: true, speed: 0.35, seed: 20 });
    },
  },

  nuage: {
    name: 'Nuage', body: '#f4f8ff', belly: '#ffffff', iris: '#5a8ad0', ramp: ['#7a8eb0', '#b8c8e4', '#eef4ff', '#ffffff'],
    rim: '#ffffff', rimAmt: 0.35, aura: '#e8f2ff',
    deco(K) {
      const R = rng(21), cm = K.mr('#ffffff', 0.1), cm2 = K.mr('#e6eefc', 0.08);
      // une jupe de nuage autour du bas du corps
      for (let i = 0; i < 11; i++) {
        const h = K.onSkin(K.y0 - 0.3 * K.sy, (i / 11) * Math.PI * 2 + 0.15); if (!h) continue;
        const s = 0.1 + R() * 0.04; K.O(G.sphere(s, 14, 10), i % 2 ? cm : cm2, h.p.addScaledVector(h.n, s * 0.45).toArray(), null, null, K.g, 0.014);
      }
      for (const s of [-1, 1]) { const h = K.onSkin(K.y0 + 0.12 * K.sy, Math.PI + s * 1.1); if (h) K.O(G.sphere(0.1, 14, 10), cm, h.p.addScaledVector(h.n, 0.04).toArray(), null, null, K.g, 0.014); }
      // une touffe de nuage sur la tête
      for (const [x, y, z, r] of [[0, 0.03, 0, 0.11], [-0.1, -0.01, 0.02, 0.08], [0.1, -0.015, -0.02, 0.085]]) { const [par, p] = head(K, x, y, z); K.O(G.sphere(r, 14, 10), cm, p, null, null, par, 0.014); }
      // de petites gouttes de pluie sous l'esprit
      particles(K, { n: 9, colors: ['#6ab8ff', '#8fcaff'], size: 0.045, r0: 0.05, r1: 0.3, y0: K.bottom - 0.02, y1: K.bottom - 0.45, speed: 0.6, sway: 0, seed: 22 });
    },
  },

  vent: {
    name: 'Vent', body: '#c4ece6', belly: '#f2fffc', iris: '#2a9a9a', ramp: ['#2a6a70', '#6ab4b4', '#c4ece6', '#ffffff'],
    rim: '#ffffff', rimAmt: 0.5, aura: '#c8fff4',
    deco(K) {
      skinFx(K, 'vent', {
        color: `
  float stA = atan(vSt.x, vSt.z);
  float stW = fract(vSt.y * 6.0 + sin(stA * 2.0 + uTime * 1.5) * 0.25 - uTime * 0.2);
  float stLn = smoothstep(0.0, 0.04, stW) * (1.0 - smoothstep(0.06, 0.1, stW)) * (0.5 + 0.5 * sin(stA * 3.0 - uTime * 2.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), stLn * 0.6);`,
        emit: 'totalEmissiveRadiance += vec3(stLn * 0.2);',
      });
      const wm = K.mr('#ffffff', 0.3);
      // une petite tornade sur la tête
      const [par, p] = head(K, 0, -0.03, 0), tw = K.grp(p, null, par), pts = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40, r = 0.015 + 0.085 * t, a = t * Math.PI * 5; pts.push(V(Math.cos(a) * r, t * 0.24, Math.sin(a) * r)); }
      tube(pts, 0.014, wm, tw, { seg: 120, ol: 0.008 });
      K.spin(tw, 'y', 3);
      // des tourbillons sur les flancs et dans le dos
      curl(onBody(K, 0.0, 1.3, 0.004), wm, 1); curl(onBody(K, -0.05, -1.3, 0.004), wm, -1); curl(onBody(K, 0.1, Math.PI, 0.004), wm, 1, 1.3);
      // des souffles qui tournent autour
      const sw = new THREE.Group(); sw.position.y = K.y0; sw.userData.noFrame = true; K.root.add(sw);
      const sm = toon('#ffffff', { emissive: '#e8fffa', emissiveIntensity: 0.5, transparent: true, opacity: 0.85 });
      for (const [y, rr, a0, len, tilt] of [[-0.22, 0.6, -2.6, 1.5, 0.15], [0.06, 0.66, -1.2, 1.2, -0.12], [0.3, 0.56, -2.0, 1.3, 0.2]]) {
        const g = K.grp(null, [tilt, 0, 0], sw), ap = [];
        for (let i = 0; i <= 24; i++) { const a = a0 + (i / 24) * len; ap.push(V(Math.cos(a) * rr, y + Math.sin(i / 24 * Math.PI * 2) * 0.02, Math.sin(a) * rr)); }
        tube(ap, 0.012, sm, g, { seg: 48 });
      }
      K.spin(sw, 'y', 2.2);
    },
  },

  miel: {
    name: 'Miel', body: '#e8901c', belly: '#ffc85a', iris: '#8a4408', ramp: ['#4a2006', '#b05e10', '#eea030', '#ffe6a0'],
    rim: '#ffe9a0', rimAmt: 0.55, glow: 0.06, aura: '#ffc040',
    deco(K) {
      skinFx(K, 'miel', { emit: 'totalEmissiveRadiance += vec3(1.0, 0.6, 0.1) * pow(max(0.0, normalize(normal).z), 2.0) * 0.25;' });
      topLayer(K, K.mr('#ffc83a', 0.3), { r: 0.18, lump: 0.07, drips: 5, seed: 23 });
      shine(K, -0.55, 0.28); shine(K, 0.7, -0.1);
      // des alvéoles sur les flancs et dans le dos
      const hm = toon('#c0701a', { emissive: '#c0701a', emissiveIntensity: 0.1 });
      for (const [y, a] of [[-0.05, 1.4], [-0.2, -1.5], [0.12, Math.PI + 0.4]]) {
        const f = onBody(K, y, a, 0.004); if (!f) continue;
        for (const [x, yy] of [[0, 0], [0.09, 0.052], [0.09, -0.052]]) glyph(f, 0, [x - 0.045, yy, 0], null, 0.052, hm, 0.012, HEX);
      }
      bee(K);
      particles(K, { n: 8, tex: starTexture(), colors: ['#ffd84a', '#ffb020'], size: 0.08, r0: 0.4, r1: 0.6, y0: K.bottom, y1: K.top + 0.2, twinkle: true, speed: 0.45, seed: 24 });
    },
  },

  dore: {
    name: 'Doré', body: '#f4c430', belly: '#f4c430', iris: '#9a6a08', ramp: ['#6a4808', '#c08a14', '#f4c430', '#fff6c0'],
    rim: '#fff6c8', rimAmt: 0.5, glow: 0.04, aura: '#ffd84a', auraOp: 0.4,
    deco(K) {
      // un reflet de métal : clair en haut, une bande sombre à l'horizon, un rebond de lumière en bas
      skinFx(K, 'dore', {
        emit: `
  float stF = normalize(normal).y;
  diffuseColor.rgb *= 0.5 + 0.3 * smoothstep(-0.12, 0.0, stF) + 0.45 * smoothstep(0.18, 0.3, stF) + 0.45 * (1.0 - smoothstep(-0.6, -0.4, stF));
  totalEmissiveRadiance += vec3(1.0, 0.92, 0.6) * smoothstep(0.5, 0.8, stF) * 0.5;`,
      });
      shine(K, -0.5, 0.3);
      particles(K, { n: 7, tex: starTexture(), colors: ['#ffffff', '#fff6c0'], size: 0.12, r0: 0.3, r1: 0.48, y0: K.bottom + 0.1, y1: K.top + 0.05, twinkle: true, speed: 0.6, seed: 25 });
      particles(K, { n: 10, colors: ['#ffd84a', '#ffe98a'], size: 0.045, r0: 0.3, r1: 0.6, y0: K.top + 0.4, y1: K.bottom, speed: 0.15, sway: 0.04, seed: 26 });
    },
  },

  galaxie: {
    name: 'Galaxie', body: '#3a1a6a', belly: '#3a1a6a', iris: '#ff6ad0', ramp: ['#0e0622', '#2c1458', '#7a3ab8', '#ffb0f0'],
    rim: '#ff8ad8', rimAmt: 0.5, eyes: 'star', ink: '#f0e6ff', brow: '#f0e6ff', aura: '#b04aff', auraOp: 0.35,
    deco(K) {
      skinFx(K, 'galaxie', {
        color: `
  vec3 stQ = vSt * 3.0 + vec3(0.0, uTime * 0.05, 0.0);
  float stN1 = st_fbm(stQ), stN2 = st_fbm(stQ * 1.7 + 5.2);
  vec3 stNeb = mix(vec3(0.07, 0.03, 0.2), vec3(0.45, 0.12, 0.65), smoothstep(0.3, 0.7, stN1));
  stNeb = mix(stNeb, vec3(1.0, 0.35, 0.7), smoothstep(0.55, 0.8, stN2) * 0.8);
  stNeb = mix(stNeb, vec3(0.25, 0.45, 1.0), smoothstep(0.35, 0.6, stN1 * stN2 * 1.6) * 0.6);
  float stS = st_dots(vSt * 34.0, 0.08, 0.2) * (0.6 + 0.4 * sin(uTime * 3.0 + st_h(floor(vSt * 34.0)) * 40.0));
  diffuseColor.rgb = stNeb + vec3(stS);`,
        emit: 'totalEmissiveRadiance += stNeb * 0.3 + vec3(stS);',
      });
      // une petite planète à anneau qui tourne autour
      const orbit = new THREE.Group(); orbit.position.y = K.y0 + 0.28 * K.sy; orbit.rotation.set(0.3, 0, 0.15); orbit.userData.noFrame = true; K.root.add(orbit);
      const pl = new THREE.Group(); pl.position.set(0.6, 0, 0); orbit.add(pl);
      pl.add(outline(mesh(G.sphere(0.065, 14, 10), K.mr('#ff9a6a', 0.2)), 0.01));
      pl.add(outline(mesh(G.torus(0.1, 0.012, 6, 28), K.mr('#ffe0a0', 0.3), null, [Math.PI / 2 - 0.4, 0, 0.3]), 0.006));
      orbit.rotation.y = 0.5; K.spin(orbit, 'y', 0.9);
      particles(K, { n: 12, tex: starTexture(), colors: ['#ffffff', '#ffb0f0', '#a0c0ff'], size: 0.08, r0: 0.42, r1: 0.65, y0: K.bottom, y1: K.top + 0.3, twinkle: true, speed: 0.5, seed: 27 });
    },
  },

  aurore: {
    name: 'Aurore', body: '#16264e', belly: '#22386a', iris: '#5affb0', ramp: ['#060c1e', '#14244a', '#3a5a9a', '#b8ffe0'],
    rim: '#7affc8', rimAmt: 0.5, ink: '#e6fff4', brow: '#e6fff4', aura: '#5affb0', auraOp: 0.3,
    deco(K) {
      skinFx(K, 'aurore', {
        color: `
  float stA = atan(vSt.x, vSt.z);
  float stW = sin(stA * 3.0 + vSt.y * 5.0 + uTime * 1.2) * 0.5 + 0.5;
  float stW2 = sin(stA * 5.0 - vSt.y * 3.0 - uTime * 0.8) * 0.5 + 0.5;
  vec3 stAu = mix(vec3(0.2, 1.0, 0.6), vec3(0.65, 0.35, 1.0), stW2);
  float stCu = smoothstep(0.35, 1.0, stW) * smoothstep(-0.45, 0.25, vSt.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, stAu, stCu * 0.75);`,
        emit: 'totalEmissiveRadiance += stAu * stCu * 0.4;',
      });
      auroraVeils(K);
      particles(K, { n: 10, tex: starTexture(), colors: ['#ffffff', '#c8ffe8'], size: 0.07, r0: 0.4, r1: 0.65, y0: K.bottom, y1: K.top + 0.35, twinkle: true, speed: 0.45, seed: 28 });
    },
  },
};
export const STYLE_IDS = Object.keys(STYLES);
// les trois styles de chaque monde : champs 1 et 2, champs 3 et 4, champs 5 et 6
export const WORLD_STYLES = [
  { name: 'La Prairie', styles: ['normal', 'nature', 'fleuri'] },
  { name: 'Les Collines de laine', styles: ['peluche', 'tricot', 'arcenciel'] },
  { name: 'Les Terres de braise', styles: ['feu', 'magma', 'demon'] },
  { name: 'Le Grand Givre', styles: ['neige', 'glace', 'cristal'] },
  { name: 'Les Marais lumineux', styles: ['runique', 'ombre', 'luminescent'] },
  { name: 'La Mer de nuages', styles: ['nuage', 'eau', 'vent'] },
  { name: 'Les Champs dorés', styles: ['miel', 'dore', 'divin'] },
  { name: 'Le Jardin des étoiles', styles: ['celeste', 'galaxie', 'aurore'] },
];
