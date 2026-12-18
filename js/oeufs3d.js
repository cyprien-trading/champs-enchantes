// Aperçu de l'apparence des 48 œufs (6 par monde) : une coquille aux couleurs du style de son champ, avec des motifs peints,
// de vrais morceaux de la culture du champ posés dessus, de plus en plus riches vers le fond du monde
// (plus de décors, plus de brillance, des particules), et un socle par monde. Rien ici n'est encore dans le jeu.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G, mesh, gradient, outline, glowTexture } from './models.js';
import { rng, mat, glow, glass, basic, vmat, tube, blade, lathe, idle, motes, pick, V } from './cultures.js';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
const N = (L, a, b) => Math.round(a + ((b - a) * L) / 5);   // un nombre qui grandit d'un œuf à l'autre
const sp = (r, a, b) => a + r() * (b - a);
const RAINBOW = ['#ff5a7a', '#ffa04a', '#ffe04a', '#6ad46a', '#4ab0ff', '#a06aff'];
const cache = new Map();
const once = (k, f) => { let v = cache.get(k); if (v === undefined) { v = f(); cache.set(k, v); } return v; };

// ---------- la coquille ----------
export const EGG_H = 0.56;
const eggR = (y) => { const t = Math.max(-1, Math.min(1, y / EGG_H)); return 0.44 * Math.sqrt(1 - t * t) * (1 - 0.12 * t); };
function shellGeom(facet) {
  return once('shell' + !!facet, () => {
    const n = facet ? 8 : 40, pts = [];
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI, y = Math.sin(a) * EGG_H; pts.push(new THREE.Vector2(Math.max(1e-4, eggR(y)), y)); }
    return new THREE.LatheGeometry(pts, facet ? 9 : 48);
  });
}
// un point de la coquille : th tourne autour (0 = devant), v va de -1 (bas) à 1 (haut)
function surf(th, v) {
  v = Math.max(-0.985, Math.min(0.985, v));
  const y = v * EGG_H, r = eggR(y), d = (eggR(y + 0.003) - eggR(y - 0.003)) / 0.006;
  return { p: new THREE.Vector3(r * Math.sin(th), y, r * Math.cos(th)), n: new THREE.Vector3(Math.sin(th), -d, Math.cos(th)).normalize() };
}
const onSurf = (th, v, out = 0) => { const { p, n } = surf(th, v); return p.addScaledVector(n, out); };
// pose un objet : son axe y suit la normale de la coquille
function put(g, o, th, v, out = 0, spin = 0) {
  let p, n;
  if (v >= 1) { p = V(0, EGG_H, 0); n = UP.clone(); } else ({ p, n } = surf(th, v));
  o.position.copy(p).addScaledVector(n, out);
  o.quaternion.setFromUnitVectors(UP, n).multiply(_q.setFromAxisAngle(UP, spin));
  g.add(o); return o;
}
// pose un objet debout, penché vers l'extérieur de « tilt »
function rise(g, o, th, v, tilt = 0, out = 0) {
  const { p, n } = surf(th, v);
  o.position.copy(p).addScaledVector(n, out); o.rotation.set(0, th, 0); o.rotateX(tilt);
  g.add(o); return o;
}
const flat = (o) => { const g = new THREE.Group(); o.rotation.x = -Math.PI / 2; g.add(o); return g; };   // forme plate (plan xy) couchée à plat
function spots(r, n, v0, v1, off = 0) { return Array.from({ length: n }, (_, i) => [off + i * 2.39996 + (r() - 0.5) * 0.5, v0 + ((v1 - v0) * (i + 0.5)) / n + (r() - 0.5) * 0.08]); }
// le point de la coquille dans une direction donnée depuis son centre
function hitDir(d, out = 0) {
  let a = 0, b = 0.7;
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2, x = d.x * m, y = d.y * m, z = d.z * m; if (Math.hypot(x, z) < eggR(y) && Math.abs(y) < EGG_H) a = m; else b = m; }
  const p = d.clone().multiplyScalar(a), { n } = surf(Math.atan2(p.x, p.z), p.y / EGG_H);
  return p.addScaledVector(n, out);
}
// une boucle qui fait le tour de la coquille, dans un plan penché
const loopPts = (tilt, yaw, out, n = 56) => { const e = new THREE.Euler(tilt, yaw, 0, 'YXZ'); return Array.from({ length: n }, (_, i) => hitDir(new THREE.Vector3(Math.cos((i / n) * TAU), 0, Math.sin((i / n) * TAU)).applyEuler(e), out)); };
// une spirale le long de la coquille
const helix = (turns, v0, v1, out, ph = 0, n = 70) => Array.from({ length: n + 1 }, (_, i) => { const s = i / n; return onSurf(ph + s * turns * TAU, v0 + (v1 - v0) * s, out); });
const arr = (pts) => pts.map(p => p.toArray());
// un ruban plat qui suit des points, à plat contre la coquille
function strip(pts, width, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts, closed), n = pts.length * 3, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = curve.getPointAt(u), t = curve.getTangentAt(u), w = new THREE.Vector3().crossVectors(t, p.clone().normalize()).normalize().multiplyScalar(width / 2);
    pos.push(p.x - w.x, p.y - w.y, p.z - w.z, p.x + w.x, p.y + w.y, p.z + w.z);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// une calotte qui recouvre le haut de l'œuf (neige, miel, lave, vase…)
function cap(v0, m, grow = 1.04, rim = 0.022) {
  const a0 = Math.asin(v0), pts = [];
  for (let i = 0; i <= 18; i++) { const a = a0 + (Math.PI / 2 - a0) * (i / 18), y = Math.sin(a) * EGG_H; pts.push(new THREE.Vector2(Math.max(1e-4, eggR(y) * grow + 0.006), y)); }
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m));
  const y0 = v0 * EGG_H; if (rim) g.add(mesh(G.torus(eggR(y0) * grow + 0.006, rim, 6, 40), m, [0, y0, 0], [Math.PI / 2, 0, 0]));
  return g;
}

// ---------- la peinture de la coquille (le haut du dessin = le haut de l'œuf ; le dessin fait le tour) ----------
const CW = 512, CH = 256;
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
function paintTex(draw, seed, base, w = CW, h = CH) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (base) { const g = x.createLinearGradient(0, 0, 0, h); base.forEach((col, i) => g.addColorStop(i / (base.length - 1), col)); x.fillStyle = g; } else x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  if (draw) for (const dx of [-w, 0, w]) { x.save(); x.translate(dx, 0); draw(x, rng(seed)); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const P = {
  dots(x, r, n, col, s0, s1, y0 = 10, y1 = CH - 10) { x.fillStyle = col; for (let i = 0; i < n; i++) { x.beginPath(); x.arc(r() * CW, y0 + r() * (y1 - y0), s0 + r() * (s1 - s0), 0, TAU); x.fill(); } },
  band(x, y, h, col) { x.fillStyle = col; x.fillRect(0, y, CW, h); },
  zig(x, y, amp, n, col, lw) { x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i <= n; i++) x.lineTo((i / n) * CW, y + (i % 2 ? -amp : amp)); x.stroke(); },
  wave(x, y, amp, n, col, lw) { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 128; i++) x.lineTo((i / 128) * CW, y + Math.sin((i / 128) * n * TAU) * amp); x.stroke(); },
  stitch(x, y, col, lw = 3, amp = 0, n = 4) { x.setLineDash([10, 7]); P.wave(x, y, amp, n, col, lw); x.setLineDash([]); },
  star(x, cx, cy, ro, ri, col, k = 5) { x.fillStyle = col; x.beginPath(); for (let i = 0; i < k * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / k, rr = i % 2 ? ri : ro; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); },
  stars(x, r, n, col, s0, s1, y0 = 8, y1 = CH - 8) { for (let i = 0; i < n; i++) { const s = sp(r, s0, s1); P.star(x, r() * CW, sp(r, y0, y1), s, s * 0.42, col); } },
  flake(x, cx, cy, s, col, lw = 3) {
    x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, c = Math.cos(a), n = Math.sin(a); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + c * s, cy + n * s); x.stroke();
      const bx = cx + c * s * 0.55, by = cy + n * s * 0.55;
      for (const d of [-0.8, 0.8]) { x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(a + d) * s * 0.35, by + Math.sin(a + d) * s * 0.35); x.stroke(); }
    }
  },
  flakes(x, r, n, col, s0, s1, lw = 3) { for (let i = 0; i < n; i++) P.flake(x, r() * CW, sp(r, 14, CH - 14), sp(r, s0, s1), col, lw); },
  heart(x, cx, cy, s, col) { x.fillStyle = col; x.beginPath(); x.moveTo(cx, cy + s * 0.9); x.bezierCurveTo(cx - s * 1.4, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35); x.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.4, cy - s * 0.1, cx, cy + s * 0.9); x.fill(); },
  hearts(x, r, n, col, s0, s1) { for (let i = 0; i < n; i++) P.heart(x, r() * CW, sp(r, 20, CH - 20), sp(r, s0, s1), col); },
  flame(x, cx, cy, w, h, col) { x.fillStyle = col; x.beginPath(); x.moveTo(cx - w / 2, cy); x.bezierCurveTo(cx - w * 0.7, cy - h * 0.45, cx - w * 0.05, cy - h * 0.6, cx, cy - h); x.bezierCurveTo(cx + w * 0.05, cy - h * 0.6, cx + w * 0.7, cy - h * 0.45, cx + w / 2, cy); x.quadraticCurveTo(cx, cy + w * 0.35, cx - w / 2, cy); x.fill(); },
  rune(x, r, cx, cy, s, col, lw) {
    x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy - s); x.lineTo(cx, cy + s);
    const k = 1 + Math.floor(r() * 3); for (let i = 0; i < k; i++) { const y0 = cy + (r() - 0.5) * s * 1.6, d = r() < 0.5 ? -1 : 1; x.moveTo(cx, y0); x.lineTo(cx + d * s * 0.6, y0 + (r() - 0.5) * s * 1.2); }
    x.stroke();
  },
  crack(x, r, x0, y0, len, col, lw, depth = 2) {
    x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.lineJoin = 'round';
    let px = x0, py = y0, a = r() * TAU; const steps = 5 + Math.floor(r() * 4); x.beginPath(); x.moveTo(px, py);
    for (let i = 0; i < steps; i++) {
      a += (r() - 0.5) * 1.2; px += (Math.cos(a) * len) / steps; py += (Math.sin(a) * len) / steps; x.lineTo(px, py);
      if (depth && r() < 0.3) { x.stroke(); P.crack(x, r, px, py, len * 0.5, col, lw * 0.7, depth - 1); x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(px, py); }
    }
    x.stroke();
  },
  cracks(x, r, n, col, len, lw) { for (let i = 0; i < n; i++) P.crack(x, r, r() * CW, sp(r, 20, CH - 20), len, col, lw); },
  hex(x, n, col, lw) {
    const s = CW / (n * Math.sqrt(3)), w = s * Math.sqrt(3); x.strokeStyle = col; x.lineWidth = lw;
    for (let j = -1; j * s * 1.5 < CH + s; j++) for (let i = -1; i <= n; i++) {
      const cx = i * w + (j % 2 ? w / 2 : 0), cy = j * s * 1.5; x.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; x.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s); }
      x.closePath(); x.stroke();
    }
  },
  knit(x, rows, n, col, lw) {
    const w = CW / n, h = CH / rows; x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.lineJoin = 'round';
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const x0 = i * w, y0 = j * h; x.beginPath(); x.moveTo(x0 + w * 0.1, y0 + h * 0.15); x.lineTo(x0 + w * 0.5, y0 + h * 0.85); x.lineTo(x0 + w * 0.9, y0 + h * 0.15); x.stroke(); }
  },
  blob(x, cx, cy, rad, col, a = 1) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); },
  blobs(x, r, n, cols, r0, r1, a = 1, y0 = 20, y1 = CH - 20) { for (let i = 0; i < n; i++) P.blob(x, r() * CW, sp(r, y0, y1), sp(r, r0, r1), cols[i % cols.length], a); },
  swirl(x, cx, cy, rad, col, lw) { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i * 0.32, rr = rad * (i / 40); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.stroke(); },
  swirls(x, r, n, col, r0, r1, lw) { for (let i = 0; i < n; i++) P.swirl(x, r() * CW, sp(r, 25, CH - 25), sp(r, r0, r1), col, lw); },
  ear(x, cx, cy, col) { x.fillStyle = col; for (let k = 0; k < 5; k++) { x.save(); x.translate(cx + (k % 2 ? 5 : -5), cy - k * 9); x.rotate(k % 2 ? 0.45 : -0.45); x.beginPath(); x.ellipse(0, 0, 4, 7, 0, 0, TAU); x.fill(); x.restore(); } },
  clover(x, cx, cy, s, col) { for (let k = 0; k < 3; k++) { x.save(); x.translate(cx, cy); x.rotate((k * TAU) / 3); P.heart(x, 0, -s * 0.9, s, col); x.restore(); } },
  flower(x, cx, cy, s, col, heart = '#ffd84a') { x.fillStyle = col; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; x.beginPath(); x.arc(cx + Math.cos(a) * s, cy + Math.sin(a) * s, s * 0.75, 0, TAU); x.fill(); } x.fillStyle = heart; x.beginPath(); x.arc(cx, cy, s * 0.6, 0, TAU); x.fill(); },
  cloud(x, cx, cy, s, col) { x.fillStyle = col; for (const [dx, dy, rr] of [[0, 0, 1], [-0.9, 0.25, 0.7], [0.9, 0.25, 0.7], [0.45, -0.45, 0.65]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, rr * s, 0, TAU); x.fill(); } },
  rings(x, r, n, col, s0, s1, lw) { x.strokeStyle = col; x.lineWidth = lw; for (let i = 0; i < n; i++) { x.beginPath(); x.arc(r() * CW, sp(r, 20, CH - 20), sp(r, s0, s1), 0, TAU); x.stroke(); } },
  diag(x, n, cols, lw, a, slope = 120) { x.lineWidth = lw; for (let i = 0; i < n; i++) { x.strokeStyle = rgba(cols[i % cols.length], a); const x0 = (i / n) * CW; x.beginPath(); x.moveTo(x0, 0); x.lineTo(x0 + slope, CH); x.stroke(); } },
  const(x, r, n, col, starCol) {   // constellations : quelques étoiles reliées
    for (let i = 0; i < n; i++) {
      let px = r() * CW, py = sp(r, 40, CH - 40); const pts = [[px, py]];
      for (let k = 0; k < 4; k++) { px += sp(r, 18, 40) * (r() < 0.5 ? -1 : 1); py += sp(r, -30, 30); pts.push([px, py]); }
      x.strokeStyle = col; x.lineWidth = 2.5; x.beginPath(); pts.forEach(([a, b]) => x.lineTo(a, b)); x.stroke();
      pts.forEach(([a, b]) => P.star(x, a, b, 7, 3, starCol));
    }
  },
};
function shellMat(A, L, seed) {
  const m = new THREE.MeshToonMaterial({ map: paintTex(A.p, seed, A.s), gradientMap: gradient(), flatShading: !!A.facet });
  if (A.gp) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = paintTex(A.gp, seed, null); m.emissiveIntensity = 0.75 + 0.1 * L; }
  const rimC = new THREE.Color(A.rim || A.s[0]), amt = 0.22 + 0.09 * L;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: rimC }; sh.uniforms.uRimAmt = { value: amt };
    sh.fragmentShader = 'uniform vec3 uRim;\nuniform float uRimAmt;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float rimF = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
  totalEmissiveRadiance += uRim * pow(rimF, 2.5) * uRimAmt;`);
  };
  m.customProgramCacheKey = () => 'eggShell';
  return m;
}

// ---------- animations ----------
function flicker(g, list, r) {
  const M = list.map(o => ({ o, s: o.scale.clone(), ph: r() * 6 }));
  idle(g, (t) => { for (const { o, s, ph } of M) { const k = 1 + Math.sin(t * 9 + ph) * 0.1 + Math.sin(t * 15.7 + ph * 2) * 0.05; o.scale.set(s.x * (1.5 - k * 0.5), s.y * k, s.z * (1.5 - k * 0.5)); } });
}
function spinning(g, o, speed, axis = 'y', ph = 0) { idle(g, (t) => { o.rotation[axis] = ph + t * speed; }); return o; }
function orbit(g, items, r, { rad = 0.75, y = [-0.2, 0.3], speed = 0.5, bob = 0.05, face = false } = {}) {
  const M = items.map((o, i) => ({ o, a: (i / items.length) * TAU + r() * 0.5, y: sp(r, y[0], y[1]), rr: rad * sp(r, 0.9, 1.1), ph: r() * 6, sp: speed * sp(r, 0.8, 1.2) }));
  M.forEach(m => g.add(m.o));
  idle(g, (t) => { for (const m of M) { const a = m.a + t * m.sp; m.o.position.set(Math.sin(a) * m.rr, m.y + Math.sin(t * 2 + m.ph) * bob, Math.cos(a) * m.rr); if (face) m.o.rotation.y = a; } });
}
function risers(g, items, r, { rad = 0.5, y0 = -0.3, y1 = 1.0, speed = 0.25, turn = 2, wob = 0 } = {}) {
  const M = items.map(o => ({ o, a: r() * TAU, ph: r(), sp: speed * sp(r, 0.7, 1.3), s: o.scale.x }));
  M.forEach(m => g.add(m.o));
  idle(g, (t) => {
    for (const m of M) {
      const f = (t * m.sp + m.ph) % 1, rr = rad * (0.8 + f * 0.4);
      m.o.position.set(Math.sin(m.a + f * turn) * rr, y0 + f * (y1 - y0), Math.cos(m.a + f * turn) * rr);
      m.o.scale.setScalar(m.s * Math.min(1, f * 6, (1 - f) * 6));
      if (wob) { m.o.rotation.z = Math.sin(t * 2 + m.a) * wob; m.o.rotation.y = m.a + f * 4; }
    }
  });
}
function pulse(g, o, r, per = 2.2) {
  const s0 = o.scale.clone(), ph = r() * per;
  idle(g, (t) => { const f = ((t + ph) % per) / per, k = f < 0.85 ? 0.3 + f : Math.max(0, 1.15 - (f - 0.85) * 7.6); o.scale.copy(s0).multiplyScalar(k); });
}
function swayer(g, o, r, amp = 0.15, speed = 1.6) { const ph = r() * 6; idle(g, (t) => { o.rotation.z = Math.sin(t * speed + ph) * amp; o.rotation.x = Math.cos(t * speed * 0.8 + ph) * amp * 0.6; }); }

// ---------- petits morceaux ----------
const halo = (col, s, op) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); h.scale.setScalar(s); return h; };
function grass(g, r, n, { v = -0.6, h = [0.2, 0.36], w = 0.075, c0 = '#3f8a2c', c1 = '#a8e070', tilt = [0.25, 0.55], k = 0, bend = 0.06 } = {}) {
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(blade(w * sp(r, 0.8, 1.2), sp(r, h[0], h[1]), { lean: (r() - 0.5) * 0.08, bend: bend * sp(r, 0.6, 1.4), c0, c1 }), vmat(k));
    rise(g, b, (i / n) * TAU + r() * 0.4, v + (r() - 0.5) * 0.12, sp(r, tilt[0], tilt[1]), -0.015);
  }
}
function tuft(r, n, h, c0, c1, { w = 0.06, spread = 0.45, k = 0 } = {}) {
  const t = new THREE.Group();
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(blade(w, h * sp(r, 0.7, 1.2), { bend: 0.04, c0, c1 }), vmat(k)); b.rotation.set(0, (i / n) * TAU + r() * 0.5, 0); b.rotateX(spread * sp(r, 0.3, 1.1)); t.add(b); }
  return t;
}
function wheat(s = 1) {
  const g = new THREE.Group(), gold = mat('#f0c04a'), dark = mat('#d49a2c');
  g.add(mesh(G.cyl(0.008, 0.012, 0.3, 5), mat('#e8c060'), [0, 0.15, 0]));
  for (let i = 0; i < 7; i++) { const d = i % 2 ? 1 : -1; g.add(mesh(G.sphere(0.022, 8, 6), i % 3 ? gold : dark, [d * 0.016, 0.24 + i * 0.03, 0], [0, 0, -d * 0.5], [0.8, 1.5, 0.8])); }
  g.add(mesh(G.sphere(0.02, 8, 6), gold, [0, 0.46, 0], undefined, [0.8, 1.4, 0.8]));
  for (let i = 0; i < 4; i++) g.add(mesh(G.cyl(0.002, 0.003, 0.12, 3), mat('#f6d88a'), [(i - 1.5) * 0.012, 0.52, 0], [0, 0, (i - 1.5) * 0.25]));
  g.scale.setScalar(s); return g;
}
function clover(s, col, four = false) {
  const g = new THREE.Group(), m = mat(col), n = four ? 4 : 3;
  for (let i = 0; i < n; i++) g.add(mesh(G.heart(0.1), m, [0, 0, 0], [0, 0, (i / n) * TAU]));
  g.add(mesh(G.circle(0.018, 8), mat('#2f6a22'), [0, 0, 0.003]));
  g.scale.setScalar(s); return flat(g);
}
function lavender(s = 1) {
  const g = new THREE.Group(), c = ['#8a62d0', '#a07ce0', '#b896ee'];
  g.add(mesh(G.cyl(0.008, 0.01, 0.3, 5), mat('#6a9a4a'), [0, 0.15, 0]));
  for (let i = 0; i < 8; i++) { const y = 0.24 + i * 0.028, rr = 0.03 * (1 - i / 11); for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; g.add(mesh(G.sphere(rr, 6, 5), mat(c[(i + k) % 3]), [Math.cos(a) * rr * 0.8, y, Math.sin(a) * rr * 0.8])); } }
  g.scale.setScalar(s); return g;
}
function flower(s, petal, heart = '#ffd84a', n = 5) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) g.add(mesh(G.circle(0.035, 8), mat(petal), [Math.cos((i / n) * TAU) * 0.04, Math.sin((i / n) * TAU) * 0.04, 0]));
  g.add(mesh(G.circle(0.026, 8), mat(heart), [0, 0, 0.003]));
  g.scale.setScalar(s); return flat(g);
}
const pompon = (s, col) => mesh(G.ico(1, 2), mat(col), undefined, undefined, s);
function button(s, col) {
  const g = new THREE.Group(); g.add(mesh(G.cyl(0.06, 0.06, 0.025, 16), mat(col)));
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(mesh(G.cyl(0.01, 0.01, 0.03, 6), mat('#3a2816'), [a * 0.018, 0.001, b * 0.018]));
  g.scale.setScalar(s); return g;
}
function bow(s, col) {
  const g = new THREE.Group(), m = mat(col);
  for (const d of [-1, 1]) { g.add(mesh(G.torus(0.05, 0.016, 6, 16), m, [d * 0.055, 0.01, 0], undefined, [1, 0.62, 0.62])); g.add(mesh(G.box(0.026, 0.1, 0.008), m, [d * 0.03, -0.06, 0], [0, 0, d * 0.35])); }
  g.add(mesh(G.sphere(0.024, 10, 8), m));
  g.scale.setScalar(s); return g;
}
function yarnBall(s, col, dark, seed = 7) {
  const g = new THREE.Group(), r = rng(seed); g.add(mesh(G.sphere(0.16, 18, 14), mat(col)));
  for (let i = 0; i < 8; i++) g.add(mesh(G.torus(0.162, 0.008, 4, 30), mat(dark), [0, 0, 0], [r() * 3, r() * 3, r() * 3]));
  g.scale.setScalar(s); return g;
}
function flame(s, outer = '#ff7a1a', inner = '#ffd84a', k = 1.2) {
  const g = new THREE.Group();
  g.add(mesh(G.drop(), glow(outer, k), [0, 0.15 * s, 0], undefined, [0.2 * s, 0.3 * s, 0.2 * s]));
  g.add(mesh(G.drop(), glow(inner, k), [0, 0.1 * s, 0.03 * s], undefined, [0.11 * s, 0.17 * s, 0.11 * s]));
  return g;
}
function fireFlower(s, pc = '#ff9a2a', cc = '#fff07a') {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) { const pv = new THREE.Group(); pv.rotation.y = (i / 6) * TAU; pv.add(mesh(G.leaf(0.06, 0.16), glow(pc, 0.8), undefined, [Math.PI / 2 - 0.55, 0, 0])); g.add(pv); }
  for (let i = 0; i < 6; i++) { const pv = new THREE.Group(); pv.rotation.y = ((i + 0.5) / 6) * TAU; pv.add(mesh(G.leaf(0.04, 0.1), glow('#ffe04a', 0.9), [0, 0.01, 0], [Math.PI / 2 - 0.9, 0, 0])); g.add(pv); }
  g.add(mesh(G.sphere(0.03, 10, 8), glow(cc, 1.2), [0, 0.02, 0]));
  g.scale.setScalar(s); return g;
}
const CAP = once('capG', () => new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2));
function mushroom(s, cap, stem, k = 0.8) {
  const g = new THREE.Group();
  g.add(mesh(G.cyl(0.024, 0.034, 0.14, 8), mat(stem), [0, 0.07, 0]));
  g.add(mesh(CAP, glow(cap, k), [0, 0.13, 0], undefined, [0.09, 0.07, 0.09]));
  for (let i = 0; i < 4; i++) { const a = i * 1.7; g.add(mesh(G.sphere(0.012, 6, 4), glow('#ffffff', 0.5), [Math.cos(a) * 0.05, 0.188, Math.sin(a) * 0.05])); }
  g.scale.setScalar(s); return g;
}
function cluster(r, s, m) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const k = s * sp(r, 0.6, 1.1), p = new THREE.Group(); p.rotation.set((r() - 0.5) * 0.9, r() * TAU, (r() - 0.5) * 0.9); p.add(mesh(G.octa(1), m, [0, 0.12 * k, 0], undefined, [0.055 * k, 0.21 * k, 0.055 * k])); g.add(p); }
  return g;
}
const goldM = () => glow('#f4c430', 0.25);
function coin(s) {
  const g = new THREE.Group(); g.add(mesh(G.cyl(0.07, 0.07, 0.016, 20), goldM())); g.add(mesh(G.cyl(0.056, 0.056, 0.018, 20), mat('#e0a818')));
  for (const d of [1, -1]) g.add(mesh(G.star(5, 0.035, 0.015), mat('#fff3a0'), [0, 0.0095 * d, 0], [-Math.PI / 2 * d, 0, 0]));
  g.scale.setScalar(s); return g;
}
const STAR3 = once('star3', () => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 0.42 : 1; if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 1 }); g.center(); return g;
});
const MOON = once('moon', () => {
  const sh = new THREE.Shape(); sh.absarc(0, 0, 1, 1.008, TAU - 1.008, false); sh.absarc(0.45, 0, 0.85, TAU - 1.473, 1.473, true);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2, curveSegments: 20 }); g.center(); return g;
});
const BELL = once('bell', () => lathe([[0.012, 0], [0.04, -0.012], [0.056, -0.05], [0.052, -0.095], [0.036, -0.118], [0.001, -0.112]], 12));
function rod(a, b, m, rad = 0.006) { const d = new THREE.Vector3().subVectors(b, a), len = d.length(), o = mesh(G.cyl(rad, rad, 1, 4), m); o.scale.set(1, len, 1); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); return o; }
function drip(g, th, v, m, len = 0.1, s = 1) {
  const d = new THREE.Group();
  d.add(mesh(G.capsule(0.022 * s, len), m, [0, -len / 2, 0]));
  d.add(mesh(G.drop(), m, [0, -len - 0.03 * s, 0], [Math.PI, 0, 0], 0.07 * s));
  d.position.copy(onSurf(th, v, 0.03)); d.rotation.set(0, th, 0); d.rotateX(-0.18);
  g.add(d); return d;
}
function bubble(rad) { const g = new THREE.Group(); g.add(mesh(G.sphere(1, 16, 12), glass('#dff6ff', 0.42, 0.25), undefined, undefined, rad)); g.add(mesh(G.sphere(1, 8, 6), basic('#ffffff', 0.9), [rad * 0.35, rad * 0.4, rad * 0.55], undefined, rad * 0.22)); return g; }
function cloudPuff(s, a = '#ffffff', b = '#e2eaf8') {
  const g = new THREE.Group();
  for (const [x, y, z, rr, c] of [[0, 0.02, 0, 0.1, a], [-0.09, -0.01, 0.01, 0.075, b], [0.09, -0.01, -0.01, 0.075, a], [0.02, 0.06, 0.04, 0.07, a], [-0.03, 0.05, -0.05, 0.065, b]]) g.add(mesh(G.sphere(1, 12, 10), mat(c), [x, y, z], undefined, rr));
  g.scale.setScalar(s); return g;
}
function pinwheel(s, cols) {
  const g = new THREE.Group(); g.add(mesh(G.cyl(0.008, 0.008, 0.2, 5), mat('#f8f8f8'), [0, 0.1, 0]));
  const head = new THREE.Group(); head.position.y = 0.2; g.add(head);
  const sh = once('pinw', () => { const s2 = new THREE.Shape(); s2.moveTo(0, 0); s2.lineTo(0.11, 0.01); s2.quadraticCurveTo(0.09, 0.08, 0.01, 0.11); s2.lineTo(0, 0); return new THREE.ShapeGeometry(s2, 6); });
  for (let k = 0; k < 4; k++) { const pv = new THREE.Group(); pv.rotation.y = (k * Math.PI) / 2; pv.add(mesh(sh, mat(cols[k % cols.length]), undefined, [-Math.PI / 2, 0, 0])); head.add(pv); }
  head.add(mesh(G.sphere(0.018, 8, 6), mat('#ffffff'), [0, 0.01, 0]));
  g.userData.head = head; g.scale.setScalar(s); return g;
}
function feather(len = 1) {
  const f = new THREE.Group();
  f.add(mesh(G.leaf(0.1, 0.34), mat('#f2c860'), [0, -0.005, -0.003], undefined, [1, len, 1]));
  f.add(mesh(G.leaf(0.085, 0.32), mat('#ffffff'), undefined, undefined, [1, len, 1]));
  f.add(mesh(G.leaf(0.045, 0.09), mat('#f4c430'), [0, 0.23 * len, 0.002]));
  f.add(mesh(G.cyl(0.004, 0.006, 0.3 * len, 4), mat('#e8c060'), [0, 0.15 * len, 0.003]));
  return f;
}
function comb(r, s) {
  const g = new THREE.Group(), R = 0.045, d = Math.sqrt(3) * R * 1.04, n = 3 + Math.floor(r() * 5);
  const pos = [[0, 0], ...Array.from({ length: 6 }, (_, k) => [Math.cos((k * Math.PI) / 3) * d, Math.sin((k * Math.PI) / 3) * d])].slice(0, n);
  for (const [x, z] of pos) {
    g.add(mesh(G.cyl(R, R, 0.06, 6), mat('#f4b83a', { flatShading: true }), [x, 0.02, z]));
    g.add(mesh(G.cyl(R * 0.78, R * 0.78, 0.004, 6), r() < 0.5 ? glow('#ffb020', 0.7) : mat('#9a5410'), [x, 0.051, z]));
  }
  g.scale.setScalar(s); return g;
}
function wingOf(n, side) {
  const w = new THREE.Group();
  for (let i = 0; i < n; i++) { const u = i / (n - 1), f = feather(0.85 + 0.4 * Math.sin(u * Math.PI)); f.rotation.z = -(0.3 + u * 1.2); f.position.z = -i * 0.004; w.add(f); }
  w.position.set(side * 0.36, 0.05, -0.1); w.scale.setScalar(1.35); if (side < 0) w.scale.x = -1.35;
  return w;
}
function veil(rad, h, start, len, tex) {
  const geo = new THREE.CylinderGeometry(rad, rad, h, 48, 4, true, start, len), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), rr = rad + 0.05 * Math.sin(a * 4 + y * 4); p.setX(i, Math.sin(a) * rr); p.setZ(i, Math.cos(a) * rr); }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
}
function discTex(key, draw) { return once(key, () => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }); }
const nebulaTex = () => discTex('neb', (x) => {
  const cols = ['#ff7ad8', '#8a7aff', '#5ad8ff'];
  for (let k = 0; k < 3; k++) for (let i = 0; i < 110; i++) { const a = (k * TAU) / 3 + i * 0.05, rr = 70 + i * 0.5; P.blob(x, 128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 10 + i * 0.1, cols[k], 0.16); }
  for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, rr = 70 + Math.random() * 55; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 1.2, 0, TAU); x.fill(); }
});
const ringTex = () => discTex('ring', (x) => {
  const r = rng(3), cols = ['#f0d8ff', '#b88aff', '#ffc8ec', '#8a5ad8'];
  for (let rr = 84; rr < 126; rr += 3) { x.strokeStyle = rgba(cols[Math.floor(r() * 4)], sp(r, 0.35, 0.85)); x.lineWidth = sp(r, 2, 4); x.beginPath(); x.arc(128, 128, rr, 0, TAU); x.stroke(); }
});
const auroraTex = () => once('aur', () => {   // un voile : rose en haut, vert au milieu, fondu en bas et sur les côtés, avec des rayons verticaux
  const W = 128, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), r = rng(21);
  const ray = Array.from({ length: W }, (_, i) => 0.55 + 0.45 * Math.sin(i * 0.35 + 1) * Math.sin(i * 0.11) + (r() - 0.5) * 0.25);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = j / H, u = i / W, side = Math.sin(u * Math.PI) ** 0.7, fade = Math.min(1, v * 5) * Math.pow(1 - v, 1.4), pink = Math.max(0, 1 - v * 3.2);
    const a = Math.max(0, Math.min(1, fade * side * ray[i] * 1.4)), k = (j * W + i) * 4;
    im.data[k] = 90 + 165 * pink; im.data[k + 1] = 255 - 145 * pink; im.data[k + 2] = 176 + 40 * pink; im.data[k + 3] = a * 255;
  }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});

// ---------- les 48 œufs : t = ce qu'on voit, s = couleurs de la coquille (haut → bas), p / gp = peinture / peinture lumineuse, d = décors ----------
const ART = [
  // ---------- monde 1 : La Prairie ----------
  [
    { t: "Un nid d'herbe autour du bas et une touffe d'herbe au sommet", s: ['#f2ffd8', '#bdef8e', '#86cf5e'], sp: '#f4ffd0', h: '#b8f080',
      p(x, r) { P.zig(x, 150, 9, 16, 'rgba(255,255,255,0.35)', 7); P.dots(x, r, 24, 'rgba(255,255,255,0.3)', 5, 10, 14, 130); P.dots(x, r, 12, 'rgba(30,80,20,0.25)', 4, 8, 170, 240); },
      d(g, r, L) { grass(g, r, N(L, 16, 26), { h: [0.26, 0.42], c0: '#1f5a14', c1: '#5cae36', tilt: [0.3, 0.6] }); put(g, tuft(r, 8, 0.28, '#1f5a14', '#5cae36', { spread: 0.5 }), 0, 1, -0.01); } },
    { t: 'Des épis de blé plantés tout autour, et trois épis croisés au sommet', s: ['#fff2b8', '#f6cf5a', '#cf962e'], sp: '#fff2a0', h: '#ffd860',
      p(x, r) { for (let i = 0; i < 16; i++) P.ear(x, r() * CW, sp(r, 70, 210), 'rgba(255,255,255,0.4)'); P.band(x, 214, 9, 'rgba(160,100,20,0.25)'); },
      d(g, r, L) {
        const n = N(L, 7, 14); for (let i = 0; i < n; i++) rise(g, wheat(sp(r, 0.85, 1.1)), (i / n) * TAU + r() * 0.3, -0.5 + r() * 0.1, sp(r, 0.25, 0.55), -0.01);
        const top = new THREE.Group(); for (let j = 0; j < 3; j++) { const e = wheat(0.9); e.rotation.set(0, j * 2.1, 0); e.rotateX(0.35); top.add(e); } put(g, top, 0, 1, -0.02);
      } },
    { t: 'Des trèfles posés sur la coquille et un trèfle à quatre feuilles au sommet', s: ['#dcf8b8', '#8fd66a', '#4a9638'], sp: '#eaffd0', h: '#a8f070',
      p(x, r) { for (let i = 0; i < 14; i++) P.clover(x, r() * CW, sp(r, 30, 200), sp(r, 8, 12), 'rgba(255,255,255,0.35)'); P.wave(x, 214, 6, 8, 'rgba(40,100,30,0.3)', 6); },
      d(g, r, L) {
        spots(r, N(L, 5, 12), -0.6, 0.65).forEach(([th, v]) => put(g, clover(sp(r, 0.9, 1.3), pick(r, ['#4caf3a', '#5cc048', '#3f9a30'])), th, v, 0.004, r() * TAU));
        put(g, clover(1.6, '#3cb043', true), 0, 1, 0.005); grass(g, r, 8, { v: -0.66, h: [0.14, 0.24], c0: '#3a8228', c1: '#a8e070' });
      } },
    { t: 'Un bouquet de lavande noué par un ruban violet', s: ['#f2eaff', '#bfa6ea', '#7d62b8'], sp: '#f0e4ff', h: '#c8a8ff',
      p(x, r) { for (let i = 0; i < 18; i++) { const cx = r() * CW, cy = sp(r, 80, 200); for (let k = 0; k < 5; k++) P.dots(x, r, 1, 'rgba(120,80,200,0.45)', 3, 4, cy - k * 8, cy - k * 8); } P.dots(x, r, 30, 'rgba(255,255,255,0.35)', 3, 6); },
      d(g, r, L) {
        const n = N(L, 7, 14); for (let i = 0; i < n; i++) rise(g, lavender(sp(r, 0.9, 1.15)), (i / n) * TAU + r() * 0.3, 0.52 + r() * 0.1, sp(r, 0.15, 0.5), -0.015);
        put(g, lavender(1.1), 0, 1, -0.02);
        const y = 0.38 * EGG_H; g.add(mesh(G.torus(eggR(y) + 0.012, 0.022, 6, 40), mat('#9a6ad8'), [0, y, 0], [Math.PI / 2, 0, 0]));
        put(g, flat(bow(1.3, '#9a6ad8')), 0, 0.38, 0.03);
      } },
    { t: 'De hautes herbes qui montent tout autour, avec des petites fleurs', s: ['#fff4f8', '#ffd0e2', '#e888b4'], sp: '#ffe8f2', h: '#ffb0d0',
      p(x, r) { x.lineCap = 'round'; for (let i = 0; i < 40; i++) { const x0 = r() * CW, h = sp(r, 60, 140); x.strokeStyle = 'rgba(70,150,50,0.45)'; x.lineWidth = 5; x.beginPath(); x.moveTo(x0, CH); x.quadraticCurveTo(x0 + 6, CH - h * 0.6, x0 + sp(r, -14, 14), CH - h); x.stroke(); } for (let i = 0; i < 10; i++) P.flower(x, r() * CW, sp(r, 30, 120), 5, pick(r, ['#ffffff', '#ff9ac0'])); },
      d(g, r, L) {
        grass(g, r, N(L, 12, 22), { v: -0.62, h: [0.5, 0.85], w: 0.08, tilt: [0.32, 0.5], c0: '#4a9a32', c1: '#d0f59a', bend: 0.12 });
        spots(r, N(L, 4, 9), -0.2, 0.7).forEach(([th, v]) => put(g, flower(sp(r, 0.8, 1.2), pick(r, ['#ffffff', '#ff9ac0', '#ffd0e8'])), th, v, 0.005, r() * TAU));
      } },
    { t: 'Une collerette de pétales de tournesol, et ses graines sur le dessus', s: ['#fff8dc', '#ffe890', '#9ccc5a'], sp: '#fff4a0', h: '#ffd030',
      p(x, r) { P.band(x, 0, 50, '#6a3a14'); P.dots(x, r, 140, '#4a2408', 2, 4, 0, 46); P.dots(x, r, 70, '#a8641e', 2, 3, 0, 46); P.zig(x, 56, 6, 32, '#e89a10', 6); },
      d(g, r, L) {
        const n = N(L, 14, 20);
        for (let i = 0; i < n; i++) rise(g, mesh(G.leaf(0.08, 0.26), mat(i % 2 ? '#ffb000' : '#ffc61a')), (i / n) * TAU, 0.6, 0.75, -0.01);
        for (let i = 0; i < n; i++) rise(g, mesh(G.leaf(0.07, 0.2), mat('#f08a00')), ((i + 0.5) / n) * TAU, 0.55, 0.45, 0.0);
        for (let i = 0; i < 3; i++) rise(g, mesh(G.leaf(0.12, 0.3), mat('#4a9a32')), (i / 3) * TAU + 0.5, -0.55, 1.0, -0.01);
      } },
  ],
  // ---------- monde 2 : Les Collines de laine ----------
  [
    { t: 'Des pompons de coton collés partout, et un gros pompon rose au sommet', s: ['#fff8ee', '#f0d4b2', '#b88a62'], sp: '#ffffff', h: '#ffd0e0',
      p(x, r) { P.hearts(x, r, 14, 'rgba(255,150,180,0.55)', 6, 10); P.dots(x, r, 30, 'rgba(255,255,255,0.4)', 3, 6); },
      d(g, r, L) {
        const C = ['#ffb6cc', '#fff4e2', '#aed8ff', '#ffe28a', '#c8f0c0'];
        spots(r, N(L, 6, 14), -0.65, 0.7).forEach(([th, v], i) => { const s = sp(r, 0.06, 0.09); put(g, pompon(s, C[i % C.length]), th, v, s * 0.55); });
        put(g, pompon(0.12, '#ff9ab8'), 0, 1, 0.07);
      } },
    { t: 'Des morceaux de feutrine cousus (cœurs, étoiles, feuilles) et deux boutons', s: ['#ffeedd', '#ecc296', '#a87a52'], sp: '#fff4e0', h: '#ffc8a0',
      p(x, r) {
        const C = ['#ff8aa8', '#8ad0a0', '#ffd06a', '#9ab8ff'];
        for (let i = 0; i < 10; i++) { const cx = r() * CW, cy = sp(r, 40, 210), w = sp(r, 30, 50), h = sp(r, 24, 40); x.save(); x.translate(cx, cy); x.rotate((r() - 0.5) * 0.4); x.fillStyle = rgba(C[i % 4], 0.45); x.fillRect(-w / 2, -h / 2, w, h); x.setLineDash([6, 5]); x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 2; x.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8); x.setLineDash([]); x.restore(); }
        P.stitch(x, 90, 'rgba(255,255,255,0.7)', 3, 4, 6); P.stitch(x, 180, 'rgba(255,255,255,0.7)', 3, 4, 6);
      },
      d(g, r, L) {
        const C = ['#ff8aa8', '#7ac898', '#ffc84a', '#8aaaff'], shapes = [() => G.heart(0.09), () => G.star(5, 0.085, 0.04), () => G.leaf(0.06, 0.17), () => G.heart(0.075)];
        spots(r, N(L, 4, 10), -0.6, 0.7).forEach(([th, v], i) => put(g, flat(mesh(shapes[i % 4](), mat(C[i % 4]))), th, v, 0.006, r() * TAU));
        put(g, button(1, '#ff8aa8'), 0, 0.1, 0.004); if (L >= 1) put(g, button(0.8, '#8aaaff'), Math.PI, -0.2, 0.004);
      } },
    { t: 'Une pelote de laine au sommet, son fil qui fait le tour, et des aiguilles à tricoter', s: ['#dcecff', '#8cbcf0', '#4a80c8'], sp: '#ffffff', h: '#a8ccff',
      p(x) { P.band(x, 110, 22, 'rgba(255,140,160,0.45)'); P.knit(x, 10, 24, 'rgba(255,255,255,0.35)', 4); },
      d(g, r, L) {
        const ball = yarnBall(1.0, '#ff8a9a', '#e0607a'); put(g, ball, 0, 1, 0.1);
        for (const d of [1, -1]) { const nd = new THREE.Group(); nd.add(mesh(G.cyl(0.007, 0.007, 0.5, 6), mat('#c8ccd8'))); nd.add(mesh(G.sphere(0.018, 8, 6), mat('#ff6a8a'), [0, 0.25, 0])); nd.position.set(0, 0.06, 0); nd.rotation.set(0.25, 0, d * 0.7); ball.add(nd); }
        g.add(new THREE.Mesh(tube(arr(helix(1.3 + 0.25 * L, 0.86, -0.75, 0.014)), 0.012, { seg: 140, rad: 5 }), mat('#ff8a9a')));
        for (let i = 0; i < L; i++) rise(g, yarnBall(0.42, pick(r, ['#ffd06a', '#a8e0a0', '#ffffff']), '#c8a070', 10 + i), (i / Math.max(1, L)) * TAU + 0.6, -0.7, 0.9, 0.05);
      } },
    { t: 'Un bonnet tricoté avec un pompon, et des mèches de laine qui en dépassent', s: ['#fff4d8', '#a8ccf4', '#4a80c8'], sp: '#ffffff', h: '#ffc890',
      p(x) { P.band(x, 150, 26, 'rgba(255,255,255,0.35)'); P.knit(x, 12, 26, 'rgba(255,255,255,0.3)', 3); },
      d(g, r, L) {
        const capM = new THREE.MeshToonMaterial({ map: paintTex((x) => { P.band(x, 0, CH, '#ff9a5a'); P.band(x, 90, 50, '#ffe08a'); P.knit(x, 8, 22, 'rgba(160,60,20,0.4)', 4); }, 5, null), gradientMap: gradient(), side: THREE.DoubleSide });
        g.add(cap(0.32, capM, 1.07, 0.04));
        put(g, pompon(0.1, '#ffe08a'), 0, 1, 0.08);
        const n = N(L, 5, 10), C = ['#ffe08a', '#ff9a5a', '#8cbcf0'];
        for (let i = 0; i < n; i++) {
          const th0 = (i / n) * TAU + r() * 0.3, ph = r() * 6, vEnd = sp(r, -0.45, -0.1), pts = [];
          for (let s = 0; s <= 12; s++) { const v = 0.3 + ((vEnd - 0.3) * s) / 12; pts.push(onSurf(th0 + 0.15 * Math.sin(s * 1.3 + ph), v, 0.035)); }
          g.add(new THREE.Mesh(tube(arr(pts), 0.03, { seg: 30, rad: 6, taper: 0.6 }), mat(C[i % 3])));
        }
      } },
    { t: 'De la barbe à papa toute douce sur le dessus, et des paillettes de sucre', s: ['#ffd6f0', '#fff2b8', '#b8f0e0', '#c6d6ff'], sp: '#ffffff', h: '#ffb6e0',
      p(x, r) { P.dots(x, r, 90, 'rgba(255,255,255,0.75)', 1.5, 3); P.swirls(x, r, 8, 'rgba(255,140,200,0.35)', 14, 24, 4); },
      d(g, r, L) {
        const C = ['#ffb6e0', '#d6bcff', '#b6e4ff', '#ffd0ec'], n = N(L, 10, 18);
        for (let i = 0; i < n; i++) { const rad = sp(r, 0.09, 0.15); put(g, mesh(G.sphere(1, 14, 10), mat(C[i % 4]), undefined, undefined, rad), r() * TAU, sp(r, 0.45, 0.98), rad * 0.45); }
        put(g, mesh(G.sphere(1, 16, 12), mat('#ffc6e8'), undefined, undefined, 0.17), 0, 1, 0.08);
        motes(g, r, { n: 6, color: '#ffffff', size: 0.06, tex: 'star', mode: 'twinkle', rad: 0.55, y0: 0.2, y1: 0.9 });
      } },
    { t: 'Des rubans arc-en-ciel qui font le tour et un gros nœud au sommet', s: ['#ffffff', '#fff2fa', '#ece4ff'], sp: '#ffffff', h: '#ffb0e0',
      p(x) { P.diag(x, 24, RAINBOW, 6, 0.35); },
      d(g, r, L) {
        const n = N(L, 3, 6);
        for (let i = 0; i < n; i++) g.add(new THREE.Mesh(strip(loopPts((i % 2 ? 1 : -1) * sp(r, 0.35, 1.0), i * 1.05 + r(), 0.012 + i * 0.004), 0.055, true), mat(RAINBOW[i % 6])));
        put(g, bow(1.6, '#ff5a9a'), 0, 1, 0.04);
        const rings = new THREE.Group(); g.add(rings);
        for (let i = 0; i < 2; i++) rings.add(mesh(G.torus(0.72 + i * 0.05, 0.012, 4, 64), mat(RAINBOW[i * 3]), undefined, [1.2 + i * 0.4, 0, 0.3]));
        spinning(g, rings, 0.5);
      } },
  ],
  // ---------- monde 3 : Les Terres de braise ----------
  [
    { t: 'Des herbes brûlées aux pointes rouges, des braises et des fissures qui rougeoient', s: ['#6a4a3e', '#3a2620', '#1a0f0c'], sp: '#ffb04a', h: '#ff6a1a',
      p(x, r) { P.dots(x, r, 40, 'rgba(0,0,0,0.35)', 3, 8); P.dots(x, r, 30, 'rgba(200,190,180,0.25)', 2, 5); },
      gp(x, r) { P.cracks(x, r, 10, '#ff5a14', 70, 3); P.dots(x, r, 16, '#ff8a2a', 2, 4); },
      d(g, r, L) {
        grass(g, r, N(L, 12, 22), { v: -0.6, h: [0.16, 0.3], c0: '#1c120e', c1: '#ff4a14', k: 1.4, tilt: [0.2, 0.55] });
        spots(r, N(L, 2, 6), -0.4, 0.6).forEach(([th, v]) => put(g, mesh(G.ico(1, 0), glow('#ff6a1a', 0.9), undefined, undefined, sp(r, 0.03, 0.05)), th, v, 0.01));
        motes(g, r, { n: 5, color: ['#ff7a2a', '#ffc04a'], size: 0.06, mode: 'rise', rad: 0.45, y0: -0.3, y1: 0.9, speed: 0.4 });
      } },
    { t: 'Des fleurs de feu qui brillent, et une plus grande au sommet', s: ['#e85a2a', '#a8221a', '#4a0a06'], sp: '#ffe08a', h: '#ff8a2a',
      p(x, r) { for (let i = 0; i < 16; i++) P.flame(x, (i * CW) / 16 + 16, CH, 26, sp(r, 60, 100), 'rgba(255,150,60,0.45)'); P.dots(x, r, 20, 'rgba(255,255,200,0.5)', 2, 4, 10, 120); },
      d(g, r, L) {
        spots(r, N(L, 3, 7), -0.5, 0.6).forEach(([th, v]) => put(g, fireFlower(sp(r, 0.9, 1.2)), th, v, 0));
        put(g, fireFlower(1.5), 0, 1, -0.01);
        motes(g, r, { n: 4, color: ['#ffd04a', '#ff7a2a'], size: 0.05, mode: 'rise', rad: 0.4, y0: 0.2, y1: 1.0, speed: 0.45 });
      } },
    { t: 'Une couronne de flammes qui dansent au sommet', s: ['#5a4238', '#2a1c16', '#0e0806'], sp: '#ffc04a', h: '#ff7a1a',
      p(x, r) { P.dots(x, r, 30, 'rgba(0,0,0,0.3)', 3, 7); },
      gp(x, r) { for (let i = 0; i < 14; i++) { const cx = (i * CW) / 14 + 18, h = sp(r, 80, 150); P.flame(x, cx, CH + 4, 30, h, '#ff6a14'); P.flame(x, cx, CH + 4, 14, h * 0.55, '#ffc04a'); } P.cracks(x, r, 4, '#ff5a14', 50, 2); },
      d(g, r, L) {
        const fl = [put(g, flame(1.4), 0, 1, -0.06)];
        const n = N(L, 4, 8); for (let i = 0; i < n; i++) fl.push(rise(g, flame(sp(r, 0.7, 0.95)), (i / n) * TAU, 0.72, 0.35, -0.02));
        flicker(g, fl, r);
      } },
    { t: 'De la lave qui coule du sommet, des bulles qui gonflent et des fissures de feu', s: ['#4a3a34', '#241814', '#0a0605'], sp: '#ffb04a', h: '#ff6a1a',
      p(x, r) { P.dots(x, r, 40, 'rgba(0,0,0,0.35)', 3, 8); },
      gp(x, r) { P.cracks(x, r, 14, '#ff7a1a', 90, 5); P.blobs(x, r, 8, ['#ff7a1a'], 10, 20, 0.6); },
      d(g, r, L) {
        const lava = glow('#ff8a1a', 1.0); g.add(cap(0.6, lava, 1.03, 0.026));
        const n = N(L, 4, 8); for (let i = 0; i < n; i++) drip(g, (i / n) * TAU + r() * 0.4, 0.62, lava, sp(r, 0.06, 0.16), 0.9);
        spots(r, N(L, 1, 5), -0.4, 0.4).forEach(([th, v]) => pulse(g, put(g, mesh(CAP, glow('#ffa03a', 1.1), undefined, undefined, 0.05), th, v, -0.01), r));
      } },
    { t: 'Des feux follets bleus qui tournent autour de lui', s: ['#c0342a', '#5a0e12', '#1a0406'], sp: '#8ae0ff', h: '#4ab8ff',
      p(x, r) { P.swirls(x, r, 12, 'rgba(0,0,0,0.3)', 14, 26, 5); },
      gp(x, r) { P.dots(x, r, 20, '#4ab8ff', 2, 4); P.cracks(x, r, 5, '#7a1a10', 50, 2); },
      d(g, r, L) {
        const n = N(L, 3, 7), wisps = [];
        for (let i = 0; i < n; i++) {
          const w = new THREE.Group(); w.add(mesh(G.sphere(0.04, 12, 10), glow('#9ae6ff', 1.6))); w.add(halo('#4ab8ff', 0.26, 0.8));
          w.add(mesh(G.drop(), glow('#4ab8ff', 0.9), [-0.045, 0, 0], [0, 0, Math.PI / 2], [0.035, 0.07, 0.035])); wisps.push(w);
        }
        orbit(g, wisps, r, { rad: 0.68, y: [-0.3, 0.45], speed: 0.9, bob: 0.07, face: true });
        motes(g, r, { n: 5, color: '#7ad8ff', size: 0.05, mode: 'float', rad: 0.6, y0: -0.3, y1: 0.6 });
      } },
    { t: 'Des ronces noires aux épines rougeoyantes qui l’enlacent, et deux cornes', s: ['#c03028', '#5a0e12', '#1a0406'], sp: '#ff7a4a', h: '#ff2a14',
      p(x, r) { P.dots(x, r, 30, 'rgba(0,0,0,0.3)', 3, 7); },
      gp(x, r) { P.cracks(x, r, 10, '#ff2a14', 70, 3); },
      d(g, r, L) {
        const thorn = glow('#ff3a1a', 1.2), vine = mat('#1e0c0c');
        for (let j = 0; j < 3; j++) {
          const ph = (j * TAU) / 3 + r(); g.add(new THREE.Mesh(tube(arr(helix(1.1, -0.9, 0.82, 0.03, ph)), 0.022, { seg: 90, rad: 5 }), vine));
          const n = N(L, 8, 14); for (let i = 0; i < n; i++) { const s = (i + 0.5) / n, t = new THREE.Group(); t.add(mesh(G.cone(0.018, 0.08, 6), thorn, [0, 0.035, 0])); put(g, t, ph + s * 1.1 * TAU, -0.9 + 1.72 * s, 0.035, 0); }
        }
        for (const d of [1, -1]) { g.add(new THREE.Mesh(tube([[d * 0.08, 0.5, 0.02], [d * 0.16, 0.62, 0.02], [d * 0.21, 0.78, 0], [d * 0.18, 0.92, -0.02]], 0.045, { seg: 20, rad: 8, taper: 0.95 }), mat('#2a0808'))); g.add(mesh(G.sphere(0.012, 6, 4), thorn, [d * 0.18, 0.92, -0.02])); }
        motes(g, r, { n: 5, color: ['#ff5a2a', '#ffa04a'], size: 0.05, mode: 'rise', rad: 0.45, y0: 0, y1: 1.0, speed: 0.4 });
      } },
  ],
  // ---------- monde 4 : Le Grand Givre ----------
  [
    { t: 'Une calotte de neige poudreuse et de petits plumets de neige', s: ['#cfe0f4', '#8eaed6', '#5a7cae'], sp: '#ffffff', h: '#cfe6ff',
      p(x, r) { P.flakes(x, r, 12, 'rgba(255,255,255,0.55)', 10, 16, 3); P.dots(x, r, 30, 'rgba(255,255,255,0.6)', 2, 4); },
      d(g, r, L) {
        const snow = mat('#ffffff'); g.add(cap(0.35, snow, 1.05, 0.03));
        for (let i = 0; i < 14; i++) g.add(mesh(G.sphere(1, 10, 8), snow, onSurf((i / 14) * TAU + r() * 0.2, 0.33, 0.02).toArray(), undefined, sp(r, 0.04, 0.06)));
        spots(r, N(L, 3, 6), 0.5, 0.95).forEach(([th, v]) => { const pl = new THREE.Group(); [0.05, 0.038, 0.026].forEach((rr, k) => pl.add(mesh(G.sphere(rr, 10, 8), snow, [0, 0.03 + k * 0.045, 0]))); put(g, pl, th, v, -0.01); });
        motes(g, r, { n: 6, color: '#ffffff', size: 0.07, tex: 'flake', add: false, mode: 'float', rad: 0.6, y0: -0.4, y1: 0.9 });
      } },
    { t: 'Des boules de neige au bout de petites tiges et un tas de boules en bas', s: ['#d8e6f8', '#9ab8dc', '#6688b8'], sp: '#ffffff', h: '#cfe6ff',
      p(x, r) { P.rings(x, r, 14, 'rgba(255,255,255,0.6)', 8, 14, 3); P.flakes(x, r, 6, 'rgba(130,170,220,0.45)', 8, 12, 2.5); },
      d(g, r, L) {
        const snow = mat('#ffffff'), n = N(L, 6, 10);
        for (let i = 0; i < n; i++) g.add(mesh(G.sphere(1, 12, 10), snow, onSurf((i / n) * TAU, -0.74, 0.05).toArray(), undefined, sp(r, 0.07, 0.1)));
        const m = N(L, 3, 6); for (let i = 0; i < m; i++) { const st = new THREE.Group(); st.add(mesh(G.cyl(0.008, 0.01, 0.18, 5), mat('#8a6a4a'), [0, 0.09, 0])); st.add(mesh(G.sphere(0.06, 12, 10), snow, [0, 0.2, 0])); rise(g, st, (i / m) * TAU + 0.4, -0.35 + r() * 0.3, sp(r, 0.5, 0.8), -0.01); }
        put(g, mesh(G.sphere(0.09, 14, 10), snow), 0, 1, 0.07);
      } },
    { t: 'Des pics de glace qui poussent vers le haut, autour du bas et au sommet', s: ['#c6ecff', '#6cb6e8', '#2f78c0'], rim: '#ffffff', sp: '#ffffff', h: '#a8dcff',
      p(x, r) { P.cracks(x, r, 8, 'rgba(255,255,255,0.6)', 60, 3); x.strokeStyle = 'rgba(255,255,255,0.3)'; x.lineWidth = 4; for (let i = 0; i < 20; i++) { const x0 = r() * CW; x.beginPath(); x.moveTo(x0, sp(r, 40, 120)); x.lineTo(x0 + 6, sp(r, 150, 230)); x.stroke(); } },
      d(g, r, L) {
        const ice = glass('#eaf8ff', 0.9, 0.45), spike = (h) => mesh(G.cone(h * 0.18, h, 6), ice, [0, h / 2, 0]);
        const n = N(L, 7, 14); for (let i = 0; i < n; i++) { const s = new THREE.Group(); s.add(spike(sp(r, 0.18, 0.4))); rise(g, s, (i / n) * TAU + r() * 0.2, -0.55, sp(r, 0.12, 0.35), -0.03); }
        const c = new THREE.Group(); c.add(spike(0.36)); put(g, c, 0, 1, -0.03);
        const m = N(L, 3, 5); for (let i = 0; i < m; i++) { const s = new THREE.Group(); s.add(spike(0.22)); rise(g, s, (i / m) * TAU, 0.8, 0.35, -0.02); }
      } },
    { t: 'Des fleurs de givre posées sur la coquille, et des fougères de givre peintes', s: ['#d0ecff', '#86c4ee', '#4a8ccc'], sp: '#ffffff', h: '#bfe6ff',
      p(x, r) { P.cracks(x, r, 16, 'rgba(255,255,255,0.75)', 50, 2.5); P.flakes(x, r, 6, 'rgba(255,255,255,0.6)', 8, 12, 2.5); },
      d(g, r, L) {
        const ff = (s) => { const f = new THREE.Group(); f.add(mesh(G.star(6, 0.1, 0.035), glow('#eaf8ff', 0.35))); f.add(mesh(G.star(6, 0.05, 0.02), mat('#a8dcff'), [0, 0, 0.003])); f.scale.setScalar(s); return flat(f); };
        spots(r, N(L, 5, 11), -0.6, 0.7).forEach(([th, v]) => put(g, ff(sp(r, 0.9, 1.3)), th, v, 0.005, r() * TAU));
        const top = new THREE.Group(); const f2 = ff(1.6); f2.rotation.x = Math.PI / 2; top.add(f2); top.position.y = 0.05; put(g, top, 0, 1, 0.08);
      } },
    { t: 'Des grappes de cristaux violets qui sortent de sa coquille taillée', facet: true, s: ['#ffffff', '#dccfff', '#8a6ad0'], rim: '#f0e8ff', sp: '#ffffff', h: '#c4a8ff',
      p(x, r) { P.diag(x, 10, ['#ffffff'], 8, 0.35, 60); P.dots(x, r, 20, 'rgba(255,255,255,0.5)', 2, 4); },
      d(g, r, L) {
        const M = [glow('#d8c8ff', 0.45, { flatShading: true }), glow('#a888f0', 0.45, { flatShading: true })];
        spots(r, N(L, 4, 8), -0.6, 0.6).forEach(([th, v], i) => put(g, cluster(r, sp(r, 0.9, 1.3), M[i % 2]), th, v, -0.02));
        put(g, cluster(r, 1.7, M[0]), 0, 1, -0.03);
      } },
    { t: 'Des prismes qui captent la lumière, collés ou en orbite, et un anneau arc-en-ciel', facet: true, s: ['#f0ecff', '#c4b4f4', '#8a70d0'], rim: '#ffffff', sp: ['#ff8aa8', '#ffe04a', '#6ad46a', '#4ab0ff', '#a06aff'], h: '#e0d0ff',
      p(x, r) { P.dots(x, r, 20, 'rgba(255,255,255,0.5)', 2, 4); },
      gp(x) { P.diag(x, 18, RAINBOW, 5, 0.3, 90); },
      d(g, r, L) {
        const pm = glass('#efe8ff', 0.8, 0.35), prism = (s) => mesh(G.cyl(0.05, 0.05, 0.24, 3), pm, [0, 0.1 * s, 0], undefined, s);
        spots(r, N(L, 3, 6), -0.5, 0.6).forEach(([th, v]) => { const p = new THREE.Group(); p.add(prism(sp(r, 0.9, 1.2))); put(g, p, th, v, -0.01, r() * TAU); });
        const orb = Array.from({ length: N(L, 3, 6) }, () => { const p = new THREE.Group(), m = prism(1); m.position.y = 0; m.rotation.set(0.6, 0, 0.4); p.add(m); spinning(g, m, 1.5, 'y'); return p; });
        orbit(g, orb, r, { rad: 0.78, y: [-0.25, 0.35], speed: 0.45 });
        const rb = new THREE.Group(); rb.rotation.set(1.2, 0, 0.25); g.add(rb);
        RAINBOW.forEach((c, i) => rb.add(mesh(G.torus(0.8 + i * 0.022, 0.009, 4, 72), basic(c, 0.55, true))));
        spinning(g, rb, 0.3, 'z');
      } },
  ],
  // ---------- monde 5 : Les Marais lumineux ----------
  [
    { t: 'Des petites pierres levées gravées de runes, et des runes qui luisent sur la coquille', s: ['#eef0f4', '#a2a6ae', '#5a5e66'], sp: '#a8f0ff', h: '#7ae8ff',
      p(x, r) { P.dots(x, r, 50, 'rgba(60,60,70,0.25)', 2, 5); P.dots(x, r, 30, 'rgba(255,255,255,0.3)', 2, 4); },
      gp(x, r) { for (let i = 0; i < 12; i++) P.rune(x, r, (i * CW) / 12 + 20, 130, 14, '#7ae8ff', 5); for (let i = 0; i < 6; i++) P.rune(x, r, r() * CW, sp(r, 40, 90), 9, '#7ae8ff', 4); },
      d(g, r, L) {
        const stone = mat('#8d9098', { flatShading: true }), rn = glow('#7ae8ff', 1.4), mk = (s) => { const st = new THREE.Group(); st.add(mesh(G.box(0.08, 0.16, 0.05), stone, [0, 0.06, 0])); for (const z of [0.026, -0.026]) { st.add(mesh(G.box(0.008, 0.09, 0.004), rn, [0, 0.07, z])); st.add(mesh(G.box(0.006, 0.04, 0.004), rn, [0.014, 0.08, z], [0, 0, 0.7])); } st.scale.setScalar(s); return st; };
        const n = N(L, 4, 8); for (let i = 0; i < n; i++) put(g, mk(sp(r, 0.9, 1.15)), (i / n) * TAU + r() * 0.2, -0.45 + r() * 0.1, -0.01);
      } },
    { t: 'De vieilles racines tordues qui montent le long de la coquille, couvertes de mousse', s: ['#e2e5ea', '#9aa09a', '#5a6258'], sp: '#c8ff9a', h: '#8ae08a',
      p(x, r) { P.blobs(x, r, 14, ['#5f9a3a'], 12, 26, 0.55); P.dots(x, r, 40, 'rgba(60,60,60,0.25)', 2, 4); },
      d(g, r, L) {
        const root = mat('#5e4430'), moss = mat('#5f9a3a'), n = N(L, 3, 6);
        for (let i = 0; i < n; i++) { const th0 = (i / n) * TAU + r() * 0.4, ph = r() * 6, vEnd = sp(r, 0.2, 0.6), pts = []; for (let s = 0; s <= 12; s++) { const v = -0.95 + ((vEnd + 0.95) * s) / 12; pts.push(onSurf(th0 + 0.35 * Math.sin(s * 0.7 + ph), v, 0.02 + 0.01 * Math.sin(s))); } g.add(new THREE.Mesh(tube(arr(pts), 0.032, { seg: 40, rad: 6, taper: 0.85 }), root)); }
        spots(r, N(L, 4, 9), -0.7, 0.5).forEach(([th, v]) => put(g, mesh(G.sphere(1, 10, 8), moss, undefined, undefined, [sp(r, 0.06, 0.09), 0.025, sp(r, 0.06, 0.09)]), th, v, 0));
      } },
    { t: "Des volutes d'ombre qui s'échappent, et deux yeux violets qui brillent", s: ['#a890c8', '#5a4278', '#1e1030'], sp: '#e0a0ff', h: '#a050e0',
      p(x, r) { P.swirls(x, r, 10, 'rgba(20,8,30,0.4)', 16, 30, 6); },
      gp(x, r) { P.swirls(x, r, 6, '#5a2a8a', 16, 30, 4); },
      d(g, r, L) {
        const smoke = glass('#8a6ab8', 0.8, 0.45);
        spots(r, N(L, 4, 8), 0.3, 0.85).forEach(([th, v]) => { const pv = new THREE.Group(), k = sp(r, 0.8, 1.2); pv.add(new THREE.Mesh(tube([[0, 0, 0], [0.02 * k, 0.08 * k, 0.02], [-0.03 * k, 0.16 * k, 0.05], [0.02 * k, 0.26 * k, 0.03], [0.05 * k, 0.33 * k, -0.02]], 0.03, { seg: 16, rad: 6, taper: 0.95 }), smoke)); const o = new THREE.Group(); o.add(pv); put(g, o, th, v, -0.01); swayer(g, pv, r, 0.25, 1.4); });
        const eyes = [];
        for (const d of [1, -1]) eyes.push(put(g, mesh(G.sphere(1, 12, 10), glow('#e070ff', 1.6), undefined, undefined, [0.035, 0.045, 0.02]), d * 0.2, 0.15, 0.0));
        idle(g, (t) => { const b = (t % 3.2) > 3.05 ? 0.1 : 1; eyes.forEach(e => { e.scale.y = 0.045 * b; }); });
        motes(g, r, { n: 6, color: '#2a1a3e', tex: 'smoke', add: false, size: 0.3, mode: 'rise', rad: 0.4, y0: 0.2, y1: 1.1, speed: 0.3, alpha: 0.6, grow: 0.8 });
      } },
    { t: 'De la vase violette qui coule du sommet, avec des bulles qui éclatent', s: ['#7a5a7a', '#4a3048', '#24142a'], sp: '#d090ff', h: '#a060d0',
      p(x, r) { P.blobs(x, r, 12, ['#1a0a1a'], 14, 26, 0.5); P.rings(x, r, 10, 'rgba(200,150,220,0.35)', 5, 9, 2); },
      gp(x, r) { P.dots(x, r, 12, '#8a40b0', 2, 4); },
      d(g, r, L) {
        const mud = mat('#a070a0', { emissive: '#5a2a60', emissiveIntensity: 0.5 }); g.add(cap(0.45, mud, 1.04, 0.025));
        const n = N(L, 4, 8); for (let i = 0; i < n; i++) drip(g, (i / n) * TAU + r() * 0.4, 0.47, mud, sp(r, 0.05, 0.15), 1);
        spots(r, N(L, 2, 6), 0.5, 0.95).forEach(([th, v]) => pulse(g, put(g, mesh(G.sphere(1, 12, 10), glass('#c080e0', 0.6, 0.4), undefined, undefined, 0.05), th, v, 0.01), r, 2.6));
        motes(g, r, { n: 4, color: '#b070d0', tex: 'smoke', add: false, size: 0.2, mode: 'rise', rad: 0.3, y0: 0.5, y1: 1.0, speed: 0.35, alpha: 0.5, grow: 1 });
      } },
    { t: 'Des champignons lumineux qui poussent partout et lâchent des spores de lumière', s: ['#8ff0d8', '#2a6a78', '#0a2430'], sp: '#7affe0', h: '#3affd0',
      p(x, r) { P.dots(x, r, 30, 'rgba(0,0,0,0.25)', 3, 7); },
      gp(x, r) { P.dots(x, r, 30, '#3affd0', 3, 8); P.dots(x, r, 12, '#7ad0ff', 2, 5); },
      d(g, r, L) {
        const caps = ['#5affd8', '#7ad0ff', '#c08aff'];
        spots(r, N(L, 4, 9), -0.6, 0.6).forEach(([th, v], i) => put(g, mushroom(sp(r, 0.8, 1.2), caps[i % 3], '#d8fff4', 0.9), th, v, -0.01, r() * TAU));
        put(g, mushroom(1.6, '#5affd8', '#d8fff4', 1.0), 0, 1, -0.02);
        motes(g, r, { n: 6, color: ['#7affe0', '#b0f0ff'], size: 0.05, mode: 'rise', rad: 0.5, y0: 0, y1: 1.1, speed: 0.3 });
      } },
    { t: 'Des fleurs-lanternes qui pendent au bout de tiges courbées, et des lucioles', s: ['#5ac8b8', '#16404c', '#061820'], sp: '#e8ff6a', h: '#a8ff8a',
      p(x, r) { P.dots(x, r, 20, 'rgba(0,0,0,0.3)', 3, 6); },
      gp(x, r) { P.wave(x, 90, 10, 6, '#8affc8', 3); P.wave(x, 150, 12, 5, '#8affc8', 3); P.dots(x, r, 14, '#e8ff6a', 2, 4); },
      d(g, r, L) {
        const n = N(L, 3, 6);
        for (let i = 0; i < n; i++) {
          const th = (i / n) * TAU + r() * 0.3, s = Math.sin(th), c = Math.cos(th), k = sp(r, 0.85, 1.05);
          const pts = [[0, 0.52, 0], [0.18 * s * k, 0.72, 0.18 * c * k], [0.42 * s * k, 0.74, 0.42 * c * k], [0.58 * s * k, 0.56, 0.58 * c * k]];
          g.add(new THREE.Mesh(tube(pts, 0.014, { seg: 30, rad: 5 }), mat('#2e6a4a')));
          const lt = new THREE.Group(); lt.position.set(...pts[3]); g.add(lt);
          const pv = new THREE.Group(); lt.add(pv); pv.add(mesh(BELL, glow('#e6ff8a', 1.2))); pv.add(halo('#c8ff6a', 0.22, 0.7)); swayer(g, pv, r, 0.2, 1.8);
        }
        motes(g, r, { n: 8, color: '#e8ff6a', size: 0.05, mode: 'float', rad: 0.6, y0: -0.3, y1: 0.8 });
      } },
  ],
  // ---------- monde 6 : La Mer de nuages ----------
  [
    { t: 'Des anneaux et des volutes de brume qui tournent autour de lui', s: ['#e4eeff', '#a8c0e8', '#6a8ac4'], sp: '#ffffff', h: '#dfeaff',
      p(x) { for (const y of [60, 110, 160, 210]) P.wave(x, y, 8, 4, 'rgba(255,255,255,0.55)', 5); },
      d(g, r, L) {
        const rings = new THREE.Group(); g.add(rings);
        for (let j = 0; j < 1 + N(L, 1, 3); j++) { const ring = mesh(G.torus(0.62 + j * 0.07, 0.05, 6, 40, 4.2), basic('#e4eeff', 0.55), undefined, [Math.PI / 2 + sp(r, -0.4, 0.4), 0, r() * TAU]); rings.add(ring); spinning(g, ring, 0.6 + j * 0.2, 'z', r() * 6); }
        motes(g, r, { n: 6, color: '#ffffff', tex: 'smoke', add: false, size: 0.4, mode: 'float', rad: 0.6, y0: -0.4, y1: 0.6, alpha: 0.7 });
      } },
    { t: 'Assis sur une couronne de petits nuages, avec un nuage sur la tête', s: ['#cfe6ff', '#8ac0f0', '#4a8ad0'], sp: '#ffffff', h: '#dfeaff',
      p(x, r) { for (let i = 0; i < 10; i++) P.cloud(x, r() * CW, sp(r, 130, 220), sp(r, 10, 16), 'rgba(255,255,255,0.8)'); P.dots(x, r, 20, 'rgba(150,180,230,0.3)', 2, 4); },
      d(g, r, L) {
        const n = N(L, 6, 9); for (let i = 0; i < n; i++) { const c = cloudPuff(sp(r, 1.3, 1.7)); c.position.copy(onSurf((i / n) * TAU, -0.62, 0.06)); g.add(c); }
        const top = cloudPuff(1.4); top.position.set(0, 0.62, 0); g.add(top);
        if (L >= 2) orbit(g, Array.from({ length: L - 1 }, () => cloudPuff(1.0)), r, { rad: 0.85, y: [0.0, 0.4], speed: 0.3 });
      } },
    { t: "Des bulles d'eau collées sur lui, et d'autres qui montent", s: ['#eaf8ff', '#86d2ff', '#2c82dc'], rim: '#ffffff', sp: '#ffffff', h: '#86d2ff',
      p(x, r) { P.rings(x, r, 14, 'rgba(255,255,255,0.6)', 6, 12, 3); P.wave(x, 200, 6, 6, 'rgba(255,255,255,0.5)', 5); },
      d(g, r, L) {
        spots(r, N(L, 4, 10), -0.6, 0.7).forEach(([th, v]) => { const rad = sp(r, 0.05, 0.09); put(g, bubble(rad), th, v, rad * 0.6); });
        risers(g, Array.from({ length: N(L, 3, 7) }, () => bubble(sp(r, 0.04, 0.07))), r, { rad: 0.55, y0: -0.3, y1: 1.1, speed: 0.2 });
      } },
    { t: "Une petite fontaine au sommet : l'eau jaillit et retombe tout autour", s: ['#eaf8ff', '#7ac8ff', '#2a76cc'], rim: '#ffffff', sp: '#ffffff', h: '#7ac8ff',
      p(x, r) { for (const y of [80, 140, 200]) P.wave(x, y, 6, 8, 'rgba(255,255,255,0.5)', 5); P.dots(x, r, 16, 'rgba(255,255,255,0.5)', 3, 5); },
      d(g, r, L) {
        const water = glass('#bfeaff', 0.75, 0.3);
        put(g, mesh(G.torus(0.05, 0.02, 6, 16), mat('#2c82dc'), undefined, [Math.PI / 2, 0, 0]), 0, 1, 0.005);
        put(g, mesh(G.sphere(0.06, 12, 8), water), 0, 1, 0.02);
        const n = N(L, 4, 8), drops = [];
        for (let i = 0; i < n; i++) {
          const th = (i / n) * TAU, s = Math.sin(th), c = Math.cos(th), curve = new THREE.CatmullRomCurve3([V(0, 0.56, 0), V(0.15 * s, 0.82, 0.15 * c), V(0.42 * s, 0.8, 0.42 * c), V(0.58 * s, 0.4, 0.58 * c), V(0.62 * s, -0.2, 0.62 * c)]);
          g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.016, 5), water));
          for (let k = 0; k < 2; k++) { const d = mesh(G.sphere(0.025, 8, 6), water); g.add(d); drops.push({ d, curve, ph: k / 2 + r() * 0.2 }); }
        }
        idle(g, (t) => drops.forEach(({ d, curve, ph }) => d.position.copy(curve.getPointAt((t * 0.5 + ph) % 1))));
        g.add(mesh(G.torus(0.62, 0.03, 6, 48), water, [0, -0.2, 0], [Math.PI / 2, 0, 0]));
      } },
    { t: 'Des moulinets colorés plantés tout autour qui tournent au vent', s: ['#ffffff', '#c4ece6', '#5aa4a4'], sp: '#ffffff', h: '#a8f0e0',
      p(x, r) { P.swirls(x, r, 10, 'rgba(255,255,255,0.7)', 14, 24, 4); P.swirls(x, r, 6, 'rgba(60,140,140,0.35)', 12, 20, 3); },
      d(g, r, L) {
        const C = [['#ff6a8a', '#ffd04a', '#4ab0ff', '#6ad46a'], ['#a06aff', '#ff9a4a', '#4ad8c8', '#ff6a8a']];
        const pw = spots(r, N(L, 3, 6), -0.4, 0.6).map(([th, v], i) => put(g, pinwheel(sp(r, 1.3, 1.6), C[i % 2]), th, v, -0.005));
        pw.push(put(g, pinwheel(1.9, C[0]), 0, 1, -0.01));
        pw.forEach((p, i) => spinning(g, p.userData.head, 3 + i * 0.4));
      } },
    { t: 'Une mini-tornade qui tourbillonne autour de lui en emportant des feuilles', s: ['#f4fffc', '#a8e0d8', '#3a8a8a'], sp: '#ffffff', h: '#a8f0e0',
      p(x) { x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 5; x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const x0 = (i * CW) / 12; x.beginPath(); x.moveTo(x0, 30); x.bezierCurveTo(x0 + 40, 90, x0 - 20, 160, x0 + 30, 230); x.stroke(); } },
      d(g, r, L) {
        const tw = new THREE.Group(); g.add(tw);
        for (let j = 0; j < 2; j++) tw.add(new THREE.Mesh(strip(helix(1.6, -0.85, 0.95, 0.1, j * Math.PI, 90), 0.08), glass('#6fd0c4', 0.7, 0.3)));
        spinning(g, tw, -1.6);
        orbit(g, Array.from({ length: N(L, 5, 10) }, () => { const l = new THREE.Group(); const m = mesh(G.leaf(0.06, 0.15), mat(pick(r, ['#6ac46a', '#a8e070', '#ffd04a']))); l.add(m); spinning(g, m, 4, 'x', r() * 6); return l; }), r, { rad: 0.78, y: [-0.4, 0.6], speed: 1.4, bob: 0.1 });
      } },
  ],
  // ---------- monde 7 : Les Champs dorés ----------
  [
    { t: 'Du miel qui coule du sommet en grosses gouttes', s: ['#fffaea', '#ffeab0', '#f0c070'], rim: '#fff0c0', sp: '#ffe08a', h: '#ffb020',
      p(x) { P.hex(x, 14, 'rgba(230,160,40,0.35)', 3); },
      d(g, r, L) {
        const honey = mat('#f2a21a', { emissive: '#c86a00', emissiveIntensity: 0.35 }); g.add(cap(0.4, honey, 1.04, 0.028));
        const n = N(L, 5, 9); for (let i = 0; i < n; i++) drip(g, (i / n) * TAU + r() * 0.4, 0.42, honey, sp(r, 0.06, 0.2), 1.1);
      } },
    { t: "Des morceaux d'alvéoles collés sur lui, certaines pleines de miel", s: ['#ffd870', '#e89828', '#9a5410'], sp: '#ffe08a', h: '#ffb020',
      p(x) { P.hex(x, 16, 'rgba(120,60,8,0.55)', 4); },
      d(g, r, L) {
        spots(r, N(L, 3, 7), -0.6, 0.6).forEach(([th, v]) => put(g, comb(r, sp(r, 0.8, 1.1)), th, v, -0.01, r() * TAU));
        put(g, comb(r, 1.2), 0, 1, -0.02);
        const honey = mat('#f2a21a', { emissive: '#c86a00', emissiveIntensity: 0.35 });
        for (let i = 0; i < N(L, 2, 5); i++) drip(g, r() * TAU, sp(r, 0.2, 0.6), honey, sp(r, 0.05, 0.12), 0.8);
      } },
    { t: "Des fleurs dont le cœur est une pièce d'or, et des pièces qui tournent autour", s: ['#fff6c0', '#f4c430', '#b8820c'], rim: '#fff8d0', sp: '#fff2a0', h: '#ffd030',
      p(x, r) { P.rings(x, r, 12, 'rgba(255,255,255,0.4)', 8, 13, 3); P.stars(x, r, 8, 'rgba(255,255,255,0.5)', 5, 8); },
      d(g, r, L) {
        const cf = (s) => { const f = new THREE.Group(); for (let k = 0; k < 8; k++) { const pv = new THREE.Group(); pv.rotation.y = (k / 8) * TAU; pv.add(mesh(G.leaf(0.045, 0.12), mat('#fff6d8'), undefined, [Math.PI / 2 - 0.25, 0, 0])); f.add(pv); } const c = coin(0.9); c.position.y = 0.012; f.add(c); f.scale.setScalar(s); return f; };
        spots(r, N(L, 3, 6), -0.5, 0.6).forEach(([th, v]) => put(g, cf(sp(r, 1.25, 1.5)), th, v, 0.005, r() * TAU));
        put(g, cf(1.8), 0, 1, 0.005);
        orbit(g, Array.from({ length: N(L, 2, 6) }, () => { const o = new THREE.Group(), c = coin(1.1); c.rotation.x = Math.PI / 2; const s = new THREE.Group(); s.add(c); o.add(s); spinning(g, s, 3, 'y', r() * 6); return o; }), r, { rad: 0.8, y: [-0.3, 0.4], speed: 0.5 });
      } },
    { t: "Des pépites d'or incrustées qui scintillent", s: ['#c8a070', '#8a6a44', '#4a3620'], sp: '#fff6c0', h: '#ffd030',
      p(x, r) { P.dots(x, r, 60, 'rgba(40,24,8,0.35)', 2, 6); P.dots(x, r, 30, 'rgba(255,230,160,0.35)', 2, 4); },
      d(g, r, L) {
        const gm = mat('#ffd24a', { emissive: '#c08a14', emissiveIntensity: 0.35, flatShading: true }), nug = (s) => mesh(G.ico(1, 0), gm, undefined, [r() * 3, r() * 3, r() * 3], [s, s * 0.75, s * 0.9]);
        spots(r, N(L, 8, 14), -0.7, 0.7).forEach(([th, v]) => put(g, nug(sp(r, 0.06, 0.1)), th, v, -0.01));
        for (let i = 0; i < 3; i++) put(g, nug(0.07), i * 2.1, 0.92, 0.01);
        motes(g, r, { n: 6, color: '#fff6c0', size: 0.09, tex: 'star', mode: 'twinkle', rad: 0.5, y0: -0.5, y1: 0.6 });
      } },
    { t: 'Deux ailes de plumes blanches et dorées, et une auréole', s: ['#fff4d0', '#f4d68a', '#d8a440'], sp: '#ffffff', h: '#fff0b0',
      p(x) { for (const y of [70, 130, 190]) P.wave(x, y, 8, 6, 'rgba(220,170,50,0.6)', 3); },
      d(g, r, L) {
        const n = N(L, 5, 8), wings = [1, -1].map(side => { const w = wingOf(n, side); g.add(w); return { w, side }; });
        idle(g, (t) => wings.forEach(({ w, side }) => { w.rotation.y = side * (0.4 + 0.15 * Math.sin(t * 3)); }));
        const ring = mesh(G.torus(0.2, 0.025, 8, 32), glow('#ffd84a', 0.9), [0, 0.8, 0], [Math.PI / 2, 0, 0]); g.add(ring);
        idle(g, (t) => { ring.position.y = 0.8 + Math.sin(t * 2) * 0.03; });
        risers(g, Array.from({ length: N(L, 1, 3) }, () => { const f = new THREE.Group(); f.add(feather(0.6)); return f; }), r, { rad: 0.7, y0: 1.0, y1: -0.6, speed: 0.15, wob: 0.6 });
      } },
    { t: 'Des rayons de soleil qui jaillissent tout autour, et une auréole dorée', s: ['#ffffff', '#fff0b0', '#f0b030'], sp: '#fff6c0', h: '#ffd030',
      p(x, r) { x.strokeStyle = 'rgba(255,200,60,0.4)'; x.lineWidth = 6; for (let i = 0; i < 24; i++) { const x0 = (i * CW) / 24; x.beginPath(); x.moveTo(x0, 128); x.lineTo(x0 + sp(r, -8, 8), i % 2 ? 60 : 30); x.stroke(); } },
      gp(x, r) { P.swirls(x, r, 6, '#ffb020', 14, 24, 3); },
      d(g, r, L) {
        const rays = new THREE.Group(), ray = glow('#ffd23a', 1.0); g.add(rays);
        const n = N(L, 10, 16);
        for (let i = 0; i < n; i++) { const len = i % 2 ? 0.2 : 0.34, o = new THREE.Group(); o.add(mesh(G.cone(0.045, len, 6), ray, [0, len / 2, 0])); put(rays, o, (i / n) * TAU, 0.05, -0.01); }
        for (let i = 0; i < n / 2; i++) { const o = new THREE.Group(); o.add(mesh(G.cone(0.035, 0.16, 6), ray, [0, 0.08, 0])); put(rays, o, ((i + 0.5) / (n / 2)) * TAU, 0.6, -0.01); }
        g.add(mesh(G.torus(0.22, 0.03, 8, 40), glow('#ffd84a', 1.0), [0, 0.82, 0], [Math.PI / 2, 0, 0]));
      } },
  ],
  // ---------- monde 8 : Le Jardin des étoiles ----------
  [
    { t: "Des plumets de poussière d'étoiles et une coquille pleine d'étoiles", s: ['#9aa8f4', '#2e3c96', '#0d1238'], sp: ['#ffffff', '#fff2b0', '#ffc8f0'], h: '#8090ea',
      p(x, r) { P.dots(x, r, 30, 'rgba(255,255,255,0.15)', 2, 4); },
      gp(x, r) { P.dots(x, r, 120, '#ffffff', 0.8, 1.8); P.stars(x, r, 10, '#fff2b0', 5, 8); },
      d(g, r, L) {
        const plume = (s) => { const p = new THREE.Group(); p.add(mesh(G.cyl(0.005, 0.008, 0.16, 4), glow('#c8d0ff', 0.6), [0, 0.08, 0])); for (let k = 0; k < 5; k++) p.add(mesh(STAR3, glow('#fff2b0', 1.0), [Math.cos(k * 1.3) * 0.03 * (k ? 1 : 0), 0.17 + k * 0.012, Math.sin(k * 1.3) * 0.03 * (k ? 1 : 0)], [r() * 3, r() * 3, 0], 0.022)); p.scale.setScalar(s); return p; };
        spots(r, N(L, 3, 7), 0, 0.9).forEach(([th, v]) => put(g, plume(sp(r, 0.9, 1.2)), th, v, -0.005));
        put(g, plume(1.5), 0, 1, -0.01);
        motes(g, r, { n: 10, color: ['#ffffff', '#fff2b0', '#ffc8f0'], size: 0.07, tex: 'star', mode: 'twinkle', rad: 0.65, y0: -0.5, y1: 0.9 });
      } },
    { t: 'Un croissant de lune posé au sommet et de petites lunes qui tournent', s: ['#b0bcff', '#3a4aa8', '#101640'], sp: '#fff2b0', h: '#a8b4ff',
      p(x, r) { P.rings(x, r, 10, 'rgba(0,0,30,0.3)', 6, 12, 4); P.dots(x, r, 8, 'rgba(255,255,255,0.15)', 6, 10); },
      gp(x, r) { P.dots(x, r, 60, '#ffffff', 0.8, 1.6); },
      d(g, r, L) {
        const moonM = glow('#fff2b0', 0.55), big = new THREE.Group(); big.add(mesh(MOON, moonM, [0, 0.2, 0], [0, 0, -0.5], 0.2)); put(g, big, 0, 1, -0.02);
        orbit(g, Array.from({ length: N(L, 1, 4) }, () => { const o = new THREE.Group(); o.add(mesh(MOON, moonM, undefined, undefined, 0.08)); spinning(g, o.children[0], 1.2, 'y', r() * 6); return o; }), r, { rad: 0.74, y: [-0.3, 0.4], speed: 0.45 });
      } },
    { t: 'Une petite nébuleuse rose et bleue qui tourbillonne autour de lui', s: ['#ffb0f0', '#7a3ab8', '#2c1458', '#0e0622'], sp: ['#ffffff', '#ffc8f0'], h: '#c070ff',
      p(x, r) { P.blobs(x, r, 10, ['#ff7ad8', '#5ad8ff', '#8a5aff'], 20, 40, 0.4); },
      gp(x, r) { P.blobs(x, r, 6, ['#ff7ad8', '#5ad8ff'], 14, 26, 0.35); P.dots(x, r, 60, '#ffffff', 0.8, 1.6); },
      d(g, r, L) {
        const disc = (rad, tilt, sp0) => { const t = new THREE.Group(); t.rotation.set(-Math.PI / 2 + tilt, 0, 0); const m = new THREE.Mesh(new THREE.RingGeometry(rad * 0.5, rad, 64, 1), new THREE.MeshBasicMaterial({ map: nebulaTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); t.add(m); g.add(t); spinning(g, m, sp0, 'z'); };
        disc(1.0, 0.35, 0.4); if (L >= 4) disc(0.85, -0.5, -0.3);
        orbit(g, Array.from({ length: N(L, 2, 5) }, (_, i) => halo(i % 2 ? '#ff7ad8' : '#5ad8ff', 0.35, 0.55)), r, { rad: 0.7, y: [-0.3, 0.5], speed: 0.35 });
      } },
    { t: 'Un grand anneau de planète autour de lui et des petites planètes qui tournent', s: ['#c890ff', '#5a2a98', '#1a0a3a'], sp: '#ffffff', h: '#b070ff',
      p(x) { for (const y of [50, 90, 140, 190, 225]) P.band(x, y, 14, 'rgba(255,255,255,0.12)'); },
      gp(x, r) { P.dots(x, r, 40, '#ffffff', 0.8, 1.6); },
      d(g, r, L) {
        const t = new THREE.Group(); t.rotation.set(-Math.PI / 2 + 0.45, 0, 0.2); g.add(t);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.9, 72, 1), new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide })); t.add(ring); spinning(g, ring, 0.2, 'z');
        const C = ['#ff9a6a', '#6ad0ff', '#ffd86a', '#8aff9a'];
        orbit(g, Array.from({ length: N(L, 2, 4) }, (_, i) => { const p = new THREE.Group(), s = sp(r, 0.06, 0.09); p.add(mesh(G.sphere(s, 16, 12), mat(C[i % 4]))); p.add(mesh(G.torus(s * 1.6, s * 0.12, 4, 32), mat('#f0e0ff'), undefined, [1.2, 0, 0.3])); return p; }), r, { rad: 1.0, y: [-0.3, 0.5], speed: 0.35 });
      } },
    { t: "Des voiles d'aurore verts et roses qui ondulent autour de lui", s: ['#b8ffe0', '#3a6aa8', '#0e1a3a'], sp: ['#ffffff', '#b8ffe0'], h: '#5affb0',
      p(x, r) { P.dots(x, r, 20, 'rgba(255,255,255,0.12)', 2, 4); },
      gp(x, r) { P.wave(x, 100, 12, 4, 'rgba(58,255,160,0.6)', 14); P.wave(x, 76, 10, 5, 'rgba(255,106,216,0.4)', 8); P.dots(x, r, 40, '#ffffff', 0.8, 1.6); },
      d(g, r, L) {
        const n = N(L, 2, 3);
        for (let j = 0; j < n; j++) { const v = veil(0.62 + j * 0.07, 0.75 + j * 0.12, j * 2.1, 2.8, auroraTex()); v.position.y = 0.18; g.add(v); spinning(g, v, (j % 2 ? -1 : 1) * (0.25 + j * 0.05), 'y', j * 2); }
        motes(g, r, { n: 8, color: ['#ffffff', '#b8ffe0'], size: 0.06, tex: 'star', mode: 'twinkle', rad: 0.7, y0: -0.4, y1: 0.9 });
      } },
    { t: 'Des constellations qui tournent autour de lui, et une grande étoile au sommet', s: ['#6a8ad0', '#1a2a5a', '#060c1e'], sp: ['#ffffff', '#fff6c8'], h: '#8ab0ff',
      p(x, r) { P.dots(x, r, 20, 'rgba(255,255,255,0.1)', 2, 4); },
      gp(x, r) { P.const(x, r, 4, '#b8ffe0', '#fff6c8'); P.dots(x, r, 60, '#ffffff', 0.8, 1.5); },
      d(g, r, L) {
        const sky = new THREE.Group(); g.add(sky); spinning(g, sky, 0.25);
        const starM = glow('#fff6c8', 1.0), line = basic('#b8ffe0', 0.8, true), nC = N(L, 2, 3);
        for (let c = 0; c < nC; c++) {
          const a0 = (c / nC) * TAU + r() * 0.5, h0 = sp(r, -0.2, 0.4); let prev = null;
          for (let k = 0; k < 5; k++) {
            const a = a0 + (r() - 0.5) * 0.9, y = h0 + (r() - 0.5) * 0.5, p = new THREE.Vector3(Math.sin(a) * 0.8, y, Math.cos(a) * 0.8);
            const s = mesh(STAR3, starM, p.toArray(), undefined, sp(r, 0.03, 0.045)); s.rotation.y = a; sky.add(s);
            if (prev) sky.add(rod(prev, p, line, 0.006)); prev = p;
          }
        }
        put(g, mesh(STAR3, glow('#fff6c8', 1.2), [0, 0.06, 0], undefined, 0.08), 0, 1, 0.04);
      } },
  ],
];

// ---------- la petite touche qui grandit d'un œuf à l'autre ----------
function prestige(g, r, L, A) {
  if (L >= 2) motes(g, r, { n: 3 + L * 2, color: A.sp, size: 0.09, tex: 'star', mode: 'twinkle', rad: 0.62, y0: -0.5, y1: 0.7 });
  if (L >= 3) g.add(halo(A.h, 1.9 + 0.25 * (L - 3), 0.3 + 0.12 * (L - 3)));
  if (L >= 4) motes(g, r, { n: 8 + (L - 4) * 6, color: A.sp, size: 0.07, mode: 'orbit', rad: 0.8, y0: -0.25, y1: 0.25, speed: 0.6 });
  if (L >= 5) motes(g, r, { n: 10, color: A.sp, size: 0.08, tex: 'star', mode: 'rise', rad: 0.5, y0: -0.4, y1: 1.1, speed: 0.35 });
}
export const EGG_TEXT = ART.map(w => w.map(a => a.t));
export function buildEggArt(w, f) {
  const A = ART[w - 1][f], L = f, r = rng(1000 + w * 10 + f), g = new THREE.Group();
  const shell = new THREE.Mesh(shellGeom(A.facet), shellMat(A, L, 77 + w * 10 + f)); outline(shell, 0.022); g.add(shell);
  A.d(g, r, L, A);
  prestige(g, r, L, A);
  return g;
}

// ---------- les socles ----------
function puffBox(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d, 12, 2, 12), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.max(0, (1 - (2 * x / w) ** 2) * (1 - (2 * z / d) ** 2)); p.setY(i, y > 0 ? y * (0.3 + 1.0 * k) : y * 0.5); }
  geo.computeVertexNormals(); return geo;
}
export const SOCLE_TOP = [0.68, 0.76, 0.64, 0.77, 0.7, 0.72, 0.68, 0.66];
export function buildSocle(w) {
  const g = new THREE.Group(), r = rng(500 + w);
  if (w === 1) {   // pierre, herbe et fleurs
    g.add(outline(mesh(G.cyl(0.9, 1.05, 0.6, 16), mat('#b9b2a6'), [0, 0.3, 0]), 0.04));
    g.add(mesh(G.cyl(0.95, 0.95, 0.08, 16), mat('#d8d2c6'), [0, 0.64, 0]));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r() * 0.3, t = tuft(r, 6, 0.3, '#3f8a2c', '#a8e070', { spread: 0.6 }); t.position.set(Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05); g.add(t); }
    for (let i = 0; i < 5; i++) { const a = r() * TAU, f = flower(1.3, pick(r, ['#ffffff', '#ffd84a', '#ff9ac0'])); f.position.set(Math.sin(a) * 1.15, 0.02, Math.cos(a) * 1.15); g.add(f); }
  } else if (w === 2) {   // une grosse bobine de fil et un coussin cousu
    const wood = mat('#d29a62');
    g.add(outline(mesh(G.cyl(0.95, 0.95, 0.12, 28), wood, [0, 0.06, 0]), 0.03));
    g.add(mesh(G.cyl(0.72, 0.72, 0.36, 28), mat('#c8a8f0'), [0, 0.3, 0]));
    for (let i = 0; i < 6; i++) g.add(mesh(G.torus(0.725, 0.01, 4, 40), mat('#a888d8'), [0, 0.15 + i * 0.05, 0], [Math.PI / 2, 0, 0]));
    g.add(outline(mesh(G.cyl(0.95, 0.95, 0.12, 28), wood, [0, 0.54, 0]), 0.03));
    g.add(outline(mesh(puffBox(1.3, 0.16, 1.3), mat('#ffb8d0'), [0, 0.66, 0]), 0.02));
    g.add(mesh(G.sphere(0.05, 10, 8), mat('#ff6a9a'), [0, 0.765, 0]));
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.add(mesh(G.sphere(0.035, 8, 6), mat('#ffd06a'), [x * 0.64, 0.64, z * 0.64])); g.add(mesh(G.cone(0.04, 0.14, 8), mat('#ffd06a'), [x * 0.66, 0.55, z * 0.66], [Math.PI, 0, 0])); }
  } else if (w === 3) {   // colonne de basalte fissurée, avec une flaque de lave dessus
    g.add(outline(mesh(G.cyl(0.86, 0.98, 0.62, 6), mat('#2e2628', { flatShading: true }), [0, 0.31, 0]), 0.04));
    g.add(mesh(G.cyl(0.66, 0.66, 0.03, 6), glow('#ff7a1a', 1.2), [0, 0.62, 0]));
    const lava = glow('#ff6a14', 1.3);
    for (let k = 0; k < 6; k++) {
      const phi = (k / 6) * TAU, c = Math.cos(phi), s = Math.sin(phi);
      for (let j = 0; j < 3; j++) { const y = 0.14 + j * 0.15, R = (0.98 - 0.12 * (y / 0.62)) * 0.866 + 0.005, off = (j % 2 ? 0.05 : -0.05) + (r() - 0.5) * 0.06; g.add(mesh(G.box(0.025, 0.17, 0.01), lava, [c * R - s * off, y, s * R + c * off], [0, Math.PI / 2 - phi, j % 2 ? 0.45 : -0.45])); }
    }
    for (let i = 0; i < 6; i++) { const a = r() * TAU; g.add(mesh(G.ico(1, 0), mat('#3a3032', { flatShading: true }), [Math.sin(a) * 1.1, 0.06, Math.cos(a) * 1.1], [r() * 3, r() * 3, 0], sp(r, 0.07, 0.13))); }
    motes(g, r, { n: 8, color: ['#ff7a2a', '#ffc04a'], size: 0.08, mode: 'rise', rad: 0.5, y0: 0.65, y1: 1.4, speed: 0.4 });
  } else if (w === 4) {   // bloc de glace sous la neige, avec des glaçons
    g.add(outline(mesh(new RoundedBoxGeometry(1.5, 0.62, 1.5, 3, 0.08), mat('#a8dcf8'), [0, 0.31, 0]), 0.03));
    for (let s = 0; s < 4; s++) { const a = (s * Math.PI) / 2; for (const [t, y, h] of [[-0.3, 0.32, 0.34], [-0.18, 0.28, 0.2], [0.35, 0.3, 0.26]]) g.add(mesh(G.box(0.035, h, 0.01), basic('#ffffff', 0.7), [Math.sin(a) * 0.756 + Math.cos(a) * t, y, Math.cos(a) * 0.756 - Math.sin(a) * t], [0, a, 0.5])); }
    g.add(outline(mesh(puffBox(1.6, 0.2, 1.6), mat('#ffffff'), [0, 0.64, 0]), 0.02));
    const ice = glass('#d4f2ff', 0.85, 0.35);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 3; i++) { const t = (i - 1) * 0.45, h = sp(r, 0.12, 0.22), a = (s * Math.PI) / 2; g.add(mesh(G.cone(0.035, h, 6), ice, [Math.sin(a) * 0.76 + Math.cos(a) * t, 0.6 - h / 2, Math.cos(a) * 0.76 - Math.sin(a) * t], [Math.PI, 0, 0])); }
    motes(g, r, { n: 6, color: '#ffffff', size: 0.08, tex: 'star', mode: 'twinkle', rad: 0.8, y0: 0.1, y1: 0.7 });
  } else if (w === 5) {   // pierre moussue gravée de runes, avec des champignons
    g.add(outline(mesh(G.cyl(0.88, 1.02, 0.6, 9), mat('#707a72', { flatShading: true }), [0, 0.3, 0]), 0.04));
    g.add(mesh(G.sphere(1, 18, 10), mat('#5f9a42'), [0, 0.6, 0], undefined, [0.92, 0.1, 0.92]));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + r() * 0.3; g.add(mesh(G.sphere(1, 10, 8), mat('#5f9a42'), [Math.sin(a) * 0.86, 0.52, Math.cos(a) * 0.86], undefined, [0.12, sp(r, 0.08, 0.14), 0.12])); }
    const rn = glow('#7ae8ff', 1.4);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.35, R = 0.94, c = Math.cos(a), s = Math.sin(a), rot = [0, a, 0]; g.add(mesh(G.box(0.018, 0.2, 0.01), rn, [s * R, 0.3, c * R], rot)); g.add(mesh(G.box(0.014, 0.1, 0.01), rn, [s * R + c * 0.03, 0.34, c * R - s * 0.03], [0, a, 0.7])); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.8; const m = mushroom(1.1, '#5affd8', '#d8fff4'); m.position.set(Math.sin(a) * 1.08, 0, Math.cos(a) * 1.08); g.add(m); }
    motes(g, r, { n: 6, color: '#e8ff6a', size: 0.06, mode: 'float', rad: 1.0, y0: 0.2, y1: 0.9 });
  } else if (w === 6) {   // un petit nuage
    const wh = mat('#ffffff'), sh = mat('#dce6f8'), cl = new THREE.Group(); g.add(cl);
    cl.add(mesh(G.sphere(1, 22, 14), wh, [0, 0.42, 0], undefined, [0.85, 0.3, 0.85]));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r() * 0.2; cl.add(mesh(G.sphere(1, 14, 10), i % 2 ? wh : sh, [Math.sin(a) * 0.78, sp(r, 0.28, 0.42), Math.cos(a) * 0.78], undefined, sp(r, 0.24, 0.34))); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; cl.add(mesh(G.sphere(1, 12, 10), sh, [Math.sin(a) * 0.45, 0.16, Math.cos(a) * 0.45], undefined, 0.26)); }
    idle(g, (t) => { cl.position.y = Math.sin(t * 1.3) * 0.03; });
  } else if (w === 7) {   // colonne de marbre et d'or, sertie de pierres précieuses
    const gold = glow('#f4c430', 0.15);
    g.add(outline(mesh(G.cyl(1.0, 1.06, 0.16, 32), gold, [0, 0.08, 0]), 0.03));
    g.add(outline(mesh(G.cyl(0.7, 0.78, 0.38, 32), mat('#fff8ec'), [0, 0.35, 0]), 0.03));
    g.add(outline(mesh(G.cyl(0.95, 0.85, 0.14, 32), gold, [0, 0.61, 0]), 0.03));
    for (const y of [0.2, 0.5]) g.add(mesh(G.torus(y < 0.3 ? 0.78 : 0.72, 0.025, 6, 48), gold, [0, y, 0], [Math.PI / 2, 0, 0]));
    ['#ff4a6a', '#4ab0ff', '#4ae08a', '#b06aff'].forEach((c, k) => { const a = (k / 4) * TAU; g.add(mesh(G.octa(1), glow(c, 0.6, { flatShading: true }), [Math.sin(a) * 0.76, 0.35, Math.cos(a) * 0.76], [0, a, 0], [0.06, 0.09, 0.04])); });
  } else {   // pierre étoilée
    const tex = paintTex((x, rr) => P.dots(x, rr, 80, 'rgba(255,255,255,0.12)', 1, 3), 9, ['#3a4aa8', '#1e2660', '#0d1238']);
    const em = paintTex((x, rr) => { P.dots(x, rr, 120, '#ffffff', 0.8, 1.8); P.stars(x, rr, 8, '#fff2b0', 5, 8); }, 9, null);
    const m = new THREE.MeshToonMaterial({ map: tex, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 1, gradientMap: gradient() });
    g.add(outline(mesh(G.cyl(0.88, 1.02, 0.6, 12), m, [0, 0.3, 0]), 0.04));
    g.add(mesh(G.cyl(0.92, 0.92, 0.06, 24), mat('#2a3480'), [0, 0.63, 0]));
    g.add(mesh(G.torus(0.92, 0.025, 6, 48), glow('#a8b4ff', 1.0), [0, 0.66, 0], [Math.PI / 2, 0, 0]));
    orbit(g, Array.from({ length: 5 }, () => { const o = new THREE.Group(); o.add(mesh(STAR3, glow('#fff2b0', 1.0), undefined, undefined, 0.05)); return o; }), r, { rad: 1.2, y: [0.3, 0.6], speed: 0.3 });
  }
  return g;
}

// ---------- l'œuf sur son socle ----------
export const EGG_Y = 1.62;
export function buildEggDisplay(w, f) {
  const root = new THREE.Group(); root.add(buildSocle(w));
  const holder = new THREE.Group(); holder.position.y = EGG_Y; root.add(holder);
  const egg = buildEggArt(w, f); egg.scale.setScalar(1.4); holder.add(egg);
  if (f >= 3) {   // les œufs du fond éclairent leur socle
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: ART[w - 1][f].h, transparent: true, opacity: 0.25 + 0.15 * (f - 3), blending: THREE.AdditiveBlending, depthWrite: false }));
    pl.rotation.x = -Math.PI / 2; pl.position.y = SOCLE_TOP[w - 1] + 0.01; root.add(pl);
  }
  root.userData.update = (t) => { holder.position.y = EGG_Y + Math.sin(t * 2) * 0.05; egg.rotation.y = t * 0.6; root.traverse(o => { if (o.userData.idle) o.userData.idle(t); }); };
  root.userData.update(0);
  return root;
}
