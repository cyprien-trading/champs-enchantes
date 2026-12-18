// Monde 2 · Les Collines de laine : les 4 outils, les 4 sacs, la pièce de feutre et les 13 fleurs rares.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, toon, mesh, outline, buildTool, buildBag } from './models.js';
import { Q, COL, RAINBOW, rng, cloth, felt, fur, yarnMat, knitTex, patchTex, quiltTex, seam, button, needle, spool, pompon, yarnBall, braid, heartShape } from './laine.js';

const DS = THREE.DoubleSide, GREY = '#cfd8e0', STEEL = '#b4c0ca';
const grp = (pos, rot, parent) => { const g = new THREE.Group(); if (pos) g.position.set(...pos); if (rot) g.rotation.set(...rot); if (parent) parent.add(g); return g; };
const tube = (pts, r, seg = 24, rad = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), Q.low ? Math.ceil(seg / 5) : seg, r, Q.low ? 3 : rad, closed);
const knitOf = (c, c2 = c) => knitTex('o' + c + c2, 4, 8, (x, y) => (y > 3 ? c2 : c));

// l'outil ou le sac numéro i, quel que soit son monde (8 dans la Prairie, puis 4 par monde)
export const toolModel = (i) => (i < 8 ? buildTool(i) : buildLaineTool(i - 8));
export const bagModel = (i, straps = true) => (i < 8 ? buildBag(i, straps) : buildLaineBag(i - 8, straps));

// ---------- outils (mêmes réglages que buildTool : façon de tenir, pièces qui bougent) ----------
export function buildLaineTool(i) {
  const g = new THREE.Group(), info = { obj: g, hold: 'two', seated: false, spin: [], swing: 0 };
  if (i === 0) {          // forces de tonte : deux grandes lames et un ressort, d'un seul morceau
    g.position.set(0, 0.62, 0.36); g.scale.setScalar(1.3); info.blades = []; info.anim = 'snip';
    for (const s of [-1, 1]) {
      const b = grp([0, 0, 0], null, g); info.blades.push(b);
      const sh = new THREE.Shape(); sh.moveTo(0, 0.26); sh.lineTo(0.13 * s, 0.3); sh.quadraticCurveTo(0.12 * s, 0.62, 0.012 * s, 0.82); sh.lineTo(0, 0.26);
      b.add(outline(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }), toon(GREY, { side: DS }), [0, 0.01 * s, 0], [Math.PI / 2, 0, 0]), 0.01));
      b.add(outline(mesh(G.cyl(0.032, 0.032, 0.34, 10), cloth(knitOf(COL.coral, '#fffaf0'), 2, 3), [0.085 * s, 0, 0.16], [Math.PI / 2, 0, 0]), 0.01));
    }
    g.add(outline(mesh(G.torus(0.085, 0.022, 8, 22, Math.PI), toon(STEEL), [0, 0, -0.01], [-Math.PI / 2, 0, 0]), 0.01));
    const p = pompon(0.06, '#ffffff', 0.01); p.position.set(0, 0.0, -0.13); g.add(p);
  } else if (i === 1) {   // tondeuse à laine : la tondeuse électrique du berger, avec son peigne
    g.position.set(0.36, 0.6, 0.3); g.scale.setScalar(1.25); info.hold = 'right'; info.anim = 'buzz';
    g.add(outline(mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 16), toon(COL.mint), [0, 0, 0.06], [Math.PI / 2, 0, 0], [1, 1, 0.85]), 0.012));
    g.add(outline(mesh(G.box(0.21, 0.09, 0.14), toon('#fffaf0'), [0, 0, 0.33]), 0.01));
    const head = grp([0, -0.015, 0.42], null, g);
    head.add(outline(mesh(G.box(0.32, 0.035, 0.12), toon(GREY)), 0.01));
    for (let k = 0; k < 9; k++) head.add(outline(mesh(G.cone(0.016, 0.13, 6), toon('#e9eff4'), [-0.14 + k * 0.035, 0, 0.11], [Math.PI / 2, 0, 0]), 0.005));
    const cut = outline(mesh(G.box(0.26, 0.025, 0.07), toon(STEEL), [0, 0.035, 0.05]), 0.008); head.add(cut); info.buzz = cut;
    g.add(mesh(G.box(0.05, 0.03, 0.09), toon(COL.coral), [0, 0.075, 0.1]));
    const pts = []; for (let k = 0; k <= 60; k++) { const u = k / 60, a = u * 26; pts.push([Math.cos(a) * 0.035 - u * 0.12, -0.02 + Math.sin(a) * 0.035 + u * 0.1, -0.2 - u * 0.36]); }
    g.add(mesh(tube(pts, 0.011, 180, 5), toon('#5a4a6a')));   // le fil en tire-bouchon
  } else if (i === 2) {   // peigne à carder géant : une large brosse à dents de métal, au bout d'un long manche
    g.position.set(0, 0.62, 0.25); info.anim = 'sweep';
    g.add(outline(mesh(G.cyl(0.036, 0.04, 1.55, 10), toon(COL.wood), [0, -0.06, 0.28], [-1.12, 0, 0]), 0.012));
    for (const t of [-0.35, -0.05]) g.add(outline(mesh(G.cyl(0.05, 0.05, 0.16, 12), cloth(knitOf(COL.lilac), 2, 1), [0, -0.06 - t * 0.436, 0.28 + t * 0.9], [-1.12, 0, 0]), 0.01));
    const h = grp([0, -0.42, 1.04], [0.05, 0, 0], g);
    h.add(outline(mesh(G.box(1.05, 0.07, 0.36), toon(COL.wood)), 0.014));
    h.add(mesh(G.box(0.98, 0.02, 0.3), felt(COL.coral, 1), [0, -0.04, 0]));
    const teeth = []; for (let x = 0; x < 15; x++) for (let z = 0; z < 4; z++) teeth.push(new THREE.ConeGeometry(0.013, 0.15, 5).rotateX(Math.PI + 0.35).translate(-0.455 + x * 0.065, -0.12, -0.11 + z * 0.075));
    h.add(mesh(mergeGeometries(teeth), toon(GREY)));
    for (const s of [-1, 1]) { const b = button(0.075, COL.butter); b.rotation.x = -Math.PI / 2; b.position.set(0.36 * s, 0.045, 0); h.add(b); }
    const tuft = pompon(0.1, '#ffffff', 0.012); tuft.scale.set(0.2, 0.07, 0.1); tuft.position.set(-0.15, -0.16, 0.05); h.add(tuft);
  } else {                // tondeuse arc-en-ciel : on est assis dessus, derrière un pare-brise en arc-en-ciel
    info.seated = true; info.hold = 'wheel'; info.anim = 'drive';
    const knit = knitTex('tondeuse', 6, 12, (x, y) => RAINBOW[5 - Math.floor(y / 2)]);
    g.add(outline(mesh(new THREE.CapsuleGeometry(0.42, 1.0, 8, 22), toon('#fffaf0'), [0, 0.55, 0.15], [Math.PI / 2, 0, 0], [1.3, 1, 0.75]), 0.02));
    const hood = outline(mesh(G.sphere(0.52, 26, 18), cloth(knit, 6, 1), [0, 0.78, 0.72], null, [1.05, 0.72, 1]), 0.02); g.add(hood);
    for (const s of [-1, 1]) { const b = button(0.13, COL.butter); b.position.set(0.24 * s, 0.82, 1.19); b.rotation.set(-0.15, 0.4 * s, 0); g.add(b); }
    g.add(mesh(G.torus(0.14, 0.022, 6, 14, Math.PI), toon('#8a3a5a'), [0, 0.68, 1.23], [0.1, 0, Math.PI]));
    g.add(outline(mesh(G.box(0.66, 0.16, 0.54), cloth(quiltTex('#ffc2cc'), 1.4, 1), [0, 0.88, -0.28]), 0.014));
    g.add(outline(mesh(G.box(0.66, 0.6, 0.16), cloth(quiltTex('#bfe0ff'), 1.4, 1.2), [0, 1.18, -0.56]), 0.014));
    RAINBOW.forEach((c, k) => g.add(outline(mesh(G.torus(0.74 - k * 0.052, 0.029, 8, 40, Math.PI), toon(c), [0, 0.86, 0.5], [-0.12, 0, 0], [1, 1.12, 1]), 0.008)));
    for (const s of [-1, 1]) { for (const [x, y, z, r] of [[0.62, 0.86, 0.5, 0.2], [0.76, 0.8, 0.44, 0.15], [0.5, 0.8, 0.6, 0.14]]) { const p = pompon(r, '#ffffff', 0.016); p.position.set(x * s, y, z); g.add(p); } }
    g.add(outline(mesh(G.box(1.42, 0.16, 0.95), toon(COL.lilac), [0, 0.18, 0.25]), 0.015));
    info.wheels = [];
    for (const [x, z, r] of [[-0.68, -0.45, 0.38], [0.68, -0.45, 0.38], [-0.6, 0.85, 0.27], [0.6, 0.85, 0.27]]) {
      const w = grp([x, r, z], null, g); w.add(outline(mesh(G.cyl(r, r, 0.2, 22), yarnMat(x * z > 0 ? '#ff9fb6' : '#8fc8ff', 2), null, [0, 0, Math.PI / 2]), 0.014));
      const b = button(r * 0.55, '#fffaf0', COL.coral); b.rotation.y = Math.sign(x) * Math.PI / 2; b.position.x = Math.sign(x) * 0.1; w.add(b); info.wheels.push(w);
    }
    g.add(outline(mesh(G.torus(0.17, 0.032, 8, 22), cloth(knitOf(COL.coral, '#fffaf0'), 8, 1), [0, 1.28, 0.26], [-0.9, 0, 0]), 0.008));
    g.add(mesh(G.cyl(0.022, 0.022, 0.4, 8), toon('#8a7a9a'), [0, 1.12, 0.38], [-0.5, 0, 0]));
  }
  return info;
}

// ---------- sacs (sur le dos, même repère que buildBag) ----------
export function buildLaineBag(i, straps = true) {
  const g = new THREE.Group();
  if (i === 0) {          // corbeille tricotée
    g.add(outline(mesh(new THREE.CylinderGeometry(0.34, 0.25, 0.52, 26, 1, true), cloth(knitTex('corbeille', 8, 10, (x, y) => (y === 3 || y === 5 ? '#fffaf0' : y === 4 ? COL.butter : COL.coral)), 4, 1.1), [0, 0.06, -0.22]), 0.015));
    g.add(mesh(G.circle(0.25, 22), toon('#a84a5c', { side: DS }), [0, -0.19, -0.22], [Math.PI / 2, 0, 0]));
    const ring = Array.from({ length: 12 }, (_, k) => [Math.cos(k / 12 * 6.283) * 0.34, 0.32, -0.22 + Math.sin(k / 12 * 6.283) * 0.34]); g.add(braid(ring, { r: 0.05, turns: 14, closed: true, seg: 90, colors: ['#fffaf0', COL.coral, '#fffaf0'] }));
    [[-0.13, '#8fc8ff', 0.15], [0.13, '#ffd97a', 0.14], [0, '#b79bff', 0.15]].forEach(([x, c, r], k) => { const y = yarnBall(r, c, false); y.position.set(x, 0.36 + (k === 2 ? 0.1 : 0), -0.2 - (k === 2 ? 0.13 : 0)); g.add(y); });
    for (const s of [-1, 1]) { const n = needle(0.62, s < 0 ? COL.wood : '#d5dbe2', 0.016); n.position.set(0.05 * s, 0.25, -0.3); n.rotation.set(-0.15, 0, -0.35 * s); g.add(n); }
  } else if (i === 1) {   // ballot de laine : une grosse botte de laine blanche, sanglée
    const b = pompon(0.46, '#fffaf2', 0.018); b.scale.set(0.46, 0.5, 0.36); b.position.set(0, 0.16, -0.34); g.add(b);
    for (const [x, y, z, r] of [[-0.25, 0.42, -0.3, 0.17], [0.24, 0.44, -0.32, 0.16], [0, 0.56, -0.34, 0.19], [-0.3, -0.1, -0.34, 0.17], [0.3, -0.08, -0.34, 0.18]]) { const p = pompon(r, '#fffaf2', 0.018); p.position.set(x, y, z); g.add(p); }
    for (const y of [-0.04, 0.32]) g.add(outline(mesh(G.torus(0.45, 0.03, 8, 34), toon('#c9824a'), [0, y, -0.34], [Math.PI / 2, 0, 0], [1.02, 0.83, 1]), 0.01));
    const k = button(0.09, COL.sky); k.rotation.y = Math.PI; k.position.set(0, 0.32, -0.74); g.add(k);
  } else if (i === 2) {   // sac-pelote : une énorme pelote, avec son fil qui pend
    const b = yarnBall(0.56, '#ff8fae', false); b.position.set(0, 0.3, -0.5); g.add(b);
    g.add(mesh(tube([[0.3, -0.12, -0.75], [0.42, -0.35, -0.7], [0.3, -0.5, -0.72], [0.45, -0.62, -0.66], [0.36, -0.74, -0.7]], 0.026, 40, 6), toon('#ff8fae')));
    for (const s of [-1, 1]) { const n = needle(1.35, s < 0 ? COL.wood : '#d5dbe2', 0.03); n.position.set(-0.36 * s, -0.12, -0.62); n.rotation.set(0.12, 0, -0.62 * s); g.add(n); }
    const pt = mesh(G.box(0.26, 0.26, 0.03), cloth(patchTex('sail', ['#ffc2cc', '#bfe0ff', '#fff0b8', '#c9f0dc', '#e2d4ff']), 0.25, 0.25), [0, 0.46, -1.05], [0.28, 0, 0.2]); g.add(pt);
  } else {                // hotte matelassée : haute, toute rembourrée, la laine déborde
    g.add(outline(mesh(new THREE.CylinderGeometry(0.5, 0.33, 1.35, 30), cloth(quiltTex('#9ec9ff'), 5, 2.6), [0, 0.5, -0.46]), 0.02));
    for (const [y, r, c] of [[-0.16, 0.35, COL.coral], [0.42, 0.43, COL.butter], [1.16, 0.51, COL.coral]]) g.add(outline(mesh(G.torus(r, 0.055, 10, 36), cloth(knitOf(c, c), 14, 1), [0, y, -0.46], [Math.PI / 2, 0, 0]), 0.012));
    [[0, 1.42, -0.46, 0.3, '#ffffff'], [-0.27, 1.3, -0.4, 0.22, '#ffc2cc'], [0.27, 1.3, -0.42, 0.22, '#fff0b8'], [0, 1.28, -0.76, 0.22, '#c9b6ff'], [0.02, 1.28, -0.18, 0.2, '#c9f0dc']].forEach(([x, y, z, r, c]) => { const p = pompon(r, c, 0.016); p.position.set(x, y, z); g.add(p); });
    const pk = outline(mesh(G.box(0.42, 0.36, 0.1), cloth(quiltTex('#ffc2cc'), 1, 0.9), [0, 0.12, -0.88], [0.12, 0, 0]), 0.014); g.add(pk);
    const b = button(0.07, COL.butter); b.rotation.y = Math.PI; b.position.set(0, 0.2, -0.95); g.add(b);
    for (const s of [-1, 1]) { const p = pompon(0.11, '#ffffff', 0.014); p.position.set(0.5 * s, 0.98, -0.62); g.add(mesh(G.cyl(0.012, 0.012, 0.22, 5), toon('#fffaf0'), [0.5 * s, 1.1, -0.62])); g.add(p); }
  }
  if (straps) for (const x of [-0.13, 0.13]) g.add(mesh(G.box(0.06, 0.4, 0.035), cloth(knitOf(COL.butter, COL.coral), 1, 3), [x, -0.02, 0.56], [0.1, 0, 0]));
  return g;
}

// ---------- la pièce de feutre ----------
export function buildFeltCoin() {
  const g = new THREE.Group(), R = 1;
  g.add(outline(mesh(G.cyl(R, R, 0.26, 40), felt('#ff93a6', 1), null, [Math.PI / 2, 0, 0]), 0.045));
  g.add(outline(mesh(G.torus(R * 0.98, 0.13, 10, 44), felt('#ff7d92', 3)), 0.03));
  for (const z of [-1, 1]) {
    g.add(mesh(G.circle(0.7, 34), felt('#fff0dc', 1), [0, 0, 0.14 * z], [0, z < 0 ? Math.PI : 0, 0]));
    g.add(seam(Array.from({ length: 24 }, (_, i) => [Math.cos(i / 24 * 6.2832) * 0.8, Math.sin(i / 24 * 6.2832) * 0.8, 0.15 * z]), { n: 22, r: 0.032, closed: true }));
    const h = grp([0, -0.02, 0.15 * z], [0, z < 0 ? Math.PI : 0, 0], g);
    const ex = new THREE.ExtrudeGeometry(heartShape(0.4), { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 16 });
    h.add(outline(mesh(ex, felt('#ff5f7e', 1)), 0.02));
    const b = button(0.15, COL.butter); b.position.set(0, 0.02, 0.12); h.add(b);
  }
  return g;
}

// ---------- les 13 fleurs rares ----------
export const LAINE_FLOWERS = ['Pâquerette de coton', 'Marguerite de feutre', 'Tulipe tricotée', 'Bleuet de laine', 'Coquelicot en crochet', 'Pensée brodée', 'Jonquille de velours', 'Dahlia pompon',
  'Camélia de soie', 'Pivoine de cachemire', 'Hortensia en patchwork', 'Rose de velours', 'Lys arc-en-ciel'];
// un pétale : une feuille bombée, qui part du centre et se redresse ou retombe
function petal(w, h, { up = 0, curl = 0, cup = 0.25, pow = 0.8, n = 7 } = {}) {
  const geo = Q.low ? new THREE.PlaneGeometry(1, 1, 2, 3) : new THREE.PlaneGeometry(1, 1, 6, n), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5, ww = w * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + Math.pow(v, pow) * 0.94)), 0.75), a = up + curl * v;
    p.setXYZ(i, u * ww, h * v * Math.sin(a) + cup * ww * u * u, h * v * Math.cos(a));
  }
  geo.computeVertexNormals(); return geo;
}
const round = (head, n, geo, mk, { y = 0, r = 0.04, off = 0, o = true } = {}) => { for (let i = 0; i < n; i++) { const q = grp([0, y, 0], [0, (i + off) / n * 6.2832, 0], head); const m = mesh(geo, typeof mk === 'function' ? mk(i) : mk, [0, 0, r]); q.add(o ? outline(m, 0.008) : m); } };
export function buildLaineFlower(i, stem = 1) {
  const g = new THREE.Group();
  g.add(outline(mesh(tube([[0, 0, 0], [0.03, stem * 0.5, 0.02], [0, stem, 0]], 0.026, 16, 7), cloth(knitOf('#7fc46a', '#9ad684'), 1, 8)), 0.008));
  for (const s of [-1, 1]) { const l = grp([0, stem * (0.36 + 0.1 * s), 0], [0, s > 0 ? 0.6 : 3.5, 0], g); l.add(outline(mesh(petal(0.15, 0.32, { up: 0.7, curl: -0.5 }), felt('#8fd07a', 1)), 0.008)); }
  const h = grp([0, stem, 0], [0.5, 0, 0], g);
  const ball = (r, c, y, sc = 1) => { const p = pompon(r, c, 0.01); p.scale.multiplyScalar(sc); p.position.y = y; h.add(p); return p; };
  if (i === 0) { for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, p = pompon(0.1, '#ffffff', 0.012); p.position.set(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22); h.add(p); } ball(0.12, '#ffd23a', 0.05); }
  if (i === 1) { round(h, 10, petal(0.15, 0.32, { up: 0.12, cup: 0.1, pow: 1.3 }), (k) => felt(k % 2 ? '#ffffff' : '#ffe0ea', 1)); const b = button(0.12, COL.butter); b.rotation.x = -Math.PI / 2; b.position.y = 0.05; h.add(b); for (let k = 0; k < 10; k++) { const q = grp(null, [0, k / 10 * 6.283, 0], h); q.add(seam([[0, 0.045, 0.16], [0, 0.06, 0.31]], { n: 3, r: 0.006, color: '#ff8fb0' })); } }
  if (i === 2) { h.rotation.x = 0.12; const t = knitTex('tulipe', 6, 8, (x, y) => (y === 2 ? '#ffe0a0' : y === 5 ? '#ffb3c4' : '#ff6f8f')), m = cloth(t, 1, 1); round(h, 3, petal(0.34, 0.46, { up: 1.3, curl: 0.12, cup: 0.55, pow: 0.85 }), m, { r: 0.13 }); round(h, 3, petal(0.34, 0.44, { up: 1.25, curl: 0.1, cup: 0.55, pow: 0.85 }), m, { r: 0.15, off: 0.5 }); h.add(mesh(G.sphere(0.19, 16, 10), m, [0, 0.08, 0], null, [1, 0.75, 1])); }
  if (i === 3) { for (let k = 0; k < 12; k++) { const q = grp([0, 0.02, 0], [0, k / 12 * 6.283, 0], h); q.add(outline(mesh(G.torus(0.085, 0.02, 6, 16), toon(k % 2 ? '#4f86ff' : '#78a8ff'), [0, 0.03, 0.2], [0.35, Math.PI / 2, 0], [1.5, 0.7, 1]), 0.006)); } const y = yarnBall(0.12, '#3f63d8', false); y.position.y = 0.06; h.add(y); }
  if (i === 4) { for (let k = 0; k < 5; k++) { const q = grp([0, 0.02 + (k % 2) * 0.02, 0], [0, k / 5 * 6.283, 0], h), pl = grp([0, 0.03, 0.18], [-0.25, 0, 0], q); pl.add(outline(mesh(G.cyl(0.165, 0.165, 0.02, 20), felt('#ff4a43', 1)), 0.008)); for (const r of [0.06, 0.11, 0.16]) pl.add(mesh(G.torus(r, 0.017, 6, 22), toon(r > 0.15 ? '#ffffff' : '#ff7a6a'), [0, 0.012, 0], [Math.PI / 2, 0, 0])); } const b = button(0.11, '#3a2a34', '#ffffff'); b.rotation.x = -Math.PI / 2; b.position.y = 0.08; h.add(b); }
  if (i === 5) { h.rotation.x = 1.0; const P = [['#8f5fe0', 2.6, 0.3], ['#8f5fe0', 3.68, 0.3], ['#c3a2ff', 1.35, 0.27], ['#c3a2ff', 4.93, 0.27], ['#ffd95a', 0, 0.3]]; P.forEach(([c, a, r], k) => { const q = grp([0, k * 0.012, 0], [0, a, 0], h); q.add(outline(mesh(petal(0.34, r, { up: 0.1, cup: 0.08, pow: 1.4 }), felt(c, 1), [0, 0, 0.01]), 0.008)); for (const x of [-0.05, 0, 0.05]) q.add(seam([[x * 0.4, 0.035, 0.06], [x, 0.045, 0.2]], { n: 4, r: 0.006, color: k < 4 ? '#fff0a8' : '#7a3fc0' })); }); h.add(mesh(G.sphere(0.04, 10, 8), toon('#ff9a3a'), [0, 0.08, 0])); }
  if (i === 6) { h.rotation.x = 0.9; round(h, 6, petal(0.2, 0.34, { up: 0.15, curl: 0.15, cup: 0.2 }), fur('#ffe15a', 1)); const tr = [[0.06, 0], [0.09, 0.08], [0.1, 0.16], [0.15, 0.22]].map(a => new THREE.Vector2(...a)); h.add(outline(mesh(new THREE.LatheGeometry(tr, 18), cloth(knitOf('#ff9a3a'), 5, 1.4)), 0.01)); for (let k = 0; k < 3; k++) h.add(mesh(G.sphere(0.022, 6, 5), toon('#fff3c0'), [Math.cos(k * 2.1) * 0.04, 0.14, Math.sin(k * 2.1) * 0.04])); }
  if (i === 7) { for (let l = 0; l < 5; l++) round(h, [14, 13, 11, 8, 5][l], petal(0.13, 0.3 - l * 0.035, { up: 0.02 + l * 0.3, curl: 0.15, cup: 0.9, pow: 1.5 }), fur(['#b8328a', '#c9449b', '#da5cae', '#ea7cc2', '#f7a3d6'][l], 1), { y: l * 0.035, off: l * 0.5, r: 0.05 - l * 0.008, o: l === 0 }); ball(0.06, '#ffd0ec', 0.2); }
  if (i === 8) { const silk = (c) => toon(c, { side: DS, emissive: c, emissiveIntensity: 0.15 }); for (let l = 0; l < 4; l++) round(h, [7, 6, 5, 3][l], petal(0.27 - l * 0.035, 0.29 - l * 0.045, { up: 0.12 + l * 0.35, curl: 0.45, cup: 0.35, pow: 1.5 }), silk(['#fff2ee', '#ffe3e3', '#ffccd6', '#ffaec2'][l]), { y: l * 0.035, off: l * 0.45 }); h.add(mesh(G.sphere(0.055, 10, 8), toon('#ffe27a', { emissive: '#ffe27a', emissiveIntensity: 0.4 }), [0, 0.17, 0])); }
  if (i === 9) { for (let l = 0; l < 6; l++) round(h, [9, 9, 8, 7, 5, 4][l], petal(0.25 - l * 0.02, 0.3 - l * 0.03, { up: 0.1 + l * 0.24, curl: 0.35, cup: 0.5, pow: 2 }), fur(['#ee7fa8', '#f394b6', '#f7a8c4', '#fabcd2', '#fdd0e0', '#ffe4ec'][l], 1), { y: l * 0.03, off: l * 0.5, r: 0.05 - l * 0.006, o: l % 2 === 0 }); for (let k = 0; k < 14; k++) { const a = k * 2.4; h.add(mesh(G.sphere(0.018, 7, 5), toon('#ffe9a8'), [Math.cos(a) * 0.012 * k ** 0.6, 0.25, Math.sin(a) * 0.012 * k ** 0.6])); } }
  if (i === 10) { const r = rng(4), C = ['#a9c4f5', '#c9b6f2', '#f2bfd6', '#ffe29a', '#b9e3cd', '#9fd6e8']; const N = Q.low ? 15 : 26, w = Q.low ? 0.125 : 0.095; for (let k = 0; k < N; k++) { const y = 1 - (k / (N - 1)) * 1.15, a = k * 2.4, rr = Math.sqrt(Math.max(0, 1 - y * y)), v = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), q = grp([v.x * 0.24, 0.14 + v.y * 0.2, v.z * 0.24], null, h); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); q.rotateY(r() * 3); const m = k % 3 === 0 ? cloth(patchTex('sail', ['#ffc2cc', '#bfe0ff', '#fff0b8', '#c9f0dc', '#e2d4ff']), 0.5, 0.5) : felt(C[k % 6], 1); for (let j = 0; j < 4; j++) { const z = grp(null, [0, j * 1.571, 0], q); z.add(outline(mesh(petal(w, w, { up: 0.15, pow: 1.3, n: 3 }), m), 0.006)); } q.add(mesh(G.sphere(0.02, 7, 5), toon('#fffaf0'), [0, 0.02, 0])); } }
  if (i === 11) { const v = (c) => fur(c, 1); for (let l = 0; l < 5; l++) round(h, [5, 5, 4, 3, 3][l], petal(0.36 - l * 0.045, 0.28 - l * 0.02, { up: 0.3 + l * 0.27, curl: 0.12, cup: 0.45 + l * 0.12, pow: 2.2 }), v(['#8f0f30', '#a8173b', '#c22248', '#d83458', '#e8506e'][l]), { y: l * 0.012, off: l * 0.5, r: 0.06 - l * 0.011, o: l === 0 }); const pts = []; for (let k = 0; k <= 36; k++) { const a = k * 0.42, r = 0.01 + k * 0.0014; pts.push([Math.cos(a) * r, 0.25 - k * 0.0008, Math.sin(a) * r]); } h.add(mesh(tube(pts, 0.013, 90, 6), v('#ff7a92'))); }
  if (i === 12) { h.rotation.x = 0.75; round(h, 6, petal(0.17, 0.42, { up: 0.95, curl: -1.15, cup: 0.35, pow: 1.05, n: 10 }), (k) => toon(RAINBOW[k], { side: DS, emissive: RAINBOW[k], emissiveIntensity: 0.3 }), { r: 0.02 }); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.5; h.add(mesh(tube([[0, 0.02, 0], [Math.cos(a) * 0.05, 0.16, Math.sin(a) * 0.05], [Math.cos(a) * 0.12, 0.27, Math.sin(a) * 0.12]], 0.009, 10, 5), toon('#fffaf0'))); h.add(mesh(G.sphere(0.026, 8, 6), toon('#ffd23a', { emissive: '#ffd23a', emissiveIntensity: 0.6 }), [Math.cos(a) * 0.12, 0.28, Math.sin(a) * 0.12])); } }
  return g;
}
