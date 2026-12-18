// Monde 2 · Les Collines de laine : le décor (moulin, place, échoppes, marchands, haies, murs, portes, arbres, collines, ciel, portail).
// Même disposition que la Prairie (world.js), mais tout est en laine, en feutre et en tissu cousu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, toon, mesh, outline, compact, fuse, gradient, textSprite } from './models.js';

const DS = THREE.DoubleSide;
const cache = new Map();
export const Q = { low: false };   // low : pièces allégées, pendant la construction de ce qu'on plante par centaines
const once = (k, f) => { let v = cache.get(k); if (v === undefined) { v = f(); cache.set(k, v); } return v; };
export function rng(seed) { let s = (seed * 9301 + 49297) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const shade = (c, k) => { const x = new THREE.Color(c); if (k > 1) x.lerp(new THREE.Color('#ffffff'), k - 1); else x.multiplyScalar(k); return '#' + x.getHexString(); };
export const COL = { coral: '#ff7d8c', mint: '#8fdcc0', sky: '#8fc8ff', butter: '#ffd97a', lilac: '#c0a4ff', cream: '#fff4e2', wood: '#dba970', dark: '#a86a3a', leaf: '#8fcf7a' };
export const fitSize = (lines, max) => Math.min(max, Math.floor(760 / Math.max(...[].concat(lines).map((t, i) => t.length * (i ? 0.78 : 1)))));
export const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffe066', '#6fd47a', '#5fb0ff', '#a984ff'];

// ---------- tissus (textures dessinées) ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// du tricot : chaque maille est un V ; color(colonne, rangée) donne sa couleur (rangée 0 en bas)
export const knitTex = (key, cols, rows, color, px = 28) => once('knit' + key, () => canvasTex(cols * px, rows * px, (x, W, H) => {
  x.fillStyle = shade(color(0, 0), 0.62); x.fillRect(0, 0, W, H);
  for (let r = rows; r >= -1; r--) for (let c = 0; c < cols; c++) {
    const col = color(c, ((r % rows) + rows) % rows), cx = c * px, cy = H - (r + 1) * px;
    for (const s of [-1, 1]) {
      const ex = cx + px * (0.5 + 0.235 * s), ey = cy + px * 0.5;
      const g = x.createLinearGradient(ex - px * 0.2, ey, ex + px * 0.2, ey);
      g.addColorStop(0, shade(col, 1.18)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, 0.8));
      x.fillStyle = g; x.beginPath(); x.ellipse(ex, ey, px * 0.205, px * 0.66, s * 0.5, 0, 6.3); x.fill();
    }
  }
}));
const fabricTile = (x, X, Y, S, base, kind, r) => {
  x.save(); x.beginPath(); x.rect(X, Y, S, S); x.clip();
  x.fillStyle = base; x.fillRect(X, Y, S, S);
  const lt = shade(base, 1.45), dk = shade(base, 0.86);
  if (kind === 1) { x.fillStyle = lt; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(X + (i + (j % 2 ? 0.75 : 0.25)) * S / 4, Y + (j + 0.5) * S / 4, S * 0.045, 0, 7); x.fill(); } }
  if (kind === 2) { x.fillStyle = lt; for (let i = 0; i < 4; i++) x.fillRect(X + i * S / 4, Y, S / 8, S); }
  if (kind === 3) { x.globalAlpha = 0.5; x.fillStyle = lt; for (let i = 0; i < 3; i++) { x.fillRect(X + i * S / 3, Y, S / 6, S); x.fillRect(X, Y + i * S / 3, S, S / 6); } x.globalAlpha = 1; }
  if (kind === 4) {
    x.fillStyle = lt; const k = S * 0.0125, cx = X + S / 2, cy = Y + S * 0.4;
    x.beginPath(); x.moveTo(cx, cy + 26 * k); x.bezierCurveTo(cx - 34 * k, cy + 2 * k, cx - 18 * k, cy - 20 * k, cx, cy - 4 * k); x.bezierCurveTo(cx + 18 * k, cy - 20 * k, cx + 34 * k, cy + 2 * k, cx, cy + 26 * k); x.fill();
  }
  if (kind === 5) { x.fillStyle = lt; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; x.beginPath(); x.ellipse(X + S / 2 + Math.cos(a) * S * 0.16, Y + S / 2 + Math.sin(a) * S * 0.16, S * 0.12, S * 0.09, a, 0, 7); x.fill(); } x.fillStyle = dk; x.beginPath(); x.arc(X + S / 2, Y + S / 2, S * 0.07, 0, 7); x.fill(); }
  for (let i = 0; i < 260; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(60,30,40,0.05)'; x.fillRect(X + r() * S, Y + r() * S, 2, 5); }
  x.restore();
};
// un patchwork : des carrés de tissus différents, cousus ensemble
export const patchTex = (key, colors, n = 4, S = 128) => once('patch' + key, () => canvasTex(n * S, n * S, (x) => {
  const r = rng(key.length * 7 + 5);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = i * S, Y = j * S, c = colors[(i * 2 + j * 3 + (j % 2)) % colors.length];
    fabricTile(x, X, Y, S, c, (i * 3 + j * 5 + (i * j) % 2) % 6, r);
    x.strokeStyle = shade(c, 0.72); x.lineWidth = 3; x.strokeRect(X, Y, S, S);
    x.strokeStyle = '#fffaf0'; x.lineWidth = 5; x.lineCap = 'round'; x.setLineDash([12, 13]); x.lineDashOffset = -6;
    x.strokeRect(X + 10, Y + 10, S - 20, S - 20); x.setLineDash([]);
  }
}));
// du tissu matelassé : des losanges rebondis, piqués de fil
export const quiltTex = (c) => once('quilt' + c, () => canvasTex(256, 256, (x) => {
  x.fillStyle = c; x.fillRect(0, 0, 256, 256);
  for (let j = -1; j <= 4; j++) for (let i = -1; i <= 4; i++) for (const o of [0, 32]) {
    const cx = i * 64 + o + 32, cy = j * 64 + o + 32, g = x.createRadialGradient(cx - 5, cy - 8, 2, cx, cy, 34);
    g.addColorStop(0, shade(c, 1.35)); g.addColorStop(0.7, c); g.addColorStop(1, shade(c, 0.8));
    x.fillStyle = g; x.beginPath(); x.moveTo(cx, cy - 32); x.lineTo(cx + 32, cy); x.lineTo(cx, cy + 32); x.lineTo(cx - 32, cy); x.fill();
  }
  x.strokeStyle = shade(c, 0.6); x.lineWidth = 3; x.setLineDash([7, 4.31]);
  for (let i = -4; i <= 8; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 + 256, 256); x.stroke(); x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 - 256, 256); x.stroke(); }
}));
// du fil enroulé (blanc : la couleur vient du matériau) et une corde torsadée
export const yarnTex = () => once('yarn', () => canvasTex(256, 256, (x) => {
  x.fillStyle = '#d8d0d4'; x.fillRect(0, 0, 256, 256); const r = rng(12);
  for (let b = 0; b < 34; b++) {
    const cx = r() * 256, cy = r() * 256, a = r() * Math.PI, L = 60 + r() * 50, bow = (r() - 0.5) * 50;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      if (cx + ox < -120 || cx + ox > 376 || cy + oy < -120 || cy + oy > 376) continue;
      x.save(); x.translate(cx + ox, cy + oy); x.rotate(a);
      for (let k = -4; k <= 4; k++) for (const [w, c] of [[10, '#a9a0a6'], [7.5, '#f6f1f3'], [2.5, '#ffffff']]) {
        x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(-L, k * 10); x.quadraticCurveTo(0, k * 10 + bow, L, k * 10); x.stroke();
      }
      x.restore();
    }
  }
}));
const threadTex = () => once('thread', () => canvasTex(64, 128, (x) => {
  for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(0, i * 8, 0, i * 8 + 8); g.addColorStop(0, '#b9b0b4'); g.addColorStop(0.4, '#ffffff'); g.addColorStop(1, '#b0a7ab'); x.fillStyle = g; x.fillRect(0, i * 8, 64, 8); }
}));
const ropeTex = () => once('rope', () => canvasTex(64, 64, (x) => {
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64); x.lineWidth = 9;
  for (let i = -2; i < 4; i++) { x.strokeStyle = '#c9b9b0'; x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 64, 64); x.stroke(); }
}));
const furTex = () => once('fur', () => canvasTex(256, 256, (x) => {
  x.fillStyle = '#e6dfe2'; x.fillRect(0, 0, 256, 256); const r = rng(44); x.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const a = r() * 6.283, X = r() * 256, Y = r() * 256, l = 6 + r() * 9; x.strokeStyle = ['#ffffff', '#f4eef1', '#cfc6ca', '#fffdfd'][i % 4]; x.lineWidth = 1.4 + r() * 1.6;
    x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke();
  }
}));
const feltTex = () => once('felt', () => canvasTex(256, 256, (x) => {
  x.fillStyle = '#f3f3f0'; x.fillRect(0, 0, 256, 256); const r = rng(8);
  for (let i = 0; i < 1500; i++) { const a = r() * 6.28, X = r() * 256, Y = r() * 256, l = 5 + r() * 9; x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.8)' : 'rgba(120,120,110,0.14)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * l, Y + Math.sin(a) * l, X + Math.cos(a + 1) * l, Y + Math.sin(a + 1) * l); x.stroke(); }
}));
// un matériau en tissu : la texture répétée rx × ry fois, teintée par la couleur
export function cloth(tex, rx = 1, ry = 1, color = '#ffffff', o = {}) {
  return once(`c${tex.uuid}|${rx}|${ry}|${color}|${JSON.stringify(o)}`, () => {
    const t = tex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: t, color, gradientMap: gradient(), side: DS, ...o });
  });
}
export const felt = (c, k = 2) => cloth(feltTex(), k, k, c);
export const fur = (c, k = 2) => cloth(furTex(), k, k, c, { emissive: c, emissiveIntensity: 0.12 });
export const yarnMat = (c, k = 1.5) => cloth(yarnTex(), k, k, c);

// ---------- petites pièces de couture ----------
// une couture : des points de fil le long d'un chemin
export function seam(pts, { n = 20, len = 0.6, r = 0.02, color = '#fffaf0', closed = false, cross = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.2), L = curve.getLength() / n, parts = [];
  const cap = Q.low ? new THREE.CylinderGeometry(r * 1.3, r * 1.3, L * len, 3, 1, true) : new THREE.CapsuleGeometry(r, L * len, 2, 5), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n; q.setFromUnitVectors(up, curve.getTangentAt(u));
    for (const s of cross ? [-1, 1] : [0]) { const g = cap.clone(); if (s) g.rotateZ(s * 0.75); parts.push(g.applyMatrix4(new THREE.Matrix4().compose(curve.getPointAt(u), q, one))); }
  }
  return new THREE.Mesh(mergeGeometries(parts), toon(color));
}
// un cœur bien rond, centré
export const heartShape = (s) => { const h = new THREE.Shape(); h.moveTo(0, -s); h.bezierCurveTo(-1.5 * s, -0.05 * s, -0.95 * s, 1.15 * s, 0, 0.45 * s); h.bezierCurveTo(0.95 * s, 1.15 * s, 1.5 * s, -0.05 * s, 0, -s); return h; };
export const heart = (s) => once('heart' + s, () => new THREE.ShapeGeometry(heartShape(s), 14));
export function button(r, c, thread = '#fffaf0') {
  const g = new THREE.Group();
  if (Q.low) {
    g.add(mesh(G.cyl(r, r, r * 0.3, 12), toon(c), null, [Math.PI / 2, 0, 0]), mesh(G.circle(r * 0.62, 10), toon(shade(c, 0.8)), [0, 0, r * 0.16]));
    for (const s of [-1, 1]) g.add(mesh(G.box(r * 0.12, r * 0.75, 0.01), toon(thread), [0, 0, r * 0.18], [0, 0, s * Math.PI / 4]));
    return g;
  }
  g.add(outline(mesh(G.cyl(r, r, r * 0.22, 24), toon(c), null, [Math.PI / 2, 0, 0]), r * 0.05));
  g.add(mesh(G.torus(r * 0.84, r * 0.13, 8, 26), toon(shade(c, 1.2)), [0, 0, r * 0.1]));
  for (const x of [-1, 1]) for (const y of [-1, 1]) g.add(mesh(G.cyl(r * 0.12, r * 0.12, r * 0.04, 10), toon(shade(c, 0.45)), [x * r * 0.25, y * r * 0.25, r * 0.115], [Math.PI / 2, 0, 0]));
  for (const s of [-1, 1]) g.add(mesh(G.capsule(r * 0.05, r * 0.62), toon(thread), [0, 0, r * 0.15], [0, 0, s * Math.PI / 4]));
  return g;
}
export function needle(len, c, r = 0.1) {
  const g = new THREE.Group();
  g.add(outline(mesh(G.cyl(r, r * 0.85, len, 10), toon(c), [0, len / 2, 0]), 0.03));
  g.add(mesh(G.cone(r * 0.85, len * 0.09, 10), toon(c), [0, -len * 0.045, 0], [Math.PI, 0, 0]));
  g.add(outline(mesh(G.sphere(r * 2.6, 14, 10), toon(COL.coral), [0, len + r * 1.6, 0]), 0.03));
  return g;
}
export function spool(h, r, c, o = 0.04) {
  const g = new THREE.Group(), w = h * 0.12;
  g.add(outline(mesh(G.cyl(r * 0.78, r * 0.78, h - w * 2, 22), cloth(threadTex(), 3, Math.max(1, Math.round(h * 1.2)), c), [0, h / 2, 0]), o));
  for (const y of [w / 2, h - w / 2]) g.add(outline(mesh(G.cyl(r, r, w, 24), toon(COL.wood), [0, y, 0]), o));
  g.add(mesh(G.cyl(r * 0.3, r * 0.3, 0.02, 14), toon(COL.dark), [0, h + 0.005, 0]));
  return g;
}
// un pompon : une boule hérissée de petites mèches (contour irrégulier, ombre toute douce)
const pomGeo = (d = 5) => once('pom' + d, () => {
  const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const h = Math.sin(Math.round(v.x * 500) * 12.9898 + Math.round(v.y * 500) * 78.233 + Math.round(v.z * 500) * 37.719) * 43758.5453, k = 0.95 + 0.1 * (h - Math.floor(h));
    p.setXYZ(i, v.x * k, v.y * k, v.z * k); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
});
export const pompon = (r, c, o = 0.04) => outline(mesh(pomGeo(Q.low ? 1 : 5), fur(c, 2), null, null, r), o / r);
export function yarnBall(r, c, tail = true) {
  const g = new THREE.Group(); g.add(outline(mesh(Q.low ? G.sphere(r, 9, 6) : G.sphere(r, 20, 14), yarnMat(c, 1.5)), 0.035));
  if (tail) { const p = [[r * 0.7, -r * 0.6, r * 0.4], [r * 1.2, -r * 0.97, r * 0.6], [r * 1.8, -r * 0.97, r * 0.2], [r * 2.1, -r * 0.97, r * 0.9]]; g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(a => new THREE.Vector3(...a))), 24, r * 0.045, 5), toon(c))); }
  return g;
}
// une tresse de trois brins de laine le long d'un chemin
export function braid(pts, { r = 0.3, turns = 10, colors = [COL.coral, COL.cream, COL.sky], closed = false, seg = 160, tension = 0.5 } = {}) {
  const g = new THREE.Group(), curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', tension), F = curve.computeFrenetFrames(seg, closed);
  colors.forEach((c, k) => {
    const P = [];
    for (let i = 0; i <= (closed ? seg - 1 : seg); i++) {
      const a = (i / seg) * Math.PI * 2 * turns + k * Math.PI * 2 / colors.length, p = curve.getPointAt(i / seg);
      p.addScaledVector(F.normals[i], Math.cos(a) * r * 0.55).addScaledVector(F.binormals[i], Math.sin(a) * r * 0.55); P.push(p);
    }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, closed), seg * 2, r * 0.6, 7, closed), cloth(ropeTex(), turns * 3, 1, c)));
  });
  return g;
}
const circlePts = (R, y = 0, n = 24) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.2832) * R, y, Math.sin(i / n * 6.2832) * R]);

// ---------- le moulin tricoté, avec son bonnet à pompon ----------
const HEART = ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', 'XXX.XXX', '.X...X.'];
const millKnit = () => knitTex('mill', 24, 34, (c, r) => {
  if (r === 1 || r === 2) return COL.sky;
  if (r >= 5 && r <= 10 && HEART[r - 5][c % 8] === 'X') return COL.coral;
  if (r === 13 || r === 15) return COL.mint;
  if (r === 14) return COL.butter;
  if (r >= 18 && r <= 24 && Math.abs(r - 21) + Math.abs((c % 8) - 3.5) < 3.2) return Math.abs(r - 21) + Math.abs((c % 8) - 3.5) < 1.2 ? COL.butter : COL.sky;
  if (r >= 27 && r <= 32) return RAINBOW[32 - r];
  return COL.cream;
});
const towerR = (y) => 4.35 - 1.05 * Math.pow(y / 11, 1.25);
export function buildMill() {
  const g = new THREE.Group(), prof = Array.from({ length: 23 }, (_, i) => new THREE.Vector2(towerR(i / 2), i / 2));
  g.add(outline(mesh(new THREE.LatheGeometry(prof, 48), cloth(millKnit(), 3, 1)), 0.08));
  g.add(braid(circlePts(4.45, 0.32), { r: 0.42, turns: 22, closed: true, colors: [COL.coral, '#ffffff', COL.sky], seg: 200 }));
  // le bonnet : un revers à côtes, une calotte tricotée, un énorme pompon
  const brim = new THREE.CylinderGeometry(4.05, 4.15, 1.5, 160, 3, true), p = brim.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.035 * Math.cos(a * 40) - 0.05 * (p.getY(i) / 0.75) ** 2; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  brim.computeVertexNormals(); g.add(outline(mesh(brim, toon('#fffaf0', { side: DS }), [0, 11.5, 0]), 0.07));
  const cap = Array.from({ length: 19 }, (_, i) => { const t = i / 18; return new THREE.Vector2(3.95 * Math.pow(Math.cos(t * Math.PI / 2), 0.62) + 0.02, t * 4.3); });
  const capTex = knitTex('cap', 12, 12, (c, r) => (r === 4 || r === 5 ? '#fff4e2' : COL.coral));
  g.add(outline(mesh(new THREE.LatheGeometry(cap, 48), cloth(capTex, 6, 1.4), [0, 12.0, 0]), 0.08));
  const pom = pompon(1.35, '#ffffff', 0.08); pom.position.y = 17.1; g.add(pom);
  // la porte en feutre
  const door = new THREE.Group(); door.position.set(0, 0, 4.2); g.add(door);
  const sh = new THREE.Shape(); sh.moveTo(-1, 0); sh.lineTo(1, 0); sh.lineTo(1, 2.4); sh.absarc(0, 2.4, 1, 0, Math.PI, false); sh.lineTo(-1, 0);
  const dg = new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 14 });
  door.add(outline(mesh(dg, felt('#b98fd6', 0.4)), 0.05));
  door.add(seam([[-0.82, 0.15, 0.36], [-0.82, 2.4, 0.36], [-0.58, 2.98, 0.36], [0, 3.22, 0.36], [0.58, 2.98, 0.36], [0.82, 2.4, 0.36], [0.82, 0.15, 0.36]], { n: 26, r: 0.035 }));
  const knob = button(0.2, COL.butter); knob.position.set(0.5, 1.55, 0.4); door.add(knob);
  door.add(mesh(heart(0.3), felt(COL.coral, 1), [0, 2.45, 0.36]));
  // des fenêtres en tambour de brodeuse, avec une jardinière de pompons
  for (const [y, a] of [[5.6, 0.62], [8.1, -0.5], [5.1, 2.6], [8.2, -2.4], [5.4, -1.35], [7.6, 1.6]]) {
    const w = new THREE.Group(), R = towerR(y) + 0.04; w.position.set(Math.sin(a) * R, y, Math.cos(a) * R); w.rotation.set(-0.09, a, 0, 'YXZ'); g.add(w);
    w.add(mesh(G.circle(0.62, 24), toon('#bfe6ff', { emissive: '#bfe6ff', emissiveIntensity: 0.25 }), [0, 0, 0.1]));
    w.add(outline(mesh(G.torus(0.68, 0.11, 8, 28), toon(COL.wood), [0, 0, 0.1]), 0.035));
    w.add(outline(mesh(G.box(0.24, 0.2, 0.2), toon('#d9b23a'), [0, 0.83, 0.1]), 0.025));
    for (const s of [0, Math.PI / 2]) w.add(mesh(G.capsule(0.03, 1.2), toon('#fffaf0'), [0, 0, 0.13], [0, 0, s]));
    [COL.coral, COL.butter, COL.lilac].forEach((c, i) => { const q = pompon(0.22, c, 0.03); q.position.set((i - 1) * 0.36, -0.78, 0.24); w.add(q); });
  }
  // les ailes : des aiguilles à tricoter et des voiles en patchwork
  const wings = new THREE.Group(); wings.position.set(0, 10.1, 4.2); g.add(wings);
  const axle = mesh(G.cyl(0.3, 0.3, 1.6, 12), toon(COL.dark), [0, 0, -0.5], [Math.PI / 2, 0, 0]); wings.add(axle);
  const sail = new THREE.PlaneGeometry(2.1, 5.8, 8, 10), sp = sail.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, 0.32 * Math.sin((sp.getX(i) / 2.1 + 0.5) * Math.PI) * Math.sin((sp.getY(i) / 5.8 + 0.5) * Math.PI)); sail.computeVertexNormals();
  const sailTex = patchTex('sail', ['#ffc2cc', '#bfe0ff', '#fff0b8', '#c9f0dc', '#e2d4ff']);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2 + 0.3; wings.add(arm);
    const nd = needle(7.7, COL.wood, 0.15); nd.position.set(0, 0.2, 0.3); arm.add(nd);
    arm.add(outline(mesh(sail, cloth(sailTex, 0.5, 1.5), [1.2, 4.7, 0.3]), 0.05));
    arm.add(seam([[0.32, 2.0, 0.36], [2.08, 2.0, 0.36], [2.08, 7.4, 0.36], [0.32, 7.4, 0.36]], { n: 34, r: 0.035, color: COL.coral, closed: true }));
    for (let k = 0; k < 6; k++) arm.add(mesh(G.torus(0.2, 0.04, 6, 14), toon('#fffaf0'), [0.04, 2.1 + k * 1.02, 0.3], [Math.PI / 2, 0.25, 0]));
  }
  const hub = button(0.85, COL.coral); hub.position.z = 0.55; wings.add(hub);
  compact(wings); compact(g, [wings]);
  return { g, wings };
}

// ---------- échoppes et marchands en peluche ----------
export function buildStall(colorA, title) {
  const g = new THREE.Group();
  g.add(outline(mesh(G.box(4.2, 1.1, 1.2), cloth(quiltTex('#fff0dc'), 3, 0.8), [0, 0.55, 0.6]), 0.05));
  g.add(outline(mesh(G.box(4.4, 0.14, 1.4), toon(COL.wood), [0, 1.16, 0.6]), 0.03));
  [[-1.6, COL.coral], [-0.55, COL.butter], [0.55, COL.mint], [1.6, COL.lilac]].forEach(([x, c]) => { const b = button(0.2, c); b.position.set(x, 0.55, 1.22); g.add(b); });
  for (const [x, z] of [[-2, 0.1], [2, 0.1], [-2, -1.6], [2, -1.6]]) { const n = needle(3.2, COL.wood, 0.1); n.position.set(x, 0, z); g.add(n); }
  const stripe = knitTex('st' + colorA, 4, 12, () => colorA), white = knitTex('stw', 4, 12, () => '#fffaf0');
  for (let i = 0; i < 8; i++) {
    const t = i % 2 ? white : stripe, x = -1.96 + i * 0.56;
    g.add(outline(mesh(G.box(0.56, 0.12, 2.6), cloth(t, 1, 2), [x, 3.25, -0.6], [-0.22, 0, 0]), 0.03));
    g.add(outline(mesh(G.sphere(0.28, 12, 8), cloth(t, 2, 0.7), [x, 2.95, 0.72], null, [1, 0.9, 0.45]), 0.03));
    const p = pompon(0.13, i % 2 ? colorA : '#ffffff', 0.025); p.position.set(x, 2.62, 0.74); g.add(p);
  }
  if (title) { const sign = textSprite(title, 4.2, { bg: '#fff4e2', color: '#5a2f3c', stroke: false, size: 64 }); sign.position.set(0, 4.35, 0.2); g.add(sign); }
  return g;
}
const ring = (r, y, n = 20) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.2832) * r, y, Math.sin(i / n * 6.2832) * r]);
export function buildMole() {
  const g = new THREE.Group(), c = '#a98a78';
  const body = mesh(G.sphere(0.95, 26, 18), fur(c, 3)); g.add(outline(body, 0.04));
  g.add(mesh(G.sphere(0.7, 20, 14), felt('#ecd9c6', 1), [0, -0.15, 0.42], null, [1, 1, 0.62]));
  g.add(seam([[0, 0.93, 0.28], [0, 0.8, 0.54], [0, 0.62, 0.78]], { n: 5, r: 0.022, color: '#fff4e2', cross: true }));   // la couture du front
  const apron = outline(mesh(G.box(1.0, 0.85, 0.08), felt('#7fb0e8', 0.6), [0, -0.34, 0.88], [-0.15, 0, 0]), 0.03); g.add(apron);
  apron.add(seam([[-0.43, -0.35, 0.06], [0.43, -0.35, 0.06], [0.43, 0.35, 0.06], [-0.43, 0.35, 0.06]], { n: 22, r: 0.014, closed: true }));
  const pocket = mesh(heart(0.17), felt(COL.coral, 1), [0, 0.0, 0.05]); apron.add(pocket);
  for (const s of [-1, 1]) {
    const eye = button(0.13, '#3a2a30', '#8f7a80'); eye.position.set(0.25 * s, 0.27, 0.86); eye.rotation.y = 0.2 * s; g.add(eye);
    g.add(outline(mesh(G.torus(0.23, 0.035, 6, 22), toon('#e8b93a'), [0.25 * s, 0.27, 0.93], [0, 0.2 * s, 0]), 0.012));
    g.add(outline(mesh(G.sphere(0.24, 12, 10), felt('#ecd9c6', 1), [0.86 * s, -0.25, 0.55]), 0.03));
    g.add(outline(mesh(G.sphere(0.2, 12, 8), fur(c, 1), [0.55 * s, 0.82, 0.05], null, [1, 1, 0.5]), 0.03));
    g.add(mesh(G.circle(0.11, 12), toon('#ffb9c2', { emissive: '#ffb9c2', emissiveIntensity: 0.15 }), [0.5 * s, 0.02, 0.83], [0, 0.5 * s, 0]));
  }
  g.add(mesh(G.box(0.08, 0.03, 0.03), toon('#e8b93a'), [0, 0.27, 0.97]));
  g.add(outline(mesh(G.sphere(0.15, 12, 10), felt(COL.coral, 1), [0, 0.02, 0.98]), 0.025));
  const patch = mesh(G.box(0.34, 0.34, 0.03), cloth(patchTex('wall', WALL_C), 0.25, 0.25), [-0.6, 0.42, 0.66], [-0.4, -0.7, 0.2]); g.add(patch);
  return g;
}
export function buildOwl() {
  const g = new THREE.Group(), c = '#c9a2d8';
  g.add(outline(mesh(G.sphere(0.9, 26, 18), fur(c, 3), null, null, [1, 1.05, 1]), 0.04));
  g.add(mesh(G.sphere(0.66, 20, 14), cloth(quiltTex('#fff0dc'), 2, 1.5), [0, -0.22, 0.4], null, [1, 1, 0.6]));
  for (const s of [-1, 1]) {
    g.add(outline(mesh(G.cyl(0.34, 0.34, 0.07, 22), felt('#ffffff', 1), [0.33 * s, 0.3, 0.74], [Math.PI / 2 - 0.12, 0, -0.25 * s]), 0.02));
    const e = button(0.2, s < 0 ? '#ffb21f' : '#4f9fe8', '#3a2a30'); e.position.set(0.34 * s, 0.3, 0.82); e.rotation.y = 0.22 * s; g.add(e);   // deux boutons dépareillés
    g.add(outline(mesh(G.cone(0.18, 0.5, 8), fur(shade(c, 0.85), 1), [0.5 * s, 0.95, 0], [0, 0, -0.35 * s]), 0.03));
    const tip = pompon(0.11, '#ffffff', 0.02); tip.position.set(0.6 * s, 1.22, 0); g.add(tip);
    g.add(outline(mesh(G.sphere(0.34, 12, 8), felt(shade(c, 0.82), 1), [0.86 * s, -0.1, 0], null, [0.4, 1, 0.8]), 0.03));
  }
  g.add(mesh(G.torus(0.38, 0.03, 6, 24), toon('#ffd23a'), [0.34, 0.3, 0.87], [0, 0.22, 0]));
  g.add(mesh(G.cyl(0.012, 0.012, 0.6, 4), toon('#ffd23a'), [0.66, -0.05, 0.78], [0, 0, 0.35]));
  g.add(outline(mesh(G.cone(0.11, 0.26, 4), felt('#ffa43a', 1), [0, 0.06, 0.95], [Math.PI / 2 + 0.3, 0, 0]), 0.02));
  g.add(seam([[-0.3, -0.5, 0.79], [0, -0.58, 0.83], [0.3, -0.5, 0.79]], { n: 5, r: 0.018, color: COL.coral, cross: true }));
  const gems = new THREE.Group(); g.add(gems); g.userData.gems = gems;
  ['#5fe0ff', '#ff6fc0', '#7dff8a', '#ffd23a'].forEach((k, i) => { const a = i / 4 * Math.PI * 2; gems.add(outline(mesh(G.octa(0.2), toon(k, { emissive: k, emissiveIntensity: 0.5 }), [Math.cos(a) * 1.4, 0.4 + (i % 2) * 0.4, Math.sin(a) * 1.4]), 0.025)); });
  return g;
}

// ---------- mobilier de la place ----------
function bench() {
  const g = new THREE.Group();
  for (const x of [-0.85, 0.85]) { const s = spool(0.5, 0.3, x < 0 ? COL.sky : COL.coral, 0.03); s.position.x = x; g.add(s); }
  g.add(outline(mesh(G.box(2.3, 0.22, 0.7), cloth(quiltTex('#ffd0d8'), 3, 0.5), [0, 0.6, 0]), 0.03));
  g.add(outline(mesh(G.box(2.3, 0.6, 0.18), cloth(quiltTex('#bfe0ff'), 3, 0.8), [0, 1.0, -0.3], [-0.15, 0, 0]), 0.03));
  return g;
}
const bigSpool = (c) => { const g = spool(1.5, 0.75, c); const n = needle(1.9, '#d5dbe2', 0.05); n.position.set(0.25, 1.1, 0.1); n.rotation.z = -0.35; g.add(n); return g; };
function pot(c, c2) {
  const g = new THREE.Group();
  g.add(outline(mesh(G.cyl(0.52, 0.38, 0.7, 20), cloth(knitTex('pot' + c, 8, 8, (x, y) => (y > 5 ? '#fff4e2' : c)), 3, 0.8), [0, 0.35, 0]), 0.04));
  for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.28 : 0, p = pompon(0.2, i % 2 ? c2 : '#ffffff', 0.025); p.position.set(Math.cos(a) * r, 0.98 + (i % 3) * 0.14, Math.sin(a) * r); g.add(mesh(G.cyl(0.02, 0.02, 0.4, 5), toon(COL.leaf), [Math.cos(a) * r, 0.75, Math.sin(a) * r])); g.add(p); }
  return g;
}
function pinCushion() {   // une pelote à épingles en forme de tomate
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.add(outline(mesh(G.sphere(0.62, 14, 10), felt('#ff6b5e', 1), [Math.cos(a) * 0.5, 0.6, Math.sin(a) * 0.5], null, [1, 0.95, 1]), 0.04)); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; const l = new THREE.Group(); l.position.y = 1.16; l.rotation.y = a; l.add(mesh(G.leaf(0.26, 0.8), felt('#6fbf5a', 1), null, [1.35, 0, 0])); g.add(l); }
  [COL.sky, COL.butter, COL.lilac, COL.mint, '#ffffff'].forEach((c, i) => { const a = i * 1.26 + 0.4, p = new THREE.Group(); p.position.set(Math.cos(a) * 0.45, 1.05, Math.sin(a) * 0.45); p.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); p.add(mesh(G.cyl(0.025, 0.025, 0.7, 5), toon('#d5dbe2'), [0, 0.35, 0])); p.add(outline(mesh(G.sphere(0.12, 10, 8), toon(c), [0, 0.75, 0]), 0.02)); g.add(p); });
  return g;
}
function bigYarn() {   // la grosse pelote et ses deux aiguilles
  const g = new THREE.Group(), b = yarnBall(1.6, '#ff9fb6'); b.position.y = 1.55; g.add(b);
  for (const s of [-1, 1]) { const n = needle(4.6, s < 0 ? COL.wood : '#c9d2d9', 0.11); n.position.set(-s * 1.25, 0.75, -0.2); n.rotation.z = -s * 0.75; g.add(n); }
  return g;
}

// ---------- la pièce du monde : haies, murs, portes, arbres, collines ----------
export const WALL_C = ['#a9c4f5', '#c9b6f2', '#9fd6e8', '#f2bfd6', '#b9e3cd'];
const PLAZA_C = ['#f7b98c', '#f9d48a', '#f5a3ad', '#efc49a', '#f7c3bd'];
export const GROUND = '#a6d98c';
export const BALL_COLORS = ['#ff9fb6', '#8fc8ff', '#ffd97a', '#b79bff', '#8fe0b4', '#ffb27a'];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();
function instances(geo, material, list) {   // list : [x, y, z, sx, sy, sz, rot, couleur]
  const im = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((a, i) => { _p.set(a[0], a[1], a[2]); _s.set(a[3], a[4], a[5]); _q.setFromEuler(_e.set((a[6] || 0) * 0.7, a[6] || 0, (a[6] || 0) * 0.4)); im.setMatrixAt(i, _m.compose(_p, _q, _s)); if (a[7]) im.setColorAt(i, _c.set(a[7])); });
  im.computeBoundingSphere(); return im;
}
// des haies de pelotes : une rangée de grosses pelotes, et de plus petites posées dessus
export function buildHedges(segments) {
  const g = new THREE.Group(), r = rng(31), geo = G.sphere(1, 11, 7), mat = cloth(yarnTex(), 1.5, 1.5, '#ffffff'), dark = new THREE.MeshBasicMaterial({ color: '#4a2c36', side: THREE.BackSide });
  // une haie est découpée en morceaux de 60 m : seuls ceux qui sont devant la caméra sont dessinés
  const cut = segments.flatMap(([x1, z1, x2, z2]) => { const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 60), at = (t) => [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t]; return Array.from({ length: n }, (_, i) => [...at(i / n), ...at((i + 1) / n)]); });
  cut.forEach(([x1, z1, x2, z2]) => {
    const big = [], small = [], len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 2.35));
    for (let i = 0; i <= n; i++) {
      const t = i / n, k = 1.28 + r() * 0.25, c = BALL_COLORS[Math.floor(r() * 6)]; big.push([x1 + (x2 - x1) * t, k * 0.92, z1 + (z2 - z1) * t, k, k, k, r() * 6, c]);
      if (i < n) { const u = (i + 0.5) / n, s = 0.78 + r() * 0.25; small.push([x1 + (x2 - x1) * u, 2.35 + s * 0.35, z1 + (z2 - z1) * u, s, s, s, r() * 6, BALL_COLORS[Math.floor(r() * 6)]]); }
    }
    const all = big.concat(small);
    const line = instances(geo, dark, all.map(a => [a[0], a[1], a[2], a[3] + 0.05, a[4] + 0.05, a[5] + 0.05, a[6]])); line.userData.line = true;
    g.add(instances(geo, mat, all), line);
  });
  return g;
}
const colored = (geo, c, m) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (m) g.applyMatrix4(m); const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.set(c); for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
// un mur en patchwork, fermé par une fermeture éclair géante, coiffé d'une grosse corde, de bobines et de pompons
export function buildWall(width, height, lines, doorOnly = false) {
  const wall = new THREE.Group(), tex = patchTex('wall', WALL_C);
  wall.add(outline(mesh(G.box(width, height, 1.4), cloth(tex, width / 12, 1), [0, height / 2, 0]), 0.06));
  wall.add(outline(mesh(G.cyl(0.62, 0.62, width + 1, 14), cloth(ropeTex(), 2, Math.round(width / 1.6), '#ffeccd'), [0, height + 0.25, 0], [0, 0, Math.PI / 2]), 0.06));
  const n = Math.floor(width / 4.4), sp = [], po = [];
  for (let i = 0; i < n; i++) (i % 2 ? sp : po).push([-width / 2 + 2.2 + i * 4.4, height + (i % 2 ? 0.7 : 1.75), 0, 1, 1, 1, 0, i % 2 ? null : BALL_COLORS[(i / 2) % 6]]);
  const spoolG = mergeGeometries([colored(G.cyl(0.8, 0.8, 1.3, 14), '#ffffff', T(0, 1, 0)), ...[0.3, 0.55, 0.8, 1.05, 1.3, 1.55].map(y => colored(new THREE.TorusGeometry(0.8, 0.07, 3, 14).rotateX(Math.PI / 2), '#ffd0d8', T(0, y + 0.07, 0))), colored(G.cyl(1.1, 1.1, 0.3, 20), COL.wood, T(0, 0.2, 0)), colored(G.cyl(1.1, 1.1, 0.3, 20), COL.wood, T(0, 1.85, 0))]);
  wall.add(instances(spoolG, toon('#ffffff', { vertexColors: true }), sp));
  wall.add(instances(pomGeo(2), cloth(furTex(), 2, 2, '#ffffff'), po.map(a => { a[3] = a[4] = a[5] = 1.15; return a; })));
  // la porte
  const door = new THREE.Group(); door.position.z = -0.72; wall.add(door); wall.userData.door = door;
  for (const s of [-1, 1]) door.add(outline(mesh(G.box(3.3, 8.5, 0.35), felt(s < 0 ? '#ff9fb0' : '#ffb7a0', 0.5), [1.95 * s, 4.25, 0]), 0.05));
  for (const s of [-1, 1]) {
    door.add(seam([[0.75 * s, 0.4, -0.24], [0.75 * s, 8.1, -0.24], [3.3 * s, 8.1, -0.24], [3.3 * s, 0.4, -0.24]], { n: 38, r: 0.05, closed: true }));
    for (const y of [2, 4.6, 7.1]) { const b = button(0.42, y === 4.6 ? COL.butter : COL.sky); b.position.set(2.1 * s, y, -0.2); b.rotation.y = Math.PI; door.add(b); }
  }
  door.add(mesh(G.box(0.62, 8.5, 0.3), toon('#6b4a86'), [0, 4.25, 0]));
  const teeth = []; for (let i = 0; i < 40; i++) teeth.push(colored(G.box(0.3, 0.13, 0.16), '#ffd86a', T((i % 2 ? 1 : -1) * 0.1, 0.2 + i * 0.205, -0.2)));
  door.add(mesh(mergeGeometries(teeth), toon('#ffffff', { vertexColors: true, emissive: '#6a5010', emissiveIntensity: 0.4 })));
  door.add(outline(mesh(G.box(0.72, 0.62, 0.24), toon('#f2b93a'), [0, 3.5, -0.3]), 0.035));
  door.add(outline(mesh(G.box(0.3, 1.05, 0.09), toon('#ffd86a'), [0, 2.85, -0.46], [0.12, 0, 0]), 0.03));
  const pp = pompon(0.4, '#ffffff', 0.04); pp.position.set(0, 2.15, -0.5); door.add(pp);
  if (lines && !doorOnly) {
    const o = { bg: '#fff4e2', color: '#5a2f3c', stroke: false, size: fitSize(lines, 58), colors: ['#5a2f3c', '#c2456a'] };
    const b = textSprite(lines, 10, o); b.position.set(0, 10.4, -1.6); wall.add(b);
    for (const s of [-1, 1]) { const m = textSprite(lines, 8, o); m.position.set(55 * s, 7, -1.6); wall.add(m); }
  }
  compact(door); compact(wall, [door]);
  return wall;
}
// la porte d'un champ ouvert : deux colonnes de bobines, une aiguille en travers et des fanions
export function buildGate(text) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { let y = 0; [[1.5, 0.62, COL.sky], [1.5, 0.55, COL.butter], [1.5, 0.48, COL.coral]].forEach(([h, r, c]) => { const b = spool(h, r, c); b.position.set(3.4 * s, y, 0); g.add(b); y += h; }); const p = pompon(0.55, '#ffffff', 0.05); p.position.set(3.4 * s, 5.0, 0); g.add(p); }
  const bar = needle(8.4, COL.wood, 0.12); bar.rotation.z = Math.PI / 2; bar.position.set(4.0, 4.25, 0); g.add(bar);
  for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7, x = -2.75 + t * 5.5, y = 4.08 - Math.sin(t * Math.PI) * 0.35; g.add(mesh(G.cone(0.34, 0.72, 3), felt(RAINBOW[i % 6], 1), [x, y - 0.34, 0], [Math.PI, 0.52, 0], [1, 1, 0.18])); }
  if (text) { const sign = textSprite([text], 5.2, { bg: '#fff4e2', color: '#5a2f3c', stroke: false, size: fitSize(text, 52) }); sign.position.set(0, 5.75, 0); g.add(sign); }
  return compact(g);
}

// ---------- le portail vers le monde 2 ----------
function portalMat(cols) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uC: { value: cols.map(c => new THREE.Color(c)) } }, side: DS, transparent: true,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; uniform vec3 uC[6]; varying vec2 vP;
void main(){
  vec2 p = vP - vec2(0.0, 4.1); float r = length(p * vec2(1.15, 0.92)), a = atan(p.y, p.x);
  float s = a / 6.2831853 * 6.0 + log(r + 0.35) * 2.6 - uT * 0.55;
  float w = sin(a * 9.0 + r * 3.0 - uT * 1.4) * 0.12; s += w;
  float k = mod(s, 6.0); int i = int(floor(k)); float f = smoothstep(0.35, 0.65, fract(k));
  vec3 c0 = uC[0], c1 = uC[1];
  for (int j = 0; j < 6; j++) { if (j == i) c0 = uC[j]; if (j == int(mod(float(i + 1), 6.0))) c1 = uC[j]; }
  vec3 c = mix(c0, c1, f);
  float strand = 0.90 + 0.10 * sin(s * 37.7);                       // des brins de laine qui tournent
  c = mix(c * strand, vec3(1.0), smoothstep(1.7, 0.0, r) * 0.95);   // le cœur est tout blanc
  c += 0.10 * sin(uT * 2.0 + r * 4.0);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}` });
}
export function buildPortal(text) {
  const g = new THREE.Group(), W = 3.3, H = 4.6, arch = (o, n = 18) => { const p = [[-W - o, 0, 0], [-W - o, H * 0.5, 0]]; for (let i = 0; i <= n; i++) { const a = Math.PI - i / n * Math.PI; p.push([Math.cos(a) * (W + o), H + Math.sin(a) * (W + o), 0]); } p.push([W + o, H * 0.5, 0], [W + o, 0, 0]); return p; };
  const sh = new THREE.Shape(); sh.moveTo(-W, 0); sh.lineTo(W, 0); sh.lineTo(W, H); sh.absarc(0, H, W, 0, Math.PI, false); sh.lineTo(-W, 0);
  const m = portalMat(['#ffb3c4', '#ffd9a0', '#fff3a8', '#b9f0c4', '#a9d8ff', '#d3bcff']);
  g.add(mesh(new THREE.ShapeGeometry(sh, 24), m, [0, 0, 0]));
  g.add(braid(arch(0.35), { r: 0.62, turns: 11, seg: 180, colors: [COL.coral, '#fffaf0', COL.sky] }));
  const halo = mesh(new THREE.ShapeGeometry(sh, 24), new THREE.MeshBasicMaterial({ color: '#ffe6f2', transparent: true, opacity: 0.35, side: DS, depthWrite: false, blending: THREE.AdditiveBlending }), [0, -0.3, -0.3], null, [1.32, 1.22, 1]); g.add(halo);
  for (const s of [-1, 1]) {
    const b = spool(1.5, 1.05, s < 0 ? COL.butter : COL.mint, 0.05); b.position.set((W + 0.35) * s, 0, 0); g.add(b);
    const n = needle(5.2, COL.wood, 0.14); n.position.set(-s * 1.6, H + W - 0.6, 0.25); n.rotation.z = -s * 0.72; g.add(n);
    const y = yarnBall(0.75, s < 0 ? '#b79bff' : '#ffb27a'); y.position.set((W + 2.1) * s, 0.75, 0.5); g.add(y);
  }
  const top = pompon(1.0, '#ffffff', 0.06); top.position.set(0, H + W + 0.75, 0.3); g.add(top);
  const floats = Array.from({ length: 10 }, (_, i) => { const p = pompon(0.14 + (i % 3) * 0.06, BALL_COLORS[i % 6], 0.02); g.add(p); return p; });
  if (text) { const sign = textSprite(text, 8.5, { bg: '#fff4e2', color: '#5a2f3c', stroke: false, size: fitSize(text, 54), colors: ['#5a2f3c', '#c2456a'] }); sign.position.set(0, H + W + 3.0, 1.6); g.add(sign); }
  g.userData.update = (t) => {
    m.uniforms.uT.value = t; halo.material.opacity = 0.3 + 0.12 * Math.sin(t * 2.2);
    floats.forEach((p, i) => { const f = (t * 0.16 + i / 10) % 1, a = i * 2.4 + t * 0.5; p.position.set(Math.cos(a) * 2.5, 0.8 + f * 6.2, 0.5 + Math.sin(f * Math.PI) * (1.2 + (i % 3) * 0.5)); p.scale.setScalar((0.14 + (i % 3) * 0.06) * Math.sin(f * Math.PI)); });
  };
  g.userData.update(0.6); return g;
}

// ---------- le monde entier ----------
export function buildLaine(scene, { FIELD_W, FIELD_Z, PLAZA_R, PLAZA_HALF, PLAZA_BACK, WALL_H, SELL_POS, TOOL_STALL, GEM_STALL, fields, walls, egg }) {
  const W = { walls: [], anims: [], grounds: [] };
  const skyGeo = new THREE.SphereGeometry(900, 24, 16), pos = skyGeo.attributes.position, cols = [], a = new THREE.Color('#6fbdf5'), b = new THREE.Color('#ffe6ee');
  for (let i = 0; i < pos.count; i++) { const c = b.clone().lerp(a, Math.pow(Math.max(0, pos.getY(i) / 900), 0.55)); cols.push(c.r, c.g, c.b); }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  W.sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); scene.add(W.sky);
  scene.fog = new THREE.Fog('#ffe6ee', 220, 850);
  scene.add(new THREE.HemisphereLight('#fff6fb', '#c4a9c9', 1.7));
  const sun = new THREE.DirectionalLight('#fff3de', 2.1); sun.position.set(70, 100, -12); scene.add(sun);
  // un arc-en-ciel au loin
  RAINBOW.forEach((c, i) => scene.add(mesh(new THREE.RingGeometry(318 - i * 9, 327 - i * 9, 80, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.5, fog: false, side: DS, depthWrite: false }), [40, -20, 800])));
  scene.add(mesh(new THREE.PlaneGeometry(1800, 1800), felt(GROUND, 130), [0, -0.02, 180], [-Math.PI / 2, 0, 0]));
  fields.forEach((f, i) => { const d = FIELD_Z[i + 1] - FIELD_Z[i]; scene.add(mesh(new THREE.PlaneGeometry(FIELD_W, d), cloth(feltTex(), 24, 8, f.ground), [0, 0.02, FIELD_Z[i] + d / 2], [-Math.PI / 2, 0, 0])); });
  // la place en patchwork, bordée d'une tresse et d'une grande couture
  scene.add(mesh(new THREE.CircleGeometry(PLAZA_R, 64), cloth(patchTex('plaza', PLAZA_C), 5, 5), [0, 0.04, 0], [-Math.PI / 2, 0, 0]));
  const deco = new THREE.Group();
  deco.add(braid(circlePts(PLAZA_R, 0.1, 40), { r: 0.3, turns: 70, closed: true, seg: 280, colors: [COL.coral, '#fffaf0', COL.mint] }));
  deco.add(seam(circlePts(PLAZA_R + 0.9, 0.06, 40), { n: 130, r: 0.09, closed: true, color: '#fffaf0' }));
  const mill = buildMill(); scene.add(mill.g); W.mill = mill;
  const sr = mesh(new THREE.RingGeometry(2.6, 3.2, 48), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.85 }), [SELL_POS.x, 0.07, SELL_POS.z], [-Math.PI / 2, 0, 0]);
  scene.add(sr, mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: '#fff2a0', transparent: true, opacity: 0.45 }), [SELL_POS.x, 0.06, SELL_POS.z], [-Math.PI / 2, 0, 0])); W.sellRing = sr;
  for (const [p, color, title, mk] of [[TOOL_STALL, COL.coral, 'Outils et sacs', buildMole], [GEM_STALL, '#7fb6f5', 'Gemmes', buildOwl]]) {
    const s = buildStall(color, title), who = mk(); s.position.set(p.x, 0, p.z); s.rotation.y = Math.atan2(SELL_POS.x - p.x, SELL_POS.z + 2 - p.z);
    W.anims.push((t) => { who.position.y = 1.95 + Math.sin(t * 1.8 + p.x) * 0.08; if (who.userData.gems) who.userData.gems.rotation.y = t * 0.8; });
    if (mk === buildOwl) ['#5fe0ff', '#ff6fc0', '#7dff8a'].forEach((c, i) => s.add(outline(mesh(G.octa(0.22), toon(c, { emissive: c, emissiveIntensity: 0.4 }), [-1 + i, 1.5, 0.75]), 0.02)));
    else { const y1 = yarnBall(0.22, COL.sky, false); y1.position.set(1.2, 1.45, 0.7); const y2 = spool(0.4, 0.2, COL.coral, 0.02); y2.position.set(-1.2, 1.23, 0.75); s.add(y1, y2); }
    compact(s); compact(who, [who.userData.gems]); who.position.set(0, 1.95, -0.8); s.add(who); scene.add(s);
  }
  for (const [o, an, r] of [[bench(), -0.75, 17], [bench(), 0.75, 17], [bench(), Math.PI - 0.4, 17], [bench(), Math.PI + 0.4, 17], [bigSpool(COL.lilac), -1.3, 19], [bigSpool(COL.sky), -1.42, 20.6], [bigSpool(COL.mint), 1.4, 19.5],
    [pot('#ff9fb6', COL.coral), -0.42, 19.5], [pot('#8fc8ff', COL.butter), 0.42, 19.5], [pot('#b79bff', COL.lilac), 2.3, 18], [pot('#8fe0b4', '#ffb27a'), -2.3, 18], [pinCushion(), 1.75, 18.5], [bigYarn(), -2.85, 20], [pinCushion(), -1.95, 19]]) {
    o.position.set(Math.sin(an) * r, 0, Math.cos(an) * r); o.rotation.y = an + Math.PI; deco.add(o);
  }
  scene.add(compact(deco));
  const HW = FIELD_W / 2;
  const hedges = buildHedges([[-PLAZA_HALF, PLAZA_BACK, PLAZA_HALF, PLAZA_BACK], [-PLAZA_HALF, PLAZA_BACK, -PLAZA_HALF, FIELD_Z[0]], [PLAZA_HALF, PLAZA_BACK, PLAZA_HALF, FIELD_Z[0]], [-HW, FIELD_Z[0], -PLAZA_HALF, FIELD_Z[0]], [PLAZA_HALF, FIELD_Z[0], HW, FIELD_Z[0]], [-HW, FIELD_Z[0], -HW, FIELD_Z[6]], [HW, FIELD_Z[0], HW, FIELD_Z[6]]]); scene.add(hedges);
  W.anims.push((t, px, pz) => { if (px === undefined) return; for (const l of hedges.children) if (l.userData.line) { const c = l.boundingSphere.center; l.visible = Math.hypot(px - c.x, pz - c.z) < 105; } });   // le contour des pelotes ne se voit que de près
  fields.forEach((f, n) => {
    const gate = buildGate(`Champ ${n + 1} · ${f.short}`); gate.position.z = FIELD_Z[n]; scene.add(gate);
    if (n > 0) { const w = buildWall(FIELD_W + 6, WALL_H, walls[n]); w.position.z = FIELD_Z[n]; scene.add(w); W.walls[n] = w; }
    const e = egg(n), ep = new THREE.Group(); fuse(e, (t) => e.userData.update(t)); ep.position.set(9, 0, FIELD_Z[n] + 7); ep.add(e); scene.add(ep); (W.eggs ||= [])[n] = ep;
    W.anims.push((t, px = 9, pz = ep.position.z) => { e.visible = Math.hypot(px - 9, pz - ep.position.z) < 60; if (ep.visible && e.visible) e.userData.update(t + n); });   // l'œuf n'est dessiné que de près
  });
  const end = buildWall(FIELD_W + 6, WALL_H, walls[6]); end.position.z = FIELD_Z[6]; scene.add(end); W.walls[6] = end;
  // arbres-pompons, derrière les haies
  {
    const r = rng(21), trunks = [], crowns = [], tops = [], PC = ['#ffb3c7', '#bfe3a8', '#a9d8ff', '#ffe29a', '#cfb9ff', '#a8e6cf', '#ffc9a3'];
    const areas = [[-HW - 48, -HW - 6, FIELD_Z[0] - 10, FIELD_Z[6] + 30, 3], [HW + 6, HW + 48, FIELD_Z[0] - 10, FIELD_Z[6] + 30, 3], [-HW - 45, -PLAZA_HALF - 5, PLAZA_BACK - 40, FIELD_Z[0] - 6, 1.6], [PLAZA_HALF + 5, HW + 45, PLAZA_BACK - 40, FIELD_Z[0] - 6, 1.6], [-PLAZA_HALF - 5, PLAZA_HALF + 5, PLAZA_BACK - 40, PLAZA_BACK - 6, 0.7]];
    const tot = areas.reduce((x, y) => x + y[4], 0);
    for (let i = 0; i < 300; i++) {
      let w = r() * tot, A = areas[0]; for (const ar of areas) { if (w < ar[4]) { A = ar; break; } w -= ar[4]; }
      const x = A[0] + r() * (A[1] - A[0]), z = A[2] + r() * (A[3] - A[2]), s = 0.85 + r() * 0.9, c = PC[Math.floor(r() * PC.length)];
      trunks.push([x, 1.9 * s, z, s, s, s, 0]); crowns.push([x, 5.4 * s, z, 2.5 * s, 2.4 * s, 2.5 * s, r() * 6, c]);
      if (i % 3 === 0) tops.push([x, 8.6 * s, z, 1.35 * s, 1.35 * s, 1.35 * s, r() * 6, PC[Math.floor(r() * PC.length)]]);
    }
    const tr = mergeGeometries(Array.from({ length: 6 }, (_, i) => colored(new THREE.CylinderGeometry(0.36, 0.38, 0.64, 8, 1, true), i % 2 ? '#fffaf0' : '#ff9fb0', T(0, -1.6 + i * 0.64, 0))));   // un tronc en sucre d'orge
    const part = (a) => (a[0] > 0 ? 'd' : 'g') + Math.floor((a[2] + 60) / 120), tm = toon('#ffffff', { vertexColors: true }), cm = cloth(furTex(), 2, 2, '#ffffff'), all = crowns.concat(tops);
    for (const k of new Set(trunks.map(part))) scene.add(instances(tr, tm, trunks.filter(a => part(a) === k)), instances(pomGeo(2), cm, all.filter(a => part(a) === k)));
  }
  // de grandes collines tricotées et cousues, tout autour
  {
    const r = rng(77), K = [['#a8dba0', '#8fcf9a'], ['#f7c0cf', '#ffd6df'], ['#b7d8f7', '#d3e8fb'], ['#d6c4f5', '#e6daf9'], ['#fbe3a6', '#fdefca']];
    const spots = []; for (let i = 0; i < 11; i++) for (const s of [-1, 1]) spots.push([s * (190 + r() * 90), -90 + i * 62 + r() * 25]);
    for (let i = 0; i < 7; i++) spots.push([-240 + i * 80, 500 + r() * 70], [-240 + i * 80, -190 - r() * 60]);
    const hills = new THREE.Group();
    spots.forEach(([x, z], i) => {
      const [c1, c2] = K[Math.floor(r() * 5)], R = 48 + r() * 34, h = 0.42 + r() * 0.28;
      const m = i % 4 === 3 ? cloth(patchTex('hill', ['#c4e8b4', '#f9cdd8', '#c6e0f8', '#fbe9b8', '#dccff6']), 5, 2.5) : cloth(knitTex('hill' + c1, 8, 16, (c, y) => (y % 8 > 4 ? c2 : c1)), 9, 2);
      const hill = mesh(new THREE.SphereGeometry(R, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, [x, -1.5, z], [0, r() * 6, 0], [1, h, 1]); hills.add(hill);
      if (i % 3 === 0) { const p = pompon(5 + r() * 3, BALL_COLORS[i % 6], 0.15); p.position.set(x, R * h - 0.5, z); hills.add(p); }
    });
    scene.add(compact(hills));
  }
  // nuages en coton
  W.clouds = [];
  { const r = rng(5), m = cloth(furTex(), 2, 2, '#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.4, fog: false }); for (let i = 0; i < 20; i++) { const c = new THREE.Group(); for (let k = 0; k < 5; k++) c.add(mesh(pomGeo(2), m, [k * 5 - 10 + r() * 2, r() * 3 - (Math.abs(k - 2) * 1.2), r() * 3], [r(), r(), r()], 5.5 - Math.abs(k - 2) * 1.1 + r() * 1.5)); compact(c); c.position.set(-360 + r() * 720, 85 + r() * 45, -120 + r() * 700); scene.add(c); W.clouds.push(c); } }
  W.update = (dt, t) => { for (const f of W.anims) f(t); W.sellRing.material.opacity = 0.6 + Math.sin(t * 3) * 0.25; for (const c of W.clouds) { c.position.x += dt * 1.2; if (c.position.x > 360) c.position.x = -360; } };
  return W;
}
