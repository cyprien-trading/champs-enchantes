// État de la partie et sauvegarde (sur l'iPhone, plus un code de secours).
import { SPIRITS, SPIRIT_BY_ID, WORLDS } from './data.js';
const KEY = 'champs-enchantes-v1';

export function newState() {
  return {
    v: 1,
    gems: 0,
    world: 1,          // le monde où l'on se trouve
    worlds: { 1: { money: 0, rings: 1 } },   // par monde ouvert : l'argent (chacun a sa monnaie) et le nombre de champs débloqués
    tool: 0, bag: 0,
    bagCount: 0, bagValue: 0,
    spirits: [],       // { uid, id, shiny }
    equipped: [],      // uid
    nextUid: 1,
    discovered: {}, autoRelease: {},
    up: { slots: 0, reserve: 0, multi: 0, auto: 0, speed: 0 },
    stats: { eggs: 0, cut: 0, flowers: 0, money: 0, rings: 1, shinies: 0, secrets: 0 },
    questTier: { eggs: 0, cut: 0, flowers: 0, money: 0, rings: 0, shinies: 0, secrets: 0 },
    daily: { last: null, streak: 0 },
    tuto: { step: 0, done: false, moved: false, cammed: false, cut: false },
    settings: { amb: 0.7, sfx: 0.8 },
    lastCopy: null, lastReminder: null,
    seen: { 1: true },   // mondes déjà visités (le message d'accueil n'est montré qu'une fois)
  };
}

// Les 46 anciens esprits de la Prairie (jusqu'au 18 décembre 2026) : [œuf, rareté].
const OLD = {
  follet_herbes: [0, 0], esprit_motte: [0, 0], lutin_pelouses: [0, 1], esprit_rosee: [0, 1], lievre_herbes: [0, 2], fee_herbes_folles: [0, 3], licorne_pres: [0, 4],
  esprit_paille: [1, 0], mulot_bles: [1, 0], lutin_moissons: [1, 1], follet_ble: [1, 1], epouvantail: [1, 2], faisan_bles: [1, 3], gardien_moissons: [1, 4], geant_bles: [1, 5],
  follet_trefle: [2, 0], escargot_trefle: [2, 0], lutin_porte_bonheur: [2, 1], abeille_trefle: [2, 1], lapin_trefle: [2, 2], fee_quatre_feuilles: [2, 3], gardien_chance: [2, 4], colosse_trefle: [2, 5],
  esprit_parfum: [3, 0], papillon_lavande: [3, 0], lutin_lavandins: [3, 1], follet_lavande: [3, 1], herisson_lavande: [3, 2], paon_lavande: [3, 3], cygne_mauves: [3, 4],
  esprit_brise: [4, 0], grillon: [4, 0], follet_herbes_hautes: [4, 1], renardeau: [4, 1], faon: [4, 2], fee_orchidee: [4, 3], cerf_prairie: [4, 4], geant_herbes_hautes: [4, 5],
  esprit_graine: [5, 0], follet_tournesol: [5, 0], ecureuil: [5, 1], lutin_tournesols: [5, 1], oisillon: [5, 2], colibri: [5, 3], gardien_soleil: [5, 5], geant_tournesols: [5, 4],
};
// Chaque ancien esprit devient le nouvel esprit du même œuf et de la même rareté (s'il y en a deux, dans l'ordre).
// Si l'œuf n'a plus cette rareté : la rareté juste au-dessus, sinon juste en dessous.
const OLD_TO_NEW = (() => {
  const out = {}, seen = {};
  for (const [id, [e, r]] of Object.entries(OLD)) {
    const list = SPIRITS.filter(d => d.world === 1 && d.egg === e);
    const order = [0, 1, 2, 3, 4, 5].map(k => r + k).filter(x => x <= 5)
      .concat([1, 2, 3, 4, 5].map(k => r - k).filter(x => x >= 0));
    const to = order.find(x => list.some(d => d.r === x)), same = list.filter(d => d.r === to);
    const n = seen[e + ':' + r] = (seen[e + ':' + r] ?? -1) + 1;
    out[id] = same[n % same.length].id;
  }
  return out;
})();
// Échange les anciens esprits d'une sauvegarde (les brillants restent brillants, l'index garde ce qui a été trouvé).
function migrate(state) {
  for (const sp of state.spirits) if (OLD_TO_NEW[sp.id]) sp.id = OLD_TO_NEW[sp.id];
  state.spirits = state.spirits.filter(sp => SPIRIT_BY_ID[sp.id]);
  const uids = new Set(state.spirits.map(sp => sp.uid));
  state.equipped = state.equipped.filter(u => uids.has(u));
  for (const key of ['discovered', 'autoRelease']) {
    const m = state[key];
    for (const id of Object.keys(m)) if (OLD_TO_NEW[id] && OLD_TO_NEW[id] !== id) { if (m[id]) m[OLD_TO_NEW[id]] = true; delete m[id]; }
  }
  return state;
}

function merge(base, saved) {
  for (const k of Object.keys(saved)) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && saved[k] && typeof saved[k] === 'object' && !Array.isArray(saved[k])) {
      merge(base[k], saved[k]);
    } else {
      base[k] = saved[k];
    }
  }
  return base;
}

// Avant les mondes (jusqu'au 18 décembre 2026), l'argent et les champs étaient rangés directement dans la partie.
function toWorlds(saved) {
  if (!saved.worlds) saved.worlds = { 1: { money: saved.money || 0, rings: saved.rings || 1 } };
  delete saved.money; delete saved.rings;
  if (!saved.worlds[saved.world] || !WORLDS[saved.world]) saved.world = 1;
  return saved;
}
// state.money et state.rings sont ceux du monde où l'on se trouve (ils ne sont pas écrits en double dans la sauvegarde)
function bind(state) {
  for (const k of ['money', 'rings']) Object.defineProperty(state, k, { enumerable: false, configurable: true,
    get() { return this.worlds[this.world][k]; }, set(v) { this.worlds[this.world][k] = v; } });
  return state;
}
const restore = (saved) => bind(migrate(merge(newState(), toWorlds(saved))));

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return restore(JSON.parse(raw));
  } catch (e) { console.warn('Sauvegarde illisible', e); }
  return bind(newState());
}

export function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Sauvegarde impossible', e); }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch (e) { /* rien */ }
}

// Code de sauvegarde : le JSON en base64, précédé de « CE1: ».
export function exportCode(state) {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'CE1:' + btoa(bin);
}

export function importCode(code) {
  code = (code || '').trim();
  if (!code.startsWith('CE1:')) throw new Error('Ce code ne vient pas des Champs enchantés.');
  const bin = atob(code.slice(4));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (!data || data.v !== 1) throw new Error('Code de sauvegarde inconnu.');
  return restore(data);
}

export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function yesterdayStr() {
  const d = new Date(); d.setDate(d.getDate() - 1); return todayStr(d);
}
