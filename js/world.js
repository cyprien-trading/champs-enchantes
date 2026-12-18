// Les mondes : la Prairie (dessinée ici) et les Collines de laine (laine.js). Ciel, sol, place du moulin, échoppes, champs en ligne derrière des murs, œufs, décor.
import * as THREE from 'three';
import { WORLDS, NEXT_NAMES, PLAZA_R, PLAZA_HALF, PLAZA_BACK, FIELD_W, FIELD_Z, WALL_H, SELL_POS, fmt } from './data.js';
import { G, toon, mesh, outline, textSprite, textTexture, glowTexture, animateSpirit } from './models.js';
import { buildEggDisplay } from './oeufs3d.js';
import { buildLaine, buildPortal, fitSize } from './laine.js';

// Les portes sont toutes alignées au milieu des champs (x = 0) ; la porte n est à l'entrée du champ n.
export function gatePos(n, extra = 0) { return { x: 0, z: FIELD_Z[n] + extra }; }
export function eggPos(n) { return { x: 9, z: FIELD_Z[n] + 7 }; }
// Champ où se trouve un point (-1 : espace du moulin ou hors du monde)
export function zoneAt(x, z) {
  if (z < FIELD_Z[0] || z >= FIELD_Z[6] || Math.abs(x) > FIELD_W / 2) return -1;
  for (let k = 0; k < 6; k++) if (z < FIELD_Z[k + 1]) return k;
  return -1;
}
export const TOOL_STALL = { x: -12.5, z: 5 };
export const GEM_STALL = { x: 12.5, z: 5 };

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- particules (brins coupés, étincelles) ----------
export class Particles {
  constructor(scene, max = 600) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.grav = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.28, vertexColors: true, map: glowTexture(), transparent: true, depthWrite: false, alphaTest: 0.05 }));
    this.points.frustumCulled = false;
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -999;
    scene.add(this.points);
    this.cursor = 0;
  }
  emit(x, y, z, color, count = 4, speed = 2.5, up = 3, grav = 9, life = 0.7) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      this.vel[i * 3] = Math.cos(a) * s; this.vel[i * 3 + 1] = up * (0.5 + Math.random() * 0.7); this.vel[i * 3 + 2] = Math.sin(a) * s;
      this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
      this.life[i] = life * (0.7 + Math.random() * 0.5); this.grav[i] = grav;
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.05) { this.pos[i * 3 + 1] = 0.05; this.vel[i * 3] *= 0.5; this.vel[i * 3 + 2] *= 0.5; }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// ---------- éléments du décor ----------
function pavesTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = '#c9b48f'; x.fillRect(0, 0, 256, 256);
  const r = rng(3);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const off = row % 2 ? 16 : 0;
    const v = 200 + Math.floor(r() * 30);
    x.fillStyle = `rgb(${v},${v - 20},${v - 50})`;
    x.beginPath(); x.roundRect(col * 32 + off + 2, row * 32 + 2, 28, 28, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Grosses pierres taillées pour les murs des champs fermés
function stoneTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = '#6f6458'; x.fillRect(0, 0, 256, 256);
  const r = rng(17);
  for (let row = 0; row < 4; row++) for (let col = -1; col < 4; col++) {
    const off = row % 2 ? 32 : 0;
    const v = 170 + Math.floor(r() * 40);
    x.fillStyle = `rgb(${v},${v - 12},${v - 30})`;
    x.beginPath(); x.roundRect(col * 64 + off + 3, row * 64 + 3, 58, 58, 14); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.beginPath(); x.roundRect(col * 64 + off + 9, row * 64 + 8, 30, 10, 5); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Haies qui bordent le monde : un long pavé vert et des boules de feuillage par-dessus
function buildHedges(scene, segments) {
  const H = 2.8, T = 1.8, mat = toon('#3f8f34');
  const bumps = [];
  for (const [x1, z1, x2, z2] of segments) {
    const len = Math.hypot(x2 - x1, z2 - z1), a = Math.atan2(x2 - x1, z2 - z1);
    const box = outline(mesh(G.box(T, H, len + T), mat, [(x1 + x2) / 2, H / 2, (z1 + z2) / 2], [0, a, 0]), 0.05);
    scene.add(box);
    const n = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i <= n; i++) bumps.push([x1 + (x2 - x1) * (i / n), z1 + (z2 - z1) * (i / n)]);
  }
  const im = new THREE.InstancedMesh(G.sphere(1.25, 10, 8), toon('#4a9e3a'), bumps.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), r = rng(31);
  bumps.forEach(([x, z], i) => { const k = 0.8 + r() * 0.35; p.set(x, H - 0.1, z); s.set(k, k * 0.8, k); m4.compose(p, q, s); im.setMatrixAt(i, m4); });
  im.computeBoundingSphere(); scene.add(im);
}

function buildMill() {
  const g = new THREE.Group();
  g.add(outline(mesh(G.cyl(3.2, 4.3, 11, 20), toon('#f4efe4'), [0, 5.5, 0]), 0.08));
  g.add(outline(mesh(G.cone(4.3, 4.2, 20), toon('#e2483a'), [0, 13.1, 0]), 0.08));
  g.add(mesh(G.cyl(4.35, 4.35, 0.5, 20, true), toon('#c9bda6'), [0, 0.25, 0]));
  g.add(outline(mesh(G.box(1.8, 2.8, 0.4), toon('#8a5230'), [0, 1.4, 4.05]), 0.05));
  g.add(mesh(G.cyl(0.9, 0.9, 0.4, 16, false), toon('#8a5230'), [0, 2.8, 4.05], [Math.PI / 2, 0, 0], [1, 1, 1]));
  for (const [y, a] of [[5.5, 0.6], [8, -0.5], [5, 2.6], [8.2, -2.4]]) {
    const r = 4.3 - (y / 11) * 1.1 + 0.02;
    const w = mesh(G.box(0.9, 1.2, 0.2), toon('#6fb8e8'), [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0]);
    outline(w, 0.05); g.add(w);
  }
  // ailes
  const wings = new THREE.Group(); wings.position.set(0, 10.2, 3.9); g.add(wings);
  wings.add(outline(mesh(G.cyl(0.55, 0.55, 0.6, 14), toon('#8a5230'), null, [Math.PI / 2, 0, 0]), 0.05));
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2 + 0.3; wings.add(arm);
    arm.add(outline(mesh(G.box(0.3, 7.5, 0.25), toon('#8a5230'), [0, 3.9, 0.3]), 0.04));
    arm.add(outline(mesh(G.box(1.9, 5.6, 0.08), toon('#fff9ec'), [0.95, 4.6, 0.32]), 0.04));
    for (let k = 0; k < 4; k++) arm.add(mesh(G.box(1.9, 0.06, 0.1), toon('#8a5230'), [0.95, 2.2 + k * 1.6, 0.36]));
  }
  return { g, wings };
}

function buildStall(colorA, title) {
  const g = new THREE.Group();
  g.add(outline(mesh(G.box(4.2, 1.1, 1.2), toon('#b77a45'), [0, 0.55, 0.6]), 0.05));
  g.add(mesh(G.box(4.3, 0.12, 1.3), toon('#8a5230'), [0, 1.14, 0.6]));
  for (const [x, z] of [[-2, 0.1], [2, 0.1], [-2, -1.6], [2, -1.6]]) g.add(outline(mesh(G.cyl(0.1, 0.1, 3.2, 8), toon('#8a5230'), [x, 1.6, z]), 0.04));
  for (let i = 0; i < 8; i++) {
    const s = mesh(G.box(0.56, 0.08, 2.6), toon(i % 2 ? '#ffffff' : colorA), [-1.96 + i * 0.56, 3.25, -0.6], [-0.22, 0, 0]);
    outline(s, 0.03); g.add(s);
  }
  for (let i = 0; i < 8; i++) g.add(mesh(G.sphere(0.28, 10, 6), toon(i % 2 ? '#ffffff' : colorA), [-1.96 + i * 0.56, 2.95, 0.72], null, [1, 0.7, 0.4]));
  const sign = textSprite(title, 4.2, { bg: '#fff4c2', color: '#3a2816', stroke: false, size: 64 });
  sign.position.set(0, 4.25, 0.2); g.add(sign);
  return g;
}

function buildMole() {
  const g = new THREE.Group();
  g.add(outline(mesh(G.sphere(0.95, 22, 16), toon('#8f7a6a', { emissive: '#8f7a6a', emissiveIntensity: 0.08 })), 0.04));
  g.add(mesh(G.sphere(0.7, 18, 12), toon('#c7b39f'), [0, -0.15, 0.42], null, [1, 1, 0.6]));
  g.add(outline(mesh(G.box(1.0, 0.9, 0.1), toon('#7a4a26'), [0, -0.3, 0.86], [-0.15, 0, 0]), 0.03));
  for (const s of [-1, 1]) {
    g.add(mesh(G.torus(0.2, 0.04, 6, 18), toon('#3a2816'), [0.24 * s, 0.25, 0.86]));
    g.add(mesh(G.circle(0.19, 16), new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.45 }), [0.24 * s, 0.25, 0.85]));
    g.add(mesh(G.sphere(0.07, 8, 6), toon('#1e140c'), [0.24 * s, 0.25, 0.8]));
    g.add(outline(mesh(G.sphere(0.22, 10, 8), toon('#c7b39f'), [0.85 * s, -0.25, 0.55]), 0.03));
  }
  g.add(mesh(G.box(0.12, 0.04, 0.04), toon('#3a2816'), [0, 0.25, 0.88]));
  g.add(outline(mesh(G.sphere(0.14, 10, 8), toon('#ff8fa0'), [0, 0.0, 0.95]), 0.03));
  return g;
}

function buildOwl() {
  const g = new THREE.Group();
  g.add(outline(mesh(G.sphere(0.9, 22, 16), toon('#b08a5a', { emissive: '#b08a5a', emissiveIntensity: 0.08 }), null, null, [1, 1.05, 1]), 0.04));
  g.add(mesh(G.sphere(0.65, 18, 12), toon('#ecdcbc'), [0, -0.2, 0.4], null, [1, 1, 0.6]));
  for (const s of [-1, 1]) {
    g.add(mesh(G.sphere(0.3, 14, 10), toon('#ffffff'), [0.32 * s, 0.3, 0.68], null, [1, 1, 0.5]));
    g.add(mesh(G.sphere(0.17, 12, 8), toon('#ffb21f'), [0.32 * s, 0.3, 0.78], null, [1, 1, 0.5]));
    g.add(mesh(G.sphere(0.1, 10, 8), toon('#1e140c'), [0.32 * s, 0.3, 0.84], null, [1, 1, 0.5]));
    g.add(outline(mesh(G.cone(0.16, 0.45, 8), toon('#8f6a3a'), [0.5 * s, 0.92, 0], [0, 0, -0.35 * s]), 0.03));
    g.add(outline(mesh(G.sphere(0.32, 10, 8), toon('#9a7444'), [0.85 * s, -0.1, 0], null, [0.4, 1, 0.8]), 0.03));
  }
  g.add(mesh(G.torus(0.33, 0.035, 6, 20), toon('#ffd23a'), [0.32, 0.3, 0.86]));
  g.add(mesh(G.cyl(0.012, 0.012, 0.6, 4), toon('#ffd23a'), [0.6, 0.0, 0.8], [0, 0, 0.5]));
  g.add(outline(mesh(G.cone(0.1, 0.22, 6), toon('#ff9a2a'), [0, 0.08, 0.92], [Math.PI / 2 + 0.3, 0, 0]), 0.02));
  const gems = new THREE.Group(); g.add(gems);
  ['#5fe0ff', '#ff6fc0', '#7dff8a', '#ffd23a'].forEach((c, i) => {
    const a = (i / 4) * Math.PI * 2;
    gems.add(outline(mesh(G.octa(0.2), toon(c, { emissive: c, emissiveIntensity: 0.5 }), [Math.cos(a) * 1.4, 0.4 + (i % 2) * 0.4, Math.sin(a) * 1.4]), 0.025));
  });
  g.userData.gems = gems;
  return g;
}

function bench() {
  const g = new THREE.Group();
  g.add(outline(mesh(G.box(2.2, 0.12, 0.6), toon('#b77a45'), [0, 0.55, 0]), 0.03));
  g.add(outline(mesh(G.box(2.2, 0.5, 0.1), toon('#b77a45'), [0, 0.9, -0.28], [-0.15, 0, 0]), 0.03));
  for (const x of [-0.9, 0.9]) g.add(mesh(G.box(0.12, 0.55, 0.5), toon('#6a6a6a'), [x, 0.27, 0]));
  return g;
}
function barrel() {
  const g = new THREE.Group();
  g.add(outline(mesh(G.cyl(0.5, 0.5, 1.1, 14), toon('#a86a3a'), [0, 0.55, 0]), 0.04));
  for (const y of [0.2, 0.9]) g.add(mesh(G.torus(0.51, 0.04, 4, 18), toon('#6a6a6a'), [0, y, 0], [Math.PI / 2, 0, 0]));
  return g;
}
function pot(color) {
  const g = new THREE.Group();
  g.add(outline(mesh(G.cyl(0.45, 0.32, 0.6, 12), toon('#d9774a'), [0, 0.3, 0]), 0.04));
  for (let i = 0; i < 5; i++) { const a = i * 1.3; g.add(outline(mesh(G.sphere(0.2, 10, 8), toon(color), [Math.cos(a) * 0.22, 0.75 + (i % 2) * 0.12, Math.sin(a) * 0.22]), 0.03)); }
  g.add(mesh(G.sphere(0.35, 10, 8), toon('#4f9e34'), [0, 0.6, 0], null, [1, 0.5, 1]));
  return g;
}

// ---------- construction des mondes ----------
// Chaque monde a sa propre scène. Le dernier mur annonce le monde suivant, et devient un portail une fois payé.
export function buildWorld(n) {
  const scene = new THREE.Scene(), W = { n, scene, gates: [], walls: [], eggs: [], anims: [] };
  (n === 2 ? laineWorld : prairieWorld)(scene, W);
  return finish(scene, W);
}
// ce qui est écrit sur le dernier mur
const endLines = (n) => (WORLDS[n + 1] ? [WORLDS[n + 1].name, `${fmt(WORLDS[n].portal)} ${WORLDS[n].coins}`] : [NEXT_NAMES[n + 1], 'bientôt']);

function laineWorld(scene, W) {
  const { rings, barriers, eggs } = WORLDS[2];
  const L = buildLaine(scene, { FIELD_W, FIELD_Z, PLAZA_R, PLAZA_HALF, PLAZA_BACK, WALL_H, SELL_POS, TOOL_STALL, GEM_STALL, fields: rings,
    walls: [...rings.map((r, i) => [`Champ ${i + 1} · ${r.short}`, `${fmt(barriers[i])} pièces`]), endLines(2)], egg: (k) => buildEggDisplay(2, k) });
  Object.assign(W, { sky: L.sky, mill: L.mill, sellRing: L.sellRing, clouds: L.clouds, anims: L.anims, end: L.walls[6] });
  for (let n = 1; n < 6; n++) W.walls[n] = { group: L.walls[n], sinking: -1, gone: false };
  L.eggs.forEach((socle, n) => {
    const label = textSprite([eggs[n].name, `${fmt(eggs[n].price)} pièces`], 3.8, { size: fitSize(eggs[n].name, 56), colors: ['#ffffff', '#ffd0dc'] });
    label.position.y = 3.6; socle.add(label); W.eggs[n] = { group: socle, pos: eggPos(n) };
  });
}

function prairieWorld(scene, W) {
  const { rings: RINGS, barriers: BARRIER_PRICES, eggs: EGGS } = WORLDS[1];
  // ciel
  const skyGeo = new THREE.SphereGeometry(600, 24, 12);
  const cols = [], pos = skyGeo.attributes.position, top = new THREE.Color('#4fa8ec'), hor = new THREE.Color('#d6f0ff');
  for (let i = 0; i < pos.count; i++) { const t = Math.max(0, pos.getY(i) / 600); const c = hor.clone().lerp(top, Math.pow(t, 0.6)); cols.push(c.r, c.g, c.b); }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(sky); W.sky = sky;
  scene.fog = new THREE.Fog('#d6f0ff', 130, 360);
  scene.add(new THREE.HemisphereLight('#e6f6ff', '#7caa4a', 1.7));
  const sun = new THREE.DirectionalLight('#fff3d6', 2.3); sun.position.set(60, 100, 40); scene.add(sun);

  // sol : une grande prairie, puis un rectangle de couleur par champ
  const ground = mesh(new THREE.PlaneGeometry(1400, 1400), toon('#79b94c'), [0, 0, 180], [-Math.PI / 2, 0, 0]); scene.add(ground);
  RINGS.forEach((r, i) => {
    const d = FIELD_Z[i + 1] - FIELD_Z[i];
    scene.add(mesh(new THREE.PlaneGeometry(FIELD_W, d), toon(r.ground), [0, 0.01 + i * 0.002, FIELD_Z[i] + d / 2], [-Math.PI / 2, 0, 0]));
  });
  const plaza = mesh(new THREE.CircleGeometry(PLAZA_R, 64), new THREE.MeshToonMaterial({ map: pavesTexture(), gradientMap: toon('#fff').gradientMap }), [0, 0.03, 0], [-Math.PI / 2, 0, 0]);
  scene.add(plaza);

  // moulin
  const mill = buildMill(); scene.add(mill.g); W.mill = mill;
  // zone de vente
  const sellRing = mesh(new THREE.RingGeometry(2.6, 3.2, 48), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.85 }), [SELL_POS.x, 0.05, SELL_POS.z], [-Math.PI / 2, 0, 0]);
  const sellDisc = mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: '#fff2a0', transparent: true, opacity: 0.35 }), [SELL_POS.x, 0.045, SELL_POS.z], [-Math.PI / 2, 0, 0]);
  scene.add(sellRing, sellDisc); W.sellRing = sellRing;

  // échoppes
  for (const [p, color, title, merchant] of [[TOOL_STALL, '#e9513f', 'Outils et sacs', buildMole()], [GEM_STALL, '#3d9be0', 'Gemmes', buildOwl()]]) {
    const s = buildStall(color, title);
    s.position.set(p.x, 0, p.z);
    s.rotation.y = Math.atan2(SELL_POS.x - p.x, SELL_POS.z + 2 - p.z);
    merchant.position.set(0, 1.9, -0.8); s.add(merchant);
    scene.add(s);
    W.anims.push((t) => { merchant.position.y = 1.9 + Math.sin(t * 1.8 + p.x) * 0.08; if (merchant.userData.gems) merchant.userData.gems.rotation.y = t * 0.8; });
  }
  // présentoirs
  const toolSt = scene.children[scene.children.length - 2];
  toolSt.add(outline(mesh(G.torus(0.3, 0.05, 4, 12, Math.PI * 1.2), toon('#c9d2d9'), [-1, 1.35, 0.7], [0.3, 0, 0.4]), 0.02));
  toolSt.add(outline(mesh(G.cyl(0.25, 0.2, 0.35, 10), toon('#d9a95a'), [1.1, 1.38, 0.7]), 0.02));
  const gemSt = scene.children[scene.children.length - 1];
  ['#5fe0ff', '#ff6fc0', '#7dff8a'].forEach((c, i) => gemSt.add(outline(mesh(G.octa(0.22), toon(c, { emissive: c, emissiveIntensity: 0.4 }), [-1 + i, 1.45, 0.7]), 0.02)));

  // décor de la place
  const deco = [[bench(), -0.75, 17], [bench(), 0.75, 17], [bench(), Math.PI - 0.4, 17], [barrel(), -1.35, 19], [barrel(), -1.42, 20.5], [barrel(), 1.4, 19.5],
    [pot('#ff6f91'), -0.45, 19], [pot('#ffd23a'), 0.45, 19], [pot('#9a7fd8'), 2.3, 18], [pot('#ff8a3c'), -2.3, 18], [bench(), Math.PI + 0.4, 17], [pot('#ffffff'), Math.PI, 20]];
  for (const [o, a, r] of deco) { o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = a + Math.PI; scene.add(o); }

  // haies autour de l'espace du moulin et le long des champs (plus de cailloux autour de la place)
  const HW = FIELD_W / 2;
  buildHedges(scene, [
    [-PLAZA_HALF, PLAZA_BACK, PLAZA_HALF, PLAZA_BACK],
    [-PLAZA_HALF, PLAZA_BACK, -PLAZA_HALF, FIELD_Z[0]],
    [PLAZA_HALF, PLAZA_BACK, PLAZA_HALF, FIELD_Z[0]],
    [-HW, FIELD_Z[0], -PLAZA_HALF, FIELD_Z[0]],
    [PLAZA_HALF, FIELD_Z[0], HW, FIELD_Z[0]],
    [-HW, FIELD_Z[0], -HW, FIELD_Z[6]],
    [HW, FIELD_Z[0], HW, FIELD_Z[6]],
  ]);

  // portes alignées, murs devant les champs fermés, œufs
  const stoneTex = stoneTexture(); stoneTex.repeat.set((FIELD_W + 6) / 8, WALL_H / 8);
  const wallMat = new THREE.MeshToonMaterial({ map: stoneTex, gradientMap: toon('#fff').gradientMap });
  const capMat = toon('#b9ad9a'), woodMat = toon('#8a5230'), ironMat = toon('#4a4038');
  const buildWall = (z, lines) => {
    const wall = new THREE.Group(); wall.position.set(0, 0, z); scene.add(wall);
    wall.add(outline(mesh(G.box(FIELD_W + 6, WALL_H, 1.4), wallMat, [0, WALL_H / 2, 0]), 0.06));
    wall.add(outline(mesh(G.box(FIELD_W + 7, 0.6, 2.0), capMat, [0, WALL_H + 0.3, 0]), 0.05));
    const n = Math.floor((FIELD_W + 6) / 4.4), crenels = new THREE.InstancedMesh(G.box(2.2, 1.6, 1.7), capMat, n);
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) { p.set(-(FIELD_W + 6) / 2 + 2.2 + i * 4.4, WALL_H + 1.4, 0); m4.compose(p, q, one); crenels.setMatrixAt(i, m4); }
    crenels.computeBoundingSphere(); wall.add(crenels);
    // grande porte en bois côté joueur (avec les panneaux, dans un groupe à part : le portail prend leur place)
    const door = wall.userData.door = new THREE.Group(); wall.add(door);
    door.add(outline(mesh(G.box(7, 8.5, 0.4), woodMat, [0, 4.25, -0.85]), 0.05));
    for (const y of [1.6, 4.25, 6.9]) door.add(mesh(G.box(7.1, 0.35, 0.1), ironMat, [0, y, -1.08]));
    door.add(mesh(G.box(0.12, 8.5, 0.1), ironMat, [0, 4.25, -1.08]));
    for (const s of [-1, 1]) door.add(mesh(G.torus(0.35, 0.07, 6, 14), ironMat, [0.9 * s, 3.6, -1.12]));
    const opts = { bg: '#ffe07a', color: '#3a2816', stroke: false, size: fitSize(lines, 58), colors: ['#3a2816', '#8a3a10'] };
    const big = textSprite(lines, 10, opts); big.position.set(0, 10.4, -1.6); door.add(big);
    for (const s of [-1, 1]) { const sm = textSprite(lines, 8, opts); sm.position.set(55 * s, 7, -1.6); door.add(sm); }
    return wall;
  };
  RINGS.forEach((ring, n) => {
    const z = FIELD_Z[n];
    // l'arche de la porte reste en place une fois le champ ouvert
    const gate = new THREE.Group(); gate.position.set(0, 0, z); scene.add(gate);
    for (const s of [-1, 1]) gate.add(outline(mesh(G.box(0.5, 4.4, 0.5), toon('#ffffff'), [3.3 * s, 2.2, 0]), 0.05));
    gate.add(outline(mesh(G.box(7.4, 0.5, 0.55), toon('#ffffff'), [0, 4.5, 0]), 0.05));
    const sign = textSprite([`Champ ${n + 1} · ${ring.crop}`], 4.6, { bg: '#fff4c2', color: '#3a2816', stroke: false, size: 60 });
    sign.position.set(0, 5.6, 0); gate.add(sign);
    W.gates[n] = { n, group: gate, sign };
    if (n > 0) W.walls[n] = { group: buildWall(z, [`Champ ${n + 1} · ${ring.crop}`, `${fmt(BARRIER_PRICES[n])} pièces`]), sinking: -1, gone: false };
    // œuf sur son socle, juste après l'entrée du champ
    const ep = eggPos(n);
    const socle = new THREE.Group(); socle.position.set(ep.x, 0, ep.z); scene.add(socle);
    const display = buildEggDisplay(1, n); socle.add(display);
    const label = textSprite([EGGS[n].name, `${fmt(EGGS[n].price)} pièces`], 3.8, { size: 56, colors: ['#ffffff', '#ffe07a'] });
    label.position.y = 3.5; socle.add(label);
    W.eggs[n] = { group: socle, pos: ep };
    // l'œuf n'est dessiné que de près (son nom se voit de loin) : il a beaucoup de détails
    W.anims.push((t, px, pz) => { display.visible = Math.hypot(px - ep.x, pz - ep.z) < 75; if (socle.visible && display.visible) display.userData.update(t + n); });
  });
  // le bout de la Prairie : le mur qui deviendra le portail
  W.end = buildWall(FIELD_Z[6], endLines(1));

  // arbres et buissons tout autour, au-delà des haies
  {
    const r = rng(21), N = 420, HW = FIELD_W / 2;
    // zones où planter : les côtés des champs, les côtés et le fond de l'espace du moulin, le bout du monde
    const areas = [
      [-HW - 45, -HW - 6, FIELD_Z[0] - 10, FIELD_Z[6] + 30, 3], [HW + 6, HW + 45, FIELD_Z[0] - 10, FIELD_Z[6] + 30, 3],
      [-HW - 45, -PLAZA_HALF - 5, PLAZA_BACK - 40, FIELD_Z[0] - 6, 1.4], [PLAZA_HALF + 5, HW + 45, PLAZA_BACK - 40, FIELD_Z[0] - 6, 1.4],
      [-PLAZA_HALF - 5, PLAZA_HALF + 5, PLAZA_BACK - 40, PLAZA_BACK - 6, 0.6], [-HW - 45, HW + 45, FIELD_Z[6] + 8, FIELD_Z[6] + 45, 1.2],
    ];
    const tot = areas.reduce((a, b) => a + b[4], 0);
    const trunks = new THREE.InstancedMesh(G.cyl(0.35, 0.5, 3, 6), toon('#8a5a32'), N);
    const crowns = new THREE.InstancedMesh(G.ico(2.4, 1), toon('#4f9e34'), N);
    crowns.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      let w = r() * tot, A = areas[0];
      for (const ar of areas) { if (w < ar[4]) { A = ar; break; } w -= ar[4]; }
      const x = A[0] + r() * (A[1] - A[0]), z = A[2] + r() * (A[3] - A[2]), sc = 0.8 + r() * 0.9;
      p.set(x, 1.5 * sc, z); s.set(sc, sc, sc); q.identity(); m4.compose(p, q, s); trunks.setMatrixAt(i, m4);
      p.y = 4.6 * sc; s.set(sc, sc * (0.9 + r() * 0.3), sc); m4.compose(p, q, s); crowns.setMatrixAt(i, m4);
      c.set(['#4f9e34', '#5fb040', '#3f8a2c', '#6cbf4a'][i % 4]); crowns.setColorAt(i, c);
    }
    trunks.computeBoundingSphere(); crowns.computeBoundingSphere();
    scene.add(trunks, crowns);
  }
  // nuages
  W.clouds = [];
  {
    const r = rng(5), mat = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: toon('#fff').gradientMap, emissive: '#ffffff', emissiveIntensity: 0.35, fog: false });
    for (let i = 0; i < 20; i++) {
      const cl = new THREE.Group();
      for (let k = 0; k < 5; k++) cl.add(mesh(G.sphere(1, 12, 8), mat, [k * 4 - 8 + r() * 2, r() * 2, r() * 3], null, 4 + r() * 3));
      cl.position.set(-360 + r() * 720, 70 + r() * 40, -120 + r() * 600);
      scene.add(cl); W.clouds.push(cl);
    }
  }
}

// ---------- ce que tous les mondes ont : flèche, balise, particules, portail, et l'animation ----------
function finish(scene, W) {
  // flèche du tutoriel et balise
  {
    const arrow = new THREE.Group();
    const am = new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.9, depthWrite: false });
    const sh = new THREE.Shape(); sh.moveTo(0, 1.2); sh.lineTo(0.8, 0.2); sh.lineTo(0.3, 0.2); sh.lineTo(0.3, -0.9); sh.lineTo(-0.3, -0.9); sh.lineTo(-0.3, 0.2); sh.lineTo(-0.8, 0.2); sh.closePath();
    const a = mesh(new THREE.ShapeGeometry(sh), am, [0, 0, 0], [-Math.PI / 2, 0, 0]); arrow.add(a);
    arrow.visible = false; scene.add(arrow); W.arrow = arrow;
    const beacon = new THREE.Group();
    beacon.add(mesh(G.cyl(0.9, 0.9, 30, 16, true), new THREE.MeshBasicMaterial({ color: '#fff2a0', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }), [0, 15, 0]));
    beacon.add(mesh(new THREE.RingGeometry(1.2, 1.7, 32), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.8, depthWrite: false }), [0, 0.08, 0], [-Math.PI / 2, 0, 0]));
    beacon.visible = false; scene.add(beacon); W.beacon = beacon;
  }

  W.particles = new Particles(scene);
  // le dernier mur s'ouvre : sa porte et ses panneaux laissent place au portail vers le monde suivant
  W.openPortal = (instant) => {
    if (W.portal) return;
    if (W.end.userData.door) W.end.userData.door.visible = false;
    const p = W.portal = buildPortal([WORLDS[W.n + 1].name, 'Traverse !']);
    p.position.set(0, 0, FIELD_Z[6] - 1.1); p.rotation.y = Math.PI; scene.add(p);
    W.portalT = instant ? 1 : 0; if (!instant) p.scale.setScalar(0.01);
    W.anims.push((t, px, pz) => { p.visible = pz > FIELD_Z[3]; if (p.visible) p.userData.update(t); });
  };
  W.update = (dt, t, px = 0, pz = 0) => {
    for (const f of W.anims) f(t, px, pz);
    W.sellRing.material.opacity = 0.6 + Math.sin(t * 3) * 0.25;
    for (const cl of W.clouds) { cl.position.x += dt * 1.2; if (cl.position.x > 360) cl.position.x = -360; }
    if (W.portal && W.portalT < 1) { W.portalT = Math.min(1, W.portalT + dt / 1.1); const k = W.portalT - 1; W.portal.scale.setScalar(Math.max(0.01, 1 + 2.4 * k * k * k + 1.4 * k * k)); }
    for (const n in W.walls) {
      const w = W.walls[n];
      if (w.sinking >= 0 && !w.gone) {
        w.sinking += dt;
        const k = Math.min(1, w.sinking / 2.2);
        w.group.position.y = -(WALL_H + 2.5) * k * k;
        w.group.position.x = Math.sin(t * 40) * 0.12 * (1 - k);
        if (k >= 1) { w.gone = true; w.group.visible = false; }
      }
    }
    if (W.beacon.visible) W.beacon.children[1].scale.setScalar(1 + Math.sin(t * 4) * 0.15);
    W.particles.update(dt);
  };
  return W;
}

// Ouvre visuellement le champ n : le mur s'enfonce dans le sol (tout de suite si instant) et l'œuf apparaît.
export function openRing(W, n, instant) {
  if (W.eggs[n]) W.eggs[n].group.visible = true;
  const w = W.walls[n]; if (!w) return;
  if (instant) { w.gone = true; w.group.visible = false; }
  else w.sinking = 0;
}
// Cache les œufs des champs encore fermés (au chargement)
export function hideLocked(W, rings) { W.eggs.forEach((e, n) => { e.group.visible = n < rings; }); }
