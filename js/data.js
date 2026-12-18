// Toutes les données du monde 1 (la Prairie), d'après conception.md.
import { WORLD_EGGS, spiritName, eggChances } from './oeufs.js';

export const RARITIES = [
  { name: 'Commun', chance: 0.70, mult: 1 },
  { name: 'Peu commun', chance: 0.20, mult: 1.2 },
  { name: 'Rare', chance: 0.07, mult: 1.4 },
  { name: 'Épique', chance: 0.025, mult: 2 },
  { name: 'Légendaire', chance: 0.0049, mult: 5 },
  { name: 'Secret', chance: 0.0001, mult: 20 },
];
// Multiplicateurs de rareté et brillant ×2 : comme Mining Simulator 2 (décidé le 18 décembre 2026)
export const SHINY_MULT = 2;

// Dimensions (mètres). Les six champs se suivent en ligne droite depuis le moulin (vers +z).
export const PLAZA_R = 24;                 // rayon de la place pavée autour du moulin
export const PLAZA_HALF = 32;              // demi-largeur de l'espace du moulin
export const PLAZA_BACK = -32;             // fond de l'espace du moulin, derrière le moulin
export const FIELD_W = 180;                // largeur de chaque champ (5 fois l'ancien anneau le plus large)
export const FIELD_Z = [26, 86, 146, 206, 266, 326, 386]; // début de chaque champ, puis fin du dernier
export const WALL_H = 12;                  // hauteur des murs qui cachent les champs fermés
export const WALK_SPEED = 6;
export const CUT_RADIUS = 1.25;      // zone de coupe de 2,5 m de diamètre
export const CUT_AHEAD = 1.6;        // centre de la zone, devant le personnage
export const HITS_PER_SECOND = 4;
export const TUFT_SPACING = 1.5;
export const SELL_POS = { x: 0, z: 9 };
export const SELL_R = 3.2;

// Fleurs rares : apparence et nom
export const FLOWERS = {
  paquerette: { name: 'Pâquerette', type: 'daisy', petals: '#ffffff', heart: '#ffd23a' },
  pissenlit: { name: 'Pissenlit', type: 'puff', petals: '#ffd83a', heart: '#f2b01c' },
  boutondor: { name: "Bouton d'or", type: 'cup', petals: '#ffe14a', heart: '#f7b500' },
  coquelicot: { name: 'Coquelicot', type: 'cup', petals: '#ff3b2f', heart: '#2b1d14' },
  bleuet: { name: 'Bleuet', type: 'spiky', petals: '#3f7bff', heart: '#2a4fc0' },
  trefle4: { name: 'Trèfle à quatre feuilles', type: 'clover4', petals: '#2fd45a', heart: '#1e9e3e' },
  myosotis: { name: 'Myosotis', type: 'cluster', petals: '#7cc6ff', heart: '#ffe14a' },
  lavandeblanche: { name: 'Lavande blanche', type: 'spike', petals: '#f6f2ff', heart: '#d8cfee' },
  violette: { name: 'Violette', type: 'daisy', petals: '#7b3fd0', heart: '#ffd23a' },
  orchidee: { name: 'Orchidée sauvage', type: 'orchid', petals: '#ff6fc0', heart: '#ffffff' },
  pivoine: { name: 'Pivoine', type: 'ball', petals: '#ff86b4', heart: '#e2557f' },
  tournesolgeant: { name: 'Tournesol géant', type: 'sun', petals: '#ffc21a', heart: '#6b3d17' },
  rosedespres: { name: 'Rose des prés', type: 'ball', petals: '#ff4f6d', heart: '#c21f45' },
};

// 5 fois plus rares depuis le 16 décembre 2026, et 5 fois plus chères pour que les gains restent les mêmes
export const FLOWER_CHANCES = [1 / 100, 1 / 250, 1 / 500];
export const FLOWER_MULTS = [50, 125, 250];

// Champs et cultures : points de vie de Mining Simulator 2 (6 de ses 14 niveaux), 1 pièce par point de vie
export const RINGS = [
  { crop: 'Herbe', cropKey: 'herbe', value: 1, hp: 1, ground: '#7cc456', flowers: ['paquerette', 'pissenlit', 'boutondor'], egg: 'Œuf d\'herbe' },
  { crop: 'Blé', cropKey: 'ble', value: 15, hp: 15, ground: '#b8b45a', flowers: ['boutondor', 'coquelicot', 'bleuet'], egg: 'Œuf de blé' },
  { crop: 'Trèfle', cropKey: 'trefle', value: 85, hp: 85, ground: '#5fae4a', flowers: ['bleuet', 'trefle4', 'myosotis'], egg: 'Œuf de trèfle' },
  { crop: 'Lavande', cropKey: 'lavande', value: 360, hp: 360, ground: '#7f9f5c', flowers: ['myosotis', 'lavandeblanche', 'violette'], egg: 'Œuf de lavande' },
  { crop: 'Herbes hautes', cropKey: 'hautes', value: 2000, hp: 2000, ground: '#94b04c', flowers: ['violette', 'orchidee', 'pivoine'], egg: 'Œuf des herbes hautes' },
  { crop: 'Tournesols', cropKey: 'tournesol', value: 10000, hp: 10000, ground: '#8aa043', flowers: ['pivoine', 'tournesolgeant', 'rosedespres'], egg: 'Œuf de tournesol' },
];
// Prix réglés par la simulation du 18 décembre 2026 (environ 3 heures, un achat toutes les 5 à 10 minutes)
export const BARRIER_PRICES = [0, 3000, 120000, 2e6, 15e6, 200e6];

// Force = puissance des pioches de Mining Simulator 2 ; prix réglés par la simulation du 18 décembre 2026.
export const TOOLS = [
  { key: 'ciseaux', name: 'Ciseaux de jardin', force: 1, money: 1, price: 0 },
  { key: 'faucille', name: 'Faucille', force: 4, money: 1.25, price: 1200 },
  { key: 'serpe', name: 'Serpe', force: 12, money: 1.5, price: 50000 },
  { key: 'faux', name: 'Faux', force: 30, money: 2, price: 400000 },
  { key: 'tondeuse', name: 'Tondeuse à main', force: 65, money: 2.5, price: 1.5e6 },
  { key: 'moteur', name: 'Tondeuse à moteur', force: 165, money: 3, price: 10e6 },
  { key: 'debroussailleuse', name: 'Débroussailleuse', force: 320, money: 4, price: 70e6 },
  { key: 'tracteur', name: 'Tracteur-tondeuse', force: 675, money: 5, price: 150e6 },
];

export const BAGS = [
  { key: 'poche', name: 'Poche', cap: 10, price: 0 },
  { key: 'sacoche', name: 'Sacoche', cap: 25, price: 500 },
  { key: 'panier', name: 'Panier', cap: 50, price: 2000 },
  { key: 'toile', name: 'Sac de toile', cap: 100, price: 90000 },
  { key: 'hotte', name: 'Hotte', cap: 200, price: 1.2e6 },
  { key: 'jute', name: 'Grand sac de jute', cap: 400, price: 9e6 },
  { key: 'tonneau', name: 'Tonneau à bretelles', cap: 800, price: 60e6 },
  { key: 'silo', name: 'Silo à dos', cap: 1600, price: 150e6 },
];

export const EGGS = [
  { name: "Œuf d'herbe", price: 70, base: 0.05, colors: ['#8fdc6a', '#4f9e34'] },
  { name: 'Œuf de blé', price: 1500, base: 0.10, colors: ['#f2d36a', '#c98f26'] },
  { name: 'Œuf de trèfle', price: 20000, base: 0.15, colors: ['#6fd47a', '#ffffff'] },
  { name: 'Œuf de lavande', price: 120000, base: 0.25, colors: ['#b79be6', '#6f4fb0'] },
  { name: 'Œuf des herbes hautes', price: 1.5e6, base: 0.40, colors: ['#c7dc6a', '#6f8f2a'] },
  { name: 'Œuf de tournesol', price: 20e6, base: 0.60, colors: ['#ffd23a', '#7a4a1c'] },
];

// Les esprits de la Prairie, refaits le 18 décembre 2026 : des formes dans les styles du monde 1,
// Normal (champs 1 et 2), Nature (champs 3 et 4) et Fleuri (champs 5 et 6). La liste vient de oeufs.js.
// r = rareté (0 commun … 5 secret, un géant).
const PRAIRIE = WORLD_EGGS.find(w => w.n === 1);
export const SPIRITS = PRAIRIE.eggs.flatMap((e, egg) => e.spirits.map(([form, r]) =>
  ({ id: `${form}_${e.style}`, egg, r, form, style: e.style, name: spiritName(form, e.style, r) })));
export const SPIRIT_BY_ID = Object.fromEntries(SPIRITS.map(s => [s.id, s]));
export const spiritsOfEgg = (e) => SPIRITS.filter(s => s.egg === e);

export function spiritBonus(def, shiny) {
  return EGGS[def.egg].base * RARITIES[def.r].mult * (shiny ? SHINY_MULT : 1);
}

// Chances de chaque esprit d'un œuf : celle d'une rareté absente revient aux communs
export function eggOdds(e) {
  const list = spiritsOfEgg(e), p = eggChances(list.map(d => [d.form, d.r]));
  return list.map((def, i) => ({ def, p: p[i] }));
}

// Boutique à gemmes
export const GEM_SHOP = [
  { key: 'slots', name: 'Place équipée', desc: (l) => `${3 + l} places → ${4 + l}`, prices: [50, 100, 200, 400, 800, 1600, 3200, 6400, 12800] },
  { key: 'reserve', name: 'Places de réserve', desc: (l) => `${50 + 25 * l} places → ${75 + 25 * l}`, prices: Array.from({ length: 18 }, (_, i) => Math.round(20 * Math.pow(1.3, i))) },
  { key: 'multi', name: 'Œufs ouverts à la fois', desc: (l) => `${[1, 3, 5, 8][l]} → ${[1, 3, 5, 8][l + 1]}`, prices: [75, 400, 2000] },
  { key: 'auto', name: 'Ouverture automatique', desc: () => 'Ouvre les œufs en boucle', prices: [500] },
  { key: 'speed', name: 'Vitesse de marche', desc: (l) => `+${10 * l} % → +${10 * (l + 1)} %`, prices: [30, 60, 100, 160, 250, 400, 600, 900, 1300, 2000] },
];
export const MULTI_COUNTS = [1, 3, 5, 8];

// Quêtes : chaque palier rapporte 10 gemmes, puis 20, 40, 80…
export const QUESTS = [
  { key: 'eggs', name: 'Ouvrir des œufs', tiers: [20, 100, 1000, 10000, 100000] },
  { key: 'cut', name: 'Couper des cultures', tiers: [100, 10000, 1e6, 1e8] },
  { key: 'flowers', name: 'Récolter des fleurs rares', tiers: [2, 20, 200, 2000, 20000] },
  { key: 'money', name: "Gagner de l'argent (au total)", tiers: [1e3, 1e6, 1e9, 1e12, 1e15, 1e18] },
  { key: 'rings', name: 'Débloquer des champs', tiers: [3, 6, 12, 24, 48] },
  { key: 'shinies', name: 'Obtenir des esprits brillants', tiers: [1, 10, 100, 1000] },
  { key: 'secrets', name: 'Trouver des esprits secrets', tiers: [1, 5, 10, 25] },
];
export const questReward = (tier) => 10 * Math.pow(2, tier);

export const DAILY = [5, 10, 15, 20, 25, 30, 50];

// Format des nombres à la française
export function fmt(n) {
  n = Math.floor(n);
  if (n < 1e6) return n.toLocaleString('fr-FR');
  const units = [[1e18, 'Qi'], [1e15, 'Q'], [1e12, 'B'], [1e9, 'Md'], [1e6, 'M']];
  for (const [v, u] of units) {
    if (n >= v) {
      const x = n / v;
      const s = x >= 100 ? Math.floor(x).toString() : (Math.floor(x * 10) / 10).toString().replace('.', ',');
      return `${s} ${u}`;
    }
  }
  return n.toString();
}
export const fmtMult = (x) => '×' + (Math.round(x * 100) / 100).toString().replace('.', ',');
export const fmtPct = (x) => '+' + Math.round(x * 100).toLocaleString('fr-FR') + ' %';
