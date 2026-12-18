// L'ouverture d'un œuf, au centre de l'écran, avec des effets qui grandissent avec la rareté.
import * as THREE from 'three';
import { animateSpirit } from './models.js';
import { buildSpirit } from './forms.js';
import { buildEggArt } from './oeufs3d.js';
import { PX } from './cultures.js';

function raysTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; x.beginPath(); x.moveTo(128, 128); x.arc(128, 128, 128, a, a + 0.18); x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(c); return t;
}

export class EggOpener {
  constructor(ui, sound) {
    this.ui = ui; this.sound = sound;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 100);
    this.cam.position.set(0, 0, 10);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a9a6a', 2.0));
    const d = new THREE.DirectionalLight('#ffffff', 2.4); d.position.set(3, 4, 6); this.scene.add(d);
    // le voile et les rayons sont dessinés à part, derrière les œufs et les esprits
    this.back = new THREE.Scene();
    this.dimMat = new THREE.MeshBasicMaterial({ color: '#100a05', transparent: true, opacity: 0, depthWrite: false, depthTest: false });
    this.dim = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), this.dimMat); this.dim.position.z = -8; this.dim.renderOrder = -2;
    this.back.add(this.dim);
    this.flashMat = new THREE.MeshBasicMaterial({ color: '#fffbe0', transparent: true, opacity: 0, depthWrite: false, depthTest: false });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), this.flashMat); this.flash.position.z = 5; this.flash.renderOrder = 10;
    this.scene.add(this.flash);
    this.raysMat = new THREE.MeshBasicMaterial({ map: raysTexture(), color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), this.raysMat); this.rays.position.z = -3; this.rays.renderOrder = -1;
    this.back.add(this.rays);
    this.active = false;
    ui.eggTap.addEventListener('pointerdown', () => { if (this.active && this.best < 5) this.tapped = true; });   // toucher l'écran accélère
  }
  render(renderer) {
    PX.value = renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));   // taille des étincelles
    renderer.clearDepth(); renderer.render(this.back, this.cam);
    renderer.clearDepth(); renderer.render(this.scene, this.cam);
  }
  resize() { this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }

  // world, eggIndex : quel œuf ; results : [{ def, shiny, released, isNew }]
  open(world, eggIndex, results, fast = false) {
    return new Promise((resolve) => {
      this.clear();
      this.active = true; this.done = resolve; this.t = 0; this.tapped = false; this.fast = fast;
      this.items = [];
      const n = results.length;
      this.best = Math.max(...results.map(r => r.def.r));
      const k = n === 1 ? 1 : n === 3 ? 0.74 : n === 5 ? 0.58 : 0.46;
      const aspect = innerWidth / innerHeight, halfW = Math.tan(THREE.MathUtils.degToRad(17.5)) * 10 * aspect;
      results.forEach((r, i) => {
        let x, y;
        if (n <= 5) { const sp = Math.min(3.2, (halfW * 1.45) / Math.max(1, n - 1)); x = (i - (n - 1) / 2) * sp; y = 0.25; }
        else { const row = i < 4 ? 0 : 1, col = i % 4; x = (col - 1.5) * Math.min(2.6, halfW * 0.42); y = row ? -1.35 : 1.0; }
        const egg = buildEggArt(world, eggIndex); egg.scale.setScalar(2.2 * k); egg.position.set(x, y, 0); egg.visible = false;
        const spirit = buildSpirit(r.def, r.shiny);
        const ss = 2.0 * k * (r.def.r === 5 ? 1.45 : 1);
        spirit.position.set(x, y, 0); spirit.visible = false; spirit.userData.s = ss;
        this.scene.add(egg, spirit);
        this.items.push({ ...r, egg, spirit, x, y, k, base: 2.2 * k });
      });
      // les rayons derrière le plus rare
      const top = this.items.reduce((a, b) => (b.def.r > a.def.r ? b : a));
      this.rays.position.set(top.x, top.y, -3);
      this.raysMat.color.set(this.best === 5 ? '#ff7ab8' : this.best === 4 ? '#ffd23a' : this.best === 3 ? '#d79bff' : '#ffffff');
      this.T = this.timeline();
      this.ui.eggTap.classList.add('show'); document.body.classList.add('opening');
      this.rumbled = false; this.cracked = false; this.revealed = false;
    });
  }
  timeline() {
    const secret = this.best === 5;
    const appear = 0.25, shake = secret ? 3.0 : 0.95;
    // l'esprit sorti de l'œuf reste longtemps à l'écran, encore plus s'il est rare
    const hold = this.best === 5 ? 4.5 : this.best === 4 ? 3.4 : this.best === 3 ? 2.8 : 2.2;
    return { appear, shake, burst: 0.15, hold, fade: 0.25, total: appear + shake + 0.15 + hold + 0.25 };
  }
  clear() {
    if (this.items) for (const it of this.items) { this.scene.remove(it.egg, it.spirit); it.spirit.traverse(o => { if (o.isSprite) o.material.dispose(); }); }
    this.items = []; this.ui.clearEggLabels();
  }
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.cam);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }

  update(dt, time) {
    if (!this.active) return;
    const T = this.T, secret = this.best === 5;
    // en ouverture automatique, l'œuf tremble plus vite mais l'esprit reste visible ; le secret ne s'accélère pas
    const inHold = this.t >= T.appear + T.shake + T.burst;
    let sp = this.tapped ? 4 : this.fast ? (inHold ? 1.5 : 2.5) : 1;
    if (secret && this.t < T.appear + T.shake + T.burst + T.hold) sp = this.fast ? 1.5 : 1;
    this.t += dt * sp;
    const t = this.t;
    const darkTarget = secret ? 0.82 : 0.45;
    this.dimMat.opacity = Math.min(darkTarget, t * 3) * (t > T.total - T.fade ? Math.max(0, (T.total - t) / T.fade) : 1);
    const tShake = t - T.appear, tBurst = tShake - T.shake, tHold = tBurst - T.burst;
    for (const it of this.items) {
      if (it.egg.visible) it.egg.traverse(o => { if (o.userData.idle) o.userData.idle(time); });   // flammes, lucioles…
      if (t < T.appear) {
        it.egg.visible = true;
        const k = t / T.appear; it.egg.scale.setScalar(it.base * (0.2 + 0.8 * (1 + 2.5 * Math.pow(k - 1, 3) + 1.5 * Math.pow(k - 1, 2))));
      } else if (tShake < T.shake) {
        const k = tShake / T.shake;
        const amp = (secret ? 0.35 : 0.22) * k * k;
        it.egg.rotation.z = Math.sin(tShake * (secret ? 30 : 38)) * amp;
        const grow = secret && it.def.r === 5 ? 1 + k * 0.9 : 1 + k * 0.08;
        it.egg.scale.setScalar(it.base * grow);
        it.egg.position.y = it.y + Math.abs(Math.sin(tShake * 9)) * 0.08 * k;
      } else if (tBurst < T.burst) {
        it.egg.visible = false;
      } else {
        it.egg.visible = false;
        it.spirit.visible = true;
        const k = Math.min(1, tHold / 0.35);
        const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
        it.spirit.scale.setScalar(it.spirit.userData.s * Math.max(0.01, e));
        it.spirit.rotation.y = Math.sin(time * 1.2) * 0.35;
        animateSpirit(it.spirit, time, it.x);
      }
    }
    // sons et effets
    if (secret && !this.rumbled && tShake >= 0) { this.rumbled = true; this.sound.play('rumble', T.shake); }
    if (!this.cracked && tBurst >= 0) {
      this.cracked = true; this.sound.play('crack');
      this.flashMat.opacity = this.best >= 4 ? 0.95 : this.best === 3 ? 0.5 : 0.25;
    }
    if (!this.revealed && tHold >= 0) {
      this.revealed = true; this.sound.play('egg', this.best);
      const items = this.items.map(it => { const s = this.project(it.x, it.y - 1.1 * it.k * (it.def.r === 5 ? 1.35 : 1), 0); return { ...it, sx: s.x, sy: s.y, small: this.items.length > 3 }; });
      this.ui.showEggLabels(items);
    }
    this.flashMat.opacity = Math.max(0, this.flashMat.opacity - dt * 2.2);
    if (tHold >= 0 && this.best >= 3) {
      const fadeOut = t > T.total - T.fade ? Math.max(0, (T.total - t) / T.fade) : 1;
      this.raysMat.opacity = Math.min(this.best >= 4 ? 0.9 : 0.6, tHold * 3) * fadeOut;
      this.rays.rotation.z += dt * 0.6;
      this.rays.scale.setScalar(this.best === 5 ? 1.6 : this.best === 4 ? 1.3 : 1);
    } else this.raysMat.opacity = 0;
    if (t > T.total - T.fade) {
      const k = Math.max(0, (T.total - t) / T.fade);
      for (const it of this.items) it.spirit.scale.setScalar(it.spirit.userData.s * k);
      this.ui.eggLabels.style.opacity = String(k);
    } else this.ui.eggLabels.style.opacity = '1';
    if (t >= T.total) {
      this.active = false; this.clear(); this.raysMat.opacity = 0; this.dimMat.opacity = 0;
      this.ui.eggTap.classList.remove('show'); document.body.classList.remove('opening');
      const d = this.done; this.done = null; if (d) d();
    }
  }
}
