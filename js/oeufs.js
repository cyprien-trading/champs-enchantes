// Les œufs des 8 mondes : chaque œuf a un style, et ses esprits sont des formes dans ce style.
// spirits : [forme, rareté] (0 commun, 1 peu commun, 2 rare, 3 épique, 4 légendaire, 5 secret, un géant).
// Mondes 2 à 8 validés le 18 décembre 2026 ; Prairie ajoutée ensuite avec les mêmes règles, à valider sur apercu-oeufs.html.

// noms : « forme + style », et « géant » pour un secret
export const FORM_NAMES = {
  dragon: ['Dragon', 'm'], renard: ['Renard', 'm'], ourson: ['Ourson', 'm'], chat: ['Chat', 'm'], chiot: ['Chiot', 'm'], lapin: ['Lapin', 'm'],
  griffon: ['Griffon', 'm'], phenix: ['Phénix', 'm'], licorne: ['Licorne', 'f'], golem: ['Golem', 'm'], fantome: ['Fantôme', 'm'],
  djinn: ['Djinn', 'm'], oeil: ['Œil ailé', 'm'], meduse: ['Méduse', 'f'], champignon: ['Champignon', 'm'], mandragore: ['Mandragore', 'f'],
  etoile: ['Étoile filante', 'f'],
};
export const STYLE_WORDS = {
  normal: [''], nature: ['des bois'], fleuri: ['fleuri', 'fleurie'],
  peluche: ['en peluche'], tricot: ['tricoté', 'tricotée'], arcenciel: ['arc-en-ciel'],
  feu: ['de feu'], magma: ['de magma'], demon: ['démoniaque'],
  neige: ['des neiges'], glace: ['de glace'], cristal: ['de cristal'],
  runique: ['runique'], ombre: ["d'ombre"], luminescent: ['luminescent', 'luminescente'],
  nuage: ['des nuages'], eau: ["d'eau"], vent: ['du vent'],
  miel: ['de miel'], dore: ['doré', 'dorée'], divin: ['divin', 'divine'],
  celeste: ['céleste'], galaxie: ['galactique'], aurore: ["de l'aurore"],
};
export function spiritName(form, style, r) {
  const [name, g] = FORM_NAMES[form], w = STYLE_WORDS[style];
  return [name, g === 'f' && w[1] ? w[1] : w[0], r === 5 ? (g === 'f' ? 'géante' : 'géant') : ''].filter(Boolean).join(' ');
}
// chances : chaque rareté garde sa chance, partagée entre ses esprits ; celle d'une rareté absente revient aux communs
export const RARITY_CHANCES = [0.70, 0.20, 0.07, 0.025, 0.0049, 0.0001];
export function eggChances(spirits) {
  const n = [0, 0, 0, 0, 0, 0];
  for (const [, r] of spirits) n[r]++;
  const extra = RARITY_CHANCES.reduce((a, c, r) => a + (n[r] ? 0 : c), 0);
  return spirits.map(([, r]) => (RARITY_CHANCES[r] + (r === 0 ? extra : 0)) / n[r]);
}

export const WORLD_EGGS = [
  { n: 1, name: "La Prairie", eggs: [
    { field: 1, name: "Œuf d'herbe", style: 'normal', spirits: [['griffon', 0], ['oeil', 0], ['chiot', 1], ['meduse', 1], ['dragon', 2], ['lapin', 3], ['phenix', 4]] },
    { field: 2, name: "Œuf de blé", style: 'normal', spirits: [['chat', 0], ['ourson', 0], ['etoile', 1], ['mandragore', 2], ['champignon', 3], ['renard', 4], ['golem', 5]] },
    { field: 3, name: "Œuf de trèfle", style: 'nature', spirits: [['champignon', 0], ['lapin', 1], ['ourson', 1], ['meduse', 2], ['licorne', 3], ['fantome', 4]] },
    { field: 4, name: "Œuf de lavande", style: 'nature', spirits: [['chat', 0], ['griffon', 0], ['renard', 1], ['mandragore', 3], ['golem', 4], ['djinn', 4], ['etoile', 5]] },
    { field: 5, name: "Œuf des herbes hautes", style: 'fleuri', spirits: [['lapin', 0], ['renard', 0], ['oeil', 1], ['golem', 1], ['griffon', 2], ['chat', 3], ['dragon', 4], ['meduse', 5]] },
    { field: 6, name: "Œuf de tournesol", style: 'fleuri', spirits: [['etoile', 0], ['champignon', 1], ['fantome', 2], ['chiot', 3], ['licorne', 3], ['mandragore', 4], ['ourson', 5]] },
  ] },
  { n: 2, name: "Les Collines de laine", eggs: [
    { field: 1, name: "Œuf de pompons", style: 'peluche', spirits: [['lapin', 0], ['mandragore', 0], ['meduse', 1], ['etoile', 1], ['oeil', 2], ['phenix', 3], ['dragon', 4]] },
    { field: 2, name: "Œuf de feutrine", style: 'peluche', spirits: [['chat', 0], ['chiot', 1], ['renard', 1], ['golem', 2], ['licorne', 3], ['ourson', 4], ['fantome', 5]] },
    { field: 3, name: "Œuf de pelotes", style: 'tricot', spirits: [['chiot', 0], ['griffon', 0], ['oeil', 1], ['renard', 2], ['dragon', 3], ['djinn', 4]] },
    { field: 4, name: "Œuf de mèches", style: 'tricot', spirits: [['lapin', 0], ['mandragore', 0], ['ourson', 1], ['fantome', 3], ['chat', 4], ['phenix', 4], ['champignon', 5]] },
    { field: 5, name: "Œuf de barbe à papa", style: 'arcenciel', spirits: [['champignon', 0], ['griffon', 0], ['renard', 1], ['golem', 1], ['meduse', 2], ['djinn', 3], ['fantome', 4], ['dragon', 5]] },
    { field: 6, name: "Œuf de rubans", style: 'arcenciel', spirits: [['chat', 0], ['oeil', 1], ['phenix', 2], ['ourson', 3], ['etoile', 3], ['licorne', 4], ['chiot', 5]] },
  ] },
  { n: 3, name: "Les Terres de braise", eggs: [
    { field: 1, name: "Œuf de cendres", style: 'feu', spirits: [['champignon', 0], ['lapin', 1], ['meduse', 1], ['etoile', 2], ['djinn', 3], ['dragon', 4]] },
    { field: 2, name: "Œuf de fleurs de feu", style: 'feu', spirits: [['chiot', 0], ['golem', 0], ['chat', 1], ['griffon', 1], ['ourson', 2], ['renard', 3], ['phenix', 4], ['licorne', 5]] },
    { field: 3, name: "Œuf de flammes", style: 'magma', spirits: [['lapin', 0], ['meduse', 0], ['champignon', 1], ['mandragore', 1], ['oeil', 3], ['licorne', 4]] },
    { field: 4, name: "Œuf de lave", style: 'magma', spirits: [['chiot', 0], ['renard', 0], ['ourson', 1], ['fantome', 2], ['dragon', 3], ['golem', 4], ['etoile', 5]] },
    { field: 5, name: "Œuf de feux follets", style: 'demon', spirits: [['ourson', 0], ['oeil', 0], ['etoile', 1], ['golem', 3], ['djinn', 4], ['fantome', 4], ['mandragore', 5]] },
    { field: 6, name: "Œuf de ronces", style: 'demon', spirits: [['chat', 0], ['griffon', 0], ['champignon', 1], ['renard', 1], ['licorne', 2], ['phenix', 3], ['dragon', 4], ['meduse', 5]] },
  ] },
  { n: 4, name: "Le Grand Givre", eggs: [
    { field: 1, name: "Œuf de poudreuse", style: 'neige', spirits: [['mandragore', 0], ['etoile', 0], ['golem', 1], ['dragon', 2], ['meduse', 3], ['djinn', 4]] },
    { field: 2, name: "Œuf de boules de neige", style: 'neige', spirits: [['champignon', 0], ['griffon', 0], ['oeil', 1], ['fantome', 3], ['lapin', 4], ['licorne', 4], ['phenix', 5]] },
    { field: 3, name: "Œuf de glaçons", style: 'glace', spirits: [['lapin', 0], ['mandragore', 0], ['golem', 1], ['etoile', 1], ['djinn', 2], ['licorne', 3], ['phenix', 4]] },
    { field: 4, name: "Œuf de givre", style: 'glace', spirits: [['chat', 0], ['ourson', 1], ['meduse', 1], ['champignon', 2], ['dragon', 3], ['renard', 4], ['griffon', 5]] },
    { field: 5, name: "Œuf de cristaux", style: 'cristal', spirits: [['mandragore', 0], ['oeil', 1], ['chiot', 2], ['phenix', 3], ['djinn', 3], ['fantome', 4], ['chat', 5]] },
    { field: 6, name: "Œuf de prismes", style: 'cristal', spirits: [['champignon', 0], ['meduse', 1], ['lapin', 2], ['griffon', 2], ['golem', 3], ['licorne', 4], ['ourson', 5]] },
  ] },
  { n: 5, name: "Les Marais lumineux", eggs: [
    { field: 1, name: "Œuf de runes", style: 'runique', spirits: [['champignon', 0], ['griffon', 0], ['lapin', 1], ['etoile', 1], ['chat', 2], ['licorne', 3], ['mandragore', 4]] },
    { field: 2, name: "Œuf de racines", style: 'runique', spirits: [['meduse', 0], ['ourson', 1], ['golem', 2], ['renard', 3], ['fantome', 3], ['chiot', 4], ['oeil', 5]] },
    { field: 3, name: "Œuf d'ombre", style: 'ombre', spirits: [['chiot', 0], ['griffon', 1], ['golem', 1], ['ourson', 2], ['dragon', 3], ['phenix', 4]] },
    { field: 4, name: "Œuf de vase", style: 'ombre', spirits: [['lapin', 0], ['champignon', 0], ['chat', 1], ['renard', 1], ['mandragore', 2], ['oeil', 3], ['fantome', 4], ['djinn', 5]] },
    { field: 5, name: "Œuf de champignons", style: 'luminescent', spirits: [['chat', 0], ['renard', 0], ['chiot', 1], ['mandragore', 1], ['djinn', 3], ['champignon', 4], ['lapin', 5]] },
    { field: 6, name: "Œuf de lanternes", style: 'luminescent', spirits: [['griffon', 0], ['oeil', 0], ['etoile', 1], ['ourson', 3], ['meduse', 4], ['dragon', 4], ['golem', 5]] },
  ] },
  { n: 6, name: "La Mer de nuages", eggs: [
    { field: 1, name: "Œuf de brume", style: 'nuage', spirits: [['chiot', 0], ['etoile', 0], ['oeil', 1], ['meduse', 3], ['phenix', 4], ['djinn', 4]] },
    { field: 2, name: "Œuf de nuages", style: 'nuage', spirits: [['lapin', 0], ['mandragore', 0], ['ourson', 1], ['golem', 1], ['licorne', 2], ['fantome', 3], ['griffon', 4], ['renard', 5]] },
    { field: 3, name: "Œuf de bulles", style: 'eau', spirits: [['chiot', 0], ['chat', 0], ['renard', 1], ['meduse', 2], ['phenix', 3], ['djinn', 4]] },
    { field: 4, name: "Œuf de fontaines", style: 'eau', spirits: [['golem', 0], ['ourson', 1], ['oeil', 2], ['etoile', 2], ['licorne', 3], ['dragon', 4], ['fantome', 5]] },
    { field: 5, name: "Œuf de moulinets", style: 'vent', spirits: [['ourson', 0], ['chat', 1], ['meduse', 1], ['renard', 2], ['etoile', 3], ['fantome', 4], ['licorne', 5]] },
    { field: 6, name: "Œuf de tornades", style: 'vent', spirits: [['chiot', 0], ['griffon', 0], ['champignon', 1], ['golem', 1], ['dragon', 2], ['phenix', 3], ['djinn', 4], ['mandragore', 5]] },
  ] },
  { n: 7, name: "Les Champs dorés", eggs: [
    { field: 1, name: "Œuf de miel", style: 'miel', spirits: [['champignon', 0], ['griffon', 1], ['etoile', 1], ['meduse', 2], ['fantome', 3], ['phenix', 4]] },
    { field: 2, name: "Œuf d'alvéoles", style: 'miel', spirits: [['lapin', 0], ['chat', 0], ['mandragore', 1], ['oeil', 2], ['djinn', 3], ['ourson', 4], ['chiot', 5]] },
    { field: 3, name: "Œuf de pièces d'or", style: 'dore', spirits: [['chiot', 0], ['chat', 0], ['lapin', 1], ['renard', 1], ['fantome', 2], ['oeil', 3], ['licorne', 4]] },
    { field: 4, name: "Œuf de pépites", style: 'dore', spirits: [['mandragore', 0], ['champignon', 1], ['ourson', 2], ['meduse', 3], ['dragon', 3], ['etoile', 4], ['djinn', 5]] },
    { field: 5, name: "Œuf de plumes", style: 'divin', spirits: [['champignon', 0], ['mandragore', 0], ['oeil', 1], ['djinn', 3], ['dragon', 4], ['licorne', 4], ['griffon', 5]] },
    { field: 6, name: "Œuf de soleil", style: 'divin', spirits: [['lapin', 0], ['etoile', 0], ['chiot', 1], ['meduse', 1], ['fantome', 3], ['phenix', 4], ['renard', 5]] },
  ] },
  { n: 8, name: "Le Jardin des étoiles", eggs: [
    { field: 1, name: "Œuf de poussière d'étoiles", style: 'celeste', spirits: [['griffon', 0], ['meduse', 1], ['phenix', 2], ['renard', 3], ['golem', 3], ['dragon', 4]] },
    { field: 2, name: "Œuf de lune", style: 'celeste', spirits: [['chiot', 0], ['champignon', 0], ['ourson', 1], ['etoile', 1], ['djinn', 2], ['licorne', 3], ['oeil', 4], ['chat', 5]] },
    { field: 3, name: "Œuf de nébuleuses", style: 'galaxie', spirits: [['lapin', 0], ['golem', 1], ['renard', 2], ['etoile', 2], ['dragon', 3], ['fantome', 4]] },
    { field: 4, name: "Œuf de planètes", style: 'galaxie', spirits: [['mandragore', 0], ['griffon', 1], ['oeil', 1], ['licorne', 2], ['ourson', 3], ['djinn', 4], ['phenix', 5]] },
    { field: 5, name: "Œuf d'aurore", style: 'aurore', spirits: [['griffon', 0], ['ourson', 0], ['renard', 1], ['oeil', 1], ['golem', 2], ['etoile', 3], ['dragon', 4], ['champignon', 5]] },
    { field: 6, name: "Œuf de constellations", style: 'aurore', spirits: [['chiot', 0], ['chat', 0], ['djinn', 1], ['phenix', 3], ['licorne', 4], ['fantome', 4], ['lapin', 5]] },
  ] },
];
