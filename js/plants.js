// Les champs : des touffes sur six grands rectangles en ligne, coupe, chaume, fleurs rares, repousse, barres de vie.
import * as THREE from 'three';
import { TUFT_SPACING, CUT_RADIUS, FLOWER_CHANCES, FIELD_W, FIELD_Z } from './data.js';
import { cropGeometry, flowerGeometry, vtoon, glowTexture, starTexture, gradient, CROP_HEIGHT } from './models.js';
import { FLOWERS } from './data.js';
import { eggPos, gatePos } from './world.js';
import { LAINE } from './laine-champs.js';

const X0 = -FIELD_W / 2, Z0 = FIELD_Z[0];
const MARGIN = 1.3;                    // pas de touffes contre les haies et les murs
// Ce que chaque monde fait pousser. tile : côté des carrés (un paquet de touffes chacun) ; lods : la touffe de près, puis de plus en plus
// simple au-delà des distances dist ; far : un champ entier, d'un seul bloc, au-delà de farDist ; trace : ce qui reste après la coupe (sinon, la touffe est tassée en chaume) ; effects : morceaux qui s'envolent.
const PRAIRIE = {
  tile: 30, dist: [], heights: CROP_HEIGHT, colors: ['#6fcf4a', '#f2c94c', '#4cbb56', '#9a7fd8', '#b5d24e', '#ffc21a'], stem: 0.6,
  mat: () => vtoon({ side: THREE.DoubleSide }), lods: (i) => [cropGeometry(i)], flower: (f, stem, key) => flowerGeometry(key, stem),
};
const CROPS = { 1: PRAIRIE, 2: LAINE };

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export class Fields {
  constructor(scene, world, particles) {
    const RINGS = this.rings = world.rings, crops = this.crops = CROPS[world.n], TILE = crops.tile, CROP_HEIGHT = crops.heights;
    this.scene = scene; this.particles = particles;
    const nx = Math.ceil(FIELD_W / TUFT_SPACING), nz = Math.ceil((FIELD_Z[6] - FIELD_Z[0]) / TUFT_SPACING);
    this.nx = nx; this.nz = nz;
    this.grid = new Int32Array(nx * nz).fill(-1);
    const r = rng(42);
    const tmp = [];
    const clear = [];
    for (let i = 0; i < 6; i++) { clear.push([eggPos(i), 2.6]); clear.push([gatePos(i, 2), 3.2]); }
    const tilesX = Math.ceil(FIELD_W / TILE);
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const x = X0 + (ix + 0.5) * TUFT_SPACING + (r() - 0.5) * 0.7;
      const z = Z0 + (iz + 0.5) * TUFT_SPACING + (r() - 0.5) * 0.7;
      if (Math.abs(x) > FIELD_W / 2 - MARGIN) continue;
      let ring = -1;
      for (let k = 0; k < 6; k++) if (z > FIELD_Z[k] + MARGIN && z < FIELD_Z[k + 1] - MARGIN) { ring = k; break; }
      if (ring < 0) continue;
      let blocked = false;
      for (const [p, rad] of clear) if ((x - p.x) ** 2 + (z - p.z) ** 2 < rad * rad) { blocked = true; break; }
      if (blocked) continue;
      const tx = Math.min(tilesX - 1, Math.floor((x - X0) / TILE)), tz = Math.floor((z - FIELD_Z[ring]) / TILE);
      const sector = tz * tilesX + tx;
      tmp.push({ x, z, ring, sector, cell: ix + iz * nx, rot: r() * Math.PI * 2, s: 0.85 + r() * 0.35 });
    }
    const SECTORS = tilesX * Math.ceil((FIELD_Z[1] - FIELD_Z[0]) / TILE);
    const N = tmp.length; this.N = N;
    this.px = new Float32Array(N); this.pz = new Float32Array(N); this.ring = new Uint8Array(N);
    this.meshIdx = new Uint16Array(N); this.inst = new Int32Array(N);
    this.rot = new Float32Array(N); this.scl = new Float32Array(N);
    this.hp = new Float32Array(N); this.kind = new Uint8Array(N); this.cut = new Uint8Array(N);
    this.flowerInst = new Int32Array(N).fill(-1);
    this.ringCount = [0, 0, 0, 0, 0, 0];
    // une InstancedMesh par champ et par carré
    const counts = {};
    tmp.forEach(p => { const k = p.ring * SECTORS + p.sector; counts[k] = (counts[k] || 0) + 1; });
    this.meshes = [];
    const meshOf = {};
    const geos = this.geos = RINGS.map((_, i) => crops.lods(i));
    this.traceGeo = crops.trace ? RINGS.map((_, i) => crops.trace(i)) : null;
    for (let ring = 0; ring < 6; ring++) for (let s = 0; s < SECTORS; s++) {
      const k = ring * SECTORS + s; if (!counts[k]) continue;
      const im = new THREE.InstancedMesh(geos[ring][geos[ring].length - 1], crops.mat(ring), counts[k]);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(counts[k] * 3).fill(1), 3);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.userData.fill = 0; im.userData.ring = ring; im.userData.cap = counts[k];
      const tx = s % tilesX, tz = Math.floor(s / tilesX);
      im.userData.box = [X0 + tx * TILE, FIELD_Z[ring] + tz * TILE, X0 + (tx + 1) * TILE, FIELD_Z[ring] + (tz + 1) * TILE];
      meshOf[k] = this.meshes.length; this.meshes.push(im); scene.add(im);
    }
    tmp.forEach((p, i) => {
      this.px[i] = p.x; this.pz[i] = p.z; this.ring[i] = p.ring; this.rot[i] = p.rot; this.scl[i] = p.s;
      this.hp[i] = RINGS[p.ring].hp; this.grid[p.cell] = i; this.ringCount[p.ring]++;
      const mi = meshOf[p.ring * SECTORS + p.sector]; const im = this.meshes[mi];
      this.meshIdx[i] = mi; this.inst[i] = im.userData.fill++;
      if (crops.seeds) im.instanceColor.setX(this.inst[i], (i * 0.618034) % 1);   // une couleur de palette par touffe
    });
    // les mêmes touffes, très simples, en un seul bloc par champ : c'est lui qu'on voit de loin
    this.far = crops.far ? RINGS.map((_, ring) => {
      const im = new THREE.InstancedMesh(crops.far(ring), crops.mat(ring), this.ringCount[ring]);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.ringCount[ring] * 3), 3); im.visible = false; im.userData.fill = 0; scene.add(im); return im;
    }) : null;
    if (this.far) {
      this.farInst = new Int32Array(N);
      for (let i = 0; i < N; i++) { const f = this.far[this.ring[i]], k = this.farInst[i] = f.userData.fill++; f.instanceColor.setX(k, this.meshes[this.meshIdx[i]].instanceColor.getX(this.inst[i])); }
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
    for (let i = 0; i < N; i++) this.writeCrop(i, 1, false);
    for (const im of this.far ? this.meshes.concat(this.far) : this.meshes) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
    // fleurs rares : une InstancedMesh par champ et par fleur
    // elles brillent un peu d'elles-mêmes (couleur de la fleur ajoutée en lumière)
    const fmat = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: gradient(), side: THREE.DoubleSide });
    fmat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * 0.22;');
    };
    this.flowerMeshes = RINGS.map((ring, i) => ring.flowers.map((key, slot) => {
      const cap = Math.ceil(this.ringCount[i] * FLOWER_CHANCES[slot] * 2.2) + 12;
      const im = new THREE.InstancedMesh(crops.flower(FLOWERS[key], CROP_HEIGHT[i] + crops.stem, key), fmat, cap);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.count = 0; im.frustumCulled = false; scene.add(im);
      return im;
    }));
    // un halo lumineux qui pulse au-dessus de chaque fleur, visible de loin
    this.flowerPt = new Int32Array(N).fill(-1);
    // le halo s'efface quand on est près (on voit la fleur), et sert de repère de loin
    this.glowMat = new THREE.PointsMaterial({ size: 2.6, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false });
    this.glowMat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying float vFade;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vFade = smoothstep(14.0, 30.0, -mvPosition.z);');
      sh.fragmentShader = 'varying float vFade;\n' + sh.fragmentShader.replace('#include <map_particle_fragment>', '#include <map_particle_fragment>\n  diffuseColor.a *= vFade;');
    };
    // une petite étoile qui scintille, au-dessus de la fleur (pas devant)
    this.starMat = new THREE.PointsMaterial({ size: 0.9, map: starTexture(), color: '#fffbe0', transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false });
    this.starMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.y += 0.75;');
    };
    this.glows = RINGS.map((ring, i) => {
      const cap = this.flowerMeshes[i].reduce((a, im) => a + im.instanceMatrix.count, 0);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
      g.setDrawRange(0, 0);
      const pts = new THREE.Points(g, this.glowMat); pts.frustumCulled = false; scene.add(pts);
      const star = new THREE.Points(g, this.starMat); star.frustumCulled = false; pts.add(star);   // une étoile qui scintille
      return pts;
    });
    this.glowT = 0;
    this.damaged = new Set();
    this.growing = []; this.growT = 0;
    this.fx = crops.effects ? crops.effects(scene, particles) : null;
    this.buildBars(scene);
    this.regrowAll(true);
  }

  matrix(i, sy, grow = 1) {
    const s = this.scl[i] * grow;
    this._p.set(this.px[i], 0, this.pz[i]);
    this._e.set(0, this.rot[i], 0); this._q.setFromEuler(this._e);
    this._s.set(s, s * sy, s);
    return this._m.compose(this._p, this._q, this._s);
  }
  writeCrop(i, sy, upload = true, grow = 1) {
    const im = this.meshes[this.meshIdx[i]], k = this.inst[i];
    im.setMatrixAt(k, this.matrix(i, sy, grow));
    if (upload) { im.instanceMatrix.addUpdateRange(k * 16, 16); im.instanceMatrix.needsUpdate = true; }
    if (this.far) {
      const f = this.far[this.ring[i]], n = this.farInst[i]; f.setMatrixAt(n, this._m);
      if (upload) { f.instanceMatrix.addUpdateRange(n * 16, 16); f.instanceMatrix.needsUpdate = true; }
    }
  }
  tint(i, r, g, b) {
    const im = this.meshes[this.meshIdx[i]], k = this.inst[i];
    im.instanceColor.setXYZ(k, r, g, b);
    im.instanceColor.addUpdateRange(k * 3, 3); im.instanceColor.needsUpdate = true;
  }
  writeFlower(i, scale) {
    const f = this.flowerInst[i]; if (f < 0) return;
    const im = this.flowerMeshes[this.ring[i]][this.kind[i] - 1];
    im.setMatrixAt(f, this.matrix(i, 1, scale));
    im.instanceMatrix.addUpdateRange(f * 16, 16); im.instanceMatrix.needsUpdate = true;
  }

  // La trace laissée par une touffe coupée (tige nue, bout de fil…), ajoutée dans son carré
  addTrace(i) {
    const im = this.meshes[this.meshIdx[i]]; let t = im.userData.trace;
    if (!t) {
      t = im.userData.trace = new THREE.InstancedMesh(this.traceGeo[this.ring[i]], this.crops.mat(this.ring[i]), im.userData.cap);
      t.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(im.userData.cap * 3), 3);
      t.boundingSphere = im.boundingSphere.clone(); t.count = 0; this.scene.add(t);
    }
    const k = t.count++;
    t.setMatrixAt(k, this.matrix(i, 1)); t.instanceColor.setX(k, im.instanceColor.getX(this.inst[i]));
    t.instanceMatrix.addUpdateRange(k * 16, 16); t.instanceMatrix.needsUpdate = true; t.instanceColor.needsUpdate = true;
  }

  // Tout repousse d'un coup (à chaque vente), et les fleurs rares sont retirées au sort.
  regrowAll(instant = false) {
    const RINGS = this.rings, CROP_HEIGHT = this.crops.heights;
    const grown = [];
    for (let i = 0; i < this.N; i++) {
      if (this.cut[i]) grown.push(i);
      this.cut[i] = 0; this.hp[i] = RINGS[this.ring[i]].hp;
    }
    this.damaged.clear();
    if (this.traceGeo) { for (const im of this.meshes) if (im.userData.trace) { im.userData.trace.count = 0; im.userData.trace.instanceMatrix.clearUpdateRanges(); } }
    else for (const im of this.meshes) { im.instanceColor.array.fill(1); im.instanceColor.clearUpdateRanges(); im.instanceColor.needsUpdate = true; }
    // nouvelles fleurs
    const fill = this.flowerMeshes.map(arr => arr.map(() => 0));
    const gfill = [0, 0, 0, 0, 0, 0], col = new THREE.Color();
    const c1 = FLOWER_CHANCES[2], c2 = c1 + FLOWER_CHANCES[1], c3 = c2 + FLOWER_CHANCES[0];
    for (let i = 0; i < this.N; i++) {
      const x = Math.random();
      let k = x < c1 ? 3 : x < c2 ? 2 : x < c3 ? 1 : 0;
      const ring = this.ring[i];
      this.flowerInst[i] = -1;
      if (k) {
        const im = this.flowerMeshes[ring][k - 1];
        if (fill[ring][k - 1] < im.instanceMatrix.count) { this.flowerInst[i] = fill[ring][k - 1]++; im.setMatrixAt(this.flowerInst[i], this.matrix(i, 1, instant ? 1 : 0.01)); }
        else k = 0;
      }
      this.kind[i] = k;
      this.flowerPt[i] = -1;
      if (k) {
        const g = this.glows[ring].geometry, n = gfill[ring]++;
        g.attributes.position.setXYZ(n, this.px[i], (CROP_HEIGHT[ring] + 0.75) * this.scl[i], this.pz[i]);
        col.set(FLOWERS[RINGS[ring].flowers[k - 1]].petals).lerp(new THREE.Color('#fff6c0'), 0.15);
        g.attributes.color.setXYZ(n, col.r, col.g, col.b);
        this.flowerPt[i] = n;
      }
    }
    this.glows.forEach((pts, ring) => { const g = pts.geometry; g.setDrawRange(0, gfill[ring]); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; });
    if (!instant) this.glowMat.opacity = this.starMat.opacity = 0;
    this.flowerMeshes.forEach((arr, ring) => arr.forEach((im, s) => { im.count = fill[ring][s]; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.needsUpdate = true; }));
    if (instant) {
      for (const i of grown) this.writeCrop(i, 1, false);
      for (const im of this.meshes) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.needsUpdate = true; }
      this.growing = [];
    } else {
      this.growing = grown; this.growT = 0;
      this.growFlowers = true;
    }
  }

  // Un coup d'outil sur toutes les plantes de la zone. Renvoie les plantes coupées.
  hit(cx, cz, force, space, ringsUnlocked) {
    const res = { touched: 0, cut: [] };
    const nx = this.nx, nz = this.nz, ix0 = Math.floor((cx - X0) / TUFT_SPACING), iz0 = Math.floor((cz - Z0) / TUFT_SPACING);
    const R2 = (CUT_RADIUS + 0.35) ** 2;
    const list = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const ix = ix0 + dx, iz = iz0 + dz; if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
      const i = this.grid[ix + iz * nx]; if (i < 0 || this.cut[i]) continue;
      if (this.ring[i] >= ringsUnlocked) continue;
      const d2 = (this.px[i] - cx) ** 2 + (this.pz[i] - cz) ** 2;
      if (d2 < R2) list.push([d2, i]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, i] of list) {
      res.touched++;
      this.hp[i] -= force;
      if (this.hp[i] <= 0) {
        if (res.cut.length < space) {
          this.cut[i] = 1; this.damaged.delete(i);
          if (this.traceGeo) { this.writeCrop(i, 1, true, 0); this.addTrace(i); this.burst(i); }
          else { this.writeCrop(i, 0.13); this.tint(i, 0.95, 0.85, 0.55); this.burst(i); }
          if (this.flowerInst[i] >= 0) this.writeFlower(i, 0);
          if (this.flowerPt[i] >= 0) { const a = this.glows[this.ring[i]].geometry.attributes.position; a.setY(this.flowerPt[i], -50); a.needsUpdate = true; }
          res.cut.push({ i, ring: this.ring[i], kind: this.kind[i], x: this.px[i], z: this.pz[i], h: this.crops.heights[this.ring[i]] });
        } else this.hp[i] = 1e-6;
      } else this.damaged.add(i);
    }
    return res;
  }

  // les brins, pompons ou rubans qui partent quand la plante est coupée
  burst(i) {
    const n = this.ring[i], x = this.px[i], z = this.pz[i];
    if (this.fx) { const im = this.meshes[this.meshIdx[i]]; this.fx.spawn(n, x, z, this.rot[i], this.scl[i], im.instanceColor.getX(this.inst[i])); }
    else this.particles.emit(x, 0.35 + this.crops.heights[n] * 0.4, z, this.crops.colors[n], 4, 2.2, 3.2, 9, 0.6);
  }

  // Les plantes encore debout dans la zone (pour savoir si l'outil travaille)
  anyInZone(cx, cz, ringsUnlocked) {
    const nx = this.nx, nz = this.nz, ix0 = Math.floor((cx - X0) / TUFT_SPACING), iz0 = Math.floor((cz - Z0) / TUFT_SPACING);
    const R2 = (CUT_RADIUS + 0.35) ** 2;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const ix = ix0 + dx, iz = iz0 + dz; if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
      const i = this.grid[ix + iz * nx]; if (i < 0 || this.cut[i] || this.ring[i] >= ringsUnlocked) continue;
      if ((this.px[i] - cx) ** 2 + (this.pz[i] - cz) ** 2 < R2) return true;
    }
    return false;
  }

  buildBars(scene) {
    this.bars = [];
    const bg = new THREE.MeshBasicMaterial({ color: '#3a2816', depthWrite: false });
    const fg = new THREE.MeshBasicMaterial({ color: '#7be04a', depthWrite: false });
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let k = 0; k < 24; k++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(geo, bg); b.scale.set(0.9, 0.16, 1);
      const f = new THREE.Mesh(geo, fg); f.scale.set(0.84, 0.1, 1); f.position.z = 0.01;
      g.add(b, f); g.visible = false; g.renderOrder = 5; scene.add(g);
      this.bars.push({ g, f });
    }
  }

  update(dt, camera, px, pz, rings, time = 0) {
    const RINGS = this.rings, CROP_HEIGHT = this.crops.heights;
    if (this.crops.time) this.crops.time(time);
    if (this.fx) this.fx.update(dt);
    // repousse animée
    if (this.growing.length || this.growFlowers) {
      this.growT += dt;
      const k = Math.min(1, this.growT / 0.55);
      const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
      const touched = new Set();
      for (const i of this.growing) { this.writeCrop(i, 1, false, Math.max(0.05, e)); touched.add(this.meshes[this.meshIdx[i]]); if (this.far) touched.add(this.far[this.ring[i]]); }
      for (const im of touched) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.needsUpdate = true; }
      if (this.growFlowers) {
        for (let i = 0; i < this.N; i++) if (this.flowerInst[i] >= 0) this.flowerMeshes[this.ring[i]][this.kind[i] - 1].setMatrixAt(this.flowerInst[i], this.matrix(i, 1, Math.max(0.05, e)));
        this.flowerMeshes.forEach(arr => arr.forEach(im => { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.needsUpdate = true; }));
      }
      if (this.growFlowers) { this.glowMat.opacity = 0.6 * k; this.starMat.opacity = 0.85 * k; }
      if (k >= 1) { this.growing = []; this.growFlowers = false; }
    }
    this.glowT += dt;
    this.glowMat.size = 2.6 * (1 + 0.15 * Math.sin(this.glowT * 3.2));
    this.starMat.size = 0.9 * (0.4 + 0.6 * Math.abs(Math.sin(this.glowT * 2.1)));
    this.glows.forEach((pts, ring) => { pts.visible = ring < rings; });
    // carrés trop loin, et champs encore fermés derrière leur mur : cachés
    const cp = camera.position;
    const away = (z0, z1) => Math.min(Math.max(0, z0 - pz, pz - z1), Math.max(0, z0 - cp.z, cp.z - z1));
    const block = this.far && this.far.map((f, ring) => { const on = away(FIELD_Z[ring], FIELD_Z[ring + 1]) > this.crops.farDist; f.visible = on && ring < rings; return on; });
    for (const im of this.meshes) {
      if (block && block[im.userData.ring]) { im.visible = false; if (im.userData.trace) im.userData.trace.visible = false; continue; }
      const s = im.boundingSphere; if (!s) continue;
      im.visible = im.userData.ring < rings && Math.hypot(s.center.x - cp.x, s.center.z - cp.z) - s.radius < 300;
      const g = this.geos[im.userData.ring], tr = im.userData.trace;
      if (g.length === 1 && !tr) continue;
      // plus le carré est loin du personnage et de la caméra, plus ses touffes sont simples
      const [x0, z0, x1, z1] = im.userData.box, gap = (x, y, z) => Math.hypot(Math.max(0, x0 - x, x - x1), y, Math.max(0, z0 - z, z - z1));
      const d = Math.min(gap(px, 0, pz), gap(cp.x, cp.y, cp.z));
      let l = 0; while (l < this.crops.dist.length && d > this.crops.dist[l]) l++;
      im.geometry = g[l];
      if (tr) tr.visible = im.visible && tr.count > 0 && d < this.crops.traceFar;
    }
    // les fleurs d'un champ ne sont dessinées que si on est assez près (leur halo se voit de loin)
    this.flowerMeshes.forEach((arr, ring) => { const on = ring < rings && pz > FIELD_Z[ring] - 55 && pz < FIELD_Z[ring + 1] + 55; arr.forEach(im => { im.visible = on; }); });
    // barres de vie des plantes entamées proches
    let n = 0;
    if (this.damaged.size) {
      const near = [];
      for (const i of this.damaged) { const d = (this.px[i] - px) ** 2 + (this.pz[i] - pz) ** 2; if (d < 196) near.push([d, i]); }
      near.sort((a, b) => a[0] - b[0]);
      for (const [, i] of near) {
        if (n >= this.bars.length) break;
        const b = this.bars[n++], max = RINGS[this.ring[i]].hp;
        b.g.visible = true;
        b.g.position.set(this.px[i], CROP_HEIGHT[this.ring[i]] * this.scl[i] + 0.45, this.pz[i]);
        b.g.quaternion.copy(camera.quaternion);
        const k = Math.max(0.02, this.hp[i] / max);
        b.f.scale.x = 0.84 * k; b.f.position.x = -0.42 * (1 - k);
      }
    }
    for (let k = n; k < this.bars.length; k++) this.bars[k].g.visible = false;
  }
}
