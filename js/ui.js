// Interface : HUD, boutons, panneaux (boutiques, esprits, index, quêtes, téléportation, réglages), textes flottants.
import { WD, WORLDS, NEXT_NAMES, SHINY_MULT, soldIn, TOOLS, BAGS, RARITIES, GEM_SHOP, MULTI_COUNTS, QUESTS, DAILY, SPIRITS, SPIRIT_BY_ID, spiritBonus, eggOdds, questReward, fmt, fmtMult, fmtPct } from './data.js';
import { thumbnail } from './models.js';
import { toolModel, bagModel, buildFeltCoin } from './laine-objets.js';
import { buildSpirit } from './forms.js';
import * as THREE from 'three';

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const spiritThumb = (def, shiny) => thumbnail(`sp:${def.id}:${shiny ? 1 : 0}`, () => buildSpirit(def, shiny));
const toolThumb = (i) => thumbnail(`tool:${i}`, () => { const t = toolModel(i); const g = new THREE.Group(); g.add(t.obj); t.obj.position.set(0, 0, 0); if (!t.seated) g.rotation.y = 0.85; return g; }, true);
const bagThumb = (i) => thumbnail(`bag:${i}`, () => { const g = new THREE.Group(), b = bagModel(i, false); b.rotation.y = Math.PI + 0.5; g.add(b); return g; });
// la pièce de chaque monde : l'or a son dessin d'origine, les autres sont l'image de leur modèle 3D
const coinUrl = (w) => (w === 2 ? thumbnail('coin:2', () => { const g = new THREE.Group(), c = buildFeltCoin(); c.rotation.y = -0.25; g.add(c); return g; }) : null);
const coin = (w = WD.n) => (coinUrl(w) ? h('img', { class: 'coin-ico', src: coinUrl(w), alt: 'pièces' }) : '🪙');
const pctChance = (p) => { const v = p * 100; return (v >= 1 ? Math.round(v * 10) / 10 : v >= 0.1 ? Math.round(v * 100) / 100 : Math.round(v * 1000) / 1000).toString().replace('.', ',') + ' %'; };

export class UI {
  constructor(game) {
    this.g = game;
    const root = this.root = document.getElementById('ui');
    this.isTouch = matchMedia('(pointer: coarse)').matches;
    // HUD
    this.moneyVal = h('span', { class: 'val' }, '0');
    this.gemsVal = h('span', { class: 'val' }, '0');
    root.append(h('div', { class: 'hud-left' },
      h('div', { class: 'pill money' }, this.moneyIco = h('span', { class: 'ico' }, '🪙'), this.moneyVal),
      h('div', { class: 'pill gems' }, h('span', { class: 'ico' }, '💎'), this.gemsVal)));
    this.bagFill = h('div', { class: 'fill' }); this.bagTxt = h('div', { class: 'txt' });
    this.bag = h('div', { class: 'bag' }, this.bagFill, this.bagTxt); root.append(this.bag);
    const rb = (e, label, fn, cls = '') => h('button', { class: `rbtn pe ${cls}`, onclick: () => { game.sound.play('click'); fn(); } }, h('span', { class: 'e' }, e), label);
    this.btnSpirits = rb('✨', 'Esprits', () => this.openSpirits());
    root.append(h('div', { class: 'hud-right' },
      rb('⚙️', '', () => this.openSettings(), 'small'),
      rb('🧭', 'Téléport.', () => this.openTeleport()),
      this.btnSpirits,
      rb('📜', 'Quêtes', () => this.openQuests()),
      rb('📖', 'Index', () => this.openIndex())));
    // contexte et vente
    this.ctx = h('div', { class: 'ctx pe' }); root.append(this.ctx);
    this.sellBtn = h('button', { class: 'btn gold big sell pe', onclick: () => game.sell() }, 'Vendre'); root.append(this.sellBtn);
    // sac plein loin du moulin : un bouton à côté de la poche téléporte au moulin et vend
    this.sellFar = h('button', { class: 'btn gold sell-far pe', onclick: () => game.sellFromField() }); root.append(this.sellFar);
    // bannière du tutoriel
    this.bannerTxt = h('span');
    this.banner = h('div', { class: 'banner pe' }, this.bannerTxt, h('button', { class: 'btn grey skip', onclick: () => game.skipTutorial() }, 'Passer'));
    root.append(this.banner);
    this.toasts = h('div', { class: 'toasts' }); root.append(this.toasts);
    // mains d'aide
    this.handL = h('div', { class: 'hand left' }, '👆', h('span', { class: 'lbl' }, 'Glisse pour marcher'));
    this.handR = h('div', { class: 'hand right' }, '👆', h('span', { class: 'lbl' }, 'Appuie pour couper', h('br', {}), 'Glisse pour tourner'));
    root.append(this.handL, this.handR);
    // œufs
    this.eggLabels = h('div', { class: 'egg-labels' }); root.append(this.eggLabels);
    this.eggTap = h('div', { class: 'egg-tap' }); root.append(this.eggTap);
    this.stopAuto = h('button', { class: 'btn red stop-auto pe', onclick: () => game.stopAuto() }, 'Arrêter'); root.append(this.stopAuto);
    // panneaux
    this.veil = h('div', { class: 'veil', onclick: () => this.closePanel() }); root.append(this.veil);
    this.panelTitle = h('h2');
    this.panelBody = h('div', { class: 'body' });
    this.panel = h('div', { class: 'panel' }, h('div', { class: 'head' }, this.panelTitle, h('button', { class: 'close', onclick: () => this.closePanel() }, '✕')), this.panelBody);
    root.append(this.panel);
    this.flashEl = h('div', { class: 'flash' }); root.append(this.flashEl);
    this.voyageTxt = h('div', { class: 'v-name' });
    this.voyageEl = h('div', { class: 'voyage' }, h('div', { class: 'v-sub' }, 'En route vers'), this.voyageTxt); root.append(this.voyageEl);
    this.floaters = [];
    // écran titre
    this.title = h('div', { class: 'title-screen' }, h('h1', {}, 'Les Champs', h('br'), 'enchantés'), h('button', { class: 'btn gold big', onclick: () => game.play() }, 'Jouer'));
    root.append(this.title);
    const rot = h('div', { class: 'rotate' + (this.isTouch ? ' mobile' : '') }, h('div', { class: 'phone' }, '📱'), 'Tourne ton téléphone à l\'horizontale');
    document.body.append(rot);
    this.current = null;
  }

  // le voile pendant qu'on change de monde (nom vide : il disparaît)
  voyage(name) {
    if (name) this.voyageTxt.textContent = name;
    this.voyageEl.classList.toggle('show', !!name);
    return new Promise(r => setTimeout(r, name ? 450 : 0));
  }
  // la monnaie affichée partout est celle du monde où l'on est
  worldChanged() {
    this.moneyIco.replaceChildren(coin()); this.moneyIco.classList.toggle('img', !!coinUrl(WD.n));
    this.sellFar.replaceChildren(coin(), ' Vendre');
    this.refreshContext();
  }

  // ---------- HUD ----------
  refresh() {
    const s = this.g.state;
    this.moneyVal.textContent = fmt(s.money);
    this.gemsVal.textContent = fmt(s.gems);
    const cap = BAGS[s.bag].cap;
    this.bagFill.style.width = Math.min(100, (s.bagCount / cap) * 100) + '%';
    this.bagTxt.textContent = `${BAGS[s.bag].name} : ${fmt(s.bagCount)} / ${fmt(cap)}`;
    this.bag.classList.toggle('full', s.bagCount > 0 && cap - s.bagCount < WD.places);
    if (this.current && this.current.live) {
      const sig = this.liveSig();
      if (sig !== this.current.sig) { this.current.sig = sig; this.current.render(); }
    }
  }
  liveSig() { const s = this.g.state; return [s.world, s.money, s.gems, s.tool, s.bag, s.rings, s.spirits.length, s.equipped.length, JSON.stringify(s.up)].join('|'); }
  hideTitle() { this.title.classList.add('hidden'); }
  setBanner(text) { if (text) { this.bannerTxt.textContent = text; this.banner.classList.add('show'); } else this.banner.classList.remove('show'); }
  hands(l, r) { this.handL.classList.toggle('show', l); this.handR.classList.toggle('show', r); }
  pulseSpirits(on) { this.btnSpirits.classList.toggle('pulse', on); }
  showSell(on) { this.sellBtn.classList.toggle('show', on); }
  showSellFar(on) { this.sellFar.classList.toggle('show', on); }
  flash() { this.flashEl.classList.add('on'); setTimeout(() => this.flashEl.classList.remove('on'), 200); }
  toast(text) {
    const t = h('div', { class: 'toast' }, text); this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => t.remove(), 2600);
  }
  // texte flottant attaché à un point du monde
  floatAt(text, pos, color = '#ffe25a', life = 1.1, rise = 1.2) {
    const e = h('div', { class: 'floater' }, text); e.style.color = color; this.root.append(e);
    this.floaters.push({ e, pos: pos.clone(), t: 0, life, rise });
  }
  updateFloaters(dt, project) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i]; f.t += dt;
      if (f.t >= f.life) { f.e.remove(); this.floaters.splice(i, 1); continue; }
      const p = f.pos.clone(); p.y += (f.t / f.life) * f.rise;
      const s = project(p);
      if (!s) { f.e.style.display = 'none'; continue; }
      f.e.style.display = ''; f.e.style.left = s.x + 'px'; f.e.style.top = s.y + 'px';
      f.e.style.opacity = f.t > f.life * 0.7 ? String(1 - (f.t - f.life * 0.7) / (f.life * 0.3)) : '1';
    }
  }
  // gerbe de pièces vers le compteur
  coinBurst(sx, sy, n = 14) {
    const target = this.moneyVal.parentElement.getBoundingClientRect();
    const tx = target.left + 18, ty = target.top + 16;
    for (let i = 0; i < n; i++) {
      const c = h('div', { class: 'coin' }); if (coinUrl(WD.n)) { c.classList.add('img'); c.style.backgroundImage = `url(${coinUrl(WD.n)})`; } this.root.append(c);
      const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
      const bx = sx + Math.cos(a) * d, by = sy + Math.sin(a) * d - 40;
      const anim = c.animate([
        { transform: `translate(${sx - 13}px, ${sy - 13}px) scale(0.4)` },
        { transform: `translate(${bx - 13}px, ${by - 13}px) scale(1.1)`, offset: 0.35 },
        { transform: `translate(${tx - 13}px, ${ty - 13}px) scale(0.7)` },
      ], { duration: 750 + i * 35, easing: 'ease-in-out' });
      anim.onfinish = () => c.remove();
    }
  }

  // ---------- contexte ----------
  setContext(kind, data) {
    const s = this.g.state;
    const key = kind + ':' + JSON.stringify(data || {}) + '|' + s.money + '|' + s.up.multi + '|' + s.up.auto;
    if (key === this.ctxKey) return;
    this.ctxKey = key;
    const c = this.ctx; c.innerHTML = '';
    if (!kind) { c.classList.remove('show'); return; }
    if (kind === 'egg') {
      const n = data.n, e = WD.eggs[n];
      const multi = MULTI_COUNTS[s.up.multi];
      const row = h('div', { class: 'row' },
        h('button', { class: 'btn', disabled: s.money < e.price, onclick: () => this.g.openEgg(n, 1) }, `Ouvrir 1 · ${fmt(e.price)}`));
      if (multi > 1) row.append(h('button', { class: 'btn blue', disabled: s.money < e.price * multi, onclick: () => this.g.openEgg(n, multi) }, `Ouvrir ${multi} · ${fmt(e.price * multi)}`));
      if (s.up.auto) row.append(h('button', { class: 'btn gold', disabled: s.money < e.price, onclick: () => this.g.startAuto(n) }, 'Auto'));
      // ce que l'œuf peut donner : chaque esprit, sa rareté, sa chance en %, et en fraction à partir de 1/101
      const odds = eggOdds(n), list = h('div', { class: 'odds' });
      for (const { def, p } of odds) {
        const known = !!s.discovered[def.id];
        list.append(h('div', { class: 'odd' + (known ? '' : ' unknown') },
          h('img', { src: spiritThumb(def, false) }),
          h('div', { class: 'rr r' + def.r }, RARITIES[def.r].name),
          h('div', { class: 'p' }, pctChance(p)),
          p <= 1 / 101 ? h('div', { class: 'f' }, '1/' + fmt(Math.round(1 / p))) : null));
      }
      c.append(h('div', { class: 'title' }, `${e.name} · ${odds.length} esprits possibles`), list, row);
    } else if (kind === 'barrier') {
      const n = data.n, price = data.price;
      c.append(h('div', { class: 'title' }, `Champ ${n + 1} · ${WD.rings[n].crop}`),
        h('button', { class: 'btn gold', disabled: s.money < price, onclick: () => this.g.payBarrier(n) }, s.money < price ? `Il manque ${fmt(price - s.money)} pièces` : `Ouvrir pour ${fmt(price)} pièces`));
    } else if (kind === 'stall') {
      c.append(h('button', { class: 'btn blue', onclick: () => (data.which === 'tools' ? this.openShop() : this.openGemShop()) }, data.which === 'tools' ? 'Outils et sacs' : 'Boutique à gemmes'));
    } else if (kind === 'portal') {
      const { n, price, open } = data;
      if (!WORLDS[n]) c.append(h('div', { class: 'title' }, `Monde ${n} · ${NEXT_NAMES[n]} : bientôt !`));
      else if (open) c.append(h('div', { class: 'title' }, `Portail · ${WORLDS[n].name}`), h('button', { class: 'btn blue', onclick: () => this.g.travel(n) }, 'Traverser'));
      else c.append(h('div', { class: 'title' }, `Portail vers le monde ${n} · ${WORLDS[n].name}`),
        h('button', { class: 'btn gold', disabled: s.money < price, onclick: () => this.g.payPortal() }, s.money < price ? `Il manque ${fmt(price - s.money)} pièces` : `Ouvrir pour ${fmt(price)} pièces`));
    }
    c.classList.add('show');
  }
  refreshContext() { this.ctxKey = null; }

  // ---------- panneaux ----------
  openPanel(title, render, live = false) {
    this.panelTitle.textContent = title;
    this.current = { render: () => { const st = this.panelBody.scrollTop; this.panelBody.innerHTML = ''; render(this.panelBody); this.panelBody.scrollTop = st; }, live };
    this.current.render(); this.current.sig = this.liveSig();
    this.panelBody.scrollTop = 0;
    this.panel.classList.add('show'); this.veil.classList.add('show');
    this.g.controls.reset(); this.g.controls.enabled = false;
  }
  closePanel() {
    if (!this.current) return;
    this.panel.classList.remove('show'); this.veil.classList.remove('show');
    this.current = null; this.g.controls.enabled = !this.g.opener.active;
    if (this.onClose) { const f = this.onClose; this.onClose = null; f(); }
  }
  rerender() { if (this.current) this.current.render(); }
  get panelOpen() { return !!this.current; }

  confirm(message, yes, yesLabel = 'Oui', back = null) {
    this.openPanel('Confirmation', (b) => {
      b.append(h('p', { class: 'center' }, message), h('div', { style: 'display:flex;gap:10px;justify-content:center' },
        h('button', { class: 'btn red', onclick: () => { this.closePanel(); yes(); } }, yesLabel),
        h('button', { class: 'btn grey', onclick: () => { this.closePanel(); if (back) back(); } }, 'Annuler')));
    });
  }

  openShop(tab = 'tools') {
    this.shopTab = tab;
    this.openPanel('Outils et sacs', (b) => {
      const s = this.g.state;
      b.append(h('div', { class: 'tabs' },
        h('button', { class: 'btn ' + (this.shopTab === 'tools' ? 'on' : ''), onclick: () => { this.shopTab = 'tools'; this.rerender(); } }, 'Outils'),
        h('button', { class: 'btn ' + (this.shopTab === 'bags' ? 'on' : ''), onclick: () => { this.shopTab = 'bags'; this.rerender(); } }, 'Sacs')));
      const all = this.shopTab === 'tools' ? TOOLS : BAGS;
      const owned = this.shopTab === 'tools' ? s.tool : s.bag, toBuy = this.g.nextToBuy(all, owned);
      // ce que vend ce monde, avec en tête l'objet équipé s'il vient d'un autre monde
      const list = soldIn(all, WD.n); if (!list.some(x => x.i === owned)) list.unshift({ it: all[owned], i: owned });
      list.forEach(({ it, i }) => {
        const isOwned = i <= owned, next = i === toBuy;
        const sub = this.shopTab === 'tools' ? `Force ${fmtMult(it.force)} · Argent ${fmtMult(it.money)}` : `${fmt(it.cap)} places${WD.places > 1 ? ` · ${fmt(Math.max(1, Math.floor(it.cap / WD.places)))} plantes d'ici` : ''}`;
        let right;
        if (i === owned) right = h('div', { class: 'price' }, '✔ Équipé');
        else if (isOwned) right = h('div', { class: 'price' }, 'Acheté');
        else right = h('div', { class: 'right' }, h('div', { class: 'price' }, fmt(it.price) + ' ', coin()),
          h('button', { class: 'btn', disabled: !next || s.money < it.price, onclick: () => (this.shopTab === 'tools' ? this.g.buyTool(i) : this.g.buyBag(i)) }, next ? 'Acheter' : '🔒'));
        b.append(h('div', { class: 'item' + (isOwned ? ' owned' : '') + (!isOwned && !next ? ' locked' : '') },
          h('img', { class: 'thumb', src: this.shopTab === 'tools' ? toolThumb(i) : bagThumb(i) }),
          h('div', { class: 'info' }, h('div', { class: 'name' }, it.name), h('div', { class: 'sub' }, i === 0 ? sub + ' · offert' : sub)), right));
      });
    }, true);
  }

  openGemShop() {
    this.openPanel('Boutique à gemmes', (b) => {
      const s = this.g.state;
      b.append(h('p', { class: 'tiny' }, 'Les gemmes se gagnent avec les quêtes et la récompense quotidienne.'));
      for (const it of GEM_SHOP) {
        const lvl = s.up[it.key], max = it.prices.length, done = lvl >= max, price = it.prices[lvl];
        b.append(h('div', { class: 'item' + (done ? ' owned' : '') },
          h('div', { class: 'thumb', style: 'display:grid;place-items:center;font-size:28px' }, { slots: '✨', reserve: '🎒', multi: '🥚', auto: '🔁', speed: '👟' }[it.key]),
          h('div', { class: 'info' }, h('div', { class: 'name' }, it.name), h('div', { class: 'sub' }, done ? 'Au maximum' : it.desc(lvl)), h('div', { class: 'tiny' }, `Niveau ${lvl} / ${max}`)),
          done ? h('div', { class: 'price' }, '✔') : h('div', { class: 'right' }, h('div', { class: 'price' }, `${fmt(price)} 💎`),
            h('button', { class: 'btn blue', disabled: s.gems < price, onclick: () => this.g.buyGem(it.key) }, 'Acheter'))));
      }
    }, true);
  }

  openTeleport() {
    this.tpWorld = WD.n;
    this.openPanel('Téléportation', (b) => {
      const s = this.g.state, w = this.tpWorld, go = (n) => { this.closePanel(); this.g.travel(w, n); };
      this.worldTabs(b, () => this.tpWorld, (n) => { this.tpWorld = n; });
      const list = h('div', { style: 'display:flex;flex-direction:column;gap:8px' });
      list.append(h('button', { class: 'btn gold', onclick: () => go(-1) }, '🏠 Moulin'));
      for (let n = 0; n < 6; n++) {
        const open = n < s.worlds[w].rings;
        list.append(h('button', { class: 'btn ' + (open ? '' : 'grey'), disabled: !open, onclick: () => go(n) }, `${open ? '' : '🔒 '}Champ ${n + 1} · ${WORLDS[w].rings[n].crop}`));
      }
      b.append(list);
      if (w !== WD.n && s.bagCount > 0) b.append(h('p', { class: 'tiny center' }, 'Ton sac sera vendu avant le départ.'));
    });
  }

  // un onglet par monde ouvert (rien tant qu'il n'y en a qu'un)
  worldTabs(b, get, set) {
    const open = Object.keys(this.g.state.worlds).map(Number).filter(n => WORLDS[n]);
    if (open.length < 2) return;
    b.append(h('div', { class: 'tabs' }, open.map(n => h('button', { class: 'btn ' + (get() === n ? 'on' : ''), onclick: () => { set(n); this.rerender(); this.panelBody.scrollTop = 0; } }, WORLDS[n].name))));
  }

  openQuests() {
    this.openPanel('Quêtes', (b) => {
      const s = this.g.state;
      for (const q of QUESTS) {
        const tier = s.questTier[q.key], done = tier >= q.tiers.length;
        const target = done ? q.tiers[q.tiers.length - 1] : q.tiers[tier];
        const v = s.stats[q.key];
        b.append(h('div', { class: 'item' + (done ? ' owned' : '') },
          h('div', { class: 'info' }, h('div', { class: 'name' }, `${q.name} : ${fmt(target)}`),
            h('div', { class: 'bar' }, h('div', { style: `width:${Math.min(100, (v / target) * 100)}%` })),
            h('div', { class: 'sub' }, `${fmt(Math.min(v, target))} / ${fmt(target)} · palier ${Math.min(tier + 1, q.tiers.length)} sur ${q.tiers.length}`)),
          h('div', { class: 'price' }, done ? '✔ Terminé' : `+${fmt(questReward(tier))} 💎`)));
      }
    }, true);
  }

  // ---------- esprits ----------
  openSpirits() {
    this.selected = null;
    this.openPanel('Esprits', (b) => this.renderSpirits(b), false);
  }
  renderSpirits(b) {
    const g = this.g, s = g.state;
    const slots = 3 + s.up.slots, cap = 50 + 25 * s.up.reserve;
    const groups = new Map();
    for (const sp of s.spirits) {
      const k = sp.id + (sp.shiny ? '*' : '');
      if (!groups.has(k)) groups.set(k, { id: sp.id, shiny: sp.shiny, list: [], eq: 0 });
      const gr = groups.get(k); gr.list.push(sp); if (s.equipped.includes(sp.uid)) gr.eq++;
    }
    const arr = [...groups.values()].map(gr => ({ ...gr, def: SPIRIT_BY_ID[gr.id], bonus: spiritBonus(SPIRIT_BY_ID[gr.id], gr.shiny) }));
    arr.sort((a, b2) => (b2.eq > 0) - (a.eq > 0) || b2.bonus - a.bonus);
    b.append(h('div', { class: 'spirit-top' },
      h('div', {}, h('div', { class: 'name' }, `Équipés : ${s.equipped.length} / ${slots} · Bonus ${fmtPct(g.spiritBonusTotal())}`),
        h('div', { class: 'tiny' }, `Réserve : ${s.spirits.length} / ${cap} · le bonus s'applique à l'argent et à la force`)),
      h('button', { class: 'btn gold', onclick: () => { g.equipBest(); this.rerender(); } }, 'Meilleurs')));
    // fiche de l'esprit choisi
    const sel = this.selected && arr.find(x => x.id === this.selected.id && x.shiny === this.selected.shiny);
    if (sel) {
      const normal = sel.shiny ? 0 : sel.list.length;
      const canFuse = !sel.shiny && normal >= 6;
      const free = sel.list.length - sel.eq;
      b.append(h('div', { class: 'detail' },
        h('img', { src: spiritThumb(sel.def, sel.shiny) }),
        h('div', { class: 'info' }, h('div', { class: 'name' }, sel.def.name + (sel.shiny ? ' brillant' : '')),
          h('div', { class: 'r' + sel.def.r, style: 'font-weight:800' }, RARITIES[sel.def.r].name),
          h('div', { class: 'sub' }, `Bonus : ${fmtPct(sel.bonus)} d'argent et de force`),
          h('div', { class: 'sub' }, `Tu en as ${sel.list.length}, dont ${sel.eq} équipé${sel.eq > 1 ? 's' : ''}.${sel.shiny ? '' : ' 6 identiques font 1 brillant (×' + SHINY_MULT + ').'}`)),
        h('div', { class: 'actions' },
          h('button', { class: 'btn', disabled: free <= 0 || s.equipped.length >= slots, onclick: () => { g.equip(sel.list.find(x => !s.equipped.includes(x.uid)).uid); this.rerender(); } }, 'Équiper'),
          h('button', { class: 'btn grey', disabled: sel.eq <= 0, onclick: () => { g.unequip(sel.list.find(x => s.equipped.includes(x.uid)).uid); this.rerender(); } }, 'Retirer'),
          h('button', { class: 'btn gold', disabled: !canFuse, onclick: () => { g.fuse(sel.id); this.selected = { id: sel.id, shiny: true }; this.rerender(); } }, 'Fusionner 6'),
          h('button', { class: 'btn red', onclick: () => {
            const target = sel.list.find(x => !s.equipped.includes(x.uid)) || sel.list[0];
            const back = () => { this.openSpirits(); this.selected = { id: sel.id, shiny: sel.shiny }; this.rerender(); };
            const doIt = () => { g.release(target.uid); back(); };
            if (sel.def.r >= 3 || sel.shiny) this.confirm(`Relâcher ${sel.def.name}${sel.shiny ? ' brillant' : ''} ? Ça ne rapporte rien.`, doIt, 'Relâcher', back);
            else doIt();
          } }, 'Relâcher'))));
    }
    const grid = h('div', { class: 'grid', style: 'margin-top:10px' });
    if (!arr.length) grid.append(h('div', { class: 'card empty' }, 'Aucun esprit. Ouvre un œuf !'));
    for (const x of arr) {
      const card = h('div', { class: 'card' + (x.eq ? ' eq' : '') + (sel && sel === x ? ' sel' : ''), onclick: () => { this.selected = { id: x.id, shiny: x.shiny }; this.rerender(); } },
        h('img', { src: spiritThumb(x.def, x.shiny), loading: 'lazy' }),
        x.shiny ? h('span', { class: 'shiny' }, '🌟') : null,
        x.list.length > 1 ? h('span', { class: 'count' }, '×' + x.list.length) : null,
        h('div', { class: 'nm r' + x.def.r }, x.def.name));
      grid.append(card);
    }
    b.append(grid);
  }

  openIndex() {
    this.idxWorld = WD.n;
    this.openPanel('Index des esprits', (b) => {
      const s = this.g.state, w = this.idxWorld, mine = SPIRITS.filter(x => x.world === w);
      const found = mine.filter(x => s.discovered[x.id]).length;
      this.worldTabs(b, () => this.idxWorld, (n) => { this.idxWorld = n; });
      b.append(h('div', { class: 'name' }, `${WORLDS[w].name} · trouvés : ${found} / ${mine.length}`),
        h('p', { class: 'tiny' }, 'Coche « Relâcher » pour qu\'un esprit déjà trouvé soit relâché dès sa sortie de l\'œuf.'));
      WORLDS[w].eggs.forEach((e, n) => {
        b.append(h('div', { class: 'egg-title' }, `${e.name} · champ ${n + 1}`));
        const grid = h('div', { class: 'grid' });
        for (const { def, p } of eggOdds(n, w)) {
          const known = !!s.discovered[def.id];
          const chk = known ? h('label', { class: 'chk', onclick: (ev) => ev.stopPropagation() },
            h('input', { type: 'checkbox', checked: s.autoRelease[def.id] ? 'checked' : null, onchange: (ev) => this.g.setAutoRelease(def.id, ev.target.checked) }), 'Relâcher') : null;
          grid.append(h('div', { class: 'card' + (known ? '' : ' unknown') },
            h('img', { src: spiritThumb(def, false), loading: 'lazy' }),
            h('div', { class: 'nm' }, known ? def.name : '???'),
            h('div', { class: 'r' + def.r, style: 'font-size:10px' }, `${RARITIES[def.r].name} · ${pctChance(p)}`), chk));
        }
        b.append(grid);
      });
    });
  }

  // ---------- réglages ----------
  openSettings() {
    this.resetStep = 0;
    this.openPanel('Réglages', (b) => {
      const s = this.g.state;
      const slider = (label, key) => h('div', { class: 'setting' }, label,
        h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.settings[key], oninput: (ev) => { s.settings[key] = +ev.target.value; this.g.sound.setVolumes(s.settings.amb, s.settings.sfx); this.g.save(); } }));
      b.append(slider('Ambiance', 'amb'), slider('Sons du jeu', 'sfx'));
      b.append(h('div', { class: 'egg-title' }, 'Sauvegarde'),
        h('p', { class: 'tiny' }, s.lastCopy ? `Dernière copie : ${new Date(s.lastCopy).toLocaleDateString('fr-FR')}` : 'Tu n\'as encore jamais copié ta sauvegarde.'));
      const area = h('textarea', { class: 'code', placeholder: 'Colle ici un code de sauvegarde (CE1:…)' });
      b.append(h('div', { class: 'row', style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px' },
        h('button', { class: 'btn blue', onclick: () => this.g.copySave(area) }, 'Copier ma sauvegarde'),
        h('button', { class: 'btn', onclick: () => {
          const code = area.value.trim(); if (!code) { this.toast('Colle d\'abord un code dans la zone.'); return; }
          this.confirm('Remplacer ta partie actuelle par cette sauvegarde ?', () => this.g.pasteSave(code), 'Remplacer', () => this.openSettings());
        } }, 'Coller une sauvegarde')), area);
      b.append(h('div', { class: 'egg-title' }, 'Recommencer'),
        h('button', { class: 'btn red', onclick: (ev) => {
          if (this.resetStep === 0) { this.resetStep = 1; ev.target.textContent = 'Sûr ? Toute la partie sera effacée'; }
          else if (this.resetStep === 1) { this.resetStep = 2; ev.target.textContent = 'Vraiment sûr ? Touche encore pour effacer'; }
          else this.g.resetGame();
        } }, 'Recommencer à zéro'));
    });
  }

  // ---------- récompense quotidienne ----------
  openDaily(day, onClaim) {
    this.openPanel('Récompense quotidienne', (b) => {
      b.append(h('p', { class: 'center' }, `Jour ${day} sur 7. Reviens chaque jour pour gagner plus de gemmes !`));
      const row = h('div', { class: 'daily' });
      DAILY.forEach((g, i) => row.append(h('div', { class: 'd' + (i + 1 < day ? ' done' : '') + (i + 1 === day ? ' today' : '') }, `Jour ${i + 1}`, h('div', { class: 'g' }, `${g} 💎`))));
      b.append(row, h('div', { class: 'center' }, h('button', { class: 'btn gold big', onclick: () => { this.onClose = null; this.closePanel(); onClaim(); } }, `Récupérer ${DAILY[day - 1]} 💎`)));
    });
    this.onClose = onClaim;
  }

  // ---------- étiquettes de l'ouverture des œufs ----------
  showEggLabels(items) {
    this.eggLabels.innerHTML = '';
    for (const it of items) {
      const e = h('div', { class: 'egg-label' + (it.small ? ' small' : '') },
        h('div', { class: 'n' }, it.def.name + (it.shiny ? ' brillant' : '')),
        h('div', { class: 'r r' + it.def.r }, RARITIES[it.def.r].name),
        it.released ? h('div', { class: 'rel' }, 'Relâché') : it.isNew ? h('div', { class: 'new' }, 'Nouveau !') : null);
      e.style.left = it.sx + 'px'; e.style.top = it.sy + 'px';
      this.eggLabels.append(e);
    }
  }
  clearEggLabels() { this.eggLabels.innerHTML = ''; }
}
