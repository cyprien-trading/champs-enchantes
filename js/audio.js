// Sons fabriqués par le code (aucun fichier, rien de repris d'un autre jeu). Pas de musique.
export class Sound {
  constructor() { this.ctx = null; this.engine = null; this.engineTool = -1; }

  init(settings) {
    if (this.ctx) { this.ctx.resume(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* ancien Safari */ }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.connect(ctx.destination);
    this.amb = ctx.createGain(); this.amb.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.setVolumes(settings.amb, settings.sfx);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    this.startAmbience();
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });
  }
  setVolumes(amb, sfx) { if (!this.ctx) return; this.amb.gain.value = amb * 0.9; this.sfx.gain.value = sfx * 0.9; }
  get t() { return this.ctx.currentTime; }

  noise(dur, { type = 'bandpass', f = 2000, f2 = null, q = 1, gain = 0.3, attack = 0.005, at = 0, dest = null } = {}) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf;
    s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    const t0 = this.t + at;
    fl.frequency.setValueAtTime(f, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl).connect(g).connect(dest || this.sfx);
    s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  tone(freq, dur, { type = 'sine', gain = 0.2, f2 = null, attack = 0.005, at = 0, dest = null } = {}) {
    const c = this.ctx, o = c.createOscillator(); o.type = type;
    const t0 = this.t + at;
    o.frequency.setValueAtTime(freq, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(dest || this.sfx); o.start(t0); o.stop(t0 + dur + 0.05);
  }

  play(name, arg) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const N = (d, o) => this.noise(d, o), T = (f, d, o) => this.tone(f, d, o);
    switch (name) {
      case 'cut':
        switch (arg) {
          case 0: N(0.04, { type: 'highpass', f: 3500, gain: 0.25 }); N(0.04, { type: 'highpass', f: 4000, gain: 0.2, at: 0.07 }); break;
          case 1: N(0.13, { f: 1500, f2: 4500, q: 2, gain: 0.22 }); break;
          case 2: N(0.17, { f: 900, f2: 2800, q: 2, gain: 0.25 }); break;
          case 3: N(0.28, { f: 600, f2: 3200, q: 1.5, gain: 0.28, attack: 0.04 }); break;
          case 8: N(0.16, { type: 'highpass', f: 2600, f2: 5200, gain: 0.2, attack: 0.03 }); T(2900, 0.1, { gain: 0.03, at: 0.1 }); N(0.05, { f: 1200, gain: 0.12, at: 0.12 }); break;   // forces : deux grandes lames
          case 10: for (let i = 0; i < 3; i++) N(0.07, { f: 1700 + i * 350, q: 1.2, gain: 0.14, attack: 0.02, at: i * 0.05 }); break;   // peigne : un grattement doux
          case 4: for (let i = 0; i < 4; i++) N(0.025, { type: 'highpass', f: 2500, gain: 0.15, at: i * 0.045 }); break;
          default: N(0.05, { type: 'highpass', f: 3000, gain: 0.08 });
        }
        break;
      case 'hard': if (arg === 2) { N(0.09, { type: 'lowpass', f: 480, gain: 0.2 }); T(210, 0.1, { f2: 130, gain: 0.12 }); break; }   // la laine amortit le coup
        T(130, 0.1, { f2: 60, gain: 0.3 }); N(0.06, { type: 'lowpass', f: 600, gain: 0.15 }); break;
      case 'flower': T(1760, 0.25, { gain: 0.12 }); T(2637, 0.3, { gain: 0.1, at: 0.06 }); break;
      case 'bagFull': N(0.18, { type: 'lowpass', f: 500, gain: 0.35, attack: 0.01 }); T(196, 0.4, { type: 'triangle', gain: 0.25, at: 0.05 }); break;
      case 'sell': for (let i = 0; i < 12; i++) T(1800 + Math.random() * 1600, 0.18, { type: 'triangle', gain: 0.09, at: i * 0.05 }); break;
      case 'buy': T(2093, 0.7, { gain: 0.18 }); T(4186, 0.5, { gain: 0.06 }); break;
      case 'barrier': N(1.3, { type: 'lowpass', f: 400, f2: 120, gain: 0.35, attack: 0.05 }); T(200, 1.2, { f2: 70, type: 'triangle', gain: 0.2 }); for (let i = 0; i < 8; i++) T(2500 + Math.random() * 2000, 0.2, { gain: 0.06, at: 0.3 + i * 0.12 }); break;
      case 'crack': N(0.07, { f: 2200, q: 3, gain: 0.35 }); N(0.05, { f: 3000, q: 3, gain: 0.25, at: 0.08 }); break;
      case 'egg': {
        const r = arg;
        if (r <= 2) T([660, 784, 988][r], 0.3, { type: 'triangle', gain: 0.2 });
        else if (r === 3) [784, 988, 1175, 1568].forEach((f, i) => T(f, 0.9, { type: 'triangle', gain: 0.1, at: i * 0.04 }));
        else if (r === 4) { [523, 659, 784, 1046].forEach((f, i) => T(f, 0.25, { type: 'square', gain: 0.07, at: i * 0.12 })); [523, 659, 784, 1046].forEach(f => T(f, 1.1, { type: 'triangle', gain: 0.08, at: 0.5 })); }
        else { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => T(f, 0.3, { type: 'square', gain: 0.07, at: i * 0.11 })); [523, 659, 784, 1046, 1568].forEach(f => T(f, 1.8, { type: 'triangle', gain: 0.08, at: 0.7 })); }
        break;
      }
      case 'rumble': T(48, arg, { type: 'sawtooth', gain: 0.18, attack: arg * 0.8 }); N(arg, { type: 'lowpass', f: 200, gain: 0.3, attack: arg * 0.9 }); break;
      case 'whoosh': N(0.45, { f: 300, f2: 3000, q: 1, gain: 0.35, attack: 0.15 }); break;
      case 'quest': [784, 988, 1175, 1568].forEach((f, i) => T(f, 0.35, { type: 'triangle', gain: 0.14, at: i * 0.1 })); break;
      case 'portal': N(1.1, { f: 250, f2: 2600, q: 1, gain: 0.3, attack: 0.4 }); [523, 659, 784, 988, 1175, 1568].forEach((f, i) => T(f, 1.1, { type: 'triangle', gain: 0.09, at: i * 0.11 })); break;
      case 'click': T(1300, 0.04, { gain: 0.12 }); break;
      case 'error': T(220, 0.18, { type: 'square', gain: 0.08 }); T(180, 0.22, { type: 'square', gain: 0.08, at: 0.12 }); break;
      case 'daily': [659, 784, 1046, 1318].forEach((f, i) => T(f, 0.4, { type: 'triangle', gain: 0.13, at: i * 0.09 })); break;
    }
  }

  // Moteur continu pour les outils à moteur (tondeuse à moteur, débroussailleuse, tracteur)
  setEngine(tool, active) {
    if (!this.ctx) return;
    const wants = [5, 6, 7, 9, 11].includes(tool) ? tool : -1;
    if (wants !== this.engineTool) {
      if (this.engine) { const e = this.engine; e.g.gain.setTargetAtTime(0.0001, this.t, 0.05); setTimeout(() => e.oscs.forEach(o => o.stop()), 300); this.engine = null; }
      this.engineTool = wants;
      if (wants >= 0) {
        const c = this.ctx, g = c.createGain(); g.gain.value = 0.0001;
        const lp = c.createBiquadFilter(); lp.type = wants === 6 || wants === 9 ? 'bandpass' : 'lowpass'; lp.frequency.value = wants === 6 ? 1400 : wants === 9 ? 900 : wants === 11 ? 420 : 500; lp.Q.value = 1.5;
        const base = { 5: 72, 6: 210, 7: 46, 9: 118, 11: 58 }[wants];
        const oscs = [base, base * 2.01].map(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
        const lfo = c.createOscillator(); lfo.frequency.value = 11; const lg = c.createGain(); lg.gain.value = base * 0.04; lfo.connect(lg); oscs.forEach(o => lg.connect(o.frequency)); lfo.start(); oscs.push(lfo);
        lp.connect(g).connect(this.sfx);
        this.engine = { g, oscs, base };
      }
    }
    if (this.engine) this.engine.g.gain.setTargetAtTime(active ? 0.11 : 0.04, this.t, 0.15);
  }

  startAmbience() {
    const c = this.ctx;
    // vent
    const ws = c.createBufferSource(); ws.buffer = this.noiseBuf; ws.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 420;
    this.windG = c.createGain(); this.windG.gain.value = 0.06;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.13; const lg = c.createGain(); lg.gain.value = 0.035; lfo.connect(lg).connect(this.windG.gain); lfo.start();
    ws.connect(wf).connect(this.windG).connect(this.amb); ws.start();
    // abeilles
    const bee = c.createOscillator(); bee.type = 'sawtooth'; bee.frequency.value = 215;
    const bf = c.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 700;
    this.beeG = c.createGain(); this.beeG.gain.value = 0;
    const trem = c.createOscillator(); trem.frequency.value = 7; const tg = c.createGain(); tg.gain.value = 18; trem.connect(tg).connect(bee.frequency); trem.start();
    bee.connect(bf).connect(this.beeG).connect(this.amb); bee.start();
    // cigales
    const cs = c.createBufferSource(); cs.buffer = this.noiseBuf; cs.loop = true;
    const cf = c.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 5200; cf.Q.value = 6;
    const gate = c.createGain(); gate.gain.value = 0;
    const sq = c.createOscillator(); sq.type = 'square'; sq.frequency.value = 38; const sg = c.createGain(); sg.gain.value = 0.5; sq.connect(sg).connect(gate.gain); sq.start();
    this.cicG = c.createGain(); this.cicG.gain.value = 0;
    cs.connect(cf).connect(gate).connect(this.cicG).connect(this.amb); cs.start();
    this.nextBird = 1; this.nextCricket = 0.5; this.nextCreak = 2;
  }
  // Ambiance selon l'anneau où l'on se trouve (-1 : place du moulin) et selon le monde
  ambience(dt, ring, millDist, world = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.t;
    if (world === 2) {   // Collines de laine : un vent doux, et de temps en temps quelques notes de boîte à musique
      this.windG.gain.setTargetAtTime(0.05, t, 0.8); this.beeG.gain.setTargetAtTime(0, t, 0.8); this.cicG.gain.setTargetAtTime(0, t, 0.8);
      this.nextBird -= dt;
      if (this.nextBird <= 0) {
        this.nextBird = 3.5 + Math.random() * 5;
        const S = [1047, 1175, 1319, 1568, 1760, 2093], n = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) { const f = S[Math.floor(Math.random() * 6)]; this.tone(f, 0.9, { gain: 0.03, at: i * 0.24, dest: this.amb }); this.tone(f * 3, 0.3, { gain: 0.006, at: i * 0.24, dest: this.amb }); }
      }
      return;
    }
    this.windG.gain.setTargetAtTime(ring === 4 ? 0.16 : 0.06, t, 0.8);
    this.beeG.gain.setTargetAtTime(ring === 2 || ring === 3 ? 0.035 : 0, t, 0.8);
    this.cicG.gain.setTargetAtTime(ring === 5 ? 0.05 : 0, t, 0.8);
    this.nextBird -= dt;
    if (this.nextBird <= 0) {
      this.nextBird = 2 + Math.random() * 5;
      const base = 2400 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) this.tone(base, 0.09, { f2: base * (1.2 + Math.random() * 0.3), gain: 0.035, at: i * 0.13, dest: this.amb });
    }
    this.nextCricket -= dt;
    if (this.nextCricket <= 0) {
      this.nextCricket = 0.8 + Math.random() * 1.5;
      for (let i = 0; i < 3; i++) this.tone(4300, 0.04, { gain: 0.012, at: i * 0.06, dest: this.amb });
    }
    this.nextCreak -= dt;
    if (this.nextCreak <= 0) {
      this.nextCreak = 2.8 + Math.random() * 2;
      if (millDist < 30) {
        const v = 0.05 * (1 - millDist / 30);
        this.tone(310, 0.5, { type: 'sawtooth', f2: 240, gain: v, attack: 0.15, dest: this.amb });
      }
    }
  }
}
