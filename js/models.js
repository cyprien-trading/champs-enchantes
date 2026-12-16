// Modèles 3D : matériaux cartoon, cultures, fleurs, personnage, outils, sacs, esprits, œufs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOWERS } from './data.js';

// ---------- matériaux ----------
let gradientTex;
export function gradient() {
  if (!gradientTex) {
    gradientTex = new THREE.DataTexture(new Uint8Array([105, 180, 255]), 3, 1, THREE.RedFormat);
    gradientTex.minFilter = gradientTex.magFilter = THREE.NearestFilter;
    gradientTex.needsUpdate = true;
  }
  return gradientTex;
}
const matCache = new Map();
export function toon(color, opts = {}) {
  const key = color + '|' + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshToonMaterial({ color, gradientMap: gradient(), ...opts }); matCache.set(key, m); }
  return m;
}
export const vtoon = (opts = {}) => toon('#ffffff', { vertexColors: true, ...opts });
const outlineCache = new Map();
export function outlineMat(t) {
  let m = outlineCache.get(t);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uT: { value: t } },
      vertexShader: 'uniform float uT; void main(){ vec3 p = position + normal * uT; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(0.13, 0.08, 0.04, 1.0); }',
      side: THREE.BackSide,
    });
    outlineCache.set(t, m);
  }
  return m;
}
export function outline(mesh, t = 0.03) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat(t));
  o.name = 'outline';
  mesh.add(o);
  return mesh;
}
export function mesh(geom, mat, pos, rot, scl) {
  const m = new THREE.Mesh(geom, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scl !== undefined) { if (typeof scl === 'number') m.scale.setScalar(scl); else m.scale.set(scl[0], scl[1], scl[2]); }
  return m;
}

// ---------- géométries partagées ----------
const gCache = new Map();
const cached = (k, f) => { let g = gCache.get(k); if (!g) { g = f(); gCache.set(k, g); } return g; };
export const G = {
  sphere: (r = 1, w = 16, h = 12) => cached(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h)),
  box: (x = 1, y = 1, z = 1) => cached(`b${x},${y},${z}`, () => new THREE.BoxGeometry(x, y, z)),
  cyl: (rt = 1, rb = 1, h = 1, s = 12, open = false) => cached(`c${rt},${rb},${h},${s},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, s, 1, open)),
  cone: (r = 1, h = 1, s = 10) => cached(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s)),
  torus: (r = 1, t = 0.1, rs = 8, ts = 16, arc = Math.PI * 2) => cached(`t${r},${t},${rs},${ts},${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc)),
  capsule: (r = 0.1, l = 0.3) => cached(`p${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 4, 10)),
  circle: (r = 1, s = 12) => cached(`ci${r},${s}`, () => new THREE.CircleGeometry(r, s)),
  octa: (r = 1) => cached(`o${r}`, () => new THREE.OctahedronGeometry(r, 0)),
  ico: (r = 1, d = 0) => cached(`i${r},${d}`, () => new THREE.IcosahedronGeometry(r, d)),
  star: (n = 10, ro = 1, ri = 0.5) => cached(`st${n},${ro},${ri}`, () => {
    const sh = new THREE.Shape();
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 === 0 ? ro : ri;
      if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return new THREE.ShapeGeometry(sh, 1);
  }),
  leaf: (w = 0.2, h = 0.5) => cached(`lf${w},${h}`, () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.quadraticCurveTo(w, h * 0.45, 0, h); sh.quadraticCurveTo(-w, h * 0.45, 0, 0);
    return new THREE.ShapeGeometry(sh, 4);
  }),
  heart: (s = 0.15) => cached(`h${s}`, () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.bezierCurveTo(s * 0.1, s * 0.6, s * 1.1, s * 0.9, s * 0.5, s * 1.25);
    sh.bezierCurveTo(s * 0.25, s * 1.4, 0, s * 1.2, 0, s * 1.05);
    sh.bezierCurveTo(0, s * 1.2, -s * 0.25, s * 1.4, -s * 0.5, s * 1.25);
    sh.bezierCurveTo(-s * 1.1, s * 0.9, -s * 0.1, s * 0.6, 0, 0);
    return new THREE.ShapeGeometry(sh, 4);
  }),
  // corps des esprits : un bloc tout doux, un peu plus haut que large, légèrement évasé en bas
  marsh: () => cached('marsh', () => {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = -Math.PI / 2 + (i / 28) * Math.PI, c = Math.cos(t), sn = Math.sin(t);
      const y = 0.5 * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / 3.2);
      const x = 0.44 * Math.pow(Math.abs(c), 2 / 3.2) * (1 - 0.07 * (y / 0.5));
      pts.push(new THREE.Vector2(Math.max(x, 0.0001), y));
    }
    return new THREE.LatheGeometry(pts, 26);
  }),
  drop: () => cached('drop', () => {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = -Math.PI / 2 + (i / 14) * Math.PI;
      let x = Math.cos(a) * 0.5, y = Math.sin(a) * 0.5;
      if (y > 0) { x *= 1 - (y / 0.5) * 0.6; y *= 1.5; }
      pts.push(new THREE.Vector2(Math.max(x, 0.0001), y));
    }
    return new THREE.LatheGeometry(pts, 18);
  }),
};

// ---------- géométries fusionnées à couleurs de sommets (cultures, fleurs) ----------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
export function part(geom, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) {
  let g = geom.index ? geom.toNonIndexed() : geom.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  _e.set(rot[0], rot[1], rot[2]); _q.setFromEuler(_e); _v.set(pos[0], pos[1], pos[2]);
  if (typeof scl === 'number') _s.set(scl, scl, scl); else _s.set(scl[0], scl[1], scl[2]);
  _m4.compose(_v, _q, _s); g.applyMatrix4(_m4);
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
function bladeGeom(w, h, lean = 0) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, lean, h, 0], 3));
  g.computeVertexNormals();
  return g;
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Une touffe par culture. Base au sol en y = 0.
export const CROP_HEIGHT = [1.2, 1.1, 0.4, 0.8, 1.6, 2.2];   // l'herbe est deux fois plus haute qu'au début
export function cropGeometry(ring) {
  const r = rng(100 + ring), parts = [];
  const around = (n, rad) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + r() * 0.6; const d = rad * (0.4 + r() * 0.6); return [Math.cos(a) * d, Math.sin(a) * d, a]; });
  if (ring === 0) { // herbe
    for (const [x, z, a] of around(8, 0.45)) parts.push(part(bladeGeom(0.16, 0.9 + r() * 0.5, (r() - 0.5) * 0.5), r() < 0.5 ? '#6fcf4a' : '#4fae36', [x, 0, z], [0, a, 0]));
  } else if (ring === 1) { // blé
    for (const [x, z, a] of around(7, 0.4)) {
      const h = 0.85 + r() * 0.3;
      parts.push(part(bladeGeom(0.06, h, 0), '#d9b84a', [x, 0, z], [0, a, 0]));
      parts.push(part(G.octa(0.07), '#f2c94c', [x, h + 0.05, z], [0, a, 0], [1, 2.4, 1]));
    }
    for (const [x, z, a] of around(4, 0.3)) parts.push(part(bladeGeom(0.12, 0.45, 0.1), '#b8c45a', [x, 0, z], [0, a, 0]));
  } else if (ring === 2) { // trèfle
    for (const [x, z] of around(5, 0.45)) {
      const y = 0.2 + r() * 0.18;
      parts.push(part(bladeGeom(0.04, y, 0), '#3f8f2c', [x, 0, z], [0, r() * 3, 0]));
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + r();
        parts.push(part(G.circle(0.1, 5), k === 1 ? '#3fa84a' : '#4cbb56', [x + Math.cos(a) * 0.08, y, z + Math.sin(a) * 0.08], [-Math.PI / 2, 0, 0]));
      }
    }
  } else if (ring === 3) { // lavande
    for (const [x, z, a] of around(5, 0.35)) parts.push(part(bladeGeom(0.1, 0.4, 0.05), '#6f9a5a', [x, 0, z], [0, a, 0]));
    for (const [x, z] of around(6, 0.4)) {
      const h = 0.5 + r() * 0.25;
      parts.push(part(bladeGeom(0.03, h, 0), '#6f9a5a', [x, 0, z], [0, r() * 3, 0]));
      parts.push(part(G.cyl(0.045, 0.055, 0.3, 4, true), r() < 0.5 ? '#9a7fd8' : '#7f5fc8', [x, h + 0.1, z]));
    }
  } else if (ring === 4) { // herbes hautes
    for (const [x, z, a] of around(9, 0.45)) parts.push(part(bladeGeom(0.14, 1.2 + r() * 0.45, (r() - 0.5) * 0.5), r() < 0.5 ? '#b5d24e' : '#93b83c', [x, 0, z], [0, a, 0]));
  } else { // tournesol
    const h = 1.9 + r() * 0.2;
    parts.push(part(G.cyl(0.045, 0.06, h, 4, true), '#5f9a3a', [0, h / 2, 0]));
    parts.push(part(G.leaf(0.18, 0.45), '#5fae3e', [0, h * 0.45, 0], [0.3, 0, -1.1]));
    parts.push(part(G.leaf(0.18, 0.45), '#5fae3e', [0, h * 0.6, 0], [-0.3, 0, 1.2]));
    parts.push(part(G.circle(0.4, 10), '#5c8a30', [0, h, -0.01], [0.25, Math.PI, 0]));
    parts.push(part(G.star(12, 0.48, 0.3), '#ffc21a', [0, h, 0.01], [-0.25, 0, 0]));
    parts.push(part(G.circle(0.22, 10), '#6b3d17', [0, h + 0.006, 0.04], [-0.25, 0, 0]));
  }
  return mergeGeometries(parts, false);
}

// Une fleur rare, qui dépasse de sa culture.
export function flowerGeometry(key, stem) {
  const f = FLOWERS[key], parts = [];
  const c1 = f.petals, c2 = f.heart;
  const y = stem;
  switch (f.type) {
    case 'daisy':
      parts.push(part(G.star(10, 0.2, 0.08), c1, [0, y, 0], [-1.2, 0, 0]));
      parts.push(part(G.circle(0.07, 8), c2, [0, y + 0.01, 0.02], [-1.2, 0, 0]));
      break;
    case 'puff': parts.push(part(G.ico(0.15, 0), c1, [0, y + 0.08, 0])); break;
    case 'cup':
      parts.push(part(G.cone(0.16, 0.18, 7), c1, [0, y + 0.08, 0], [Math.PI, 0, 0]));
      parts.push(part(G.octa(0.05), c2, [0, y + 0.12, 0]));
      break;
    case 'spiky': parts.push(part(G.star(12, 0.19, 0.06), c1, [0, y, 0], [-1.2, 0, 0])); parts.push(part(G.circle(0.06, 8), c2, [0, y + 0.01, 0.02], [-1.2, 0, 0])); break;
    case 'clover4':
      for (let k = 0; k < 4; k++) parts.push(part(G.heart(0.13), c1, [0, y, 0], [-Math.PI / 2, 0, (k / 4) * Math.PI * 2]));
      break;
    case 'cluster':
      for (let k = 0; k < 6; k++) { const a = k * 1.05; parts.push(part(G.octa(0.06), c1, [Math.cos(a) * 0.09, y + (k % 2) * 0.05, Math.sin(a) * 0.09])); }
      parts.push(part(G.octa(0.04), c2, [0, y + 0.06, 0]));
      break;
    case 'spike': parts.push(part(G.cyl(0.06, 0.07, 0.38, 5, true), c1, [0, y + 0.18, 0])); break;
    case 'orchid':
      for (let k = 0; k < 3; k++) parts.push(part(G.leaf(0.11, 0.24), c1, [0, y, 0], [-1.1, 0, (k / 3) * Math.PI * 2]));
      parts.push(part(G.octa(0.06), c2, [0, y + 0.02, 0.05]));
      break;
    case 'ball': parts.push(part(G.ico(0.18, 1), c1, [0, y + 0.1, 0])); parts.push(part(G.ico(0.1, 0), c2, [0, y + 0.2, 0.05])); break;
    case 'sun':
      parts.push(part(G.star(14, 0.7, 0.45), c1, [0, y + 0.3, 0.02], [-0.2, 0, 0]));
      parts.push(part(G.circle(0.36, 12), c2, [0, y + 0.3, 0.06], [-0.2, 0, 0]));
      parts.push(part(G.circle(0.6, 12), '#5c8a30', [0, y + 0.3, -0.01], [0.2, Math.PI, 0]));
      break;
  }
  // la tête de la fleur, 2,2 fois plus grosse, sur une tige épaisse avec deux feuilles
  const head = mergeGeometries(parts, false);
  head.translate(0, -y, 0); head.scale(FLOWER_SCALE, FLOWER_SCALE, FLOWER_SCALE); head.translate(0, y, 0);
  const stems = [
    part(bladeGeom(0.09, stem, 0), '#3f8f2c', [0, 0, 0]),
    part(bladeGeom(0.09, stem, 0), '#3f8f2c', [0, 0, 0], [0, Math.PI / 2, 0]),
    part(G.leaf(0.12, 0.34), '#4fae36', [0.05, stem * 0.45, 0], [0, 0, -1.0]),
    part(G.leaf(0.12, 0.34), '#4fae36', [-0.05, stem * 0.6, 0], [0, Math.PI, -1.0]),
  ];
  return mergeGeometries([...stems, head], false);
}
export const FLOWER_SCALE = 2.2;

// ---------- textures texte ----------
export function textTexture(lines, opts = {}) {
  const w = opts.w || 512, h = opts.h || 160;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (opts.bg) {
    x.fillStyle = opts.bg; x.strokeStyle = '#3a2816'; x.lineWidth = 10;
    const r = 30; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, r); x.fill(); x.stroke();
  }
  const list = Array.isArray(lines) ? lines : [lines];
  const size = opts.size || 54;
  list.forEach((t, i) => {
    const s = i === 0 ? size : size * 0.78;
    x.font = `800 ${s}px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const y = h / 2 + (i - (list.length - 1) / 2) * size * 1.05;
    x.lineWidth = 10; x.strokeStyle = '#3a2816'; x.lineJoin = 'round';
    if (opts.stroke !== false) x.strokeText(t, w / 2, y);
    x.fillStyle = (opts.colors && opts.colors[i]) || opts.color || '#ffffff';
    x.fillText(t, w / 2, y);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function textSprite(lines, scale = 4, opts = {}) {
  const tex = textTexture(lines, opts);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const w = opts.w || 512, h = opts.h || 160;
  sp.scale.set(scale, scale * h / w, 1);
  return sp;
}
let glowTex, starTex;
export function glowTexture() {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(c);
  }
  return glowTex;
}
export function starTexture() {
  if (!starTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 7 : 30; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    x.fill();
    starTex = new THREE.CanvasTexture(c);
  }
  return starTex;
}

// ---------- personnage ----------
const SKIN = '#ffd2a8';
export function buildPlayer() {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.14, 0.42, 0); legR.position.set(0.14, 0.42, 0);
  for (const leg of [legL, legR]) {
    leg.add(outline(mesh(G.capsule(0.1, 0.18), toon('#3f78d6'), [0, -0.16, 0])));
    leg.add(outline(mesh(G.sphere(0.13, 12, 8), toon('#3fae4a'), [0, -0.34, 0.04], null, [1, 0.75, 1.35])));
    body.add(leg);
  }
  body.add(outline(mesh(G.cyl(0.27, 0.3, 0.42, 14), toon('#3f78d6'), [0, 0.6, 0])));          // salopette
  body.add(outline(mesh(G.cyl(0.25, 0.27, 0.22, 14), toon('#ffffff'), [0, 0.9, 0])));         // t-shirt
  body.add(mesh(G.box(0.3, 0.2, 0.05), toon('#3f78d6'), [0, 0.86, 0.23]));                    // bavette
  for (const x of [-0.12, 0.12]) body.add(mesh(G.box(0.05, 0.26, 0.04), toon('#3f78d6'), [x, 0.92, 0.25], [0.15, 0, 0]));
  for (const x of [-0.12, 0.12]) body.add(mesh(G.sphere(0.03, 8, 6), toon('#ffd23a'), [x, 0.82, 0.27]));
  const armL = new THREE.Group(), armR = new THREE.Group();
  armL.position.set(-0.32, 0.95, 0); armR.position.set(0.32, 0.95, 0);
  for (const [arm, s] of [[armL, -1], [armR, 1]]) {
    arm.add(outline(mesh(G.capsule(0.075, 0.2), toon('#ffffff'), [0.03 * s, -0.15, 0])));
    arm.add(outline(mesh(G.sphere(0.08, 10, 8), toon(SKIN), [0.04 * s, -0.33, 0])));
    body.add(arm);
  }
  const head = new THREE.Group(); head.position.set(0, 1.32, 0); body.add(head);
  head.add(outline(mesh(G.sphere(0.4, 20, 16), toon(SKIN)), 0.025));
  head.add(mesh(G.sphere(0.05, 10, 8), toon('#2a1a10'), [-0.14, 0.02, 0.36], null, [0.8, 1.2, 0.6]));
  head.add(mesh(G.sphere(0.05, 10, 8), toon('#2a1a10'), [0.14, 0.02, 0.36], null, [0.8, 1.2, 0.6]));
  head.add(mesh(G.sphere(0.018, 6, 4), toon('#ffffff'), [-0.125, 0.05, 0.4]));
  head.add(mesh(G.sphere(0.018, 6, 4), toon('#ffffff'), [0.155, 0.05, 0.4]));
  head.add(mesh(G.sphere(0.06, 8, 6), toon('#ff9a8a'), [-0.24, -0.08, 0.3], null, [1, 0.6, 0.4]));
  head.add(mesh(G.sphere(0.06, 8, 6), toon('#ff9a8a'), [0.24, -0.08, 0.3], null, [1, 0.6, 0.4]));
  head.add(mesh(G.torus(0.07, 0.015, 4, 10, Math.PI), toon('#8a3a2a'), [0, -0.1, 0.37], [0, 0, Math.PI]));
  head.add(mesh(G.sphere(0.41, 16, 10, ), toon('#8a5a32'), [0, 0.05, -0.04], null, [1, 0.85, 1]));
  // chapeau de paille
  head.add(outline(mesh(G.cyl(0.72, 0.72, 0.05, 28), toon('#f2cf5a'), [0, 0.26, 0], [-0.08, 0, 0]), 0.02));
  head.add(outline(mesh(G.cyl(0.34, 0.4, 0.28, 20), toon('#f2cf5a'), [0, 0.4, -0.02], [-0.08, 0, 0]), 0.02));
  head.add(mesh(G.cyl(0.405, 0.405, 0.07, 20, true), toon('#e9513f'), [0, 0.32, -0.01], [-0.08, 0, 0]));
  const toolMount = new THREE.Group(); body.add(toolMount);
  const bagMount = new THREE.Group(); bagMount.position.set(0, 0.8, -0.3); body.add(bagMount);
  return { root, body, legL, legR, armL, armR, head, toolMount, bagMount };
}

// Outils : chacun a son modèle et sa façon d'être tenu.
const GREY = '#c9d2d9', WOOD = '#a86a3a', RED = '#e9513f';
export function buildTool(index) {
  const g = new THREE.Group();
  const info = { obj: g, hold: 'two', seated: false, spin: [], swing: 0 };
  switch (index) {
    case 0: { // ciseaux
      g.position.set(0, 0.62, 0.42);
      const a = new THREE.Group(), b = new THREE.Group();
      a.add(outline(mesh(G.box(0.05, 0.02, 0.42), toon(GREY), [0, 0, 0.2]), 0.01));
      b.add(outline(mesh(G.box(0.05, 0.02, 0.42), toon(GREY), [0, 0, 0.2]), 0.01));
      a.add(mesh(G.torus(0.06, 0.02, 6, 12), toon(RED), [-0.04, 0, -0.06], [Math.PI / 2, 0, 0]));
      b.add(mesh(G.torus(0.06, 0.02, 6, 12), toon(RED), [0.04, 0, -0.06], [Math.PI / 2, 0, 0]));
      g.add(a, b); info.blades = [a, b]; info.anim = 'snip';
      break;
    }
    case 1: { // faucille
      g.position.set(0.36, 0.6, 0.3); info.hold = 'right';
      g.add(outline(mesh(G.cyl(0.03, 0.035, 0.3, 8), toon(WOOD), [0, 0, 0], [Math.PI / 2, 0, 0]), 0.01));
      g.add(outline(mesh(G.torus(0.2, 0.025, 4, 14, Math.PI * 1.25), toon(GREY), [0.12, 0, 0.3], [Math.PI / 2, 0, 0.6]), 0.01));
      info.anim = 'small';
      break;
    }
    case 2: { // serpe
      g.position.set(0.36, 0.6, 0.3); info.hold = 'right';
      g.add(outline(mesh(G.cyl(0.035, 0.04, 0.34, 8), toon(WOOD), [0, 0, 0], [Math.PI / 2, 0, 0]), 0.01));
      g.add(outline(mesh(G.box(0.08, 0.025, 0.34), toon(GREY), [0, 0, 0.32]), 0.01));
      g.add(outline(mesh(G.torus(0.08, 0.025, 4, 10, Math.PI), toon(GREY), [0.08, 0, 0.48], [Math.PI / 2, 0, 0]), 0.01));
      info.anim = 'big';
      break;
    }
    case 3: { // faux
      g.position.set(0, 0.62, 0.25);
      const pole = outline(mesh(G.cyl(0.03, 0.035, 1.7, 8), toon(WOOD), [0, -0.1, 0.35], [1.1, 0, 0]), 0.01);
      g.add(pole);
      g.add(outline(mesh(G.box(0.04, 0.12, 0.04), toon(WOOD), [0, 0.05, 0.12]), 0.01));
      g.add(outline(mesh(G.torus(0.6, 0.035, 4, 18, Math.PI * 0.55), toon(GREY), [-0.05, -0.55, 1.0], [Math.PI / 2, 0, 1.9]), 0.012));
      info.anim = 'sweep';
      break;
    }
    case 4: { // tondeuse à main
      g.position.set(0, 0, 0);
      const reel = new THREE.Group(); reel.position.set(0, 0.2, 1.05);
      reel.add(outline(mesh(G.cyl(0.15, 0.15, 0.7, 10), toon('#5fbf4a'), null, [0, 0, Math.PI / 2]), 0.012));
      for (let i = 0; i < 4; i++) reel.add(mesh(G.box(0.72, 0.03, 0.05), toon(GREY), [0, Math.cos(i * 1.57) * 0.13, Math.sin(i * 1.57) * 0.13], [i * 1.57, 0, 0]));
      g.add(reel); info.spin.push({ o: reel, axis: 'x', k: 8 });
      for (const x of [-0.42, 0.42]) g.add(outline(mesh(G.cyl(0.2, 0.2, 0.06, 14), toon('#3a3a3a'), [x, 0.2, 1.05], [0, 0, Math.PI / 2]), 0.01));
      g.add(outline(mesh(G.cyl(0.025, 0.025, 1.0, 6), toon(RED), [0, 0.55, 0.7], [0.95, 0, 0]), 0.008));
      g.add(outline(mesh(G.cyl(0.025, 0.025, 0.5, 6), toon('#333333'), [0, 0.82, 0.38], [0, 0, Math.PI / 2]), 0.008));
      info.anim = 'push';
      break;
    }
    case 5: { // tondeuse à moteur
      const deck = outline(mesh(G.box(0.75, 0.25, 0.8), toon(RED), [0, 0.25, 1.05]), 0.015); g.add(deck);
      g.add(outline(mesh(G.cyl(0.18, 0.2, 0.25, 12), toon('#3a3a3a'), [0, 0.48, 1.05]), 0.012));
      g.add(mesh(G.cyl(0.05, 0.05, 0.1, 8), toon('#ffd23a'), [0.12, 0.62, 1.0]));
      for (const [x, z] of [[-0.4, 0.75], [0.4, 0.75], [-0.4, 1.35], [0.4, 1.35]]) g.add(outline(mesh(G.cyl(0.12, 0.12, 0.08, 12), toon('#2a2a2a'), [x, 0.12, z], [0, 0, Math.PI / 2]), 0.01));
      g.add(outline(mesh(G.cyl(0.025, 0.025, 0.9, 6), toon('#333333'), [0, 0.6, 0.58], [0.95, 0, 0]), 0.008));
      g.add(outline(mesh(G.cyl(0.025, 0.025, 0.5, 6), toon('#333333'), [0, 0.82, 0.38], [0, 0, Math.PI / 2]), 0.008));
      info.puffs = [0, 1, 2].map(() => { const p = mesh(G.sphere(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.7 })); g.add(p); return p; });
      info.anim = 'push';
      break;
    }
    case 6: { // débroussailleuse
      g.position.set(0.2, 0.7, 0);
      const swing = new THREE.Group(); g.add(swing);
      swing.add(outline(mesh(G.cyl(0.03, 0.03, 1.5, 6), toon(GREY), [0, -0.3, 0.62], [1.15, 0, 0]), 0.008));
      swing.add(outline(mesh(G.box(0.22, 0.22, 0.3), toon('#ff8a1c'), [0, 0.02, -0.08]), 0.012));
      const head = new THREE.Group(); head.position.set(0, -0.62, 1.3);
      head.add(outline(mesh(G.cyl(0.22, 0.22, 0.04, 14), toon('#ff8a1c')), 0.01));
      head.add(mesh(G.box(0.5, 0.01, 0.03), toon('#dddddd')));
      swing.add(head);
      info.spin.push({ o: head, axis: 'y', k: 30 });
      info.swingGroup = swing; info.anim = 'brush';
      g.add(mesh(G.box(0.05, 0.6, 0.03), toon('#333333'), [-0.2, 0.1, 0.2], [0, 0, 0.6]));
      break;
    }
    case 7: { // tracteur-tondeuse
      info.seated = true; info.hold = 'wheel';
      g.add(outline(mesh(G.box(1.1, 0.45, 1.8), toon('#e9513f'), [0, 0.55, 0.15]), 0.02));
      g.add(outline(mesh(G.box(1.0, 0.35, 0.8), toon('#e9513f'), [0, 0.85, 0.65]), 0.02));
      g.add(mesh(G.box(0.7, 0.2, 0.05), toon('#333333'), [0, 0.8, 1.06]));
      g.add(outline(mesh(G.box(0.6, 0.12, 0.5), toon('#ffd23a'), [0, 0.84, -0.3]), 0.012));
      g.add(outline(mesh(G.box(0.6, 0.5, 0.12), toon('#ffd23a'), [0, 1.1, -0.55]), 0.012));
      g.add(mesh(G.box(1.3, 0.15, 0.9), toon('#9a9a9a'), [0, 0.18, 0.25]));
      const wheels = [];
      for (const [x, z, r] of [[-0.62, -0.45, 0.38], [0.62, -0.45, 0.38], [-0.55, 0.85, 0.26], [0.55, 0.85, 0.26]]) {
        const w = outline(mesh(G.cyl(r, r, 0.22, 14), toon('#2a2a2a'), [x, r, z], [0, 0, Math.PI / 2]), 0.012);
        g.add(w); wheels.push(w);
      }
      g.add(outline(mesh(G.torus(0.16, 0.025, 6, 16), toon('#333333'), [0, 1.25, 0.25], [-0.9, 0, 0]), 0.008));
      g.add(mesh(G.cyl(0.02, 0.02, 0.35, 6), toon('#333333'), [0, 1.1, 0.35], [-0.5, 0, 0]));
      info.wheels = wheels; info.anim = 'drive';
      break;
    }
  }
  return info;
}

// Sacs, tous sur le dos.
export function buildBag(index, straps = true) {
  const g = new THREE.Group();
  const strap = (y) => { for (const x of [-0.13, 0.13]) g.add(mesh(G.box(0.05, 0.4, 0.03), toon('#6b4426'), [x, y, 0.56], [0.1, 0, 0])); };
  const WICKER = '#d9a95a';
  switch (index) {
    case 0: g.add(outline(mesh(G.box(0.26, 0.24, 0.12), toon('#8a5a32'), [0, 0, 0]), 0.015)); g.add(mesh(G.box(0.27, 0.1, 0.13), toon('#6b4426'), [0, 0.09, 0.005])); break;
    case 1: g.add(outline(mesh(G.box(0.42, 0.34, 0.16), toon('#9a5a2a'), [0, 0, -0.02]), 0.015)); g.add(mesh(G.box(0.43, 0.16, 0.17), toon('#7a4420'), [0, 0.12, -0.015])); g.add(mesh(G.box(0.06, 0.06, 0.02), toon('#ffd23a'), [0, 0.05, -0.11])); break;
    case 2: g.add(outline(mesh(G.cyl(0.24, 0.19, 0.42, 14), toon(WICKER), [0, 0.02, -0.12]), 0.015)); for (const y of [-0.1, 0.05, 0.18]) g.add(mesh(G.torus(0.22 + y * 0.12, 0.015, 4, 16), toon('#b8843a'), [0, y, -0.12], [Math.PI / 2, 0, 0])); break;
    case 3: g.add(outline(mesh(G.sphere(0.34, 14, 10), toon('#e8d9b0'), [0, 0.05, -0.15], null, [1, 1.15, 0.7]), 0.015)); g.add(mesh(G.cyl(0.1, 0.06, 0.12, 8), toon('#e8d9b0'), [0, 0.45, -0.15])); g.add(mesh(G.torus(0.08, 0.02, 4, 10), toon('#8a5a32'), [0, 0.4, -0.15], [Math.PI / 2, 0, 0])); break;
    case 4: g.add(outline(mesh(G.cyl(0.38, 0.22, 1.05, 14), toon(WICKER), [0, 0.35, -0.2]), 0.015)); for (const y of [0, 0.3, 0.6]) g.add(mesh(G.torus(0.27 + y * 0.16, 0.018, 4, 16), toon('#b8843a'), [0, y, -0.2], [Math.PI / 2, 0, 0])); break;
    case 5: g.add(outline(mesh(G.sphere(0.45, 16, 12), toon('#c9a46a'), [0, 0.2, -0.28], null, [1, 1.45, 0.8]), 0.02)); g.add(mesh(G.cyl(0.12, 0.08, 0.15, 8), toon('#c9a46a'), [0, 0.88, -0.28])); g.add(mesh(G.torus(0.1, 0.025, 4, 10), toon('#6b4426'), [0, 0.82, -0.28], [Math.PI / 2, 0, 0])); break;
    case 6: g.add(outline(mesh(G.cyl(0.36, 0.36, 0.95, 16), toon('#a86a3a'), [0, 0.25, -0.3]), 0.02)); for (const y of [-0.12, 0.25, 0.62]) g.add(mesh(G.torus(0.365, 0.025, 4, 18), toon('#6a6a6a'), [0, y, -0.3], [Math.PI / 2, 0, 0])); break;
    case 7: g.add(outline(mesh(G.cyl(0.4, 0.4, 1.6, 16), toon('#b7c6cf'), [0, 0.55, -0.32]), 0.02)); g.add(outline(mesh(G.cone(0.45, 0.4, 16), toon(RED), [0, 1.55, -0.32]), 0.02)); for (const y of [0, 0.5, 1.0]) g.add(mesh(G.torus(0.405, 0.02, 4, 18), toon('#7f8f99'), [0, y, -0.32], [Math.PI / 2, 0, 0])); g.add(mesh(G.box(0.12, 1.4, 0.03), toon('#7f8f99'), [0.3, 0.55, -0.66])); break;
  }
  if (straps) strap(-0.02);
  return g;
}

// ---------- esprits ----------
// Tous les esprits ont le même genre de corps : un bloc arrondi avec une petite mèche sur la tête,
// deux petits bras, deux petits pieds et de grands yeux. La forme (shape) change un peu les proportions.
const BODY = { round: [1, 1, 0.92], drop: [0.95, 1.05, 0.9], cloud: [1.1, 0.94, 0.95], swirl: [1, 1, 0.92], seed: [0.84, 1.08, 0.8] };
const GLOW = [0, 0, 0.04, 0.28, 0.45, 0.4];
// rayon horizontal du corps (avant mise à l'échelle) à la hauteur y
const bodyR = (y) => { const k = Math.min(1, Math.abs(y) / 0.5); return 0.44 * Math.pow(Math.max(0, 1 - Math.pow(k, 3.2)), 1 / 3.2) * (1 - 0.07 * (y / 0.5)); };
// parties qui occupent déjà le haut de la tête (pas de mèche alors)
const TOP_PARTS = new Set(['grassHair', 'earsPointy', 'earsLong', 'earsRound', 'earsSmall', 'horn', 'hatStraw', 'hatHoled', 'wheatTop', 'crownWheat', 'cloverTop', 'hatLeaf',
  'crest', 'antennae', 'antennaeLong', 'lavenderSprig', 'antlers', 'flowerTop', 'hatPetal', 'longStrands', 'tallGrass', 'windSwirl', 'cloverHalo']);

// Matériau du corps : plus clair en haut, plus sombre en bas, un ventre clair devant, et un liseré lumineux sur les bords.
function spiritBodyMat(color, emissive, emissiveIntensity, belly, rim, rimAmt, bellyOn) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradient(), emissive, emissiveIntensity });
  const u = { uBelly: { value: new THREE.Color(belly) }, uRim: { value: new THREE.Color(rim) }, uRimAmt: { value: rimAmt }, uBellyOn: { value: bellyOn ? 1 : 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vLocal;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLocal = position;');
    sh.fragmentShader = 'varying vec3 vLocal;\nuniform vec3 uBelly;\nuniform vec3 uRim;\nuniform float uRimAmt;\nuniform float uBellyOn;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= mix(0.8, 1.1, smoothstep(-0.5, 0.45, vLocal.y));
  float bd = length(vec2(vLocal.x / 0.25, (vLocal.y + 0.21) / 0.23));
  diffuseColor.rgb = mix(diffuseColor.rgb, uBelly, uBellyOn * (1.0 - smoothstep(0.88, 1.0, bd)) * smoothstep(0.12, 0.26, vLocal.z));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float rimF = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
  totalEmissiveRadiance += uRim * pow(rimF, 2.2) * uRimAmt;`);
  };
  m.customProgramCacheKey = () => 'spiritBody';
  return m;
}
const MOUTH = new THREE.CircleGeometry(0.064, 16, Math.PI, Math.PI);
const TONGUE = new THREE.CircleGeometry(0.034, 12, 0, Math.PI);
const BROW = new THREE.TorusGeometry(0.075, 0.014, 4, 10, Math.PI * 0.55);
const lighten = (c, k, to = '#ffffff') => new THREE.Color(c).lerp(new THREE.Color(to), k).getStyle();

export function buildSpirit(def, shiny = false) {
  const root = new THREE.Group();
  const g = new THREE.Group(); root.add(g);
  const anim = [];
  const glowAmt = GLOW[def.r] + (shiny ? 0.25 : 0);
  const bodyColor = shiny ? new THREE.Color(def.color).lerp(new THREE.Color('#fff4c0'), 0.25).getStyle() : def.color;
  const emissive = shiny ? '#ffcc33' : def.color;
  const mat = toon(bodyColor, { emissive, emissiveIntensity: glowAmt + 0.06 });
  const m2 = toon(def.color2, { emissive: def.color2, emissiveIntensity: glowAmt * 0.8 + 0.05 });
  const [sx, sy, sz] = BODY[def.shape] || BODY.round;
  const top = 0.5 * sy - 0.01, eyeY = 0.1 * sy, front = bodyR(eyeY / sy) * sz;
  const surf = (y, a) => { const r = bodyR(y / sy); return [Math.sin(a) * r * sx, y, Math.cos(a) * r * sz]; };  // point sur le corps, a = 0 devant
  const zOn = (x, y) => sz * Math.sqrt(Math.max(0, bodyR(y / sy) ** 2 - (x / sx) ** 2));        // avant du corps en (x, y)
  const flap = (o, axis, amp, speed, phase = 0) => anim.push({ o, type: 'flap', axis, amp, speed, phase, base: o.rotation[axis] });
  const has = (...k) => k.some(p => def.parts.includes(p));
  // corps
  const bodyMat = spiritBodyMat(bodyColor, emissive, glowAmt + 0.06, lighten(bodyColor, 0.5, '#fffbea'),
    lighten(shiny ? '#ffe680' : def.color, 0.55), 0.32 + glowAmt * 0.8 + (shiny ? 0.3 : 0), !has('sunFace'));
  g.add(outline(mesh(G.marsh(), bodyMat, null, null, [sx, sy, sz])));
  if (def.shape === 'cloud') for (const [x, y, r] of [[-0.2, top + 0.02, 0.2], [0.05, top + 0.08, 0.24], [0.27, top, 0.17]]) g.add(outline(mesh(G.sphere(r, 14, 10), mat, [x, y, -0.04])));
  if (def.shape === 'swirl') g.add(mesh(G.torus(0.12, 0.05, 6, 12, Math.PI * 1.5), mat, [0, top + 0.08, 0], [0, 0, 0.5]));
  // mèche sur la tête, en trois flammèches qui ondulent
  if (def.shape !== 'cloud' && def.shape !== 'swirl' && !def.parts.some(p => TOP_PARTS.has(p))) {
    const m2l = toon(lighten(def.color2, 0.35), { emissive: def.color2, emissiveIntensity: glowAmt * 0.8 + 0.12 });
    const wisp = new THREE.Group(); wisp.position.set(0, top - 0.04, -0.02); g.add(wisp);
    wisp.add(outline(mesh(G.drop(), m2, [0, 0.21, 0], [0, 0, 0.22], [0.32, 0.46, 0.32]), 0.02));
    wisp.add(outline(mesh(G.drop(), m2l, [0.13, 0.1, -0.03], [0, 0, -0.65], [0.17, 0.26, 0.17]), 0.015));
    wisp.add(outline(mesh(G.drop(), m2l, [-0.12, 0.08, -0.04], [0, 0, 0.8], [0.14, 0.21, 0.14]), 0.015));
    flap(wisp, 'z', 0.14, 2.6);
  }
  // grands yeux : blanc, iris coloré, pupille, deux reflets ; ils clignent ensemble
  const golden = def.parts.includes('goldenEyes');
  const ez = front;
  const irisC = golden ? '#ffb000' : lighten(def.color2, 0.45, '#24163a');
  const whiteM = toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.2 });
  const irisM = toon(irisC, { emissive: irisC, emissiveIntensity: golden ? 0.6 : 0.15 });
  const shineM = toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 });
  const blink = { period: 3.2 + Math.random() * 2.5, phase: Math.random() * 6 };
  for (const s of [-1, 1]) {
    const ex = 0.165 * s, eye = new THREE.Group();
    eye.position.set(ex, eyeY, zOn(ex, eyeY)); eye.rotation.y = s * 0.2; g.add(eye);
    eye.add(mesh(G.sphere(0.15, 16, 12), whiteM, [0, 0, -0.05], null, [0.82, 1.08, 0.5]));
    eye.add(mesh(G.sphere(0.102, 14, 10), irisM, [0, -0.014, -0.004], null, [0.8, 1.06, 0.46]));
    eye.add(mesh(G.sphere(0.058, 12, 8), toon('#120a06'), [0, -0.016, 0.03], null, [0.8, 1.06, 0.42]));
    eye.add(mesh(G.sphere(0.032, 8, 6), shineM, [0.036 * s, 0.045, 0.05]));
    eye.add(mesh(G.sphere(0.016, 6, 4), shineM, [-0.03 * s, -0.05, 0.045]));
    anim.push({ o: eye, type: 'blink', ...blink });
    // sourcil en petit arc
    if (!has('sunFace')) { const by = eyeY + 0.205; g.add(mesh(BROW, toon('#3a2216'), [ex * 1.04, by, zOn(ex * 1.04, by) + 0.004], [0, s * 0.25, Math.PI * 0.225 - s * 0.12])); }
    // joues roses
    if (!has('cheeks', 'sunFace')) { const cx = 0.29 * sx * s, cy = eyeY - 0.13; g.add(mesh(G.sphere(0.065, 10, 8), toon('#ff8fa3', { transparent: true, opacity: 0.8, emissive: '#ff6f8a', emissiveIntensity: 0.25 }), [cx, cy, zOn(cx, cy) - 0.012], [0, s * 0.6, 0], [1.2, 0.65, 0.35])); }
  }
  // bouche ouverte qui sourit, avec une petite langue
  if (!has('beak', 'beakLong')) {
    const my = eyeY - 0.165, mz = zOn(0, my);
    g.add(mesh(MOUTH, toon('#4a1a14', { side: THREE.DoubleSide }), [0, my, mz + 0.006], null, [1.15, 0.9, 1]));
    g.add(mesh(TONGUE, toon('#ff7a8f', { side: THREE.DoubleSide }), [0, my - 0.056, mz + 0.009]));
  }
  // petits bras qui bougent un peu, et petits pieds à semelle plus foncée
  const footM = toon(lighten(bodyColor, 0.22, '#000000'), { emissive, emissiveIntensity: glowAmt * 0.5 });
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.4 * sx * s, -0.06, 0.04); arm.rotation.z = 0.75 * s; g.add(arm);
    arm.add(outline(mesh(G.capsule(0.065, 0.1), bodyMat, [0.02 * s, -0.11, 0]), 0.02));
    flap(arm, 'z', 0.12 * s, 2.2, s);
    g.add(outline(mesh(G.sphere(0.115, 12, 8), footM, [0.17 * sx * s, -0.5 * sy - 0.01, 0.07], null, [1.05, 0.55, 1.35]), 0.02));
  }

  const P = (geom, m, pos, rot, scl) => { const o = mesh(geom, m, pos, rot, scl); g.add(o); return o; };
  const blade = (w, h, color, pos, rot) => P(bladeGeom(w, h, 0), toon(color, { side: THREE.DoubleSide, emissive: color, emissiveIntensity: glowAmt * 0.6 }), pos, rot);
  const spin = (o, axis, speed) => anim.push({ o, type: 'spin', axis, speed });
  const wingMat = (c, op = 0.6) => new THREE.MeshToonMaterial({ color: c, gradientMap: gradient(), transparent: true, opacity: op, side: THREE.DoubleSide, emissive: new THREE.Color(c), emissiveIntensity: 0.35 });
  const clover = (c, s, pos, rot, n = 3) => { const grp = new THREE.Group(); for (let k = 0; k < n; k++) grp.add(mesh(G.heart(s), toon(c, { side: THREE.DoubleSide, emissive: c, emissiveIntensity: glowAmt }), null, [0, 0, (k / n) * Math.PI * 2])); grp.position.set(...pos); grp.rotation.set(...rot); g.add(grp); return grp; };
  const wingPair = (geomFn, c, op, y, z, spread, speed, size = 1) => {
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(0.2 * s, y, z); g.add(pivot);
      const w = mesh(geomFn(), wingMat(c, op), [0, 0, 0], [0, 0, -s * spread], size);
      pivot.add(w); pivot.rotation.y = s * 0.5;
      flap(pivot, 'y', 0.45 * s, speed, 0);
    }
  };

  for (const p of def.parts) {
    switch (p) {
      case 'grassHair': for (let i = 0; i < 6; i++) blade(0.09, 0.32, def.color2, [(i - 2.5) * 0.06, top - 0.04, (i % 2) * 0.06 - 0.03], [0.2 * (i % 2 ? 1 : -1), i * 0.6, (i - 2.5) * 0.15]); break;
      case 'grassBack': for (let i = 0; i < 8; i++) { const a = -0.9 + i * 0.25; blade(0.1, 0.3, def.color2, [Math.sin(a) * 0.3, 0.3, -0.3], [-0.5, a, 0]); } break;
      case 'earsPointy': for (const s of [-1, 1]) outline(P(G.cone(0.11, 0.34, 8), m2, [0.27 * s, top + 0.04, 0], [0, 0, -0.5 * s]), 0.02); break;
      case 'earsLong': for (const s of [-1, 1]) outline(P(G.capsule(0.08, 0.42), m2, [0.15 * s, top + 0.28, -0.04], [-0.1, 0, -0.18 * s]), 0.02); break;
      case 'earsRound': for (const s of [-1, 1]) outline(P(G.sphere(0.16, 12, 8), m2, [0.3 * s, top - 0.04, -0.05], null, [1, 1, 0.35]), 0.02); break;
      case 'earsSmall': for (const s of [-1, 1]) outline(P(G.cone(0.08, 0.22, 8), m2, [0.25 * s, top + 0.03, 0], [0, 0, -0.5 * s]), 0.02); break;
      case 'dew': for (const [x, y, z] of [[0.3, 0.25, 0.25], [-0.32, 0.1, 0.3], [0.1, 0.42, 0.15], [-0.2, -0.25, 0.35], [0.38, -0.15, 0.2]]) P(G.sphere(0.065, 8, 6), wingMat('#e6fdff', 0.8), [x, y, z]); break;
      case 'wingsClear': wingPair(() => G.leaf(0.18, 0.55), def.color2, 0.55, 0.15, -0.3, 0.9, 7); break;
      case 'horn': outline(P(G.cone(0.08, 0.45, 8), toon('#b8ffd8', { emissive: '#4fffa0', emissiveIntensity: 0.6 }), [0, top + 0.16, 0.16], [0.35, 0, 0]), 0.02); break;
      case 'mane': for (let i = 0; i < 6; i++) blade(0.12, 0.3, def.color2, [0, top - 0.05 - i * 0.05, 0.1 - i * 0.12], [-0.6 - i * 0.2, 0, 0]); break;
      case 'straws': for (let i = 0; i < 8; i++) { const a = i * 0.8; P(G.cyl(0.015, 0.015, 0.36, 4), m2, [Math.cos(a) * 0.38, 0.15 + Math.sin(i * 1.7) * 0.25, Math.sin(a) * 0.35], [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8]); } break;
      case 'tailThin': P(G.torus(0.18, 0.022, 4, 12, Math.PI), m2, [0, -0.1, -0.55], [0, Math.PI / 2, 0]); break;
      case 'hatStraw': P(G.cyl(0.46, 0.46, 0.04, 18), toon('#e8c45a'), [0, top + 0.02, 0]); P(G.cyl(0.2, 0.24, 0.18, 14), toon('#e8c45a'), [0, top + 0.12, 0]); P(G.cyl(0.245, 0.245, 0.05, 14, true), toon('#c0392b'), [0, top + 0.06, 0]); break;
      case 'hatHoled': P(G.cyl(0.48, 0.48, 0.04, 16), toon('#b8963a'), [0, top + 0.02, 0], [0.1, 0, 0.08]); P(G.cyl(0.2, 0.25, 0.2, 12), toon('#b8963a'), [0, top + 0.13, 0], [0.1, 0, 0.08]); P(G.circle(0.05, 8), toon('#3a2816', { side: THREE.DoubleSide }), [0.1, top + 0.15, 0.22], [0.2, 0, 0]); break;
      case 'patches': P(G.box(0.16, 0.16, 0.02), toon('#7a9ad0'), surf(-0.2, -0.5), [0, -0.5, 0.2]); P(G.box(0.13, 0.13, 0.02), toon('#d07a7a'), surf(0.28, 0.65), [0, 0.65, -0.3]); break;
      case 'wheatTop': P(G.cyl(0.015, 0.015, 0.25, 4), toon('#c9a640'), [0, top + 0.1, 0]); P(G.octa(0.07), m2, [0, top + 0.28, 0], null, [1, 2.2, 1]); break;
      case 'tailFan': for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.3; P(G.box(0.07, 0.75, 0.03), i % 2 ? m2 : mat, [Math.sin(a) * 0.3, 0.3, -0.5], [-0.6, 0, -a]); } break;
      case 'tailFanLavender': for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; const o = new THREE.Group(); o.position.set(0, 0, -0.45); o.rotation.set(-0.5, 0, -a); o.add(mesh(G.cyl(0.05, 0.06, 0.8, 5), toon('#9a6fe0', { emissive: '#9a6fe0', emissiveIntensity: glowAmt }), [0, 0.45, 0])); o.add(mesh(G.sphere(0.07, 8, 6), m2, [0, 0.88, 0])); g.add(o); } break;
      case 'crest': for (let i = -1; i <= 1; i++) { P(G.cyl(0.012, 0.012, 0.22, 4), m2, [i * 0.05, top + 0.1, 0.05], [0.2, 0, -i * 0.3]); P(G.sphere(0.04, 6, 4), m2, [i * 0.09, top + 0.21, 0.07]); } break;
      case 'beak': P(G.cone(0.07, 0.17, 8), toon('#ff9a2a'), [0, eyeY - 0.12, ez + 0.06], [Math.PI / 2, 0, 0]); break;
      case 'beakLong': P(G.cone(0.035, 0.45, 6), toon('#3a2816'), [0, eyeY - 0.1, ez + 0.2], [Math.PI / 2, 0, 0]); break;
      case 'maneWheat': for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; P(G.octa(0.08), m2, [Math.cos(a) * 0.52, Math.sin(a) * 0.5, -0.12], [0, 0, a - Math.PI / 2], [1, 2.3, 1]); } break;
      case 'grainLights': { const grp = new THREE.Group(); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; grp.add(mesh(G.sphere(0.04, 6, 4), toon('#fff3a0', { emissive: '#ffe066', emissiveIntensity: 1 }), [Math.cos(a) * 0.75, Math.sin(i * 2) * 0.2, Math.sin(a) * 0.75])); } g.add(grp); spin(grp, 'y', 1.2); break; }
      case 'crownWheat': P(G.torus(0.26, 0.04, 6, 16), toon('#e0a020'), [0, top - 0.02, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; P(G.octa(0.06), m2, [Math.cos(a) * 0.26, top + 0.14, Math.sin(a) * 0.26], null, [1, 2.4, 1]); } break;
      case 'cloverTop': P(G.cyl(0.012, 0.012, 0.18, 4), toon('#3f8f2c'), [0, top + 0.07, 0]); clover(def.color2, 0.12, [0, top + 0.16, 0], [-0.3, 0, 0]); break;
      case 'shellLeaf': P(G.sphere(0.3, 14, 10), m2, [0, 0.12, -0.38], null, [0.7, 1, 1]); P(G.torus(0.18, 0.07, 6, 16), toon('#4f8a2c'), [0, 0.14, -0.38], [0, Math.PI / 2, 0]); break;
      case 'antennae': for (const s of [-1, 1]) { P(G.cyl(0.012, 0.012, 0.3, 4), toon('#3a2816'), [0.1 * s, top + 0.1, 0.1], [0.3, 0, -0.3 * s]); P(G.sphere(0.04, 6, 4), m2, [0.15 * s, top + 0.24, 0.15]); } break;
      case 'antennaeLong': for (const s of [-1, 1]) { P(G.cyl(0.012, 0.012, 0.7, 4), toon('#3a2816'), [0.12 * s, top + 0.25, -0.05], [-0.45, 0, -0.25 * s]); } break;
      case 'hatLeaf': clover(def.color2, 0.2, [0, top + 0.0, 0], [-Math.PI / 2, 0, 0]); break;
      case 'wingsPetal': wingPair(() => G.leaf(0.2, 0.42), def.color2, 0.75, 0.15, -0.3, 1.0, 14); break;
      case 'stripes':
        if (def.shape === 'seed') for (const x of [-0.18, 0, 0.18]) P(G.torus(0.42, 0.018, 4, 20, Math.PI), m2, [x, 0, 0], [0, Math.PI / 2, -Math.PI / 2], [1, 1.3, 0.75]);
        else for (const y of [-0.13, -0.33]) P(G.torus(bodyR(y) * sx + 0.01, 0.035, 4, 24), toon('#3a2816'), [0, y, 0], [Math.PI / 2, 0, 0], [1, sz / sx, 1]);
        break;
      case 'cloverForehead': clover(def.color2, 0.07, [0, eyeY + 0.22, ez - 0.02], [0, 0, 0]); break;
      case 'wingsClover4': for (const s of [-1, 1]) for (const k of [0, 1]) { const pivot = new THREE.Group(); pivot.position.set(0.2 * s, 0.1 - k * 0.2, -0.3); pivot.add(mesh(G.heart(0.28), wingMat(def.color2, 0.8), null, [0, 0, -s * (1.2 + k * 0.7)])); pivot.rotation.y = s * 0.5; g.add(pivot); flap(pivot, 'y', 0.4 * s, 6, k); } break;
      case 'cloverHalo': { const c = clover('#ffd23a', 0.13, [0, top + 0.35, 0], [0, 0, 0], 4); c.children.forEach(ch => { ch.material = toon('#ffe066', { emissive: '#ffc400', emissiveIntensity: 0.9, side: THREE.DoubleSide }); }); spin(c, 'y', 1.5); break; }
      case 'clovers': for (let i = 0; i < 12; i++) { const a = i * 2.4, y = -0.35 + (i / 12) * 0.7; const [x, yy, z] = surf(y, a); clover('#5fd45a', 0.07, [x * 1.03, yy, z * 1.03], [0, a, 0]); } break;
      case 'goldClover': { const c = clover('#ffd23a', 0.1, [0, -0.2, ez + 0.02], [0, 0, 0], 4); c.children.forEach(ch => { ch.material = toon('#ffe066', { emissive: '#ffc400', emissiveIntensity: 0.9, side: THREE.DoubleSide }); }); break; }
      case 'wingsButterfly': for (const s of [-1, 1]) { const pivot = new THREE.Group(); pivot.position.set(0.15 * s, 0.1, -0.35); pivot.add(mesh(G.circle(0.3, 14), wingMat(def.color2, 0.85), [0.3 * s, 0.12, 0])); pivot.add(mesh(G.circle(0.2, 12), wingMat(def.color2, 0.85), [0.22 * s, -0.22, 0])); pivot.rotation.y = s * 0.4; g.add(pivot); flap(pivot, 'y', 0.6 * s, 5); } break;
      case 'basket': P(G.cyl(0.13, 0.1, 0.14, 10), toon('#c99a52'), [0.52, -0.22, 0.12]); P(G.torus(0.1, 0.015, 4, 10, Math.PI), toon('#a87a3a'), [0.52, -0.15, 0.12]); P(G.cyl(0.03, 0.03, 0.12, 4), toon('#9a6fe0'), [0.5, -0.1, 0.12]); break;
      case 'lavenderSprig': P(G.cyl(0.012, 0.012, 0.22, 4), toon('#5f8a4a'), [0, top + 0.08, 0]); P(G.cyl(0.04, 0.05, 0.2, 5), m2, [0, top + 0.28, 0]); break;
      case 'spikes': for (const [row, y] of [[0, 0.44], [1, 0.2], [2, -0.06], [3, -0.3]]) for (let k = 0; k <= 6; k++) { const a = Math.PI / 2 + ((k + (row % 2) * 0.5) / 6.5) * Math.PI; const pt = new THREE.Vector3(...surf(y, a)); const dir = new THREE.Vector3(pt.x, 0.25 + y * 0.6, pt.z).normalize(); const o = mesh(G.cone(0.055, 0.28, 5), m2); o.position.copy(pt).addScaledVector(dir, 0.06); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(o); } break;
      case 'wingsFlower': for (const s of [-1, 1]) { const pivot = new THREE.Group(); pivot.position.set(0.25 * s, 0.1, -0.2); for (let k = 0; k < 7; k++) pivot.add(mesh(G.sphere(0.09, 8, 6), toon('#a35cf0', { emissive: '#a35cf0', emissiveIntensity: glowAmt }), [s * (0.12 + k * 0.1), 0.05 + Math.sin(k * 0.6) * 0.18, -0.05])); pivot.rotation.y = s * 0.3; g.add(pivot); flap(pivot, 'z', 0.35 * s, 3); } break;
      case 'windSwirl': { const t = mesh(G.torus(0.62, 0.035, 6, 28, Math.PI * 1.6), wingMat('#ffffff', 0.7), null, [Math.PI / 2 - 0.3, 0, 0]); g.add(t); spin(t, 'z', 2); break; }
      case 'longStrands': for (let i = 0; i < 9; i++) { const a = -1.3 + i * 0.33; blade(0.1, 0.6, def.color2, [Math.sin(a) * 0.32, top - 0.05, Math.cos(a) * 0.1 - 0.15], [Math.PI - 0.25, a, 0]); } break;
      case 'tailBushy': P(G.sphere(0.25, 12, 10), m2 === m2 ? mat : mat, [0, 0.1, -0.55], [0.6, 0, 0], [0.8, 1.5, 0.8]); P(G.sphere(0.13, 10, 8), toon(def.color2), [0, 0.45, -0.72]); break;
      case 'spots': for (const [a, y] of [[0.9, 0.28], [-1.1, 0.02], [0.6, -0.28], [-0.7, 0.34], [1.3, -0.08]]) P(G.sphere(0.07, 8, 6), m2, surf(y, a), [0, a, 0], [1, 1, 0.4]); break;
      case 'antlers': for (const s of [-1, 1]) { const grp = new THREE.Group(); grp.position.set(0.18 * s, top - 0.04, -0.02); grp.rotation.z = -0.35 * s; const am = toon('#f2dcae'); grp.add(mesh(G.cyl(0.03, 0.04, 0.55, 6), am, [0, 0.27, 0])); grp.add(mesh(G.cyl(0.025, 0.03, 0.3, 6), am, [0.12 * s, 0.42, 0], [0, 0, -0.9 * s])); grp.add(mesh(G.cyl(0.025, 0.03, 0.25, 6), am, [-0.06 * s, 0.6, 0], [0, 0, 0.6 * s])); for (const [x, y] of [[0, 0.56], [0.24 * s, 0.5], [-0.12 * s, 0.7], [0.05 * s, 0.3]]) grp.add(mesh(G.sphere(0.06, 8, 6), toon(def.color2, { emissive: def.color2, emissiveIntensity: 0.5 }), [x, y, 0])); g.add(grp); } break;
      case 'tallGrass': for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, y = -0.2 + (i % 3) * 0.2; const [x, , z] = surf(y, a); const o = blade(0.12, 0.5, i % 2 ? '#a8d84a' : '#7fb83a', [x * 0.97, y, z * 0.97], [0, a + Math.PI / 2, -0.3]); if (z > 0.25) o.visible = false; flap(o, 'z', 0.15, 2, i); } break;
      case 'flowerTop': P(G.cyl(0.012, 0.012, 0.16, 4), toon('#5f9a3a'), [0, top + 0.06, 0]); P(G.star(10, 0.14, 0.08), toon('#ffc21a', { side: THREE.DoubleSide }), [0, top + 0.16, 0.02], [-0.3, 0, 0]); P(G.circle(0.06, 8), toon('#6b3d17'), [0, top + 0.165, 0.035], [-0.3, 0, 0]); break;
      case 'cheeks': for (const s of [-1, 1]) P(G.sphere(0.14, 10, 8), m2, [0.25 * s, -0.12, 0.3]); break;
      case 'hatPetal': for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; P(G.leaf(0.1, 0.25), toon('#ffc21a', { side: THREE.DoubleSide }), [Math.cos(a) * 0.12, top - 0.02, Math.sin(a) * 0.12], [-Math.PI / 2 + 0.35, 0, -a + Math.PI / 2]); } P(G.sphere(0.12, 10, 8), toon('#8a5a22'), [0, top + 0.02, 0], null, [1, 0.5, 1]); break;
      case 'wingsBird': case 'wingsBirdFast': { const fast = p === 'wingsBirdFast'; for (const s of [-1, 1]) { const pivot = new THREE.Group(); pivot.position.set(0.4 * s, 0.05, -0.05); pivot.add(mesh(G.sphere(0.2, 10, 8), fast ? wingMat(def.color2, 0.75) : m2, [0.15 * s, 0, 0], null, [1.2, 0.35, 0.8])); g.add(pivot); flap(pivot, 'z', 0.5 * s, fast ? 30 : 6); } break; }
      case 'raysPetal': { const grp = new THREE.Group(); grp.position.z = -0.12; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; grp.add(mesh(G.leaf(0.12, 0.38), toon('#ffe14a', { side: THREE.DoubleSide, emissive: '#ffb000', emissiveIntensity: 0.6 }), [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0], [0, 0, a - Math.PI / 2])); } g.add(grp); spin(grp, 'z', 0.8); break; }
      case 'sunFace': P(G.sphere(0.38, 20, 14), toon('#6b3d17'), [0, 0.02, ez - 0.13], null, [1, 1, 0.35]); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; P(G.leaf(0.13, 0.42), toon('#ffc21a', { side: THREE.DoubleSide, emissive: '#ffb000', emissiveIntensity: 0.4 }), [Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.15], [0, 0, a - Math.PI / 2]); } break;
      case 'goldenEyes': break;
    }
  }
  // halo
  const strong = def.r >= 3 || shiny;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: shiny ? '#ffe680' : def.color, transparent: true, opacity: strong ? 0.75 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(strong ? 2.3 : 1.6); halo.position.z = -0.2; root.add(halo);
  if (shiny || def.r >= 4) {
    const grp = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: shiny ? '#fff0a0' : '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const a = (i / 4) * Math.PI * 2; sp.position.set(Math.cos(a) * 0.75, Math.sin(i * 1.3) * 0.35, Math.sin(a) * 0.75); sp.scale.setScalar(0.22);
      grp.add(sp);
    }
    root.add(grp); spin(grp, 'y', 1.4);
  }
  root.userData.anim = anim;
  root.userData.body = g;
  return root;
}
export function animateSpirit(root, t, phase = 0) {
  const b = root.userData.body;
  b.position.y = Math.sin(t * 2.2 + phase) * 0.06;
  const sq = Math.cos(t * 2.2 + phase) * 0.022;
  b.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
  for (const a of root.userData.anim) {
    if (a.type === 'flap') a.o.rotation[a.axis] = a.base + Math.sin(t * a.speed + a.phase) * a.amp;
    else if (a.type === 'blink') { const c = (t + a.phase) % a.period; a.o.scale.y = c < 0.14 ? Math.max(0.08, Math.abs(c - 0.07) / 0.07) : 1; }
    else a.o.rotation[a.axis] += a.speed * 0.016;
  }
}

// ---------- œufs ----------
const eggTexCache = new Map();
function eggTexture(colors, seed) {
  if (eggTexCache.has(seed)) return eggTexCache.get(seed);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = colors[0]; x.fillRect(0, 0, 256, 128);
  const r = rng(seed + 7);
  x.fillStyle = colors[1];
  for (let i = 0; i < 18; i++) { x.beginPath(); x.arc(r() * 256, 14 + r() * 100, 6 + r() * 12, 0, Math.PI * 2); x.fill(); }
  x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(0, 64); for (let i = 0; i <= 16; i++) x.lineTo(i * 16, 64 + (i % 2 ? -10 : 10)); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  eggTexCache.set(seed, t); return t;
}
export function buildEgg(egg, index) {
  const m = new THREE.Mesh(G.sphere(0.5, 24, 18), new THREE.MeshToonMaterial({ map: eggTexture(egg.colors, index), gradientMap: gradient() }));
  m.scale.set(0.85, 1.12, 0.85);
  outline(m, 0.03);
  return m;
}

// ---------- vignettes (images des esprits, outils, sacs pour l'interface) ----------
let thumbRenderer, thumbScene, thumbCam;
const thumbCache = new Map();
export function thumbnail(key, build) {
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (!thumbRenderer) {
    thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbRenderer.setSize(128, 128); thumbRenderer.setPixelRatio(1);
    thumbScene = new THREE.Scene();
    thumbScene.add(new THREE.HemisphereLight('#ffffff', '#8a9a6a', 2.2));
    const d = new THREE.DirectionalLight('#ffffff', 2.4); d.position.set(2, 3, 4); thumbScene.add(d);
    thumbCam = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  }
  const obj = build();
  const box = new THREE.Box3();
  obj.updateMatrixWorld(true);
  obj.traverse(o => { if (o.isMesh && o.name !== 'outline') { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); box.union(bb); } });
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const r = Math.max(size.x, size.y, size.z) * 0.62;
  thumbCam.position.set(c.x + r * 1.1, c.y + r * 0.9, c.z + r * 3.4);
  thumbCam.lookAt(c);
  thumbScene.add(obj);
  thumbRenderer.render(thumbScene, thumbCam);
  const url = thumbRenderer.domElement.toDataURL();
  thumbScene.remove(obj);
  thumbCache.set(key, url);
  return url;
}
