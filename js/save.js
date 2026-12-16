// État de la partie et sauvegarde (sur l'iPhone, plus un code de secours).
const KEY = 'champs-enchantes-v1';

export function newState() {
  return {
    v: 1,
    money: 0, gems: 0,
    rings: 1,          // nombre d'anneaux débloqués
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
  };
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

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return merge(newState(), JSON.parse(raw));
  } catch (e) { console.warn('Sauvegarde illisible', e); }
  return newState();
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
  return merge(newState(), data);
}

export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function yesterdayStr() {
  const d = new Date(); d.setDate(d.getDate() - 1); return todayStr(d);
}
