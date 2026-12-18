// Les Champs enchantés : boucle de jeu et règles.
import * as THREE from 'three';
import { RINGS, TOOLS, BAGS, EGGS, BARRIER_PRICES, FLOWER_MULTS, FLOWERS, GEM_SHOP, MULTI_COUNTS, QUESTS, DAILY, SPIRIT_BY_ID,
  WALK_SPEED, CUT_AHEAD, HITS_PER_SECOND, SELL_POS, SELL_R, FIELD_W, FIELD_Z, PLAZA_HALF, PLAZA_BACK, WALL_H, spiritBonus, eggOdds, questReward, fmt } from './data.js';
import { loadState, saveState, clearSave, exportCode, importCode, todayStr, yesterdayStr } from './save.js';
import { buildWorld, openRing, hideLocked, gatePos, eggPos, zoneAt, TOOL_STALL, GEM_STALL } from './world.js';
import { Fields } from './plants.js';
import { buildPlayer, buildTool, buildBag, animateSpirit, CROP_HEIGHT } from './models.js';
import { buildSpirit } from './forms.js';
import { PX } from './cultures.js';
import { Controls } from './controls.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { EggOpener } from './eggs.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.autoClear = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 900);

let state = loadState();
const sound = new Sound();
const W = buildWorld(scene);
const fields = new Fields(scene);

const game = { state, sound };
const controls = new Controls(canvas, document.getElementById('ui'));
game.controls = controls;
const ui = new UI(game); game.ui = ui;
const opener = new EggOpener(ui, sound); game.opener = opener;

// ---------- personnage ----------
const P = buildPlayer(); scene.add(P.root);
const player = { x: SELL_POS.x, z: SELL_POS.z + 2, face: Math.PI, moving: false, walkT: 0, working: 0 };
let toolInfo = null, bagObj = null;
function equipVisuals() {
  if (toolInfo) P.toolMount.remove(toolInfo.obj);
  toolInfo = buildTool(state.tool); P.toolMount.add(toolInfo.obj);
  if (bagObj) P.bagMount.remove(bagObj);
  bagObj = buildBag(state.bag); P.bagMount.add(bagObj);
}
const cam = { yaw: 0, pitch: 0.5, dist: 13, tx: player.x, ty: 1.6, tz: player.z };

// ---------- esprits qui suivent ----------
let followers = [];
function rebuildFollowers() {
  for (const f of followers) { scene.remove(f.obj); f.obj.traverse(o => { if (o.isSprite) o.material.dispose(); }); }
  followers = state.equipped.map((uid, i) => {
    const sp = state.spirits.find(s => s.uid === uid); if (!sp) return null;
    const def = SPIRIT_BY_ID[sp.id];
    const obj = buildSpirit(def, sp.shiny);
    const size = def.r === 5 ? 1.9 : 0.7;
    obj.scale.setScalar(size);
    obj.position.set(player.x, 1.5, player.z);
    scene.add(obj);
    return { obj, uid, size, giant: def.r === 5, phase: i * 1.7 };
  }).filter(Boolean);
}

// ---------- multiplicateurs ----------
game.spiritBonusTotal = () => state.equipped.reduce((a, uid) => { const s = state.spirits.find(x => x.uid === uid); return s ? a + spiritBonus(SPIRIT_BY_ID[s.id], s.shiny) : a; }, 0);
const mult = () => 1 + game.spiritBonusTotal();
const force = () => TOOLS[state.tool].force * mult();
const moneyMult = () => TOOLS[state.tool].money * mult();
const bagCap = () => BAGS[state.bag].cap;
const slots = () => 3 + state.up.slots;
const reserveCap = () => 50 + 25 * state.up.reserve;

// ---------- sauvegarde ----------
let saveLocked = false; // une fois la partie remplacée ou effacée, on n'enregistre plus l'ancienne
game.save = () => { if (!saveLocked) saveState(state); };
let saveTimer = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(); });
window.addEventListener('pagehide', () => game.save());

// ---------- quêtes ----------
function checkQuests() {
  for (const q of QUESTS) {
    while (state.questTier[q.key] < q.tiers.length && state.stats[q.key] >= q.tiers[state.questTier[q.key]]) {
      const tier = state.questTier[q.key], gems = questReward(tier);
      state.gems += gems; state.questTier[q.key]++;
      ui.toast(`Quête accomplie : ${q.name} ${fmt(q.tiers[tier])} · +${fmt(gems)} 💎`);
      sound.play('quest');
    }
  }
}

// ---------- actions ----------
const sellScreen = () => { const v = new THREE.Vector3(0, 2.4, 4.4).project(camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }; };
game.sell = () => {
  if (state.bagCount <= 0) return;
  const gain = state.bagValue;
  state.money += gain; state.stats.money += gain;
  state.bagCount = 0; state.bagValue = 0;
  fields.regrowAll(false);
  sound.play('sell');
  const s = sellScreen(); ui.coinBurst(s.x, s.y, 14);
  ui.floatAt(`+${fmt(gain)}`, new THREE.Vector3(player.x, 3, player.z), '#ffe25a', 1.4, 1.5);
  if (state.tuto.step === 1) state.tuto.step = 2;
  checkQuests(); ui.refreshContext(); game.save();
};
// depuis un champ, sac plein : téléportation au moulin, puis vente
game.sellFromField = () => {
  if (state.bagCount <= 0) return;
  ui.showSellFar(false);
  game.teleport(-1);
  setTimeout(() => game.sell(), 280);
};
game.buyTool = (i) => {
  const t = TOOLS[i]; if (i !== state.tool + 1 || state.money < t.price) return;
  state.money -= t.price; state.tool = i; equipVisuals(); sound.play('buy');
  ui.toast(`Nouvel outil : ${t.name}`); game.save(); ui.rerender();
};
game.buyBag = (i) => {
  const b = BAGS[i]; if (i !== state.bag + 1 || state.money < b.price) return;
  state.money -= b.price; state.bag = i; equipVisuals(); sound.play('buy');
  ui.toast(`Nouveau sac : ${b.name} (${fmt(b.cap)} plantes)`); game.save(); ui.rerender();
};
game.buyGem = (key) => {
  const it = GEM_SHOP.find(x => x.key === key), lvl = state.up[key];
  if (lvl >= it.prices.length || state.gems < it.prices[lvl]) return;
  state.gems -= it.prices[lvl]; state.up[key]++; sound.play('buy');
  ui.toast(`${it.name} : niveau ${state.up[key]}`); ui.refreshContext(); game.save(); ui.rerender();
};
game.payBarrier = (n) => {
  const price = BARRIER_PRICES[n];
  if (n !== state.rings || state.money < price) return;
  state.money -= price; state.rings++; state.stats.rings++;
  openRing(W, n, false); sound.play('barrier');
  // poussière le long du mur qui s'enfonce, surtout près du joueur
  for (let k = 0; k < 70; k++) { const x = k < 40 ? player.x + (Math.random() - 0.5) * 30 : (Math.random() - 0.5) * FIELD_W; W.particles.emit(x, 0.6, FIELD_Z[n] - 1, Math.random() < 0.5 ? '#e8dcc0' : '#ffffff', 2, 1.5, 3, 2, 1.4); }
  ui.toast(`Champ ${n + 1} ouvert : ${RINGS[n].crop} !`);
  if (state.rings >= 6) setTimeout(() => ui.toast('Bravo ! Les six champs sont ouverts. Le monde 2 arrive bientôt.'), 1500);
  checkQuests(); ui.refreshContext(); game.save();
};
game.equip = (uid) => { if (state.equipped.length >= slots() || state.equipped.includes(uid)) return; state.equipped.push(uid); rebuildFollowers(); game.save(); };
game.unequip = (uid) => { state.equipped = state.equipped.filter(u => u !== uid); rebuildFollowers(); game.save(); };
game.equipBest = () => {
  const sorted = [...state.spirits].sort((a, b) => spiritBonus(SPIRIT_BY_ID[b.id], b.shiny) - spiritBonus(SPIRIT_BY_ID[a.id], a.shiny));
  state.equipped = sorted.slice(0, slots()).map(s => s.uid);
  rebuildFollowers(); sound.play('click'); game.save();
};
game.fuse = (id) => {
  const pool = state.spirits.filter(s => s.id === id && !s.shiny);
  if (pool.length < 6) return;
  pool.sort((a, b) => state.equipped.includes(a.uid) - state.equipped.includes(b.uid));
  const used = pool.slice(0, 6), wasEq = used.some(s => state.equipped.includes(s.uid));
  const ids = new Set(used.map(s => s.uid));
  state.spirits = state.spirits.filter(s => !ids.has(s.uid));
  state.equipped = state.equipped.filter(u => !ids.has(u));
  const shiny = { uid: state.nextUid++, id, shiny: true }; state.spirits.push(shiny);
  if (wasEq) state.equipped.push(shiny.uid);
  state.stats.shinies++; sound.play('egg', 3);
  ui.toast(`${SPIRIT_BY_ID[id].name} brillant obtenu !`);
  rebuildFollowers(); checkQuests(); game.save();
};
game.release = (uid) => {
  state.spirits = state.spirits.filter(s => s.uid !== uid);
  if (state.equipped.includes(uid)) { state.equipped = state.equipped.filter(u => u !== uid); rebuildFollowers(); }
  game.save();
};
game.setAutoRelease = (id, on) => { if (on) state.autoRelease[id] = true; else delete state.autoRelease[id]; game.save(); };

function rollSpirit(n) {
  const odds = eggOdds(n); let x = Math.random(), acc = 0;
  for (const o of odds) { acc += o.p; if (x < acc) return o.def; }
  return odds[0].def;
}
let autoEgg = -1;
game.openEgg = async (n, count, fast = false) => {
  if (opener.active || n >= state.rings) return false;
  const price = EGGS[n].price * count;
  if (state.money < price) { sound.play('error'); return false; }
  if (reserveCap() - state.spirits.length < count) { sound.play('error'); ui.toast('Réserve pleine ! Relâche ou fusionne des esprits.'); return false; }
  state.money -= price;
  const results = [];
  for (let i = 0; i < count; i++) {
    const def = rollSpirit(n);
    const isNew = !state.discovered[def.id];
    state.discovered[def.id] = true;
    const released = !isNew && !!state.autoRelease[def.id];
    if (!released) state.spirits.push({ uid: state.nextUid++, id: def.id, shiny: false });
    state.stats.eggs++; if (def.r === 5) state.stats.secrets++;
    results.push({ def, shiny: false, released, isNew });
  }
  game.save();
  ui.setContext(null); ui.showSell(false);
  controls.reset(); controls.enabled = false;
  await opener.open(n, results, fast);
  controls.enabled = !ui.panelOpen;
  checkQuests(); ui.refreshContext(); game.save();
  return true;
};
game.startAuto = async (n) => {
  if (autoEgg >= 0 || opener.active) return;
  autoEgg = n; ui.stopAuto.classList.add('show');
  while (autoEgg === n) {
    const e = EGGS[n], multi = MULTI_COUNTS[state.up.multi];
    const count = Math.max(1, Math.min(multi, Math.floor(state.money / e.price)));
    const ep = eggPos(n);
    if (state.money < e.price || Math.hypot(player.x - ep.x, player.z - ep.z) > 4) break;
    const ok = await game.openEgg(n, count, true);
    if (!ok) break;
    await new Promise(r => setTimeout(r, 200));
  }
  autoEgg = -1; ui.stopAuto.classList.remove('show');
};
game.stopAuto = () => { autoEgg = -1; ui.stopAuto.classList.remove('show'); };

game.teleport = (n) => {
  sound.play('whoosh'); ui.flash();
  setTimeout(() => {
    if (n < 0) { player.x = SELL_POS.x; player.z = SELL_POS.z + 2; player.face = Math.PI; cam.yaw = 0; }
    else {
      // on arrive dans le champ, assez loin de la porte pour que l'arche ne cache pas la vue
      player.x = 0; player.z = FIELD_Z[n] + 12; player.face = 0; cam.yaw = Math.PI; cam.pitch = 0.55;
    }
    cam.tx = player.x; cam.tz = player.z;
  }, 120);
};
game.skipTutorial = () => { state.tuto.done = true; ui.setBanner(null); ui.pulseSpirits(false); W.arrow.visible = false; W.beacon.visible = false; game.save(); };
game.copySave = async (area) => {
  const code = exportCode(state);
  if (area) { area.value = code; area.select(); }
  let ok = false;
  try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { ok = false; }
  state.lastCopy = Date.now(); game.save();
  ui.toast(ok ? 'Sauvegarde copiée ! Garde-la par exemple dans Notes.' : 'Le code est dans la zone : sélectionne-le et copie-le.');
};
game.pasteSave = (code) => {
  try { const s = importCode(code); saveLocked = true; saveState(s); location.reload(); }
  catch (e) { ui.toast(e.message || 'Code invalide.'); sound.play('error'); }
};
game.resetGame = () => { saveLocked = true; clearSave(); location.reload(); };

// ---------- début de partie ----------
let playing = false, titleT = 0;
game.play = () => {
  sound.init(state.settings);
  ui.hideTitle(); playing = true;
  const today = todayStr();
  if (state.daily.last !== today) {
    const day = state.daily.last === yesterdayStr() ? (state.daily.streak % 7) + 1 : 1;
    ui.openDaily(day, () => {
      if (state.daily.last === today) return;
      state.gems += DAILY[day - 1]; state.daily.streak = day; state.daily.last = today;
      sound.play('daily'); ui.toast(`+${DAILY[day - 1]} 💎`); game.save();
    });
  }
  const week = 7 * 24 * 3600 * 1000, now = Date.now();
  if ((state.stats.eggs > 30 || state.lastCopy) && (!state.lastCopy || now - state.lastCopy > week) && (!state.lastReminder || now - state.lastReminder > week)) {
    state.lastReminder = now;
    setTimeout(() => ui.toast('Pense à copier ta sauvegarde (⚙️ Réglages).'), 4000);
  }
};

// ---------- collisions ----------
const STALLS = [TOOL_STALL, GEM_STALL].map(p => ({ ...p, rot: Math.atan2(SELL_POS.x - p.x, SELL_POS.z + 2 - p.z) }));
function collide(x, z) {
  // moulin
  let d = Math.hypot(x, z);
  if (d < 4.9) { const k = 4.9 / (d || 1); x *= k; z *= k; }
  // échoppes
  for (const s of STALLS) {
    const c = Math.cos(s.rot), sn = Math.sin(s.rot);
    let lx = (x - s.x) * c - (z - s.z) * sn, lz = (x - s.x) * sn + (z - s.z) * c;
    if (lx > -2.5 && lx < 2.5 && lz > -2.2 && lz < 1.6) {
      const pl = lx + 2.5, pr = 2.5 - lx, pb = lz + 2.2, pf = 1.6 - lz, m = Math.min(pl, pr, pb, pf);
      if (m === pl) lx = -2.5; else if (m === pr) lx = 2.5; else if (m === pb) lz = -2.2; else lz = 1.6;
      x = s.x + lx * c + lz * sn; z = s.z - lx * sn + lz * c;
    }
  }
  // haies du monde : l'espace du moulin, puis les champs, et le mur du premier champ fermé
  const HW = FIELD_W / 2 - 1.3, PH = PLAZA_HALF - 1.3, front = FIELD_Z[0] + 1.3;
  const zMax = (state.rings < 6 ? FIELD_Z[state.rings] : FIELD_Z[6]) - 1.3;
  x = Math.max(-HW, Math.min(HW, x));
  z = Math.max(PLAZA_BACK + 1.3, Math.min(zMax, z));
  if (z < front && Math.abs(x) > PH) {
    // dans un coin hors du monde : on ressort par le côté le plus proche
    if (front - z < Math.abs(x) - PH) z = front; else x = Math.sign(x) * PH;
  }
  return [x, z];
}

// ---------- tutoriel ----------
const ring1Point = { x: 0, z: FIELD_Z[0] + 9 };
const stallFront = (s) => ({ x: s.x + Math.sin(s.rot) * 3, z: s.z + Math.cos(s.rot) * 3 });
function tutorial() {
  const t = state.tuto;
  ui.hands(playing && !t.moved, playing && !(t.cammed && t.cut));
  if (controls.moved && !t.moved) { t.moved = true; game.save(); }
  if (controls.cammed && !t.cammed) { t.cammed = true; game.save(); }
  if (t.done || !playing) { W.arrow.visible = false; W.beacon.visible = false; ui.setBanner(null); return; }
  let text = null, target = null;
  const full = state.bagCount >= bagCap();
  switch (t.step) {
    case 0: if (full) { t.step = 1; break; } text = "Va dans l'herbe du champ 1 et garde le doigt à droite de l'écran pour faucher"; target = ring1Point; break;
    case 1: text = 'Ta poche est pleine : touche « Vendre » à côté d\'elle'; target = SELL_POS; break;
    case 2:
      if (state.stats.eggs > 0) { t.step = 3; break; }
      if (state.money < EGGS[0].price) { text = 'Fauche et vends encore pour avoir 30 pièces'; target = full ? SELL_POS : ring1Point; }
      else { text = "Va à l'œuf d'herbe et ouvre-le (30 pièces)"; target = eggPos(0); }
      break;
    case 3: if (state.equipped.length > 0) { t.step = 4; ui.pulseSpirits(false); break; } text = 'Ouvre le panneau Esprits et touche « Meilleurs »'; ui.pulseSpirits(true); break;
    case 4: if (state.bag >= 1) { t.step = 5; break; } if (state.money >= BAGS[1].price) { text = 'Achète la sacoche chez le marchand-taupe'; target = stallFront(STALLS[0]); } break;
    case 5: if (state.rings >= 2) { t.done = true; ui.toast('Tutoriel terminé. À toi de jouer !'); game.save(); break; } if (state.money >= BARRIER_PRICES[1]) { text = `Ouvre le champ 2 (${fmt(BARRIER_PRICES[1])} pièces)`; target = gatePos(1, -2); } break;
  }
  ui.setBanner(text);
  if (target) {
    W.beacon.visible = true; W.beacon.position.set(target.x, 0, target.z);
    const dx = target.x - player.x, dz = target.z - player.z, dist = Math.hypot(dx, dz);
    W.arrow.visible = dist > 4;
    if (dist > 4) { W.arrow.position.set(player.x + dx / dist * 2.4, 0.15, player.z + dz / dist * 2.4); W.arrow.rotation.y = Math.atan2(-dx, -dz); }
  } else { W.arrow.visible = false; W.beacon.visible = false; }
}

// ---------- contexte (près d'un œuf, d'une barrière, d'une échoppe, du moulin) ----------
let stallInside = null;
function context() {
  if (opener.active) return;
  const nearSell = Math.hypot(player.x - SELL_POS.x, player.z - SELL_POS.z) < SELL_R;
  ui.showSell(nearSell && state.bagCount > 0 && !ui.panelOpen);
  ui.showSellFar(playing && !nearSell && state.bagCount >= bagCap() && !ui.panelOpen);
  let kind = null, data = null;
  for (let n = 0; n < state.rings; n++) { const e = eggPos(n); if (Math.hypot(player.x - e.x, player.z - e.z) < 3.4) { kind = 'egg'; data = { n }; } }
  // n'importe où le long du mur du prochain champ, ou du bout du monde
  if (!kind && state.rings < 6 && player.z > FIELD_Z[state.rings] - 5) { kind = 'barrier'; data = { n: state.rings, price: BARRIER_PRICES[state.rings] }; }
  if (!kind && state.rings >= 6 && player.z > FIELD_Z[6] - 5) { kind = 'world2'; data = {}; }
  let inStall = null;
  STALLS.forEach((s, i) => { const f = stallFront(s); if (Math.hypot(player.x - f.x, player.z - f.z) < 3) inStall = i; });
  if (inStall !== null) { kind = 'stall'; data = { which: inStall === 0 ? 'tools' : 'gems' }; }
  if (inStall !== stallInside) {
    stallInside = inStall;
    if (inStall !== null && !ui.panelOpen) { if (inStall === 0) ui.openShop(); else ui.openGemShop(); }
  }
  if (nearSell && state.bagCount > 0) kind = null;
  ui.setContext(kind, data);
}

// ---------- boucle ----------
const clock = new THREE.Clock();
let hitAcc = 0, time = 0, wasFull = false, cutSoundT = 0;
const tmpV = new THREE.Vector3();
function project(v) {
  tmpV.copy(v).project(camera);
  if (tmpV.z > 1) return null;
  return { x: (tmpV.x * 0.5 + 0.5) * innerWidth, y: (-tmpV.y * 0.5 + 0.5) * innerHeight };
}

function updatePlayer(dt) {
  const inp = controls.input();
  const mag = Math.hypot(inp.x, inp.y);
  player.moving = mag > 0.05 && playing && !opener.active;
  if (player.moving) {
    const f = { x: -Math.sin(cam.yaw), z: -Math.cos(cam.yaw) }, r = { x: Math.cos(cam.yaw), z: -Math.sin(cam.yaw) };
    const dx = f.x * inp.y + r.x * inp.x, dz = f.z * inp.y + r.z * inp.x;
    const speed = WALK_SPEED * (1 + 0.1 * state.up.speed) * Math.min(1, mag);
    const [nx, nz] = collide(player.x + dx / mag * speed * dt, player.z + dz / mag * speed * dt);
    player.x = nx; player.z = nz;
    const target = Math.atan2(dx, dz);
    let diff = target - player.face; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    player.face += diff * Math.min(1, dt * 12);
    player.walkT += dt * speed * 1.8;
  }
  P.root.position.set(player.x, 0, player.z);
  P.root.rotation.y = player.face;
}

function animatePlayer(dt) {
  const ti = toolInfo, working = player.working > 0, t = time;
  const seated = ti.seated;
  const swing = player.moving && !seated ? Math.sin(player.walkT) : 0;
  P.legL.rotation.x = seated ? -1.4 : swing * 0.7;
  P.legR.rotation.x = seated ? -1.4 : -swing * 0.7;
  P.body.position.y = seated ? 0.62 : Math.abs(Math.sin(player.walkT)) * 0.06 * (player.moving ? 1 : 0);
  // bras selon l'outil
  let aL = swing * 0.5, aR = -swing * 0.5;
  if (ti.hold === 'two') { aL = -1.05; aR = -1.05; }
  else if (ti.hold === 'right') aR = -1.0;
  else if (ti.hold === 'wheel') { aL = -1.25; aR = -1.25; }
  P.armL.rotation.x = aL; P.armR.rotation.x = aR;
  P.armL.rotation.z = ti.hold === 'two' || ti.hold === 'wheel' ? 0.25 : 0; P.armR.rotation.z = ti.hold !== 'right' && ti.hold !== 'none' ? -0.25 : 0;
  const o = ti.obj;
  switch (ti.anim) {
    case 'snip': { const k = working ? Math.sin(t * 22) * 0.35 : 0.1; ti.blades[0].rotation.y = k; ti.blades[1].rotation.y = -k; break; }
    case 'small': o.rotation.y = working ? Math.sin(t * 16) * 0.55 : 0; P.armR.rotation.y = o.rotation.y * 0.6; break;
    case 'big': o.rotation.y = working ? Math.sin(t * 10) * 0.9 : 0; P.armR.rotation.y = o.rotation.y * 0.6; break;
    case 'sweep': o.rotation.y = working || player.moving ? Math.sin(t * 7) * 0.75 : 0; break;
    case 'push': break;
    case 'brush': ti.swingGroup.rotation.y = working || player.moving ? Math.sin(t * 6) * 0.5 : 0; break;
    case 'drive': for (const w of ti.wheels) if (player.moving) w.rotation.x += dt * 8; break;
  }
  for (const s of ti.spin) if (player.moving || working || s.axis === 'y') s.o.rotation[s.axis] += dt * s.k * (player.moving || working ? 1 : 0.2);
  if (ti.puffs) ti.puffs.forEach((p, i) => { const k = (t * 1.5 + i / 3) % 1; p.position.set(0.12 + k * 0.1, 0.7 + k * 0.6, 0.9 - k * 0.2); p.scale.setScalar(0.5 + k * 1.5); p.material.opacity = 0.6 * (1 - k); });
}

function updateCutting(dt) {
  if (!playing || opener.active) { player.working = 0; return; }
  const cx = player.x + Math.sin(player.face) * CUT_AHEAD, cz = player.z + Math.cos(player.face) * CUT_AHEAD;
  const cap = bagCap();
  const full = state.bagCount >= cap;
  if (full && !wasFull) {
    sound.play('bagFull');
    ui.floatAt('Sac plein !', new THREE.Vector3(player.x, 3.2, player.z), '#ff8a6a', 1.8, 0.5);
  }
  wasFull = full;
  player.working = Math.max(0, player.working - dt);
  if (full) { hitAcc = 0; return; }
  if (!controls.cutting) { hitAcc = 0; return; }
  hitAcc += dt;
  const period = 1 / HITS_PER_SECOND;
  while (hitAcc >= period) {
    hitAcc -= period;
    const res = fields.hit(cx, cz, force(), cap - state.bagCount, state.rings);
    if (!res.touched) continue;
    player.working = 0.4;
    if (!state.tuto.cut) state.tuto.cut = true;
    if (cutSoundT <= 0) { sound.play('cut', state.tool); cutSoundT = 0.2; }
    if (res.cut.length === 0) sound.play('hard');
    const mm = moneyMult();
    for (const c of res.cut) {
      const ring = RINGS[c.ring];
      const value = ring.value * (c.kind ? FLOWER_MULTS[c.kind - 1] : 1) * mm;
      state.bagCount++; state.bagValue += value; state.stats.cut++;
      W.particles.emit(c.x, 0.35 + CROP_HEIGHT[c.ring] * 0.4, c.z, c.color, 4, 2.2, 3.2, 9, 0.6);
      if (c.kind) {
        state.stats.flowers++;
        const fl = FLOWERS[ring.flowers[c.kind - 1]];
        W.particles.emit(c.x, CROP_HEIGHT[c.ring] + 0.3, c.z, fl.petals, 6, 1.4, 2.5, 3, 0.9);
        W.particles.emit(c.x, CROP_HEIGHT[c.ring] + 0.3, c.z, '#fff6a0', 6, 1.2, 2.5, 1.5, 0.9);
        ui.floatAt(`+${fmt(value)}`, new THREE.Vector3(c.x, CROP_HEIGHT[c.ring] + 0.8, c.z), '#ffe25a', 1.2, 1.2);
        sound.play('flower');
      }
    }
    if (res.cut.length) checkQuests();
    if (state.bagCount >= cap) break;
  }
  cutSoundT -= dt;
}

function updateFollowers(dt) {
  const n = followers.length;
  const fx = Math.sin(player.face), fz = Math.cos(player.face), rx = Math.cos(player.face), rz = -Math.sin(player.face);
  followers.forEach((f, i) => {
    const row = Math.floor(i / 4), col = i % 4, inRow = Math.min(4, n - row * 4);
    const side = (col - (inRow - 1) / 2) * 1.0;
    const back = 1.7 + row * 1.0 + (f.giant ? 1.6 : 0);
    const tx = player.x - fx * back + rx * side, tz = player.z - fz * back + rz * side;
    const ty = (f.giant ? 2.1 : 1.45) + Math.sin(time * 2 + f.phase) * 0.12;
    const k = Math.min(1, dt * 5);
    f.obj.position.x += (tx - f.obj.position.x) * k; f.obj.position.z += (tz - f.obj.position.z) * k; f.obj.position.y += (ty - f.obj.position.y) * k;
    let diff = player.face - f.obj.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    f.obj.rotation.y += diff * Math.min(1, dt * 4);
    animateSpirit(f.obj, time, f.phase);
  });
}

function updateCamera(dt) {
  if (!playing) {
    titleT += dt * 0.08;
    camera.position.set(Math.sin(titleT) * 42, 17, Math.cos(titleT) * 42);
    camera.lookAt(0, 6, 0);
    return;
  }
  const c = controls.takeCam();
  cam.yaw -= c.dx * 0.006;
  cam.pitch = Math.max(0.12, Math.min(1.25, cam.pitch + c.dy * 0.004));
  if (controls.zoom) { cam.dist = Math.max(6, Math.min(28, cam.dist + controls.zoom * 1.2)); controls.zoom = 0; }
  const k = Math.min(1, dt * 10);
  cam.tx += (player.x - cam.tx) * k; cam.tz += (player.z - cam.tz) * k;
  const ty = toolInfo && toolInfo.seated ? 2.2 : 1.6;
  cam.ty += (ty - cam.ty) * k;
  let dist = cam.dist;
  const ox = Math.sin(cam.yaw) * Math.cos(cam.pitch), oy = Math.sin(cam.pitch), oz = Math.cos(cam.yaw) * Math.cos(cam.pitch);
  // ne pas entrer dans le moulin, ni passer derrière le mur d'un champ fermé
  const wallZ = (state.rings < 6 ? FIELD_Z[state.rings] : FIELD_Z[6]) - 1.2;
  for (let s = 0.5; s <= cam.dist; s += 0.5) {
    const x = cam.tx + ox * s, y = cam.ty + oy * s, z = cam.tz + oz * s;
    if ((Math.hypot(x, z) < 5.6 && y < 16) || (z > wallZ && y < WALL_H + 2.5)) { dist = Math.max(2.5, s - 0.5); break; }
  }
  camera.position.set(cam.tx + ox * dist, cam.ty + oy * dist, cam.tz + oz * dist);
  camera.lookAt(cam.tx, cam.ty, cam.tz);
}


let lastHud = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;
  updatePlayer(dt);
  animatePlayer(dt);
  updateCutting(dt);
  updateFollowers(dt);
  updateCamera(dt);
  W.update(dt, time, player.x, player.z);
  W.sky.position.copy(camera.position);
  fields.update(dt, camera, player.x, player.z, state.rings);
  opener.update(dt, time);
  if (playing) { context(); tutorial(); }
  sound.ambience(dt, zoneAt(player.x, player.z), Math.hypot(player.x, player.z));
  sound.setEngine(state.tool, player.moving || player.working > 0);
  ui.updateFloaters(dt, project);
  lastHud += dt;
  if (lastHud > 0.1) { lastHud = 0; ui.refresh(); }
  saveTimer += dt;
  if (saveTimer > 10) { saveTimer = 0; game.save(); }
  renderer.clear();
  PX.value = renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));   // taille des étincelles des œufs
  renderer.render(scene, camera);
  if (opener.active) opener.render(renderer);
  requestAnimationFrame(frame);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  opener.resize();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

// ---------- démarrage ----------
for (let n = 1; n < state.rings; n++) openRing(W, n, true);
hideLocked(W, state.rings);
equipVisuals();
rebuildFollowers();
ui.refresh();
document.getElementById('loading').classList.add('hidden');
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__game = { state: () => state, game, player, fields, cam, W };
