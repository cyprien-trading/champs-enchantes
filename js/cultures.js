// Aperçu des cultures des mondes 2 à 8 : boîte à outils (touffe, trace au sol, particules, effets de coupe, parcelle animée).
import * as THREE from 'three';
import { G, toon, mesh, gradient, glowTexture } from './models.js';
export { THREE, G, mesh };

export function rng(seed) { let s = (seed * 9301 + 49297) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const cache = new Map();
const once = (k, f) => { let v = cache.get(k); if (v === undefined) { v = f(); cache.set(k, v); } return v; };
export const DS = THREE.DoubleSide;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const span = (r, v) => Array.isArray(v) ? v[0] + r() * (v[1] - v[0]) : v;
const cols = (c) => (Array.isArray(c) ? c : [c]).map(x => new THREE.Color(x));

// ---------- matériaux ----------
export const mat = (c, o = {}) => toon(c, { side: DS, ...o });
export const glow = (c, k = 1, o = {}) => toon(c, { emissive: c, emissiveIntensity: k, side: DS, ...o });
export const fresh = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: gradient(), side: DS, ...o });   // matériau à soi (couleur animée)
export const glass = (c, op = 0.6, k = 0.3) => toon(c, { transparent: true, opacity: op, emissive: c, emissiveIntensity: k, side: DS, depthWrite: false });
export const basic = (c, op = 1, add = false) => once(`b${c}|${op}|${add}`, () => new THREE.MeshBasicMaterial({
  color: c, transparent: op < 1 || add, opacity: op, side: DS, depthWrite: !(op < 1 || add),
  blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
// couleurs de sommets ; avec k > 0, les couleurs vives brillent d'elles-mêmes (pointes rouges, dégradés)
export const vmat = (k = 0) => once('vm' + k, () => {
  const m = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: gradient(), side: DS });
  if (k) {
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * smoothstep(0.55, 0.95, max(vColor.r, max(vColor.g, vColor.b))) * ${k.toFixed(2)};`);
    };
    m.customProgramCacheKey = () => 'vmat' + k;
  }
  return m;
});
// matériaux propres à un objet, pour pouvoir l'effacer sans toucher aux autres
export function own(o) {
  o.traverse(m => {
    if (!m.material || m.isPoints) return;
    const src = m.material, c = src.clone();
    c.onBeforeCompile = src.onBeforeCompile; c.customProgramCacheKey = src.customProgramCacheKey;
    c.transparent = true; m.material = c; m.userData.op0 = src.opacity;
  });
  return o;
}
export function fade(o, a) { o.traverse(m => { if (m.userData.op0 !== undefined) m.material.opacity = m.userData.op0 * a; if (m.isPoints) m.visible = a > 0.05; }); }

// ---------- géométries ----------
// un brin effilé, en segments, avec un dégradé de couleur du pied à la pointe
export function blade(w, h, { lean = 0, bend = 0, seg = 4, c0 = '#4fae36', c1 = c0, tip = 0, pow = 1 } = {}) {
  const pos = [], col = [], idx = [], a = new THREE.Color(c0), b = new THREE.Color(c1), c = new THREE.Color();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, ww = w * (1 - t * (1 - tip)) / 2, x = lean * t * t, z = bend * t * t;
    c.copy(a).lerp(b, Math.pow(t, pow));
    pos.push(x - ww, h * t, z, x + ww, h * t, z); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// un tube qui suit des points (tiges, ronces, racines, fils), qui peut s'affiner vers le bout
export function tube(pts, r = 0.03, { seg = 20, rad = 6, closed = false, taper = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), closed);
  const g = new THREE.TubeGeometry(curve, seg, r, rad, closed);
  if (taper) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i <= seg; i++) {
      const k = r * taper * (i / seg);
      for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, p.getX(v) - n.getX(v) * k, p.getY(v) - n.getY(v) * k, p.getZ(v) - n.getZ(v) * k); }
    }
  }
  return g;
}
export const lathe = (prof, seg = 14) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);
export const around = (r, n, rad, jit = 0.6) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + r() * jit, d = rad * (0.45 + r() * 0.55);
  return [Math.cos(a) * d, Math.sin(a) * d, a];
});
export const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
export const grp = (pos = [0, 0, 0], rot = [0, 0, 0], parent) => {
  const g = new THREE.Group(); g.position.set(pos[0], pos[1], pos[2]); g.rotation.set(rot[0], rot[1], rot[2]);
  if (parent) parent.add(g); return g;
};
// animation au repos : chaque groupe garde une liste de petites fonctions (t, âge)
export function idle(g, f) { (g.userData.fns ||= []).push(f); g.userData.idle = (t, age) => { for (const fn of g.userData.fns) fn(t, age); }; return g; }
export function sway(o, r, amp = 0.08, sp = 1.4) {
  const ph = r() * 6.28, rx = o.rotation.x, rz = o.rotation.z;
  return (t) => { o.rotation.z = rz + Math.sin(t * sp + ph) * amp; o.rotation.x = rx + Math.cos(t * sp * 0.8 + ph) * amp * 0.6; };
}

// ---------- textures des particules ----------
function canvasTex(draw, s = 64) { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); return new THREE.CanvasTexture(c); }
export const TEX = {
  glow: () => glowTexture(),
  dot: () => once('tdot', () => canvasTex((x, s) => {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#fff'); g.addColorStop(0.85, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
  })),
  star: () => once('tstar', () => canvasTex((x, s) => {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.3);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    x.fillStyle = '#fff'; x.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? s * 0.07 : s * 0.48; x.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r); }
    x.fill();
  })),
  flake: () => once('tflake', () => canvasTex((x, s) => {
    x.strokeStyle = '#fff'; x.lineWidth = s * 0.07; x.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), m = s / 2, L = s * 0.42;
      x.beginPath(); x.moveTo(m, m); x.lineTo(m + c * L, m + n * L); x.stroke();
      const bx = m + c * L * 0.6, by = m + n * L * 0.6;
      for (const d of [-0.7, 0.7]) { x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(a + d) * L * 0.3, by + Math.sin(a + d) * L * 0.3); x.stroke(); }
    }
  })),
  smoke: () => once('tsmoke', () => canvasTex((x, s) => {
    for (const [cx, cy, r, a] of [[0.5, 0.55, 0.36, 0.55], [0.38, 0.45, 0.24, 0.5], [0.62, 0.42, 0.22, 0.5], [0.5, 0.5, 0.18, 0.6]]) {
      const g = x.createRadialGradient(cx * s, cy * s, 0, cx * s, cy * s, r * s);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    }
  }), 128),
};

// ---------- nuages de points (taille, couleur et transparence propres à chaque point) ----------
export const PX = { value: 400 };   // facteur d'échelle des points, mis à jour par la page selon la taille du canevas
function ptsMat(tex, add) {
  return once('pm' + tex + add, () => new THREE.ShaderMaterial({
    uniforms: { map: { value: TEX[tex]() }, uScale: PX },
    vertexShader: `attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
uniform float uScale; varying vec3 vC; varying float vA;
void main() {
  vC = aColor; vA = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
void main() {
  vec4 t = texture2D(map, gl_PointCoord);
  float a = t.a * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vC * t.rgb, a);
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
}
export function cloud(n, { tex = 'glow', add = true } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n).fill(0.1), 1));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  const p = new THREE.Points(g, ptsMat(tex, add)); p.frustumCulled = false;
  return p;
}
// petites lumières permanentes d'une touffe ou d'une trace :
// 'rise' (montent et s'effacent), 'float' (flottent), 'twinkle' (scintillent sur place), 'orbit' (tournent autour)
export function motes(g, r, { n = 6, color = '#fff', size = 0.12, tex = 'glow', add = true, rad = 0.4, y0 = 0.2, y1 = 1.2,
  mode = 'float', speed = 0.4, alpha = 1, grow = 0, at = [0, 0], parent = g } = {}) {
  const p = cloud(n, { tex, add }); parent.add(p);
  const C = cols(color), a = p.geometry.attributes;
  const M = Array.from({ length: n }, (_, i) => {
    const c = C[i % C.length]; a.aColor.setXYZ(i, c.r, c.g, c.b);
    return { s: size * (0.7 + r() * 0.6), ph: r(), x: at[0] + (r() - 0.5) * 2 * rad, z: at[1] + (r() - 0.5) * 2 * rad, y: y0 + r() * (y1 - y0),
      ang: r() * 6.28, rr: rad * (0.5 + r() * 0.5), sp: 0.7 + r() * 0.6 };
  });
  idle(g, (t) => {
    M.forEach((m, i) => {
      let x = m.x, y = m.y, z = m.z, al = 1, s = m.s;
      if (mode === 'rise') {
        const f = (t * speed * m.sp + m.ph) % 1;
        y = y0 + f * (y1 - y0); x += Math.sin(t * 1.3 + m.ph * 9) * 0.06 * (1 + f); al = Math.sin(f * Math.PI); s *= 1 + grow * f;
      } else if (mode === 'float') {
        x += Math.sin(t * speed * 2 * m.sp + m.ph * 9) * 0.15; y += Math.sin(t * speed * 1.6 * m.sp + m.ph * 5) * 0.12;
        z += Math.cos(t * speed * 1.8 * m.sp + m.ph * 7) * 0.15; al = 0.65 + 0.35 * Math.sin(t * 3 * m.sp + m.ph * 11);
      } else if (mode === 'twinkle') {
        al = Math.max(0, Math.sin(t * 2.4 * m.sp + m.ph * 20)) ** 2;
      } else if (mode === 'orbit') {
        const an = m.ang + t * speed * m.sp; x = at[0] + Math.cos(an) * m.rr; z = at[1] + Math.sin(an) * m.rr;
        y += Math.sin(t * 2 * m.sp + m.ph * 6) * 0.05;
      }
      a.position.setXYZ(i, x, y, z); a.aAlpha.setX(i, al * alpha); a.aSize.setX(i, s);
    });
    a.position.needsUpdate = a.aAlpha.needsUpdate = a.aSize.needsUpdate = true;
  });
  return p;
}

// ---------- effets de coupe ----------
export class FX {
  constructor(parent) { this.parent = parent; this.list = []; }
  clear() { for (const e of this.list) this.parent.remove(e.o); this.list = []; }
  add(o, fn, life) { if (!o.parent) this.parent.add(o); const e = { o, fn, life, age: 0 }; this.list.push(e); fn(0, 0, o, 0); return o; }
  update(dt) {
    this.list = this.list.filter(e => {
      e.age += dt; const k = Math.min(1, e.age / e.life);
      e.fn(k, dt, e.o, e.age);
      if (k >= 1) { this.parent.remove(e.o); return false; }
      return true;
    });
  }
  // le contexte donné à fx(e) au moment de la coupe d'une touffe
  ctx(tuft, seed) {
    const fx = this, r = rng(seed * 7 + 3), s = tuft.scale.x, P = tuft.position;
    const rel = (o) => { const inv = new THREE.Matrix4().copy(fx.parent.matrixWorld).invert(); return inv.multiply(o.matrixWorld); };
    return {
      r, s, p: P.clone(), tuft,
      // copie, à sa place, de parties de la touffe (par nom), ou de la touffe entière
      take(name) {
        fx.parent.updateMatrixWorld(true);
        if (!name) { const c = own(tuft.clone()); c.visible = true; rel(tuft).decompose(c.position, c.quaternion, c.scale); return [c]; }
        const out = [];
        tuft.traverse(o => { if (o.name === name) { const c = own(o.clone()); rel(o).decompose(c.position, c.quaternion, c.scale); out.push(c); } });
        return out;
      },
      at(o, x = 0, y = 0, z = 0) { o.position.set(P.x + x * s, y * s, P.z + z * s); return o; },
      add: (o, fn, life) => fx.add(o, fn, life),
      // gerbe de particules
      sparks({ n = 16, color = '#fff', size = 0.12, size1 = null, tex = 'glow', add = true, y = [0.4, 1.2], rad = 0.3, speed = [0.5, 1.5],
        up = [0.5, 2], g = -3, drag = 1, life = [0.6, 1.2], alpha = 1, delay = 0, floor = true } = {}) {
        const Pt = cloud(n, { tex, add }); Pt.position.copy(P);
        const a = Pt.geometry.attributes, C = cols(color), grow = (size1 ?? size) / size;
        const S = Array.from({ length: n }, (_, i) => {
          const an = r() * 6.28, d = rad * Math.sqrt(r()) * s, sp = span(r, speed), c = C[i % C.length];
          a.aColor.setXYZ(i, c.r, c.g, c.b);
          return { x: Math.cos(an) * d, y: span(r, y) * s, z: Math.sin(an) * d, vx: Math.cos(an) * sp, vy: span(r, up), vz: Math.sin(an) * sp,
            life: span(r, life), s0: size * (0.7 + r() * 0.6), d0: span(r, [0, delay]) };
        });
        const L = Math.max(...S.map(q => q.life + q.d0));
        fx.add(Pt, (k, dt, o, age) => {
          S.forEach((q, i) => {
            const t = age - q.d0;
            if (t > 0 && dt) {
              const dr = Math.exp(-drag * dt); q.vx *= dr; q.vz *= dr; q.vy = q.vy * Math.exp(-drag * 0.3 * dt) + g * dt;
              q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
              if (floor && q.y < 0.03) { q.y = 0.03; q.vy = Math.abs(q.vy) * 0.25; q.vx *= 0.5; q.vz *= 0.5; }
            }
            const f = Math.max(0, Math.min(1, t / q.life));
            a.position.setXYZ(i, q.x, q.y, q.z);
            a.aSize.setX(i, q.s0 * (1 + (grow - 1) * f));
            a.aAlpha.setX(i, t <= 0 || f >= 1 ? 0 : alpha * Math.min(1, f * 10) * (1 - f * f));
          });
          a.position.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
        }, L);
        return Pt;
      },
      // petit nuage (fumée, neige, brume, spores)
      puff(o = {}) {
        return this.sparks({ n: 10, tex: 'smoke', add: false, size: 0.45, size1: 1.2, y: [0.2, 0.7], rad: 0.35, speed: [0.2, 0.6],
          up: [0.2, 0.7], g: 0.2, drag: 2.5, life: [0.8, 1.4], alpha: 0.85, ...o });
      },
      // morceaux qui sautent, tournent, rebondissent et rapetissent
      debris(objs, { speed = [0.5, 1.5], up = [1, 2.5], g = -9, spin = 8, life = 1.2, bounce = 0.35, shrink = 0.35 } = {}) {
        for (const o of objs) {
          const dx = o.position.x - P.x, dz = o.position.z - P.z;
          const an = Math.hypot(dx, dz) < 0.05 ? r() * 6.28 : Math.atan2(dz, dx) + (r() - 0.5) * 1.2;
          const sp = span(r, speed), v = V(Math.cos(an) * sp, span(r, up), Math.sin(an) * sp);
          const w = V((r() - 0.5) * spin, (r() - 0.5) * spin, (r() - 0.5) * spin), s0 = o.scale.clone();
          fx.add(o, (k, dt, ob) => {
            if (dt) {
              v.y += g * dt; ob.position.addScaledVector(v, dt);
              if (ob.position.y < 0.04) { ob.position.y = 0.04; v.y = Math.abs(v.y) * bounce; v.x *= 0.6; v.z *= 0.6; w.multiplyScalar(0.6); }
              ob.rotation.x += w.x * dt; ob.rotation.y += w.y * dt; ob.rotation.z += w.z * dt;
            }
            const sh = k > 1 - shrink ? (1 - k) / shrink : 1;
            ob.scale.copy(s0).multiplyScalar(Math.max(0.001, sh));
          }, life * (0.8 + r() * 0.4));
        }
      },
      // faire quelque chose un peu plus tard (en secondes)
      later(d, f) { let done = false; fx.add(new THREE.Object3D(), (k, dt, o, age) => { if (!done && age >= d) { done = true; f(); } }, d + 0.02); },
      // un objet qui s'efface (opacité) en suivant une animation libre
      vanish(o, life, fn = () => {}) { fx.add(o, (k, dt, ob, age) => { fn(k, dt, ob, age); fade(ob, 1 - k); }, life); return o; },
    };
  }
}

// ---------- une parcelle : sol, touffes, traces, et le cycle pousse → coupe → repousse ----------
const ease = (k) => Math.max(0.02, 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2));
export class Patch {
  constructor(def, { n = 4, sp = 1.5, seed = 7 } = {}) {
    this.def = def; this.g = new THREE.Group(); this.fx = new FX(this.g); this.n = n; this.sp = sp;
    const w = n * sp + 0.5;
    const ground = mesh(G.box(w, 0.3, w), toon(def.ground), [0, -0.15, 0]);
    this.g.add(ground);
    const R = rng(seed); this.items = [];
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
      const x = (ix - (n - 1) / 2) * sp + (R() - 0.5) * 0.5, z = (iz - (n - 1) / 2) * sp + (R() - 0.5) * 0.5;
      const s = 0.88 + R() * 0.24, rot = R() * 6.28, sd = 1 + Math.floor(R() * 1e6);
      const tuft = def.make(rng(sd)), trace = def.trace(rng(sd));
      for (const o of [tuft, trace]) { o.position.set(x, 0, z); o.rotation.y = rot; o.scale.setScalar(s); this.g.add(o); }
      trace.visible = false;
      this.items.push({ tuft, trace, sd, x, z, s, cut: false, grow: 1, tAge: 0, gone: 0, at: 0 });
    }
    this.clock = 0; this.width = w;
  }
  cutItem(it, effect = true) {
    if (it.cut) return;
    this.g.updateMatrixWorld(true);
    if (effect && this.def.fx) this.def.fx(this.fx.ctx(it.tuft, it.sd));
    it.cut = true; it.tuft.visible = false; it.trace.visible = true; it.trace.scale.setScalar(it.s); it.tAge = 0; it.gone = 0;
  }
  regrowItem(it) { if (!it.cut) return; it.cut = false; it.grow = 0; it.tuft.visible = true; it.gone = 1e-4; }
  // pose immobile (pour les images) : certaines touffes déjà coupées, depuis un moment
  pose(t, cutIdx = []) {
    for (const i of cutIdx) { const it = this.items[i]; this.cutItem(it, false); it.tAge = 6; }
    this.update(t, 0);
  }
  update(t, dt) {
    for (const it of this.items) {
      if (!it.cut) {
        if (it.grow < 1) { it.grow = Math.min(1, it.grow + dt / 0.55); it.tuft.scale.setScalar(it.s * ease(it.grow)); }
        it.tuft.userData.idle?.(t, 99);
        if (it.gone > 0) { it.gone += dt / 0.35; it.trace.scale.setScalar(it.s * Math.max(0.001, 1 - it.gone)); if (it.gone >= 1) { it.gone = 0; it.trace.visible = false; } }
      } else {
        it.tAge += dt; it.trace.userData.idle?.(t, it.tAge);
      }
    }
    this.fx.update(dt);
  }
  // le cycle de l'aperçu : on attend, la coupe passe de gauche à droite, on regarde, tout repousse
  play(t, dt) {
    const C = 8.2; this.clock += dt; const c = this.clock % C, prev = (this.clock - dt) % C;
    if (c < prev) for (const it of this.items) this.regrowItem(it);
    if (c > 2.0 && c < 4.2) {
      const span = this.width - 0.5;
      for (const it of this.items) if (!it.cut && c - 2.0 > ((it.x + span / 2) / span) * 1.5 + (it.z * 0.05)) this.cutItem(it);
    }
    if (c > 7.3 && prev <= 7.3) for (const it of this.items) this.regrowItem(it);
    this.update(t, dt);
  }
}
