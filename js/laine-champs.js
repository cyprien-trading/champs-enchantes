// Monde 2 · Les Collines de laine : les cultures des six champs, allégées pour en planter des milliers.
// Chaque touffe existe en trois versions (près, moyen, loin) ; coupée, elle laisse sa trace, et ses morceaux s'envolent.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, gradient } from './models.js';
import { Q, RAINBOW, rng, knitTex, yarnTex } from './laine.js';
import { buildLaineFlower } from './laine-objets.js';

const uT = { value: 0 };                 // le temps, pour le balancement et les rubans
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// ---------- construction : des morceaux colorés, réunis en une seule géométrie ----------
// pal : 0 = couleur fixe, 1 à 5 = couleur prise dans la palette du champ (décalée pour chaque touffe), 11 à 15 = deuxième palette
function piece(geom, color, { pos = [0, 0, 0], rot = [0, 0, 0], scl = 1, pal = 0 } = {}) {
  const g = geom.clone(), n = g.attributes.position.count;
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.color) { const a = new Float32Array(n * 3); _c.set(color); for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(n).fill(pal), 1));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aPal'].includes(k)) g.deleteAttribute(k);
  if (typeof scl === 'number') _s.setScalar(scl); else _s.set(scl[0], scl[1], scl[2]);
  return g.applyMatrix4(_m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s));
}
const join = (parts) => mergeGeometries(parts, false);
// une tige qui penche : trois côtés de près, un simple brin de loin
function stalk(x, z, lx, h, lz, r, color, lod) {
  if (lod) {
    const g = new THREE.BufferGeometry(), w = r * (lod === 2 ? 2.2 : 1.5);
    g.setAttribute('position', new THREE.Float32BufferAttribute([x - w, 0, z, x + w, 0, z, x + lx, h, z + lz], 3)); return piece(g, color);
  }
  const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0, z), new THREE.Vector3(x + lx * 0.3, h * 0.5, z + lz * 0.3), new THREE.Vector3(x + lx, h, z + lz)]);
  return piece(new THREE.TubeGeometry(c, 3, r, 3), color);
}
// une boule toute bosselée : la réunion de plusieurs boules, en une seule surface
function lump(r, n, spread, rad, w, h) {
  const B = Array.from({ length: n }, () => [new THREE.Vector3((r() - 0.5) * spread[0], (r() - 0.5) * spread[1], (r() - 0.5) * spread[2]), rad[0] + r() * (rad[1] - rad[0])]);
  const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, d = new THREE.Vector3(), N = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize(); let best = 0.06;
    for (const [c, R] of B) { const k = d.dot(c), q = k * k - c.lengthSq() + R * R; if (q > 0) best = Math.max(best, k + Math.sqrt(q)); }
    p.setXYZ(i, d.x * best, d.y * best, d.z * best);
  }
  g.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); _p.fromBufferAttribute(N, i).lerp(d, 0.7).normalize(); N.setXYZ(i, _p.x, _p.y, _p.z); }
  return g;
}
const ring = (r, n, rad, jit = 0.6) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832 + r() * jit, d = rad * (0.45 + r() * 0.55); return [Math.cos(a) * d, Math.sin(a) * d, a]; });
function quad(w, h, y = 0) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, y + h / 2, 0); return g; }
// un brin plat qui s'affine, en plusieurs étages
function strip(w, h, seg, { tip = 1, lean = 0 } = {}) {
  const g = new THREE.PlaneGeometry(w, h, 1, seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + h / 2, t = y / h; p.setXYZ(i, p.getX(i) * (1 - t * (1 - tip)) + lean * t * t, y, 0); }
  return g;
}

// ---------- les six cultures : la disposition d'une touffe, puis son dessin à chaque distance ----------
// lod(0) : tout près ; lod(1) ; lod(2) ; far : un champ entier vu de loin, d'un seul bloc
// parts : où sont les morceaux qui s'envolent à la coupe [x, y, z, numéro de couleur]
const CROPS = [];

// 1. pompons de coton
{
  const r = rng(101), S = [[0, 0], ...ring(r, 4, 0.38)].map(([x, z]) => ({ x, z, h: 0.75 + r() * 0.35, lx: (r() - 0.5) * 0.25, lz: (r() - 0.5) * 0.25, seed: 1 + Math.floor(r() * 1e6) }));
  const pom = (s, w, h) => lump(rng(s.seed), 6, [0.2, 0.14, 0.2], [0.14, 0.2], w, h);
  CROPS.push({
    height: 1.25, color: '#ffffff', sway: 0.075,
    lod(l) {
      const out = [];
      (l === 2 ? S.slice(0, 4) : S).forEach((s, i) => {
        const at = [s.x + s.lx, s.h + 0.1, s.z + s.lz];
        out.push(stalk(s.x, s.z, s.lx, s.h, s.lz, 0.022, '#9bbf6a', l));
        if (!l) out.push(piece(G.cone(0.07, 0.1, 4), '#8fb860', { pos: [at[0], s.h - 0.05, at[2]], rot: [Math.PI, 0, 0] }));
        out.push(piece(pom(s, [8, 5, 4][l], [5, 3, 2][l]), i % 2 ? '#ffffff' : '#f8f3ee', { pos: at, scl: l === 2 ? 1.15 : 1 }));
      });
      return join(out);
    },
    far: () => join(S.slice(1, 4).map((s, i) => piece(pom(s, 3, 2), i % 2 ? '#ffffff' : '#f8f3ee', { pos: [s.x + s.lx, s.h + 0.1, s.z + s.lz], scl: 1.35 }))),
    trace: () => join(S.flatMap(s => [stalk(s.x, s.z, s.lx, s.h * 0.9, s.lz, 0.022, '#9bbf6a', 0), piece(G.octa(0.045), '#8fb860', { pos: [s.x + s.lx * 0.9, s.h * 0.9, s.z + s.lz * 0.9] })])),
    piece: () => piece(pom(S[0], 8, 6), '#ffffff'),
    parts: S.map(s => [s.x + s.lx, s.h + 0.1, s.z + s.lz, 1]),
  });
}
// 2. herbe de feutrine cousue
{
  const r = rng(202), C = ['#5fb04a', '#79c25a', '#4e9a3e', '#8acb64'];
  const S = [[0, 0, 0], ...ring(r, 6, 0.4)].map(([x, z, a]) => ({ x, z, a: a + 1.57, rx: (r() - 0.5) * 0.3, rz: (r() - 0.5) * 0.3, h: 0.8 + r() * 0.45, c: C[Math.floor(r() * 4)], lean: (r() - 0.5) * 0.15 }));
  const stitch = (s, y, o) => [-0.008, 0.008].map(z => piece(quad(0.022, 0.08, y), '#fff4dc', { ...o, pos: [o.pos[0] + Math.sin(s.a) * z, 0, o.pos[2] + Math.cos(s.a) * z] }));
  CROPS.push({
    height: 1.1, color: '#79c25a', sway: 0.05,
    lod(l) {
      const out = [];
      S.forEach((s, i) => {
        if (l === 2 && i > 4) return;
        const o = { pos: [s.x, 0, s.z], rot: [s.rx, s.a, s.rz] };
        out.push(piece(strip(l === 2 ? 0.3 : 0.2, s.h, [4, 2, 1][l], { tip: l === 2 ? 0.1 : 0.3, lean: s.lean }), s.c, o));
        if (l === 0) for (let y = 0.22; y < s.h * 0.76; y += 0.13) out.push(...stitch(s, y, o));
        if (l === 1) out.push(piece(quad(0.016, s.h * 0.6, 0.2), '#d9ebc0', { ...o, pos: [s.x + Math.sin(s.a) * 0.01, 0, s.z + Math.cos(s.a) * 0.01] }));
      });
      return join(out);
    },
    far: () => join(S.slice(1, 5).map(s => piece(strip(0.36, s.h, 1, { tip: 0.1, lean: s.lean }), s.c, { pos: [s.x, 0, s.z], rot: [s.rx, s.a, s.rz] }))),
    trace: () => join(S.flatMap(s => { const o = { pos: [s.x, 0, s.z], rot: [s.rx, s.a, s.rz] }; return [piece(strip(0.2, 0.2, 1, { tip: 0.85 }), s.c, o), ...[-1, 1].map(k => piece(quad(0.018, 0.1, -0.05), '#fff4dc', { pos: [s.x + Math.sin(s.a) * 0.01, 0.13, s.z + Math.cos(s.a) * 0.01], rot: [s.rx, s.a, k * 0.8] }))]; })),
    piece: () => piece(strip(0.2, 0.75, 2, { tip: 0.3 }).translate(0, -0.37, 0), '#6db552'),
    parts: S.map(s => [s.x, 0.6, s.z, 1]),
  });
}
// 3. pelotes de laine sur des tiges
{
  const r = rng(303), S = ring(r, 3, 0.36).map(([x, z], i) => ({ x, z, h: 0.7 + r() * 0.4, rad: 0.17 + r() * 0.05, rot: [r() * 3, r() * 6, r()], pal: i + 1 }));
  const tail = (x, y, z, pal) => piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.06, -0.06, 0.02], [0.04, -0.16, 0.05], [0.09, -0.23, 0.03]].map(a => new THREE.Vector3(...a))), 5, 0.014, 3), '#ffffff', { pos: [x, y, z], pal });
  CROPS.push({
    height: 1.35, color: '#ff9fb6', sway: 0.06, map: () => { const t = yarnTex().clone(); t.repeat.set(1.5, 1.5); t.needsUpdate = true; return t; },
    pal: ['#ff8fb0', '#8fc8ff', '#ffd36b', '#b59bff', '#8fe0a0'],
    lod(l) {
      const out = [];
      for (const s of S) {
        out.push(stalk(s.x, s.z, 0, s.h + 0.05, 0, 0.024, '#7aa95a', l));
        out.push(piece(new THREE.SphereGeometry(s.rad * (l === 2 ? 1.12 : 1), [10, 6, 4][l], [6, 4, 2][l]), '#ffffff', { pos: [s.x, s.h + s.rad * 0.9, s.z], rot: s.rot, pal: s.pal }));
        if (!l) out.push(tail(s.x + s.rad * 0.8, s.h + s.rad * 0.5, s.z, s.pal));
      }
      return join(out);
    },
    far: () => join(S.map(s => piece(new THREE.SphereGeometry(s.rad * 1.3, 3, 2), '#ffffff', { pos: [s.x, s.h + s.rad * 0.9, s.z], pal: s.pal }))),
    trace: () => join(S.flatMap(s => [stalk(s.x, s.z, 0, s.h, 0, 0.024, '#7aa95a', 0), tail(s.x, s.h, s.z, s.pal)])),
    piece: () => piece(new THREE.SphereGeometry(0.19, 11, 8), '#ffffff', { pal: 1 }),
    parts: S.map(s => [s.x, s.h + s.rad * 0.9, s.z, s.pal]),
  });
}
// 4. longues mèches tricotées, à rayures
{
  const r = rng(404), S = [[0, 0], ...ring(r, 3, 0.34)].map(([x, z], i) => ({ x, z, h: 1.1 + r() * 0.5, bend: (r() - 0.5) * 0.3, a: r() * 6, pal: i + 1 }));
  const strand = (h, bend, pal, rad, per, flat) => {   // une tresse à rayures : une couleur par bande de trois mailles
    const n = Math.max(3, Math.round(h / 0.225 / per)), out = [];
    for (let b = 0; b < n; b++) {
      const y0 = (b / n) * h, y1 = ((b + 1) / n) * h, g = flat ? new THREE.PlaneGeometry(0.15, y1 - y0) : new THREE.CylinderGeometry(1, 1, y1 - y0, rad, 1, true), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) + (y0 + y1) / 2, end = y > h - 0.01 ? 0.45 : 1;
        if (!flat) p.setXYZ(i, p.getX(i) * 0.066 * end, y, p.getZ(i) * 0.045 * end); else p.setY(i, y);
        p.setX(i, p.getX(i) + bend * (y / h) ** 2); uv.setXY(i, uv.getX(i) * 2, y / 0.225);
      }
      out.push(piece(g, '#ffffff', { pal: b % 2 ? pal + 10 : pal }));
    }
    return join(out);
  };
  const put = (g, s) => g.applyMatrix4(_m.compose(_p.set(s.x, 0, s.z), _q.setFromEuler(_e.set(0, s.a, 0)), _s.setScalar(1)));
  CROPS.push({
    height: 1.55, color: '#6fa8ec', sway: 0.04, map: () => knitTex('meches', 2, 3, () => '#ffffff'),
    pal: ['#ff7f9e', '#6fa8ec', '#ffc94a', '#8fd98a', '#b48aff', '#ffe0ea', '#e4f0ff', '#fff3c8', '#e8ffe4', '#efe4ff'],
    lod: (l) => join(S.map((s, i) => (l === 2 && i > 2 ? null : put(strand(s.h, s.bend, s.pal, [7, 3][l], [1, 1, 1.6][l], l === 2), s))).filter(Boolean)),
    far: () => join(S.slice(0, 2).map(s => put(strand(s.h, s.bend, s.pal, 3, 2.4, true), s))),
    trace: () => join(S.slice(0, 3).flatMap(s => [0, 1].map(k => piece(new THREE.TorusGeometry(0.1 - k * 0.035, 0.028, 3, 7), '#ffffff', { pos: [s.x, 0.035 + k * 0.04, s.z], rot: [Math.PI / 2 + 0.1, 0, s.a + k], pal: s.pal + (k ? 10 : 0) })))),
    piece: () => strand(1.3, 0, 1, 5, 1, false),
    parts: S.map(s => [s.x, 0, s.z, s.pal]),
  });
}
// 5. barbe à papa
{
  const r = rng(505), S = ring(r, 2, 0.28).map(([x, z], i) => ({ x, z, h: 0.85 + r() * 0.3, rx: (r() - 0.5) * 0.2, rz: (r() - 0.5) * 0.2, pal: i + 1, seed: 1 + Math.floor(r() * 1e6) }));
  const cloud = (s, w, h) => lump(rng(s.seed), 9, [0.34, 0.26, 0.34], [0.13, 0.21], w, h);
  CROPS.push({
    height: 1.45, color: '#ffc4e2', sway: 0.03, glow: 0.2, pal: ['#ffb3d9', '#b3e0ff', '#d9b3ff', '#fff0a8', '#b8f0d0'],
    lod: (l) => join(S.flatMap(s => {
      const o = { rot: [s.rx, 0, s.rz], pos: [s.x, 0, s.z] }, top = new THREE.Vector3(0, s.h + 0.16, 0).applyEuler(new THREE.Euler(s.rx, 0, s.rz));
      return [piece(l ? quad(0.05, s.h) : G.cyl(0.022, 0.026, s.h, 4, true).clone().translate(0, s.h / 2, 0), '#fff6ee', o),
        piece(cloud(s, [12, 7, 5][l], [8, 5, 3][l]), '#ffffff', { pos: [s.x + top.x, top.y, s.z + top.z], pal: s.pal })];
    })),
    far: () => join(S.map(s => piece(cloud(s, 4, 2), '#ffffff', { pos: [s.x, s.h + 0.16, s.z], pal: s.pal, scl: 1.15 }))),
    trace: () => join(S.map(s => piece(G.cyl(0.022, 0.026, s.h, 5).clone().translate(0, s.h / 2, 0), '#fff6ee', { rot: [s.rx, 0, s.rz], pos: [s.x, 0, s.z] }))),
    piece: () => piece(cloud(S[0], 11, 8), '#ffffff', { pal: 1 }),
    parts: S.map(s => [s.x, s.h + 0.16, s.z, s.pal]),
  });
}
// 6. rubans arc-en-ciel
{
  const r = rng(606), S = [[0, 0], ...ring(r, 3, 0.35)].map(([x, z], i) => ({ x, z, h: 1.1 + r() * 0.5, a: r() * 6, c: RAINBOW[i] }));
  const ribbon = (h, w, sx, sy) => {
    const g = new THREE.PlaneGeometry(w, h, sx, sy).translate(0, h / 2, 0), p = g.attributes.position, a = new Float32Array(p.count * 3), C = ['#ff5b5b', '#ffa23a', '#ffe14a', '#5fd35f', '#4aa8ff', '#a46bff'];
    for (let i = 0; i < p.count; i++) { const k = (p.getX(i) / w + 0.5) * 5; _c.set(C[Math.min(5, Math.floor(k + 0.001))]).lerp(new THREE.Color(C[Math.min(5, Math.floor(k + 0.001) + 1)]), k - Math.floor(k + 0.001)); a.set([_c.r, _c.g, _c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  };
  const bow = (s, l) => [-1, 1].map(k => piece(l ? quad(0.1, 0.07) : new THREE.TorusGeometry(0.045, 0.016, 3, 4), s.c, { pos: [s.x + k * 0.045, l ? 0.01 : 0.045, s.z], rot: [0, 0, k * 0.4] }));
  CROPS.push({
    height: 1.5, color: '#ffd36b', wave: 1, glow: 0.12,
    lod: (l) => join(S.flatMap((s, i) => (l === 2 && i > 2 ? [] : [piece(ribbon(s.h, l === 2 ? 0.18 : 0.14, [5, 5, 3][l], [7, 3, 2][l]), '#ffffff', { pos: [s.x, 0, s.z], rot: [0, s.a, 0] }), ...(l === 0 ? bow(s, 0) : [])]))),
    far: () => join(S.slice(1, 3).map(s => piece(ribbon(s.h, 0.24, 3, 1), '#ffffff', { pos: [s.x, 0, s.z], rot: [0, s.a, 0] }))),
    trace: () => join(S.flatMap(s => [...bow(s, 0), piece(G.octa(0.032), '#ffffff', { pos: [s.x, 0.045, s.z] })])),
    piece: () => piece(ribbon(1.2, 0.14, 5, 8), '#ffffff'),
    parts: S.map(s => [s.x, 0.05, s.z, 1]),
  });
}

// ---------- matériau : palette par touffe, balancement, ondulation ----------
function cropMat({ pal = [], map = null, sway = 0, wave = 0, glow = 0 }) {
  const m = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: gradient(), side: THREE.DoubleSide, map: map && map() });
  const u = { uT, uPal: { value: Array.from({ length: 10 }, (_, i) => new THREE.Color(pal[i % (pal.length || 1)] || '#ffffff')) }, uSway: { value: sway }, uWave: { value: wave }, uGlow: { value: glow } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute float aPal;\nuniform float uT;\nuniform vec3 uPal[10];\nuniform float uSway;\nuniform float uWave;\nvarying float vM;\n' + sh.vertexShader
      .replace('#include <color_vertex>', `vColor = color; vM = step(0.5, aPal);
#ifdef USE_INSTANCING_COLOR
  if (aPal > 0.5) { float k = mod(aPal - 1.0 + floor(instanceColor.x * 4.99), 5.0) + (aPal > 9.5 ? 5.0 : 0.0); vColor *= uPal[int(k + 0.5)]; }
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float ph = 0.0;
#ifdef USE_INSTANCING
  ph = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 1.3;
#endif
  float h2 = position.y * abs(position.y);
  transformed.x += sin(uT * 1.3 + ph) * uSway * h2; transformed.z += cos(uT * 1.05 + ph) * uSway * 0.6 * h2;
  if (uWave > 0.0) {
    float kk = position.y / 1.35, k2 = kk * kk, w = sin(position.y * 3.5 - uT * 3.0 + ph);
    transformed.x += w * 0.13 * k2; transformed.z += cos(position.y * 2.6 - uT * 2.2 + ph) * 0.15 * k2;
  }`);
    sh.fragmentShader = 'uniform float uGlow;\nvarying float vM;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n  diffuseColor.rgb *= mix(vec3(1.0), texture2D(map, vMapUv).rgb, vM);\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * uGlow;');
  };
  m.customProgramCacheKey = () => 'laine';
  return m;
}
const mats = [];
const matOf = (i) => (mats[i] ||= cropMat(CROPS[i]));

// ---------- fleurs rares : la même fleur que dans la boutique d'images, réduite à une géométrie colorée ----------
const avg = new Map();
function texColor(map, u, v) {   // la couleur moyenne du tissu à cet endroit
  let d = avg.get(map.image);
  if (!d) { const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(map.image, 0, 0, 24, 24); d = x.getImageData(0, 0, 24, 24).data; avg.set(map.image, d); }
  const f = (a) => Math.min(23, Math.floor((a - Math.floor(a)) * 24)), k = (f(u * map.repeat.x) + (23 - f(v * map.repeat.y)) * 24) * 4;
  return _c.setRGB(d[k] / 255, d[k + 1] / 255, d[k + 2] / 255, THREE.SRGBColorSpace);
}
// la même pièce avec moins de facettes
function lighter(g) {
  const k = g.parameters, few = (n, max) => Math.min(n, max);
  if (g.type === 'SphereGeometry') return new THREE.SphereGeometry(k.radius, few(k.widthSegments, k.radius < 0.05 ? 4 : 8), few(k.heightSegments, k.radius < 0.05 ? 2 : 5));
  if (g.type === 'TorusGeometry') return new THREE.TorusGeometry(k.radius, k.tube, 3, few(k.tubularSegments, 8));
  if (g.type === 'CylinderGeometry') return new THREE.CylinderGeometry(k.radiusTop, k.radiusBottom, k.height, few(k.radialSegments, 9), 1, k.openEnded);
  if (g.type === 'LatheGeometry') return new THREE.LatheGeometry(k.points, few(k.segments, 8));
  return g.clone();
}
function bake(obj) {
  obj.updateMatrixWorld(true); const parts = [], base = new THREE.Color();
  obj.traverse(o => {
    if (!o.isMesh || o.name === 'outline') return;
    const g = lighter(o.geometry), n = g.attributes.position.count, uv = g.attributes.uv, map = o.material.map, a = new Float32Array(n * 3); base.copy(o.material.color);
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    for (let i = 0; i < n; i++) { if (map && uv) texColor(map, uv.getX(i), uv.getY(i)).multiply(base); else _c.copy(base); a.set([_c.r, _c.g, _c.b], i * 3); }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g.applyMatrix4(o.matrixWorld));
  });
  return mergeGeometries(parts, false);
}
function flower(n, stem) {
  Q.low = true;
  try { const f = buildLaineFlower(n, stem / 1.35); f.scale.setScalar(1.35); return bake(f); } finally { Q.low = false; }
}

// ---------- les morceaux qui s'envolent quand on coupe ----------
const POOL = 110;
class Pieces {
  constructor(scene, particles) {
    this.scene = scene; this.fx = particles; this.pools = [];
    this.thread = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 3, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff' }), POOL);   // le fil des pelotes
    this.thread.frustumCulled = false; this.thread.visible = false; scene.add(this.thread);
    for (let i = 0; i < POOL; i++) { this.thread.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.thread.setColorAt(i, _c.set('#ffffff')); }
  }
  pool(ring) {
    if (this.pools[ring]) return this.pools[ring];
    const im = new THREE.InstancedMesh(CROPS[ring].piece(), matOf(ring), POOL); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3);
    for (let i = 0; i < POOL; i++) im.setMatrixAt(i, _m.makeScale(0, 0, 0));
    this.scene.add(im); return (this.pools[ring] = { im, ring, list: Array(POOL).fill(null), cur: 0, live: 0 });
  }
  // une touffe vient d'être coupée
  spawn(ring, x, z, rot, s, seed) {
    const P = this.pool(ring), c = Math.cos(rot), n = Math.sin(rot), R = Math.random, e = (y, col, k, sp, up, g, life) => this.fx.emit(x, y, z, col, k, sp, up, g, life);
    for (const [px, py, pz, pal] of CROPS[ring].parts) {
      const i = P.cur; P.cur = (P.cur + 1) % POOL; if (!P.list[i]) P.live++;
      const ox = (px * c + pz * n) * s, oz = (-px * n + pz * c) * s, a = Math.atan2(oz, ox) + (R() - 0.5) * 1.2, sp = [0.3, 0.6, 0, 0, 0, 0.6][ring] * (0.6 + R());
      const col = (Math.floor(seed * 4.99) + pal - 1) % 5;
      P.list[i] = { x: x + ox, y: py * s, z: z + oz, y0: py * s, x0: x + ox, z0: z + oz, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: [0.6, 0.5 + R() * 0.8, 0, 0, 0, 0][ring], a, far: 1.2 + R() * 0.6,
        rx: R() * 0.4, ry: ring === 5 ? R() * 6 : rot, rz: 0, w: [(R() - 0.5) * 5, (R() - 0.5) * 5, (R() - 0.5) * 5], s, age: 0, life: [0.3, 1.1, 1.7, 0.75, 0.9, 1.7][ring] * (0.85 + R() * 0.3), col };
      P.im.instanceColor.setXYZ(i, (col + 0.5) / 5, 0, 0);
      if (ring === 2) { this.thread.setColorAt(i, _c.set(CROPS[2].pal[col])); this.thread.instanceColor.needsUpdate = true; }
    }
    P.im.instanceColor.needsUpdate = true;
    const C = CROPS[ring].pal || ['#ffffff'];
    if (ring === 0) { e(1.0 * s, '#ffffff', 9, 0.9, 1.6, 1.0, 1.7); }
    else if (ring === 1) e(0.4, '#79c25a', 5, 1.2, 2, 6, 0.6);
    else if (ring === 3) { for (let k = 0; k < 3; k++) e(0.3 + k * 0.45, C[Math.floor(R() * 5)], 3, 0.7, 1.4, 4, 0.9); }
    else if (ring === 4) e(1.0 * s, ['#ffffff', '#ffd6ec', '#d6f0ff', '#fff3b0'][Math.floor(R() * 4)], 10, 0.6, 1.0, 1.8, 1.4);
    else if (ring === 5) e(0.5, RAINBOW[Math.floor(R() * 6)], 4, 0.9, 2.2, 3, 0.8);
    else e(0.9 * s, C[Math.floor(R() * 5)], 3, 0.9, 1.6, 5, 0.6);
  }
  update(dt) {
    let th = false;
    for (const P of this.pools) {
      if (!P) continue;
      P.im.visible = P.live > 0; if (!P.live) continue;
      for (let i = 0; i < POOL; i++) {
        const o = P.list[i]; if (!o) continue;
        o.age += dt; const k = Math.min(1, o.age / o.life); let sx = o.s, sy = o.s, sz = o.s;
        switch (P.ring) {
          case 0: { o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const b = k < 0.45 ? 1 + k * 0.9 : 1.4 * (1 - (k - 0.45) / 0.55); sx = sy = sz = o.s * Math.max(0, b); break; }
          case 1: o.vy -= 6 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
            if (o.y < 0.05) { o.y = 0.05; o.vy = 0; o.vx *= 0.8; o.vz *= 0.8; o.w[1] *= 0.8; o.rx += (1.57 - o.rx) * Math.min(1, dt * 10); } else { o.rx += o.w[0] * dt; o.rz += o.w[2] * dt; }
            o.ry += o.w[1] * dt; if (k > 0.7) sx = sy = sz = o.s * (1 - k) / 0.3; break;
          case 2: {   // la pelote tombe, roule, et se déroule en laissant son fil
            const rad = 0.19 * o.s; let d = 0;
            if (k < 0.15) o.y = o.y0 + (rad - o.y0) * (k / 0.15) ** 2;
            else { const f = (k - 0.15) / 0.85; d = o.far * (1 - (1 - f) ** 2); const b = 1 - 0.75 * f; o.y = rad * b; sx = sy = sz = o.s * b * (k > 0.92 ? (1 - k) / 0.08 : 1); }
            o.x = o.x0 + Math.cos(o.a) * d; o.z = o.z0 + Math.sin(o.a) * d; o.ry = -o.a; o.rz = -d / rad;
            const t = k > 0.75 ? (1 - k) / 0.25 : 1; th = true;
            _q.setFromEuler(_e.set(0, -o.a, Math.PI / 2, 'YXZ')); this.thread.setMatrixAt(i, _m.compose(_p.set((o.x + o.x0) / 2, 0.025, (o.z + o.z0) / 2), _q, _s.set(t, k >= 1 ? 0 : Math.max(0.001, d), t)));
            break;
          }
          case 3: sy = o.s * (1 - k) * (o.s ? 1 : 1); o.rz = Math.sin(k * 40) * 0.07; break;
          case 4: sx = sz = o.s * (1 - 0.4 * k) * (k > 0.85 ? (1 - k) / 0.15 : 1); sy = o.s * (1 - 0.9 * k); o.y = o.y0 - 0.18 * k; break;
          case 5: o.x = o.x0 + o.vx * k * 1.6; o.z = o.z0 + o.vz * k * 1.6; o.y = o.y0 + 0.2 + 2.3 * k; o.ry += 7 * dt; o.rz = Math.sin(k * 9) * 0.4; if (k > 0.6) sx = sy = sz = o.s * (1 - k) / 0.4; break;
        }
        if (k >= 1) { P.list[i] = null; P.live--; P.im.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
        P.im.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.rx, o.ry, o.rz, 'YXZ')), _s.set(sx, sy, sz)));
      }
      P.im.instanceMatrix.needsUpdate = true;
    }
    _e.order = 'XYZ';
    this.thread.visible = !!(this.pools[2] && this.pools[2].live); if (th) this.thread.instanceMatrix.needsUpdate = true;
  }
}

// ce que plants.js demande pour planter un monde
export const LAINE = {
  tile: 15, dist: [5, 27], farDist: 48, heights: CROPS.map(c => c.height), colors: CROPS.map(c => c.color), stem: 0.5, traceFar: 60, seeds: true,
  mat: matOf, lods: (i) => [0, 1, 2].map(l => CROPS[i].lod(l)), trace: (i) => CROPS[i].trace(), far: (i) => CROPS[i].far(), flower: (f, stem) => flower(f.n, stem),
  effects: (scene, particles) => new Pieces(scene, particles), time: (t) => { uT.value = t; },
};
