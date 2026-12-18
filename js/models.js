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

// ---------- fusion ----------
// Réunit tous les morceaux fixes d'un objet en quelques maillages (un par matière) : le téléphone dessine bien plus vite.
// keep : les morceaux animés, laissés à part (comme les panneaux, les objets répétés et tout ce qui est transparent) ; raw : ceux dont la matière change.
const fusedMats = new Map(), NONE = new Set();
const plain = (m) => (m.isMeshToonMaterial || m.isMeshBasicMaterial) && !m.transparent && !m.alphaTest && !m.emissiveMap && !m.alphaMap && !Object.hasOwn(m, 'onBeforeCompile');
export function compact(root, keep = NONE, raw = NONE) {
  if (Array.isArray(keep)) keep = new Set(keep);
  const N = new THREE.Vector3(), C = new THREE.Color(), sets = new Map();
  // renvoie vrai si l'objet (ou un de ses enfants) doit rester
  const walk = (o, M) => {   // M : la place de l'objet par rapport à root
    if (o !== root) { if (keep.has(o) || !o.visible) return true; o.updateMatrix(); M = M.clone().multiply(o.matrix); }
    let stay = false;
    const m = o.material, line = o.name === 'outline' && m && m.uniforms && m.uniforms.uT;
    if (raw.has(o) || o.isSprite || o.isInstancedMesh || o.isPoints || o.isLine || (o.isMesh && !line && (Array.isArray(m) || !plain(m) || o.renderOrder))) stay = true;
    else if (o.isMesh && o.visible) {
      const map = !line && m.map, src = o.geometry.attributes, k = src.position.count;
      const key = line ? 'outline' : [m.type, map ? map.source.uuid : '', m.gradientMap ? m.gradientMap.uuid : '', m.side, m.fog, m.depthWrite, m.depthTest, m.blending, !!m.flatShading, m.emissive ? m.emissive.getHex() + '*' + m.emissiveIntensity : ''].join('|');
      const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(k * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(k * 3), 3), col = new Float32Array(k * 3), uv = new Float32Array(k * 2), t = line ? m.uniforms.uT.value : 0;
      for (let i = 0; i < k; i++) {
        if (src.normal) N.fromBufferAttribute(src.normal, i); else N.set(0, 1, 0);
        nor.setXYZ(i, N.x, N.y, N.z); pos.setXYZ(i, src.position.getX(i) + N.x * t, src.position.getY(i) + N.y * t, src.position.getZ(i) + N.z * t);
        if (line) continue;
        C.copy(m.color); if (m.vertexColors && src.color) { C.r *= src.color.getX(i); C.g *= src.color.getY(i); C.b *= src.color.getZ(i); }
        col.set([C.r, C.g, C.b], i * 3);
        if (map && src.uv) uv.set([src.uv.getX(i) * map.repeat.x + map.offset.x, src.uv.getY(i) * map.repeat.y + map.offset.y], i * 2);
      }
      g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const ix = o.geometry.index ? Array.from(o.geometry.index.array) : Array.from({ length: k }, (_, i) => i);
      if (M.determinant() < 0) for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; }
      g.setIndex(ix); g.applyMatrix4(M);
      if (!sets.has(key)) sets.set(key, { m, line, list: [] }); sets.get(key).list.push(g);
      o.layers.mask = 0;   // s'il reste (pour ses enfants animés), il n'est plus dessiné lui-même
    }
    for (const c of [...o.children]) if (walk(c, M)) stay = true; else o.remove(c);
    return stay;
  };
  walk(root, new THREE.Matrix4());
  for (const [key, { m, line, list }] of sets) {
    let mat = line ? outlineMat(0) : fusedMats.get(key);
    if (!mat) { mat = m.clone(); mat.color.set('#ffffff'); mat.vertexColors = true; if (m.flatShading) mat.flatShading = true; if (m.map) { mat.map = m.map.clone(); mat.map.repeat.set(1, 1); mat.map.offset.set(0, 0); mat.map.needsUpdate = true; } fusedMats.set(key, mat); }
    const f = new THREE.Mesh(mergeGeometries(list, false), mat); f.userData.fused = true; root.add(f);
  }
  return root;
}
// La même chose pour un objet animé : on fait tourner son animation pour repérer ce qui bouge, et chaque partie mobile est réunie de son côté.
export function fuse(root, animate, known = []) {
  const all = [], moving = new Set(known), raw = new Set();
  const look = (o) => { const m = o.material, p = o.geometry && o.geometry.attributes.position; return [o.visible, m, m && m.color ? m.color.getHex() : 0, m ? m.emissiveIntensity : 0, m ? m.opacity : 0, p ? p.version : 0]; };
  root.traverse(o => { if (o !== root) { o.updateMatrix(); all.push({ o, e: o.matrix.elements.slice(), l: look(o) }); } });
  for (let k = 0; k < 130; k++) {
    animate(k * 0.053);
    for (const { o, e, l } of all) {
      if (!moving.has(o)) { o.updateMatrix(); if (o.visible !== l[0] || o.matrix.elements.some((n, i) => Math.abs(n - e[i]) > 1e-5)) moving.add(o); }
      if (o.material && !raw.has(o) && look(o).some((x, i) => i && x !== l[i])) raw.add(o);
    }
  }
  for (const o of moving) compact(o, moving, raw);
  return compact(root, moving, raw);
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
      const pole = outline(mesh(G.cyl(0.03, 0.035, 1.7, 8), toon(WOOD), [0, -0.1, 0.35], [-1.1, 0, 0]), 0.01);
      g.add(pole);
      g.add(outline(mesh(G.box(0.04, 0.12, 0.04), toon(WOOD), [0, 0.05, 0.12]), 0.01));
      g.add(outline(mesh(G.torus(0.6, 0.035, 4, 18, Math.PI * 0.55), toon(GREY), [-0.206, -0.5, 0.544], [Math.PI / 2, 0, 1.22]), 0.012));   // la lame part du bout du manche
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
      g.add(outline(mesh(G.cyl(0.025, 0.025, 0.92, 6), toon(RED), [0, 0.51, 0.715], [-0.824, 0, 0]), 0.008));
      g.add(outline(mesh(G.cyl(0.025, 0.025, 0.5, 6), toon('#333333'), [0, 0.82, 0.38], [0, 0, Math.PI / 2]), 0.008));
      info.anim = 'push';
      break;
    }
    case 5: { // tondeuse à moteur
      const deck = outline(mesh(G.box(0.75, 0.25, 0.8), toon(RED), [0, 0.25, 1.05]), 0.015); g.add(deck);
      g.add(outline(mesh(G.cyl(0.18, 0.2, 0.25, 12), toon('#3a3a3a'), [0, 0.48, 1.05]), 0.012));
      g.add(mesh(G.cyl(0.05, 0.05, 0.1, 8), toon('#ffd23a'), [0.12, 0.62, 1.0]));
      for (const [x, z] of [[-0.4, 0.75], [0.4, 0.75], [-0.4, 1.35], [0.4, 1.35]]) g.add(outline(mesh(G.cyl(0.12, 0.12, 0.08, 12), toon('#2a2a2a'), [x, 0.12, z], [0, 0, Math.PI / 2]), 0.01));
      g.add(outline(mesh(G.cyl(0.025, 0.025, 0.57, 6), toon('#333333'), [0, 0.595, 0.53], [-0.588, 0, 0]), 0.008));
      g.add(outline(mesh(G.cyl(0.025, 0.025, 0.5, 6), toon('#333333'), [0, 0.82, 0.38], [0, 0, Math.PI / 2]), 0.008));
      info.puffs = [0, 1, 2].map(() => { const p = mesh(G.sphere(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.7 })); g.add(p); return p; });
      info.anim = 'push';
      break;
    }
    case 6: { // débroussailleuse
      g.position.set(0.2, 0.7, 0);
      const swing = new THREE.Group(); g.add(swing);
      swing.add(outline(mesh(G.cyl(0.03, 0.03, 1.5, 6), toon(GREY), [0, -0.3, 0.62], [-1.15, 0, 0]), 0.008));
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
// Les esprits sont dessinés dans forms.js (formes) et styles.js (styles) ; ici, leur matériau et leur animation.
// Matériau du corps : plus clair en haut, plus sombre en bas, un ventre clair devant, et un liseré lumineux sur les bords.
export function spiritBodyMat(color, emissive, emissiveIntensity, belly, rim, rimAmt, bellyOn) {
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
export function animateSpirit(root, t, phase = 0) {
  const b = root.userData.body;
  b.position.y = Math.sin(t * 2.2 + phase) * 0.06;
  const sq = Math.cos(t * 2.2 + phase) * 0.022;
  b.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
  for (const a of root.userData.anim) {
    if (a.type === 'flap') a.o.rotation[a.axis] = a.base + Math.sin(t * a.speed + a.phase) * a.amp;
    else if (a.type === 'blink') { const c = (t + a.phase) % a.period; a.o.scale.y = c < 0.14 ? Math.max(0.08, Math.abs(c - 0.07) / 0.07) : 1; }
    else if (a.type === 'fn') a.fn(t);
    else a.o.rotation[a.axis] += a.speed * 0.016;
  }
}

// ---------- vignettes (images des esprits, outils, sacs pour l'interface) ----------
let thumbRenderer, thumbScene, thumbCam;
const thumbCache = new Map();
// tight : l'objet est cadré au plus juste (les outils, longs et fins)
export function thumbnail(key, build, tight = false) {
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
  const box = new THREE.Box3(), corners = [];
  obj.updateMatrixWorld(true);
  const skip = (o) => { for (let p = o; p; p = p.parent) if (p.userData.noFrame) return true; return false; };
  obj.traverse(o => { if (o.isMesh && o.name !== 'outline' && !skip(o)) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone(); if (tight) for (let i = 0; i < 8; i++) corners.push(new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld)); box.union(bb.applyMatrix4(o.matrixWorld)); } });
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const r = Math.max(size.x, size.y, size.z) * 0.62;
  thumbCam.position.set(c.x + r * 1.1, c.y + r * 0.9, c.z + r * 3.4);
  thumbCam.lookAt(c);
  thumbCam.clearViewOffset();
  if (tight) {
    thumbCam.updateMatrixWorld(); const b = new THREE.Box2(); for (const p of corners) { p.project(thumbCam); b.expandByPoint(p); }
    const m = b.getCenter(new THREE.Vector2()), s = b.getSize(new THREE.Vector2()), k = Math.max(s.x, s.y) / 2 * 1.06;
    thumbCam.setViewOffset(128, 128, 64 * (1 + m.x - k), 64 * (1 - m.y - k), 128 * k, 128 * k);
  }
  thumbScene.add(obj);
  thumbRenderer.render(thumbScene, thumbCam);
  const url = thumbRenderer.domElement.toDataURL();
  thumbScene.remove(obj);
  thumbCache.set(key, url);
  return url;
}
