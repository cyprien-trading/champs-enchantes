// Les formes des esprits : 17 silhouettes (6 animaux, 11 créatures irréelles), dans le style des esprits
// actuels (rondelets, contours, rendu « toon »). Chaque forme pourra être déclinée en styles (feu, eau,
// céleste…) ; pour l'instant seulement le style « normal » : les couleurs de base de la forme, sans effet.
// Même organisation que buildSpirit (root.userData.body et .anim) : animateSpirit les anime aussi.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, toon, mesh, outline, glowTexture, starTexture, spiritBodyMat } from './models.js';
import { STYLES, recolor } from './styles.js';

const C = (c) => new THREE.Color(c);
const mix = (a, b, k) => '#' + C(a).lerp(C(b), k).getHexString();
const lighten = (c, k) => mix(c, '#ffffff', k);
const darken = (c, k) => mix(c, '#000000', k);
// rayon du corps rondelet (le même que celui des esprits actuels) à la hauteur y, de -0.5 à 0.5
const bodyR = (y) => { const k = Math.min(1, Math.abs(y) / 0.5); return 0.44 * Math.pow(Math.max(0, 1 - Math.pow(k, 3.2)), 1 / 3.2) * (1 - 0.07 * (y / 0.5)); };
const gc = new Map();
const cached = (k, f) => { if (!gc.has(k)) gc.set(k, f()); return gc.get(k); };
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), seg);

// ---------- géométries propres aux formes ----------
const BROW = new THREE.TorusGeometry(0.075, 0.014, 4, 10, Math.PI * 0.55);
const MOUTH = new THREE.CircleGeometry(0.064, 16, Math.PI, Math.PI);
const TONGUE = new THREE.CircleGeometry(0.034, 12, 0, Math.PI);
const LID = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
// aile de chauve-souris (dragon, œil ailé) : pointe en haut à droite, bord du bas festonné
const BAT = () => cached('bat', () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(0.35, 0.55, 1, 0.62); s.quadraticCurveTo(0.8, 0.4, 0.78, 0.12);
  s.quadraticCurveTo(0.6, 0.18, 0.5, -0.08); s.quadraticCurveTo(0.32, 0.04, 0.22, -0.2); s.quadraticCurveTo(0.12, -0.02, 0, 0);
  return new THREE.ShapeGeometry(s, 6);
});
// capuche de plumes du griffon : le haut du corps rondelet
const HOOD = () => cached('hood', () => {
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const t = -0.03 + (i / 18) * (Math.PI / 2 + 0.03), c = Math.cos(t), sn = Math.sin(t);
    const y = 0.5 * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / 3.2);
    pts.push([0.44 * Math.pow(Math.abs(c), 2 / 3.2) * (1 - 0.07 * (y / 0.5)), y]);
  }
  return lathe(pts, 26);
});
// drap du petit fantôme : le haut rondelet, puis il s'évase en bas avec un ourlet en vagues
const GHOST = () => cached('ghost', () => {
  const pts = [[0, -0.43], [0.3, -0.46], [0.47, -0.5], [0.455, -0.4]];
  for (let i = 0; i <= 26; i++) { const y = -0.3 + (i / 26) * 0.8; pts.push([bodyR(y), y]); }
  const g = lathe(pts, 42), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < -0.28) p.setY(i, y + Math.cos(Math.atan2(x, z) * 7) * 0.055 * ((-0.28 - y) / 0.22));
  }
  g.computeVertexNormals();
  return g;
});
// cloche de la méduse : un dôme avec un petit rebord retourné
const BELL = () => cached('bell', () => {
  const pts = [[0.4, -0.06], [0.47, -0.05], [0.5, 0]];
  for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; pts.push([0.5 * Math.cos(a), 0.5 * Math.sin(a)]); }
  return lathe(pts, 30);
});
// chapeau du champignon
const CAP = () => cached('cap', () => {
  const pts = [[0.3, -0.04], [0.55, -0.05], [0.62, 0]];
  for (let i = 1; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; pts.push([0.62 * Math.cos(a), 0.36 * Math.sin(a)]); }
  return lathe(pts, 30);
});
// une forme plate épaissie, aux bords arrondis (pour que le contour marche)
function thick(shape, depth = 0.03, bevel = 0.014) {
  let g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g.clearGroups(); g = mergeVertices(g);
  g.translate(0, 0, -depth / 2); g.computeVertexNormals();
  return g;
}
// aile d'oiseau : le haut arrondi, le bas en trois festons ; elle part de (0, 0) vers la droite
const WING = () => cached('wing', () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.03);
  s.quadraticCurveTo(0.1, 0.2, 0.3, 0.18); s.quadraticCurveTo(0.5, 0.15, 0.55, 0.03);
  s.quadraticCurveTo(0.5, -0.06, 0.42, -0.04); s.quadraticCurveTo(0.36, -0.13, 0.28, -0.08);
  s.quadraticCurveTo(0.2, -0.16, 0.13, -0.09); s.quadraticCurveTo(0.05, -0.12, 0, -0.04);
  s.closePath();
  return thick(s);
});
// grande plume, pointe en haut
const FEATHER = () => cached('feather', () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(0.065, 0.06, 0.055, 0.2); s.quadraticCurveTo(0.045, 0.31, 0, 0.33);
  s.quadraticCurveTo(-0.045, 0.31, -0.055, 0.2); s.quadraticCurveTo(-0.065, 0.06, 0, 0);
  return thick(s, 0.02, 0.01);
});
// étoile potelée : une étoile à cinq branches épaisse aux bords arrondis
const STAR = () => cached('starBody', () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 0.25 : 0.46;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  let g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.09, bevelSegments: 5, curveSegments: 4 });
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g.clearGroups(); g = mergeVertices(g);
  g.translate(0, 0, -0.06); g.computeVertexNormals();
  return g;
});

// corps à facettes (style cristal) : le même corps rondelet, taillé en peu de faces
const FACET = () => cached('facet', () => {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = -Math.PI / 2 + (i / 8) * Math.PI, c = Math.cos(t), sn = Math.sin(t);
    const y = 0.5 * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / 3.2);
    pts.push([0.44 * Math.pow(Math.abs(c), 2 / 3.2) * (1 - 0.07 * (y / 0.5)), y]);
  }
  let g = lathe(pts, 10);
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals();
  return g;
});

// ---------- la boîte à outils d'une forme ----------
function kit(pal, st = STYLES.normal) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const anim = [], rc = recolor(pal, st);
  const K = { root, g, anim, pal, st, rc, anchors: {}, sx: 1, sy: 1, sz: 0.92, y0: 0, top: 0.49, bottom: -0.5, eyeY: 0.1 };
  K.anchor = (name, parent, pos, dir = [0, 1, 0]) => { K.anchors[name] = { parent, pos, dir }; };
  // la « peau » : les pièces sur lesquelles les styles posent leurs décors (le corps, une capuche, un chapeau…)
  K.skin = []; K.addSkin = (m) => { K.skin.push(m); return m; };
  const ray = new THREE.Raycaster(), nm = new THREE.Matrix3();
  K.hit = (o, d) => {
    ray.set(o, d); const h = ray.intersectObjects(K.skin, false)[0]; if (!h) return null;
    const n = h.face.normal.clone().applyMatrix3(nm.getNormalMatrix(h.object.matrixWorld)).normalize();
    if (n.dot(d) > 0) n.negate();
    return { p: h.point.clone(), n };
  };
  K.onSkin = (y, a) => K.hit(new THREE.Vector3(Math.sin(a) * 3, y, Math.cos(a) * 3), new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)));
  K.P = (geom, mat, pos, rot, scl, parent = g) => { const o = mesh(geom, mat, pos, rot, scl ?? undefined); parent.add(o); return o; };
  K.O = (geom, mat, pos, rot, scl, parent = g, t = 0.02) => outline(K.P(geom, mat, pos, rot, scl, parent), t);
  K.grp = (pos, rot, parent = g) => { const o = new THREE.Group(); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); parent.add(o); return o; };
  K.flap = (o, axis, amp, speed, phase = 0) => anim.push({ o, type: 'flap', axis, amp, speed, phase, base: o.rotation[axis] });
  K.spin = (o, axis, speed) => anim.push({ o, type: 'spin', axis, speed });
  // K.m et K.flat passent les couleurs de la forme dans la palette du style ; K.mr garde la couleur telle quelle
  K.m = (c, e = 0.05, extra) => { const k = rc(c); return toon(k, { emissive: k, emissiveIntensity: e + (st.glow || 0), ...(st.mat || {}), ...extra }); };
  K.flat = (c, e = 0.08, op) => { const k = rc(c); return toon(k, { emissive: k, emissiveIntensity: e + (st.glow || 0), side: THREE.DoubleSide, ...(op ? { transparent: true, opacity: op } : {}) }); };
  K.mr = (c, e = 0.05, extra) => toon(c, { emissive: c, emissiveIntensity: e, ...extra });
  K.ink = toon(st.ink || '#2a1610');
  // surface du corps rondelet
  K.zOn = (x, y) => K.sz * Math.sqrt(Math.max(0, bodyR((y - K.y0) / K.sy) ** 2 - (x / K.sx) ** 2));
  K.backOn = (x, y) => -K.zOn(x, y);
  K.rAt = (y) => bodyR((y - K.y0) / K.sy) * K.sx;
  K.surf = (y, a, k = 1) => { const r = bodyR((y - K.y0) / K.sy) * k; return [Math.sin(a) * r * K.sx, y, Math.cos(a) * r * K.sz]; };
  // pose une forme allongée (axe y) à partir d'un point, dans une direction donnée
  K.aim = (geom, mat, base, dir, len, scl, parent = g, ol = 0) => {
    const d = new THREE.Vector3(...dir).normalize();
    const o = K.P(geom, mat, null, null, scl, parent);
    o.position.set(base[0] + d.x * len / 2, base[1] + d.y * len / 2, base[2] + d.z * len / 2);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    if (ol) outline(o, ol);
    return o;
  };

  // le corps rondelet des esprits, avec un ventre clair devant
  K.body = ({ sx = 1, sy = 1, sz = 0.92, y = 0, color = pal.body, belly = pal.belly } = {}) => {
    Object.assign(K, { sx, sy, sz, y0: y, top: y + 0.5 * sy - 0.01, bottom: y - 0.5 * sy, eyeY: y + 0.1 * sy });
    const c = rc(color), b = belly ? rc(belly) : c;
    K.bodyMat = spiritBodyMat(c, c, 0.06 + (st.glow || 0), b, st.rim || lighten(c, 0.55), st.rimAmt ?? 0.32, !!belly);
    if (st.facet) K.bodyMat.flatShading = true;
    return K.bodyMesh = K.addSkin(K.O(st.facet ? FACET() : G.marsh(), K.bodyMat, [0, y, 0], null, [sx, sy, sz], g, 0.03));
  };

  // les yeux : une quinzaine de regards possibles
  K.eyes = ({ type = 'normal', iris = pal.iris || '#6a4a2a', y = K.eyeY, gap = 0.165, size = 1, brows = true, cheeks = true, lidColor = pal.body } = {}) => {
    type = st.eyes || type; iris = rc(iris); lidColor = rc(lidColor);
    const browM = toon(st.brow || '#3a2216');
    const whiteM = toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.2 });
    const irisM = toon(iris, { emissive: iris, emissiveIntensity: 0.15 });
    const shineM = toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 });
    const pupilM = toon('#120a06');
    const blink = { period: 3.2 + Math.random() * 2.5, phase: Math.random() * 6 };
    const add = (e, geom, m, pos, rot, scl) => e.add(mesh(geom, m, pos, rot, scl ?? undefined));
    const white = (e) => add(e, G.sphere(0.15, 16, 12), whiteM, [0, 0, -0.05], null, [0.82, 1.08, 0.5]);
    const irisB = (e, r = 0.102) => add(e, G.sphere(r, 14, 10), irisM, [0, -0.014, -0.004], null, [0.8, 1.06, 0.46]);
    const pupil = (e) => add(e, G.sphere(0.058, 12, 8), pupilM, [0, -0.016, 0.03], null, [0.8, 1.06, 0.42]);
    const shines = (e, s) => { add(e, G.sphere(0.032, 8, 6), shineM, [0.036 * s, 0.045, 0.05]); add(e, G.sphere(0.016, 6, 4), shineM, [-0.03 * s, -0.05, 0.045]); };
    const lid = (e, ly, tilt) => {
      const lg = new THREE.Group(); lg.position.set(0, ly, -0.05); lg.rotation.z = tilt; e.add(lg);
      lg.add(mesh(LID, toon(lidColor, { emissive: lidColor, emissiveIntensity: 0.06, side: THREE.DoubleSide }), null, null, [0.135, 0.18, 0.15]));
      lg.add(mesh(LID, K.ink, [0, -0.016, 0], null, [0.137, 0.18, 0.143]));
    };
    const make = (e, t, s) => {
      switch (t) {
        case 'happy': add(e, G.torus(0.085, 0.022, 6, 16, Math.PI), K.ink, [0, -0.035, 0.015]); return false;
        case 'sleepy':
          add(e, G.torus(0.085, 0.02, 6, 16, Math.PI), K.ink, [0, 0.02, 0.015], [0, 0, Math.PI]);
          for (const k of [-1, 0, 1]) add(e, G.cyl(0.009, 0.009, 0.05, 4), K.ink, [k * 0.055, -0.085 + Math.abs(k) * 0.02, 0.02], [0, 0, k * 0.5]);
          return false;
        case 'squeeze':          // fermés très fort, en > <
          for (const k of [1, -1]) add(e, G.box(0.12, 0.026, 0.02), K.ink, [0, k * 0.022, 0.015], [0, 0, k * s * 0.4]);
          return false;
        case 'sly': white(e); irisB(e); pupil(e); shines(e, s); lid(e, -0.005, -s * 0.12); return true;
        case 'almond': {         // en amande, relevés vers l'extérieur, soulignés d'un trait noir
          const tg = new THREE.Group(); tg.rotation.z = s * 0.28; e.add(tg);
          add(tg, G.sphere(0.15, 16, 12), whiteM, [0, 0, -0.05], null, [0.98, 0.82, 0.5]);
          add(tg, G.sphere(0.105, 14, 10), irisM, [0, -0.008, -0.004], null, [0.88, 0.95, 0.46]);
          add(tg, G.sphere(0.06, 12, 8), pupilM, [0, -0.01, 0.03], null, [0.85, 0.95, 0.42]);
          shines(tg, s);
          add(tg, G.torus(0.135, 0.017, 6, 18, Math.PI * 0.8), K.ink, [0, -0.012, 0.004], [0, 0, Math.PI * 0.1], [1.06, 0.95, 1]);
          add(tg, G.cone(0.018, 0.07, 6), K.ink, [s * 0.165, 0.01, 0.004], [0, 0, -s * 1.15]);
          return true;
        }
        case 'fierce': white(e); irisB(e); pupil(e); shines(e, s); lid(e, 0.03, s * 0.38); return true;
        case 'slit':             // pupille fendue, comme un chat ou un dragon
          white(e); irisB(e, 0.115);
          add(e, G.sphere(0.058, 12, 8), pupilM, [0, -0.014, 0.034], null, [0.32, 1.3, 0.42]);
          shines(e, s); return true;
        case 'big': {
          const b = new THREE.Group(); b.scale.setScalar(1.32); b.position.y = -0.01; e.add(b);
          white(b);
          add(b, G.sphere(0.122, 14, 10), toon(mix(iris, '#24163a', 0.25), { emissive: iris, emissiveIntensity: 0.2 }), [0, -0.01, -0.004], null, [0.8, 1.06, 0.46]);
          add(b, G.sphere(0.078, 12, 8), pupilM, [0, -0.012, 0.03], null, [0.8, 1.06, 0.42]);
          add(b, G.sphere(0.038, 8, 6), shineM, [0.036 * s, 0.05, 0.055]);
          add(b, G.sphere(0.02, 6, 4), shineM, [-0.035 * s, -0.05, 0.05]);
          add(b, G.sphere(0.012, 6, 4), shineM, [-0.045 * s, 0.045, 0.05]);
          return true;
        }
        case 'star': case 'heart': {
          white(e); irisB(e);
          const c = t === 'star' ? '#ffe14a' : '#ff4f8a', m = toon(c, { emissive: c, emissiveIntensity: 0.7, side: THREE.DoubleSide });
          if (t === 'star') add(e, G.star(5, 0.072, 0.032), m, [0, -0.012, 0.052], [0, 0, Math.PI / 2]);
          else add(e, G.heart(0.06), m, [0, -0.052, 0.052]);
          add(e, G.sphere(0.022, 8, 6), shineM, [0.045 * s, 0.06, 0.055]);
          return true;
        }
        case 'lashes':
          white(e); irisB(e); pupil(e); shines(e, s);
          for (const a of [0.55, 0.9, 1.25]) add(e, G.cyl(0.011, 0.007, 0.075, 4), K.ink, [s * Math.cos(a) * 0.16, Math.sin(a) * 0.2, -0.01], [0, 0, s * (a - Math.PI / 2)]);
          return true;
        case 'dot':
          add(e, G.sphere(0.075, 14, 10), pupilM, [0, -0.02, -0.01], null, [0.9, 1.1, 0.55]);
          add(e, G.sphere(0.022, 8, 6), shineM, [0.025 * s, 0.01, 0.035]);
          return true;
        case 'hollow':           // grands ovales noirs, comme un petit fantôme
          add(e, G.sphere(0.13, 14, 10), pupilM, [0, -0.02, -0.03], null, [0.85, 1.2, 0.5]);
          add(e, G.sphere(0.03, 8, 6), shineM, [0.035 * s, 0.05, 0.03]);
          add(e, G.sphere(0.015, 6, 4), shineM, [-0.03 * s, -0.07, 0.025]);
          return true;
        case 'orb': {           // blancs, avec un cœur lumineux à la place de la pupille
          white(e);
          add(e, G.sphere(0.105, 16, 12), toon(iris, { emissive: iris, emissiveIntensity: 0.9 }), [0, -0.012, -0.004], null, [0.8, 1.06, 0.46]);
          add(e, G.sphere(0.055, 12, 8), toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 }), [0, -0.012, 0.03], null, [0.8, 1.06, 0.3]);
          add(e, G.sphere(0.022, 8, 6), shineM, [0.05 * s, 0.06, 0.05]);
          return true;
        }
        case 'button': {        // un bouton cousu, avec son rebord et ses quatre trous (style peluche)
          add(e, G.cyl(0.112, 0.112, 0.04, 24), toon('#2a1a14'), [0, -0.01, -0.012], [Math.PI / 2, 0, 0]);
          add(e, G.torus(0.09, 0.016, 6, 24), toon('#4e3426'), [0, -0.01, 0.01]);
          for (const [hx, hy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(e, G.sphere(0.015, 8, 6), toon('#7a5a46'), [hx * 0.028, -0.01 + hy * 0.028, 0.008], null, [1, 1, 0.5]);
          add(e, G.sphere(0.026, 8, 6), shineM, [0.05 * s, 0.045, 0.018]);
          return false;
        }
        case 'screen': {        // un petit écran : fond sombre et pupille lumineuse
          const c = st.screen || iris;
          add(e, G.sphere(0.15, 16, 12), toon('#16202c'), [0, 0, -0.045], null, [0.82, 0.92, 0.48]);
          add(e, G.sphere(0.06, 12, 8), toon(c, { emissive: c, emissiveIntensity: 1.2 }), [0, -0.005, 0.02], null, [0.85, 1.15, 0.3]);
          add(e, G.box(0.03, 0.03, 0.01), shineM, [0.04 * s, 0.05, 0.03]);
          return true;
        }
        case 'glow': {
          const c = st.glowEye || (pal.glowEye && rc(pal.glowEye)) || lighten(iris, 0.4);
          add(e, G.sphere(0.15, 16, 12), toon('#2a1208'), [0, 0, -0.05], null, [0.82, 1.08, 0.5]);
          add(e, G.sphere(0.1, 16, 12), toon(c, { emissive: c, emissiveIntensity: 1.3 }), [0, -0.005, -0.01], null, [0.8, 1.05, 0.5]);
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: c, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
          sp.position.z = 0.06; sp.scale.setScalar(0.28); e.add(sp);
          return true;
        }
        default: white(e); irisB(e); pupil(e); shines(e, s); return true;
      }
    };
    for (const s of [-1, 1]) {
      const ex = gap * s, eye = K.grp([ex, y, K.zOn(ex, y)], [0, s * 0.2, 0]);
      const inner = K.grp(null, null, eye); inner.scale.setScalar(size);
      const t = type === 'wink' ? (s > 0 ? 'happy' : 'normal') : type;
      if (make(inner, t, s)) anim.push({ o: eye, type: 'blink', ...blink });
      if (brows) {
        if (type === 'fierce') { const by = y + 0.16 * size, bx = ex * 0.92; K.P(G.box(0.17, 0.04, 0.03), browM, [bx, by, K.zOn(bx, by) + 0.004], [0, s * 0.25, s * 0.42]); }
        else { const by = y + 0.205 * size, bx = ex * 1.04; K.P(BROW, browM, [bx, by, K.zOn(bx, by) + 0.004], [0, s * 0.25, Math.PI * 0.225 - s * 0.12]); }
      }
      if (cheeks) { const cx = 0.29 * K.sx * s * (gap / 0.165), cy = y - 0.13; K.P(G.sphere(0.065, 10, 8), toon('#ff8fa3', { transparent: true, opacity: 0.8, emissive: '#ff6f8a', emissiveIntensity: 0.25 }), [cx, cy, K.zOn(cx, cy) - 0.012], [0, s * 0.6, 0], [1.2, 0.65, 0.35]); }
    }
  };

  // les bouches
  K.mouth = (type = 'smile', { y = K.eyeY - 0.165, dz = 0 } = {}) => {
    const z = K.zOn(0, y) + dz, dark = toon('#4a1a14', { side: THREE.DoubleSide }), pink = toon('#ff7a8f', { side: THREE.DoubleSide });
    const smile = () => { K.P(MOUTH, dark, [0, y, z + 0.006], null, [1.15, 0.9, 1]); K.P(TONGUE, pink, [0, y - 0.056, z + 0.009]); };
    const small = () => K.P(G.torus(0.035, 0.009, 6, 14, Math.PI), K.ink, [0, y + 0.025, z - 0.002], [0, 0, Math.PI]);
    switch (type) {
      case 'smile': smile(); break;
      case 'small': small(); break;
      case 'cat': for (const s of [-1, 1]) K.P(G.torus(0.022, 0.008, 6, 12, Math.PI), K.ink, [s * 0.022, y + 0.02, z - 0.002], [0, 0, Math.PI]); break;
      case 'o': K.P(G.sphere(0.03, 10, 8), dark, [0, y + 0.01, z], null, [0.8, 1, 0.4]); break;
      case 'teeth': small(); for (const s of [-1, 1]) K.P(G.box(0.024, 0.034, 0.012), toon('#ffffff'), [s * 0.013, y - 0.004, z + 0.002]); break;
      case 'fang': smile(); K.P(G.cone(0.014, 0.04, 6), toon('#ffffff'), [0.045, y - 0.01, z + 0.012], [0, 0, Math.PI]); break;
      case 'tongue': smile(); K.P(G.capsule(0.032, 0.05), pink, [0.012, y - 0.075, z + 0.02], [0.3, 0, 0], [1.2, 1, 0.5]); break;
      case 'smirk': K.P(G.torus(0.04, 0.009, 6, 14, Math.PI * 0.6), K.ink, [0.02, y + 0.03, z - 0.002], [0, 0, Math.PI * 1.3]); break;
      case 'scream':
        K.P(G.circle(0.07, 20), dark, [0, y - 0.01, z + 0.008], null, [0.85, 1.25, 1]);
        K.P(G.circle(0.04, 14), pink, [0, y - 0.06, z + 0.01], null, [1, 0.45, 1]);
        break;
      case 'line': K.P(G.box(0.09, 0.018, 0.012), K.ink, [0, y, z]); break;
    }
  };
  // petits bras (vers le bas, ou levés) et petits pieds
  K.arms = ({ mat = K.bodyMat, y = K.y0 - 0.06, up = false, r = 0.065, len = 0.1 } = {}) => {
    for (const s of [-1, 1]) {
      const arm = K.grp([0.4 * K.sx * s, y, 0.04], [0, 0, (up ? 2.3 : 0.75) * s]);
      K.O(G.capsule(r, len), mat, [0.02 * s, -0.11, 0], null, null, arm);
      K.flap(arm, 'z', 0.12 * s, 2.2, s);
    }
  };
  K.feet = ({ color = darken(pal.body, 0.2), gap = 0.17 } = {}) => {
    for (const s of [-1, 1]) K.O(G.sphere(0.115, 12, 8), K.m(color), [gap * K.sx * s, K.bottom - 0.01, 0.07], null, [1.05, 0.55, 1.35]);
  };
  K.nose = (color, { y = K.eyeY - 0.1, r = 0.03, sc = [1.3, 0.85, 0.8], dz = 0 } = {}) => K.P(G.sphere(r, 10, 8), toon(rc(color), { emissive: rc(color), emissiveIntensity: 0.1 }), [0, y, K.zOn(0, y) + r * 0.3 + dz], null, sc);
  // aile d'oiseau : une aile épaisse de la couleur principale, prolongée de grandes plumes d'une autre couleur
  K.wing = (s, pos, base, tips, { size = 0.95, back = 0.6, lift = 0.42, speed = 5, amp = 0.3, raw = false } = {}) => {
    const wg = K.grp(pos, [0, s * back, s * lift]); wg.scale.set(s * size, size, size);
    const mm = raw ? K.mr : K.m;
    for (let k = 0; k < 4; k++) K.O(FEATHER(), mm(tips[k % tips.length], 0.08), [0.3 + k * 0.07, 0.02 - k * 0.03, -0.022], [0, 0, -1.55 - k * 0.28], null, wg, 0.012);
    K.O(WING(), mm(base, 0.06), null, null, null, wg, 0.014);
    K.flap(wg, 'z', amp * s, speed);
    return wg;
  };
  K.batWing = (s, pos, color, { size = 0.55, back = 0.5, speed = 5, amp = 0.4 } = {}) => {
    const wg = K.grp(pos, [0, -s * back, 0]);
    K.P(BAT(), K.flat(color, 0.1), null, null, [s * size, size, 1], wg);
    K.flap(wg, 'y', amp * s, speed);
    return wg;
  };
  return K;
}

// ---------- les 17 formes ----------
export const FORMS = {
  // ===== animaux =====
  dragon: {
    name: 'Dragon', kind: 'animal',
    pal: { body: '#6fbf5a', belly: '#f3e4ae', horn: '#ffd257', wing: '#4c9a45', spike: '#ffb43a', iris: '#ffc21a' },
    build(K) {
      const p = K.pal; K.body({ sz: 0.95 });
      K.eyes({ type: 'slit' }); K.mouth('fang');
      for (const s of [-1, 1]) K.P(G.sphere(0.018, 6, 4), toon(K.rc('#2a4a1a')), [s * 0.045, K.eyeY - 0.095, K.zOn(s * 0.045, K.eyeY - 0.095) + 0.003]);
      for (const s of [-1, 1]) K.aim(G.cone(0.065, 0.26, 10), K.m(p.horn), [s * 0.16, K.top - 0.05, -0.04], [s * 0.35, 1, -0.55], 0.26, null, K.g, 0.02);
      for (const [y, l] of [[0.3, 0.16], [0.1, 0.18], [-0.1, 0.15], [-0.28, 0.12]]) K.aim(G.cone(0.055, l, 6), K.m(p.spike), [0, y, K.backOn(0, y) + 0.03], [0, 0.45, -1], l, null, K.g, 0.015);
      for (const s of [-1, 1]) K.batWing(s, [s * 0.2, 0.12, K.backOn(0.2, 0.12) + 0.08], p.wing);
      const tail = K.grp([0, -0.3, K.backOn(0, -0.3) + 0.05]);
      [[0.13, 0, 0], [0.1, 0.06, -0.17], [0.075, 0.15, -0.3], [0.055, 0.27, -0.38]].forEach(([r, y, z]) => K.O(G.sphere(r, 12, 8), K.bodyMat, [0, y, z], null, null, tail));
      K.aim(G.octa(0.08), K.m(p.spike), [0, 0.32, -0.42], [0, 1, -0.4], 0.1, [1, 1.6, 0.5], tail, 0.015);
      K.anchor('tail', tail, [0, 0.36, -0.44], [0, 1, -0.4]);
      K.flap(tail, 'y', 0.35, 2.4);
      K.arms(); K.feet({ color: '#4f9e44' });
    },
  },
  renard: {
    name: 'Renard', kind: 'animal',
    pal: { body: '#ee8a3a', belly: '#fff4e4', dark: '#3a2418', white: '#fff4e4', iris: '#ffb12e' },
    build(K) {
      const p = K.pal; K.body();
      K.eyes({ type: 'almond' }); K.mouth('cat'); K.nose(p.dark);
      for (const s of [-1, 1]) { const cy = K.eyeY - 0.15, cx = s * 0.25; K.P(G.sphere(0.12, 12, 8), K.m(p.white), [cx, cy, K.zOn(cx, cy) - 0.05], [0, s * 0.7, s * 0.4], [1.25, 0.75, 0.55]); K.aim(G.cone(0.05, 0.1, 6), K.m(p.white), [s * (K.rAt(cy) - 0.03), cy - 0.03, K.zOn(s * 0.36, cy) - 0.04], [s, -0.5, 0.3], 0.1, [1, 1, 0.6]); }
      for (const s of [-1, 1]) {
        const ear = K.grp([s * 0.2, K.top - 0.03, -0.02], [0, 0, -s * 0.22]);
        K.O(G.cone(0.12, 0.34, 10), K.bodyMat, [0, 0.15, 0], null, [1, 1, 0.65], ear);
        K.P(G.cone(0.07, 0.22, 8), K.m('#fff0e4'), [0, 0.11, 0.035], null, [1, 1, 0.4], ear);
        K.P(G.cone(0.06, 0.1, 8), K.m(p.dark), [0, 0.28, 0], null, [1, 1, 0.75], ear);
      }
      const tail = K.grp([0, -0.28, K.backOn(0, -0.28) + 0.05], [-0.85, 0, 0]);
      K.O(G.sphere(0.2, 14, 10), K.m(p.body), [0, 0.24, 0], null, [0.85, 1.6, 0.85], tail);
      K.O(G.sphere(0.13, 12, 8), K.m(p.white), [0, 0.52, 0], null, [1, 1.1, 1], tail);
      K.anchor('tail', tail, [0, 0.62, 0]);
      K.flap(tail, 'z', 0.3, 2.2);
      K.arms(); K.feet({ color: '#4a2e1e' });
    },
  },
  ourson: {
    name: 'Ourson', kind: 'animal',
    pal: { body: '#b07a4e', belly: '#ecd2ab', muzzle: '#f2dfc0', nose: '#2a1a12', inner: '#e6b48c' },
    build(K) {
      const p = K.pal; K.body();
      K.eyes({ type: 'dot', size: 1.1 });
      const my = K.eyeY - 0.13;
      K.O(G.sphere(0.14, 14, 10), K.m(p.muzzle), [0, my, K.zOn(0, my) - 0.05], null, [1.25, 0.85, 0.6], K.g, 0.015);
      K.P(G.sphere(0.04, 10, 8), toon(p.nose, { emissive: '#ffffff', emissiveIntensity: 0.05 }), [0, my + 0.04, K.zOn(0, my) + 0.03], null, [1.3, 0.9, 0.8]);
      K.mouth('cat', { y: my - 0.03, dz: 0.045 });
      for (const s of [-1, 1]) {
        K.O(G.sphere(0.14, 14, 10), K.m(p.body), [s * 0.27, K.top - 0.07, -0.04], null, [1, 1, 0.55]);
        K.P(G.sphere(0.085, 12, 8), K.m(p.inner), [s * 0.27, K.top - 0.075, 0.0], null, [1, 1, 0.4]);
      }
      K.O(G.sphere(0.08, 10, 8), K.m(p.body), [0, -0.28, K.backOn(0, -0.28) - 0.02]);
      K.arms(); K.feet();
    },
  },
  chat: {
    name: 'Chat', kind: 'animal',
    pal: { body: '#a3abbd', belly: '#eef0f6', stripe: '#77809a', inner: '#f4b0c0', nose: '#f0889e', iris: '#8fdc5a' },
    build(K) {
      const p = K.pal; K.body();
      K.eyes({ type: 'slit' }); K.mouth('cat'); K.nose(p.nose, { r: 0.026 });
      for (const s of [-1, 1]) for (const k of [-1, 0, 1]) K.P(G.cyl(0.004, 0.004, 0.2, 4), toon('#5a6070'), [s * 0.2, K.eyeY - 0.12 + k * 0.025, K.zOn(0.14, K.eyeY - 0.12) - 0.01], [0, 0, Math.PI / 2 + s * k * 0.15]);
      for (const s of [-1, 1]) {
        const ear = K.grp([s * 0.21, K.top - 0.04, -0.02], [0, 0, -s * 0.25]);
        K.O(G.cone(0.13, 0.27, 3), K.bodyMat, [0, 0.12, 0], [0, Math.PI, 0], [1, 1, 0.7], ear);
        K.P(G.cone(0.075, 0.17, 3), K.m(p.inner), [0, 0.1, 0.03], [0, Math.PI, 0], [1, 1, 0.4], ear);
      }
      for (const x of [-0.06, 0, 0.06]) { const y = K.top - 0.07 - Math.abs(x) * 0.6; K.P(G.box(0.026, 0.09, 0.03), K.m(p.stripe), [x, y, K.zOn(x, y) - 0.01], [-0.5, 0, -x * 3]); }
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const a = s * (1.35 + k * 0.22), y = 0.05 - k * 0.04; K.P(G.box(0.03, 0.15, 0.025), K.m(p.stripe), K.surf(y, a, 1.0), [0, a, 0]); }
      const tail = K.grp([0, -0.2, K.backOn(0, -0.2) + 0.02]);
      const tm = K.O(G.torus(0.2, 0.04, 8, 18, Math.PI * 0.95), K.m(p.body), [0, 0.18, -0.02], [0, Math.PI / 2, -Math.PI / 2], null, tail, 0.015);
      const arc = Math.PI * 0.95;
      // le bout de la queue revient vers le dos : ce qu'on y pose pointe vers le haut, un peu en arrière
      K.anchor('tail', tail, new THREE.Vector3(0.2 * Math.cos(arc), 0.2 * Math.sin(arc), 0).applyEuler(tm.rotation).add(tm.position).add(new THREE.Vector3(0, 0, -0.04)).toArray(), [0, 1, -0.5]);
      K.flap(tail, 'y', 0.4, 2);
      K.arms(); K.feet({ color: '#e8eaf2' });
    },
  },
  chiot: {
    name: 'Chiot', kind: 'animal',
    pal: { body: '#f2dfc4', belly: '#fff7ea', ear: '#a8714a', spot: '#c9965f', nose: '#2a1a12', iris: '#7a4a28' },
    build(K) {
      const p = K.pal; K.body();
      K.P(G.sphere(0.13, 14, 10), K.m(p.spot), [-0.165, K.eyeY + 0.01, K.zOn(-0.165, K.eyeY) - 0.03], [0, -0.2, 0], [1, 1.15, 0.35]);
      K.eyes({ type: 'big' }); K.mouth('tongue');
      K.nose(p.nose, { r: 0.04, y: K.eyeY - 0.095 });
      for (const s of [-1, 1]) {
        const ear = K.grp([s * 0.3, K.top - 0.08, -0.02], [0, 0, s * 0.35]);
        K.O(G.capsule(0.09, 0.2), K.m(p.ear), [s * 0.02, -0.16, 0], null, [1, 1, 0.55], ear);
        K.flap(ear, 'z', 0.12 * s, 3, s);
      }
      const tail = K.grp([0, -0.22, K.backOn(0, -0.22) + 0.03], [-0.7, 0, 0]);
      K.O(G.capsule(0.05, 0.12), K.m(p.body), [0, 0.1, 0], null, null, tail);
      K.anchor('tail', tail, [0, 0.2, 0]);
      K.flap(tail, 'z', 0.6, 12);
      K.arms(); K.feet({ color: p.spot });
    },
  },
  lapin: {
    name: 'Lapin', kind: 'animal',
    pal: { body: '#f8f4ef', belly: '#ffffff', inner: '#f6b3c3', nose: '#f0889e', iris: '#e0567e' },
    build(K) {
      const p = K.pal; K.body();
      K.eyes({ type: 'normal' }); K.mouth('teeth'); K.nose(p.nose, { r: 0.026 });
      for (const s of [-1, 1]) for (const k of [-1, 1]) K.P(G.cyl(0.004, 0.004, 0.17, 4), toon('#c9b8b0'), [s * 0.18, K.eyeY - 0.115 + k * 0.02, K.zOn(0.12, K.eyeY - 0.12) - 0.01], [0, 0, Math.PI / 2 + s * k * 0.15]);
      for (const s of [-1, 1]) {
        const ear = K.grp([s * 0.14, K.top - 0.04, -0.03], [-0.1, 0, s > 0 ? -0.55 : 0.12]);
        K.O(G.capsule(0.085, 0.4), K.m(p.body), [0, 0.27, 0], null, [1, 1, 0.6], ear);
        K.P(G.capsule(0.05, 0.32), K.m(p.inner), [0, 0.27, 0.035], null, [1, 1, 0.4], ear);
        K.flap(ear, 'z', 0.08 * s, 1.6, s);
      }
      K.O(G.sphere(0.1, 12, 8), K.m('#ffffff'), [0, -0.28, K.backOn(0, -0.28) - 0.03]);
      K.arms(); K.feet({ color: '#ece2da' });
    },
  },

  // ===== créatures irréelles =====
  griffon: {
    name: 'Griffon', kind: 'irréel',
    pal: { body: '#dba65e', belly: '#f3dcae', head: '#fbf6ea', beak: '#ffc23a', wing: '#b9814a', wing2: '#8a5a2e', tip: '#6e4422', tuft: '#7a4a24', iris: '#ffb000' },
    build(K) {
      const p = K.pal; K.body();
      // tête d'aigle : une capuche de plumes blanches, bordée de pointes
      K.addSkin(K.O(HOOD(), K.m(p.head), [0, 0, 0], null, [1.035, 1, 0.92 * 1.04], K.g, 0.03));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, f = K.grp(K.surf(-0.01, a, 1.03), [0, a, 0]);
        K.P(G.cone(0.05, 0.13, 4), K.m(p.head), [0, -0.05, 0.01], [Math.PI - 0.35, 0, 0], [1, 1, 0.5], f);
      }
      K.sx = 1.035; K.sz = 0.92 * 1.04;
      K.eyes({ type: 'fierce', lidColor: p.head });
      const by = K.eyeY - 0.1;
      K.aim(G.cone(0.075, 0.2, 10), K.m(p.beak), [0, by + 0.02, K.zOn(0, by) - 0.02], [0, -0.5, 1], 0.2, null, K.g, 0.015);
      K.aim(G.cone(0.05, 0.1, 8), K.m('#e0a020'), [0, by - 0.04, K.zOn(0, by) - 0.03], [0, -0.2, 1], 0.1);
      for (const s of [-1, 1]) K.aim(G.cone(0.05, 0.16, 6), K.m(p.head), [s * 0.17, K.top - 0.04, -0.02], [s * 0.6, 1, -0.2], 0.16, [1, 1, 0.5], K.g, 0.015);
      for (const s of [-1, 1]) K.wing(s, [s * 0.26, 0.1, -0.2], p.wing, [p.wing2, p.tip]);
      const tail = K.grp([0, -0.32, K.backOn(0, -0.32) + 0.04], [-0.9, 0, 0]);
      K.O(G.capsule(0.025, 0.3), K.m(p.body), [0, 0.17, 0], null, null, tail, 0.012);
      K.O(G.sphere(0.06, 10, 8), K.m(p.tuft), [0, 0.36, 0], null, [1, 1.3, 1], tail, 0.012);
      K.anchor('tail', tail, [0, 0.42, 0]);
      K.flap(tail, 'z', 0.35, 2.2);
      K.arms({ mat: K.m(p.beak) }); K.feet({ color: darken(p.body, 0.18) });
    },
  },
  phenix: {
    name: 'Phénix', kind: 'irréel',
    pal: { body: '#ef5a36', belly: '#ffcf8a', gold: '#ffc83a', plume: '#ff8a2a', beak: '#ffd25a', iris: '#ffcc22' },
    build(K) {
      const p = K.pal; K.body();
      K.eyes({ type: 'normal', iris: '#e88a00' });
      const by = K.eyeY - 0.11;
      K.aim(G.cone(0.06, 0.15, 10), K.m(p.beak), [0, by, K.zOn(0, by) - 0.02], [0, -0.35, 1], 0.15, null, K.g, 0.015);
      K.anchor('head', K.g, [0, K.top, -0.14]);
      for (const k of [-1, 0, 1]) {
        const c = K.grp([k * 0.06, K.top - 0.04, 0.03], [-0.25, 0, -k * 0.4]);
        K.P(G.leaf(0.09, 0.34 - Math.abs(k) * 0.06), K.flat(k ? p.gold : p.plume, 0.15), null, null, null, c);
        K.O(G.sphere(0.04, 10, 8), K.m(k ? p.plume : p.gold, 0.2), [0, 0.32 - Math.abs(k) * 0.06, 0], null, [1, 1.3, 0.6], c, 0.012);
        K.flap(c, 'z', 0.1, 2.5, k);
      }
      for (const s of [-1, 1]) K.wing(s, [s * 0.26, 0.08, -0.2], p.body, [p.gold, p.plume]);
      const tail = K.grp([0, -0.25, K.backOn(0, -0.25) + 0.05]);
      for (let k = -2; k <= 2; k++) {
        const t = K.grp(null, [-1.0 - Math.abs(k) * 0.1, 0, k * 0.3], tail);
        K.P(G.leaf(0.08, 0.6 - Math.abs(k) * 0.08), K.flat(k % 2 ? p.gold : p.plume), null, null, null, t);
        K.O(G.sphere(0.055, 10, 8), K.m(p.gold, 0.2), [0, 0.62 - Math.abs(k) * 0.08, 0], null, [1, 1, 0.5], t, 0.012);
        K.P(G.sphere(0.03, 8, 6), K.m(p.body), [0, 0.62 - Math.abs(k) * 0.08, 0.02], null, [1, 1, 0.5], t);
      }
      K.flap(tail, 'y', 0.15, 1.8);
      K.feet({ color: p.beak });
    },
  },
  licorne: {
    name: 'Licorne', kind: 'irréel',
    pal: { body: '#fbf8ff', belly: '#ffffff', horn: '#f5d36a', mane: ['#c6a6f2', '#f5a8d0', '#a8d4f5', '#bff0c8'], hoof: '#c8b2ea', inner: '#f6b6cf', iris: '#9a6ae0' },
    build(K) {
      const p = K.pal; K.body();
      K.eyes({ type: 'lashes' }); K.mouth('smile');
      const horn = K.grp([0, K.top - 0.02, 0.12], [0.3, 0, 0]);
      K.O(G.cone(0.065, 0.36, 12), K.m(p.horn, 0.25), [0, 0.18, 0], null, null, horn);
      for (const [y, r] of [[0.07, 0.056], [0.15, 0.042], [0.23, 0.028]]) K.P(G.torus(r, 0.009, 6, 16), K.m('#e0b040'), [0, y, 0], [Math.PI / 2 + 0.3, 0, 0], null, horn);
      for (const s of [-1, 1]) {
        K.aim(G.cone(0.06, 0.15, 8), K.m(p.body), [s * 0.24, K.top - 0.07, -0.02], [s * 0.5, 1, 0], 0.15, [1, 1, 0.6], K.g, 0.015);
        K.aim(G.cone(0.03, 0.09, 6), K.m(p.inner), [s * 0.245, K.top - 0.06, 0.012], [s * 0.5, 1, 0], 0.09, [1, 1, 0.4]);
      }
      for (let i = 0; i < 7; i++) {
        const th = 0.55 - i * 0.33, x = (i % 2 ? 0.05 : -0.05);
        K.aim(G.drop(), K.m(p.mane[i % 4], 0.1), [x, 0.05 + 0.44 * Math.cos(th), 0.4 * Math.sin(th)], [0, Math.cos(th), Math.sin(th) - 0.2], 0.12, [0.23, 0.23, 0.23], K.g, 0.015);
      }
      const tail = K.grp([0, -0.25, K.backOn(0, -0.25) + 0.04], [-1.1, 0, 0]);
      for (let k = 0; k < 3; k++) K.O(G.drop(), K.m(p.mane[k], 0.1), [(k - 1) * 0.06, 0.12, 0], [0, 0, (k - 1) * 0.35], [0.17, 0.3, 0.17], tail, 0.012);
      K.flap(tail, 'z', 0.3, 2);
      K.arms(); K.feet({ color: p.hoof });
    },
  },
  golem: {
    name: 'Golem', kind: 'irréel',
    pal: { body: '#a19c8f', dark: '#77726a', moss: '#6aa64a', crystal: '#7fdcef', iris: '#5fe0ff', glowEye: '#8ff4ff' },
    build(K) {
      const p = K.pal, stone = K.m(p.body, 0.04, { flatShading: true }), stoneD = K.m(p.dark, 0.04, { flatShading: true });
      K.addSkin(K.O(G.ico(0.5, 1), stone, [0, 0, 0], null, [1, 0.98, 0.86], K.g, 0.03));
      K.sy = 0.98;
      K.bodyMat = stone;
      K.zOn = (x, y) => 0.86 * Math.sqrt(Math.max(0, 0.25 - x * x - (y / 0.98) ** 2)) - 0.01;
      K.eyeY = 0.08; K.top = 0.48; K.bottom = -0.49;
      K.eyes({ type: 'glow', brows: false, cheeks: false });
      for (const s of [-1, 1]) { const by = K.eyeY + 0.15; K.O(G.box(0.18, 0.05, 0.07), stoneD, [s * 0.17, by, K.zOn(s * 0.17, by) - 0.01], [0.2, 0, s * 0.18], null, K.g, 0.012); }
      K.mouth('line');
      for (const s of [-1, 1]) K.O(G.ico(0.17, 0), stoneD, [s * 0.43, 0.14, -0.02], [0.3, s, 0.2], null, K.g, 0.02);
      for (const s of [-1, 1]) {
        const arm = K.grp([s * 0.5, 0.02, 0.04], [0, 0, s * 0.3]);
        K.O(G.ico(0.11, 0), stone, [0, -0.12, 0], [0.4, 0.3, 0], null, arm, 0.02);
        K.O(G.ico(0.14, 0), stoneD, [s * 0.02, -0.31, 0.02], [0.2, 0.8, 0.3], null, arm, 0.02);
        K.flap(arm, 'z', 0.1 * s, 2, s);
      }
      for (const s of [-1, 1]) K.O(G.ico(0.15, 0), stoneD, [s * 0.2, -0.5, 0.05], [0, s * 0.5, 0], [1.1, 0.55, 1.2], K.g, 0.02);
      K.O(G.sphere(0.2, 12, 8), K.m(p.moss), [-0.06, 0.44, -0.03], null, [1.3, 0.35, 1.1], K.g, 0.015);
      for (let i = 0; i < 5; i++) K.aim(G.cone(0.025, 0.12, 4), K.m(i % 2 ? '#8fd866' : p.moss), [-0.16 + i * 0.05, 0.47, -0.04 + (i % 2) * 0.05], [(i - 2) * 0.2, 1, 0], 0.12);
      const cm = K.m(p.crystal, 0.45);
      for (const [x, y, z, dx, dy, dz, l] of [[0.3, 0.3, -0.2, 0.5, 1, -0.4, 0.22], [0.2, 0.36, -0.28, 0.1, 1, -0.6, 0.18], [0.36, 0.16, -0.26, 1, 0.6, -0.5, 0.15]]) {
        K.aim(G.cyl(0.045, 0.05, l, 6), cm, [x, y, z], [dx, dy, dz], l, null, K.g, 0.012);
        const d = new THREE.Vector3(dx, dy, dz).normalize();
        K.aim(G.cone(0.045, 0.08, 6), cm, [x + d.x * l, y + d.y * l, z + d.z * l], [dx, dy, dz], 0.08, null, K.g, 0.012);
      }
    },
  },
  fantome: {
    name: 'Petit fantôme', kind: 'irréel',
    pal: { body: '#eef2ff', iris: '#3a3a5a' },
    build(K) {
      const p = K.pal;
      K.bodyMat = K.m(p.body, 0.12);
      K.addSkin(K.O(GHOST(), K.bodyMat, [0, 0.02, 0], null, [1, 1, 0.92], K.g, 0.03));
      K.y0 = 0.02; K.eyeY = 0.1; K.top = 0.5; K.bottom = -0.48;
      K.eyes({ type: 'hollow', brows: false }); K.mouth('o');
      K.arms({ up: true });
    },
    float: true,
  },
  djinn: {
    name: 'Djinn', kind: 'irréel',
    pal: { body: '#5aa2ea', belly: '#a6d4ff', gold: '#ffcf4a', hair: '#2b3a8f', smoke: '#9ccdf7', iris: '#ffe066' },
    build(K) {
      const p = K.pal; K.body({ sy: 0.8, y: 0.12 });
      K.eyes({ type: 'wink' }); K.mouth('smirk');
      // le bas du corps : une volute de fumée qui tourne
      const smoke = K.grp([0, K.bottom + 0.06, 0]);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.95, r = 0.3 - i * 0.038, d = 0.03 + i * 0.022;
        K.O(G.sphere(r, 14, 10), K.m(i % 2 ? p.smoke : lighten(p.smoke, 0.25), 0.12), [Math.sin(a) * d, -i * 0.075, Math.cos(a) * d], null, null, smoke, 0.02);
      }
      K.spin(smoke, 'y', 1.2);
      K.anchor('head', K.g, [0, K.top, 0.1]);
      const knot = K.grp([0, K.top - 0.01, -0.04]);
      K.O(G.torus(0.07, 0.025, 8, 16), K.m(p.gold, 0.2), [0, 0.02, 0], [Math.PI / 2, 0, 0], null, knot, 0.012);
      K.O(G.drop(), K.m(p.hair), [0, 0.09, 0], null, [0.2, 0.28, 0.2], knot, 0.015);
      K.flap(knot, 'z', 0.15, 2.5);
      for (const s of [-1, 1]) K.aim(G.cone(0.055, 0.17, 8), K.bodyMat, [s * (K.rAt(K.eyeY) - 0.03), K.eyeY + 0.02, -0.03], [s, 0.4, -0.1], 0.17, [1, 1, 0.6], K.g, 0.015);
      K.O(G.torus(0.035, 0.01, 6, 14), K.m(p.gold, 0.2), [K.rAt(K.eyeY) + 0.08, K.eyeY - 0.03, -0.03], [0, Math.PI / 2, 0], null, K.g, 0.008);
      for (const s of [-1, 1]) {
        const arm = K.grp([0.4 * s, K.y0 - 0.05, 0.04], [0, 0, 0.75 * s]);
        K.O(G.capsule(0.065, 0.1), K.bodyMat, [0.02 * s, -0.11, 0], null, null, arm);
        K.P(G.torus(0.068, 0.018, 6, 14), K.m(p.gold, 0.2), [0.02 * s, -0.15, 0], [Math.PI / 2, 0, 0], null, arm);
        K.flap(arm, 'z', 0.12 * s, 2.2, s);
      }
    },
    float: true,
  },
  oeil: {
    name: 'Œil ailé', kind: 'irréel',
    pal: { body: '#fbfbff', iris: '#4fbf72', lid: '#b28ad8', wing: '#7a58b2' },
    build(K) {
      const p = K.pal, R = 0.44;
      K.addSkin(K.O(G.sphere(R, 28, 20), spiritBodyMat(K.rc(p.body), K.rc(p.body), 0.1 + (K.st.glow || 0), K.rc(p.body), K.st.rim || '#ffd8f0', K.st.rimAmt ?? 0.35, false), [0, 0, 0], null, null, K.g, 0.03));
      K.sy = 0.88; K.top = 0.46; K.anchor('head', K.g, [0, 0.47, -0.06]);
      // l'iris regarde autour de lui
      const look = K.grp();
      K.P(G.sphere(0.21, 20, 14), K.m(p.iris, 0.15), [0, 0, R - 0.06], null, [1, 1, 0.35], look);
      K.P(G.torus(0.2, 0.014, 6, 24), K.m(darken(p.iris, 0.35)), [0, 0, R - 0.035], null, null, look);
      K.P(G.sphere(0.1, 16, 12), toon('#120a06'), [0, 0, R + 0.0], null, [1, 1.05, 0.35], look);
      K.P(G.sphere(0.045, 10, 8), toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 }), [0.07, 0.08, R + 0.04]);
      K.P(G.sphere(0.022, 8, 6), toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 }), [-0.06, -0.07, R + 0.035]);
      K.flap(look, 'y', 0.3, 0.9); K.flap(look, 'x', 0.12, 1.3, 1);
      // paupière et cils
      K.O(cached('cap36', () => new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.34)), K.m(p.lid, 0.06, { side: THREE.DoubleSide }), [0, 0, 0], [0.32, 0, 0], R * 1.05, K.g, 0.02);
      for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const base = new THREE.Vector3(Math.sin(a) * 0.405, 0.223, Math.cos(a) * 0.405).applyEuler(new THREE.Euler(0.32, 0, 0));
        K.aim(G.cyl(0.012, 0.006, 0.09, 4), K.ink, [base.x, base.y, base.z], [Math.sin(a) * 0.6, 0.8, 0.6], 0.09);
      }
      for (const s of [-1, 1]) K.batWing(s, [s * 0.36, 0.05, -0.05], p.wing, { size: 0.5, back: 0.2, speed: 9, amp: 0.45 });
      K.bottom = -0.44;
    },
    float: true,
  },
  meduse: {
    name: 'Méduse des airs', kind: 'irréel',
    pal: { body: '#f6a6d6', inner: '#ffd8ef', tent: ['#f28ac8', '#c9a6f5', '#ffc2e2'], iris: '#a04a8a' },
    build(K) {
      const p = K.pal, BY = 0.0;
      K.addSkin(K.O(BELL(), K.m(p.body, 0.18, { side: THREE.DoubleSide }), [0, BY, 0], null, null, K.g, 0.025));
      K.P(G.circle(0.4, 24), K.m(p.inner, 0.3, { side: THREE.DoubleSide }), [0, BY - 0.055, 0], [Math.PI / 2, 0, 0]);
      K.zOn = (x, y) => Math.sqrt(Math.max(0, 0.25 - (y - BY) ** 2 - x * x));
      K.sx = 1.1; K.eyeY = BY + 0.2; K.y0 = BY + 0.22; K.sy = 0.55; K.top = BY + 0.5;
      K.eyes({ type: 'happy', gap: 0.15 }); K.mouth('small', { y: BY + 0.09 });
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; K.P(G.sphere(0.04, 8, 6), K.m(darken(p.body, 0.08)), [Math.sin(a) * 0.47, BY - 0.05, Math.cos(a) * 0.47]); }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2, t = K.grp([Math.sin(a) * 0.3, BY - 0.06, Math.cos(a) * 0.3]);
        for (let k = 0; k < 6; k++) K.P(G.sphere(0.042 - k * 0.004, 8, 6), K.m(p.tent[i % 3], 0.15), [Math.sin(k * 1.1) * 0.035, -0.07 - k * 0.075, 0], null, null, t);
        K.flap(t, 'x', 0.18, 1.8, i); K.flap(t, 'z', 0.14, 1.5, i * 0.7);
      }
      for (const s of [-1, 1]) {
        const t = K.grp([s * 0.07, BY - 0.05, 0.05]);
        for (let k = 0; k < 7; k++) K.P(G.capsule(0.03, 0.04), K.m(p.tent[1], 0.15), [Math.sin(k * 0.9) * 0.04 * s, -0.07 - k * 0.07, 0], [0, 0, Math.sin(k) * 0.4], null, t);
        K.flap(t, 'z', 0.12 * s, 1.6, s);
      }
      K.bottom = -0.55;
    },
    float: true,
  },
  champignon: {
    name: 'Champignon vivant', kind: 'irréel',
    pal: { body: '#f5ead3', belly: '#fff8ea', cap: '#e5463a', dots: '#fff7ee', gills: '#e9d7b6', iris: '#6a4022' },
    build(K) {
      const p = K.pal; K.body({ sx: 0.84, sy: 0.84, sz: 0.82, y: -0.1 });
      K.eyes({ type: 'normal', gap: 0.15 }); K.mouth('smile');
      const cap = K.grp([0, K.top - 0.1, 0], [0.12, 0, 0.1]);
      K.addSkin(K.O(CAP(), K.m(p.cap), null, null, null, cap, 0.03));
      K.anchor('head', cap, [0, 0.35, 0]);
      K.P(G.cyl(0.56, 0.2, 0.05, 28), K.m(p.gills), [0, -0.04, 0], null, null, cap);
      for (const [a, h] of [[0.3, 0.55], [1.5, 0.35], [2.6, 0.6], [3.7, 0.4], [4.8, 0.6], [5.7, 0.3], [0, 0.95]]) {
        const r = 0.62 * Math.cos(h * Math.PI / 2), y = 0.36 * Math.sin(h * Math.PI / 2);
        const n = new THREE.Vector3(Math.sin(a) * Math.cos(h * Math.PI / 2) / 0.62, Math.sin(h * Math.PI / 2) / 0.36, Math.cos(a) * Math.cos(h * Math.PI / 2) / 0.62).normalize();
        const d = K.P(G.sphere(0.075, 12, 8), K.m(p.dots), [Math.sin(a) * r, y, Math.cos(a) * r], null, [1, 0.3, 1], cap);
        d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      }
      K.arms(); K.feet({ color: '#e0d2b4' });
    },
  },
  mandragore: {
    name: 'Mandragore', kind: 'irréel',
    pal: { body: '#d8ae7c', belly: '#ecd0a6', wrinkle: '#a8804e', leaf: ['#4f9e34', '#6cbf48', '#8fd866'] },
    build(K) {
      const p = K.pal; K.body({ sx: 0.92, sy: 0.96 });
      K.eyes({ type: 'squeeze' }); K.mouth('scream');
      for (const s of [-1, 1]) for (const y of [0.05, -0.15]) { const a = s * 1.25; K.P(G.torus(0.07, 0.012, 4, 10, Math.PI * 0.7), K.m(p.wrinkle), K.surf(y, a, 1.0), [0, a, Math.PI * 0.15]); }
      const tuft = K.grp([0, K.top - 0.03, 0]);
      for (let i = 0; i < 7; i++) { const lg = K.grp(null, [0, (i / 7) * Math.PI * 2, 0], tuft); K.P(G.leaf(0.13, 0.4), K.flat(p.leaf[i % 3]), null, [0.5, 0, 0], null, lg); }
      K.flap(tuft, 'z', 0.1, 2.4);
      K.O(G.cyl(0.012, 0.014, 0.08, 5), K.m('#5a8a3a'), [0, K.top + 0.02, 0]);
      K.aim(G.cone(0.11, 0.24, 10), K.bodyMat, [0, K.bottom + 0.06, 0], [0, -1, 0.05], 0.24, null, K.g, 0.02);
      for (const s of [-1, 1]) K.aim(G.cone(0.05, 0.2, 6), K.bodyMat, [s * 0.18, K.bottom + 0.08, 0.04], [s * 0.6, -1, 0.2], 0.2, null, K.g, 0.015);
      K.arms({ up: true, r: 0.05, len: 0.12 });
    },
  },
  etoile: {
    name: 'Étoile filante', kind: 'irréel',
    pal: { body: '#ffd84a', trail: ['#ffe066', '#ff9ad5', '#8fd0ff'], iris: '#c06a00' },
    build(K) {
      const p = K.pal;
      K.addSkin(K.O(STAR(), K.m(p.body, 0.12), null, null, null, K.g, 0.025));
      K.sy = 0.9; K.top = 0.5; K.anchor('head', K.g, [0, 0.56, 0]);
      K.zOn = () => 0.155; K.sx = 0.75; K.eyeY = 0.04;
      K.eyes({ type: 'star', gap: 0.12, size: 0.85, brows: false });
      K.mouth('smile', { y: -0.075 });
      K.flap(K.g, 'z', 0.12, 1.6);
      const trail = K.grp([0.05, -0.05, -0.12], [0, 0.5, 0]);
      p.trail.forEach((c, i) => K.aim(G.cone(0.17 - i * 0.04, 0.9 - i * 0.12, 12), K.flat(c, 0.35, 0.85), [0, (i - 1) * 0.07, 0], [-1, -0.55, -0.4], 0.9 - i * 0.12, null, trail));
      const sp = K.grp(null, null, trail); sp.userData.noFrame = true;
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: '#fff6c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        s.position.set(-0.35 - i * 0.16, -0.22 - i * 0.08 + (i % 2) * 0.1, -0.15 - i * 0.05); s.scale.setScalar(0.16 - i * 0.015); sp.add(s);
      }
      K.bottom = -0.5;
    },
    float: true,
  },
};
export const FORM_IDS = Object.keys(FORMS);

// construit une forme dans un style
export function buildForm(id, style = 'normal', shiny = false) {
  const f = FORMS[id], st = STYLES[style] || STYLES.normal;
  const K = kit(f.pal, st);
  f.build(K);
  // le point le plus haut de la forme (oreilles et cornes comprises), pour y poser une auréole
  if (!K.anchors.head) K.anchor('head', K.g, [0, K.top, 0]);
  K.g.updateMatrixWorld(true); K.headTop = K.top;
  K.g.traverse(o => { if (o.isMesh && o.name !== 'outline') { o.geometry.computeBoundingBox(); K.headTop = Math.max(K.headTop, o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).max.y); } });
  if (st.deco) st.deco(K);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: st.aura || f.pal.body, transparent: true, opacity: st.auraOp ?? 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(1.6); halo.position.z = -0.3; K.root.add(halo);
  K.root.userData.anim = K.anim; K.root.userData.body = K.g;
  return K.root;
}

// Un esprit du jeu : sa forme dans le style de son œuf, avec l'éclat de sa rareté.
// Épiques et plus : un halo plus grand. Légendaires et secrets : des étoiles qui tournent autour.
// Brillant : une teinte dorée, un halo doré et des étoiles.
const GOLD = new THREE.Color('#ffcc33'), CREAM = new THREE.Color('#fff4c0');
export function buildSpirit(def, shiny = false) {
  const root = buildForm(def.form, def.style);
  if (shiny) {
    const done = new Map();
    root.traverse(o => {
      if (!o.isMesh || o.name === 'outline' || !o.material || !o.material.isMeshToonMaterial) return;
      if (o.material.color.getHSL({}).l < 0.15) return;   // les yeux et les traits foncés restent foncés
      let m = done.get(o.material);
      if (!m) {
        m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey;
        m.color.lerp(CREAM, 0.25); m.emissive.lerp(GOLD, 0.6); m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.08) + 0.22;
        done.set(o.material, m);
      }
      o.material = m;
    });
  }
  if (def.r >= 3 || shiny) {
    const st = STYLES[def.style] || STYLES.normal;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: shiny ? '#ffe680' : (st.aura || FORMS[def.form].pal.body), transparent: true,
      opacity: shiny || def.r >= 4 ? 0.6 : 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(2.3); halo.position.z = -0.35; root.add(halo);
  }
  if (def.r >= 4 || shiny) {
    const grp = new THREE.Group(); grp.userData.noFrame = true;
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: shiny ? '#fff0a0' : '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const a = (i / 4) * Math.PI * 2; sp.position.set(Math.cos(a) * 0.75, Math.sin(i * 1.3) * 0.35, Math.sin(a) * 0.75); sp.scale.setScalar(0.22);
      grp.add(sp);
    }
    root.add(grp); root.userData.anim.push({ o: grp, type: 'spin', axis: 'y', speed: 1.4 });
  }
  return root;
}
