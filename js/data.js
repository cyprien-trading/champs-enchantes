// Toutes les données du monde 1 (la Prairie), d'après conception.md.

export const RARITIES = [
  { name: 'Commun', chance: 0.70, mult: 1 },
  { name: 'Peu commun', chance: 0.20, mult: 1.5 },
  { name: 'Rare', chance: 0.07, mult: 2.5 },
  { name: 'Épique', chance: 0.025, mult: 4 },
  { name: 'Légendaire', chance: 0.0049, mult: 8 },
  { name: 'Secret', chance: 0.0001, mult: 25 },
];
export const SHINY_MULT = 3;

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

// Champs et cultures
export const RINGS = [
  { crop: 'Herbe', cropKey: 'herbe', value: 1, hp: 1, ground: '#7cc456', flowers: ['paquerette', 'pissenlit', 'boutondor'], egg: 'Œuf d\'herbe' },
  { crop: 'Blé', cropKey: 'ble', value: 5, hp: 5, ground: '#b8b45a', flowers: ['boutondor', 'coquelicot', 'bleuet'], egg: 'Œuf de blé' },
  { crop: 'Trèfle', cropKey: 'trefle', value: 25, hp: 25, ground: '#5fae4a', flowers: ['bleuet', 'trefle4', 'myosotis'], egg: 'Œuf de trèfle' },
  { crop: 'Lavande', cropKey: 'lavande', value: 125, hp: 125, ground: '#7f9f5c', flowers: ['myosotis', 'lavandeblanche', 'violette'], egg: 'Œuf de lavande' },
  { crop: 'Herbes hautes', cropKey: 'hautes', value: 625, hp: 625, ground: '#94b04c', flowers: ['violette', 'orchidee', 'pivoine'], egg: 'Œuf des herbes hautes' },
  { crop: 'Tournesols', cropKey: 'tournesol', value: 3125, hp: 3125, ground: '#8aa043', flowers: ['pivoine', 'tournesolgeant', 'rosedespres'], egg: 'Œuf de tournesol' },
];
export const BARRIER_PRICES = [0, 1000, 75000, 1e6, 11e6, 250e6];   // champ 2 : 6 000 divisé par 6

// Tous les prix des outils et des sacs ont été divisés par 10 le 16 décembre 2026.
export const TOOLS = [
  { key: 'ciseaux', name: 'Ciseaux de jardin', force: 1, money: 1, price: 0 },
  { key: 'faucille', name: 'Faucille', force: 3, money: 1.25, price: 400 },
  { key: 'serpe', name: 'Serpe', force: 8, money: 1.5, price: 4500 },
  { key: 'faux', name: 'Faux', force: 20, money: 2, price: 40000 },
  { key: 'tondeuse', name: 'Tondeuse à main', force: 50, money: 2.5, price: 80000 },
  { key: 'moteur', name: 'Tondeuse à moteur', force: 130, money: 3, price: 650000 },
  { key: 'debroussailleuse', name: 'Débroussailleuse', force: 320, money: 4, price: 6e6 },
  { key: 'tracteur', name: 'Tracteur-tondeuse', force: 800, money: 5, price: 15e6 },
];

export const BAGS = [
  { key: 'poche', name: 'Poche', cap: 10, price: 0 },
  { key: 'sacoche', name: 'Sacoche', cap: 25, price: 150 },
  { key: 'panier', name: 'Panier', cap: 50, price: 3000 },
  { key: 'toile', name: 'Sac de toile', cap: 100, price: 5500 },
  { key: 'hotte', name: 'Hotte', cap: 200, price: 60000 },
  { key: 'jute', name: 'Grand sac de jute', cap: 400, price: 500000 },
  { key: 'tonneau', name: 'Tonneau à bretelles', cap: 800, price: 900000 },
  { key: 'silo', name: 'Silo à dos', cap: 1600, price: 8.5e6 },
];

export const EGGS = [
  { name: "Œuf d'herbe", price: 30, base: 0.10, colors: ['#8fdc6a', '#4f9e34'] },
  { name: 'Œuf de blé', price: 1000, base: 0.20, colors: ['#f2d36a', '#c98f26'] },
  { name: 'Œuf de trèfle', price: 11000, base: 0.40, colors: ['#6fd47a', '#ffffff'] },
  { name: 'Œuf de lavande', price: 150000, base: 0.80, colors: ['#b79be6', '#6f4fb0'] },
  { name: 'Œuf des herbes hautes', price: 1.7e6, base: 1.60, colors: ['#c7dc6a', '#6f8f2a'] },
  { name: 'Œuf de tournesol', price: 27e6, base: 3.20, colors: ['#ffd23a', '#7a4a1c'] },
];

// Les 46 esprits de la Prairie. r = rareté (0 commun … 5 secret).
// shape : round, drop, cloud, swirl, seed. parts : détails qui font deviner l'animal ou la plante.
const S = (id, egg, r, name, shape, color, color2, parts) => ({ id, egg, r, name, shape, color, color2, parts });
export const SPIRITS = [
  S('follet_herbes', 0, 0, 'Follet des herbes', 'round', '#a9d488', '#5fae3e', ['grassHair']),
  S('esprit_motte', 0, 0, 'Esprit de la motte', 'round', '#8d6c4a', '#5fae3e', ['grassBack']),
  S('lutin_pelouses', 0, 1, 'Lutin des pelouses', 'drop', '#96b48c', '#6ea860', ['earsPointy']),
  S('esprit_rosee', 0, 1, 'Esprit de la rosée', 'drop', '#8fcbbd', '#d8fbff', ['dew']),
  S('lievre_herbes', 0, 2, 'Lièvre des herbes', 'round', '#acd98e', '#78b85a', ['earsLong']),
  S('fee_herbes_folles', 0, 3, 'Fée des herbes folles', 'round', '#3fe85a', '#c8ffb0', ['wingsClear', 'grassHair']),
  S('licorne_pres', 0, 4, 'Licorne des prés', 'round', '#f6fff7', '#14d06a', ['horn', 'mane']),

  S('esprit_paille', 1, 0, 'Esprit de la paille', 'round', '#d8c27e', '#e8d48a', ['straws']),
  S('mulot_bles', 1, 0, 'Mulot des blés', 'round', '#c7a46e', '#e7b9a5', ['earsRound', 'tailThin']),
  S('lutin_moissons', 1, 1, 'Lutin des moissons', 'drop', '#d4c4a2', '#e2c46a', ['hatStraw']),
  S('follet_ble', 1, 1, 'Follet du blé', 'round', '#e6d9a4', '#d9b04a', ['wheatTop']),
  S('epouvantail', 1, 2, "Esprit de l'épouvantail", 'round', '#b79b6c', '#c9a64a', ['hatHoled', 'patches']),
  S('faisan_bles', 1, 3, 'Faisan des blés', 'round', '#f0a829', '#c4561a', ['tailFan', 'beak']),
  S('gardien_moissons', 1, 4, 'Gardien des moissons', 'round', '#ffd43a', '#ffb000', ['maneWheat', 'grainLights']),
  S('geant_bles', 1, 5, 'Géant des blés', 'round', '#ffcf2e', '#ffaa00', ['crownWheat', 'grainLights']),

  S('follet_trefle', 2, 0, 'Follet du trèfle', 'round', '#a3d68e', '#4caf50', ['cloverTop']),
  S('escargot_trefle', 2, 0, 'Escargot du trèfle', 'round', '#8fae6c', '#5f9a3c', ['shellLeaf', 'antennae']),
  S('lutin_porte_bonheur', 2, 1, 'Lutin porte-bonheur', 'drop', '#7fbf6c', '#2e9a3e', ['hatLeaf']),
  S('abeille_trefle', 2, 1, 'Abeille du trèfle', 'round', '#c9a252', '#ffffff', ['wingsPetal', 'stripes']),
  S('lapin_trefle', 2, 2, 'Lapin du trèfle', 'round', '#c8e4b4', '#3faa4a', ['earsLong', 'cloverForehead']),
  S('fee_quatre_feuilles', 2, 3, 'Fée à quatre feuilles', 'round', '#22dd7a', '#7dffb0', ['wingsClover4']),
  S('gardien_chance', 2, 4, 'Gardien de la chance', 'round', '#0fcf63', '#ffd23a', ['cloverHalo']),
  S('colosse_trefle', 2, 5, 'Colosse du trèfle', 'round', '#28b04c', '#ffd23a', ['clovers', 'goldClover']),

  S('esprit_parfum', 3, 0, 'Esprit du parfum', 'cloud', '#cdbce6', '#e9ddff', []),
  S('papillon_lavande', 3, 0, 'Papillon de lavande', 'round', '#aaa0b4', '#b9a4e0', ['wingsButterfly', 'antennae']),
  S('lutin_lavandins', 3, 1, 'Lutin des lavandins', 'drop', '#9481ab', '#b08a52', ['basket']),
  S('follet_lavande', 3, 1, 'Follet de la lavande', 'round', '#c9b6de', '#8e62d0', ['lavenderSprig']),
  S('herisson_lavande', 3, 2, 'Hérisson de lavande', 'round', '#a993c2', '#8a5fd6', ['spikes']),
  S('paon_lavande', 3, 3, 'Paon de lavande', 'round', '#8a4ff0', '#19d6c6', ['tailFanLavender', 'crest']),
  S('cygne_mauves', 3, 4, 'Cygne des champs mauves', 'round', '#b464ff', '#e2c4ff', ['wingsFlower', 'beak']),

  S('esprit_brise', 4, 0, 'Esprit de la brise', 'swirl', '#cfe6bb', '#ffffff', ['windSwirl']),
  S('grillon', 4, 0, 'Grillon des herbes hautes', 'round', '#8c9c4e', '#5c6c2e', ['antennaeLong']),
  S('follet_herbes_hautes', 4, 1, 'Follet des herbes hautes', 'round', '#bdd174', '#8fae3a', ['longStrands']),
  S('renardeau', 4, 1, 'Renardeau des herbes hautes', 'round', '#c97d4e', '#fff2e0', ['earsPointy', 'tailBushy']),
  S('faon', 4, 2, 'Faon des herbes hautes', 'round', '#d9c59c', '#7fb85a', ['earsSmall', 'spots']),
  S('fee_orchidee', 4, 3, "Fée de l'orchidée sauvage", 'round', '#ff5cb4', '#ffd0ec', ['wingsPetal']),
  S('cerf_prairie', 4, 4, 'Cerf de la prairie', 'round', '#16d673', '#ff8fd0', ['antlers']),
  S('geant_herbes_hautes', 4, 5, 'Géant des herbes hautes', 'round', '#93c444', '#ffd23a', ['tallGrass', 'goldenEyes']),

  S('esprit_graine', 5, 0, 'Esprit de la graine', 'seed', '#7d5c3c', '#e8dcc0', ['stripes']),
  S('follet_tournesol', 5, 0, 'Follet du tournesol', 'round', '#d6b046', '#ffc21a', ['flowerTop']),
  S('ecureuil', 5, 1, 'Écureuil des tournesols', 'round', '#ba8c5c', '#d8a874', ['cheeks', 'tailBushy', 'earsSmall']),
  S('lutin_tournesols', 5, 1, 'Lutin des tournesols', 'drop', '#c99c44', '#ffc21a', ['hatPetal']),
  S('oisillon', 5, 2, 'Oisillon des tournesols', 'round', '#f1e2a2', '#f2a33a', ['wingsBird', 'beak']),
  S('colibri', 5, 3, 'Colibri du tournesol', 'round', '#ffb21f', '#ff5a1f', ['wingsBirdFast', 'beakLong']),
  S('gardien_soleil', 5, 5, 'Gardien du soleil', 'round', '#ffb300', '#ffe14a', ['raysPetal']),
  S('geant_tournesols', 5, 4, 'Géant des tournesols', 'round', '#f6c437', '#6b3d17', ['sunFace']),
];
export const SPIRIT_BY_ID = Object.fromEntries(SPIRITS.map(s => [s.id, s]));
export const spiritsOfEgg = (e) => SPIRITS.filter(s => s.egg === e);

export function spiritBonus(def, shiny) {
  return EGGS[def.egg].base * RARITIES[def.r].mult * (shiny ? SHINY_MULT : 1);
}

// Chances de chaque esprit d'un œuf
export function eggOdds(e) {
  const list = spiritsOfEgg(e);
  const hasSecret = list.some(s => s.r === 5);
  const out = [];
  for (const s of list) {
    const same = list.filter(o => o.r === s.r).length;
    let ch = RARITIES[s.r].chance;
    if (!hasSecret && s.r === 0) ch += RARITIES[5].chance;
    out.push({ def: s, p: ch / same });
  }
  return out;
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
