'use strict';
(() => {
  // =====================================================================
  //  BORILA BORILLA — constantes
  // =====================================================================
  const T = 16;            // taille d'une tuile en pixels logiques
  const ROWS = 15;         // hauteur d'un niveau en tuiles
  const VIEW_H = ROWS * T; // hauteur de la vue (240 px logiques)
  const STEP = 1000 / 60;  // pas de simulation fixe
  const SOLID = new Set(['#', 'B', '?', 'P', 'U', 'X']);

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  let viewW = 400;

  const SPR = window.BorilaSprites.build();

  // =====================================================================
  //  Personnages jouables
  // =====================================================================
  const CHARS = [
    { id: 'talata', name: 'Talata Yöndo', desc: 'Équilibré, toujours prêt', speed: 1, jump: 1 },
    { id: 'satan', name: 'Satan', desc: 'Le plus rapide du quartier', speed: 1.15, jump: 0.98 },
    { id: 'kepler', name: 'Kepler', desc: 'Saute jusqu\'aux étoiles', speed: 0.97, jump: 1.1 },
    { id: 'king', name: 'King Boob', desc: 'Commence avec 5 vies', speed: 0.95, jump: 0.97, lives: 5 },
    { id: 'dg', name: 'DG', desc: 'Commence chaque stage avec la mangue d\'or', speed: 0.97, jump: 0.97, startPower: true },
    { id: 'gnash', name: 'Gnash Baba', desc: 'Attire les pièces comme un aimant', speed: 1, jump: 1, magnet: true },
    { id: 'kitila', name: 'Kitila', desc: 'Petit, vif et agile', speed: 1.08, jump: 1.05 },
  ];

  // =====================================================================
  //  Stages : quartiers de la commune de Matoto (Conakry)
  // =====================================================================
  const STAGES = [
    'Secta Koui', 'Chicago', 'Baghdad', 'Bosquet', 'Pente Ma', 'Move Bas', 'Pobom',
    'Sangoyah', 'Dabompa', 'Dabondy', 'Kissosso', 'Gbessia', 'Tombolia', 'Yimbaya', 'Tanéné', 'Matoto Centre',
  ];
  const THEME_ORDER = ['matin', 'midi', 'soir', 'nuit'];

  // =====================================================================
  //  Utilitaires
  // =====================================================================
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } },
  };
  function off(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    draw(x, w, h);
    return c;
  }
  function tint(c, color) {
    if (!color) return c;
    const x = c.getContext('2d');
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-over';
    return c;
  }

  // =====================================================================
  //  Son (Web Audio, synthétisé — aucun fichier à charger)
  // =====================================================================
  const Sound = {
    ctx: null, master: null, muted: store.get('borila-muted', false),
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 1;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    setMuted(m) {
      this.muted = m; store.set('borila-muted', m);
      if (this.master) this.master.gain.value = m ? 0 : 1;
    },
    note(freq, when, dur, type = 'square', vol = 0.06, slideTo = 0) {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, when);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, when + dur);
      g.gain.setValueAtTime(vol, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(this.master);
      o.start(when); o.stop(when + dur + 0.02);
    },
    seq(notes, gap, type, vol, dur) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      notes.forEach((f, i) => f && this.note(f, t + i * gap, dur || gap * 1.2, type, vol));
    },
    noise(dur, vol = 0.08) {
      if (!this.ctx) return;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      g.gain.value = vol;
      s.buffer = buf; s.connect(g); g.connect(this.master); s.start();
    },
    now() { return this.ctx ? this.ctx.currentTime : 0; },
    jump() { this.note(330, this.now(), 0.15, 'square', 0.05, 660); },
    djump() { this.note(520, this.now(), 0.15, 'triangle', 0.08, 1040); },
    coin() { this.seq([988, 1319], 0.07, 'square', 0.04, 0.15); },
    stomp() { this.note(260, this.now(), 0.12, 'square', 0.07, 90); },
    bump() { this.note(140, this.now(), 0.08, 'triangle', 0.1, 90); },
    brick() { this.noise(0.18, 0.12); },
    sprout() { this.seq([392, 523, 659, 784], 0.05, 'triangle', 0.07); },
    power() { this.seq([523, 659, 784, 1047, 784, 1047, 1319], 0.06, 'square', 0.05); },
    hurt() { this.note(440, this.now(), 0.35, 'sawtooth', 0.05, 110); },
    die() { this.seq([659, 523, 440, 349, 262, 196], 0.11, 'square', 0.05); },
    checkpoint() { this.seq([784, 988, 1175], 0.08, 'triangle', 0.08); },
    oneup() { this.seq([659, 784, 1319, 1047, 1175, 1568], 0.07, 'square', 0.04); },
    clear() { this.seq([523, 659, 784, 1047, 0, 784, 1047], 0.12, 'square', 0.05, 0.2); },
  };

  // Petite musique originale en boucle (rythme dansant, gamme pentatonique)
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const Music = {
    timer: null, step: 0, next: 0, tempo: 0.14,
    melody: [72, 0, 74, 72, 0, 69, 67, 0, 69, 0, 72, 0, 74, 76, 74, 0,
             72, 0, 69, 67, 0, 64, 67, 0, 69, 72, 0, 69, 67, 0, 0, 0],
    bass: [48, 0, 48, 55, 0, 55, 53, 0, 50, 0, 50, 57, 0, 55, 52, 0],
    start() {
      if (!Sound.ctx || this.timer) return;
      this.next = Sound.ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 40);
    },
    stop() { clearInterval(this.timer); this.timer = null; },
    tick() {
      const c = Sound.ctx;
      while (this.next < c.currentTime + 0.25) {
        const m = this.melody[this.step % this.melody.length];
        const b = this.bass[this.step % this.bass.length];
        if (m) Sound.note(midi(m), this.next, this.tempo * 1.1, 'square', 0.022);
        if (b) Sound.note(midi(b), this.next, this.tempo * 1.8, 'triangle', 0.07);
        if (this.step % 2 === 0) Sound.note(this.step % 4 ? 2400 : 180, this.next, 0.04, this.step % 4 ? 'square' : 'sine', 0.012);
        this.next += this.tempo;
        this.step++;
      }
    },
  };

  // =====================================================================
  //  Thèmes : le quartier à différents moments de la journée
  // =====================================================================
  const THEMES = {
    matin: { label: 'matin', sky: ['#c9d2d8', '#efe5da'], haze: 'rgba(232,226,218,0.35)', far: '#a9a7a3', tint: null, sun: '#fff7e6' },
    midi: { label: 'midi', sky: ['#8ebfe0', '#ede0cf'], haze: 'rgba(235,228,215,0.18)', far: '#9fa7a8', tint: null, sun: '#ffffff' },
    soir: { label: 'soir', sky: ['#e6845a', '#f6cf9a'], haze: 'rgba(250,175,120,0.25)', far: '#b77a68', tint: 'rgba(255,120,50,0.16)', sun: '#ffe3a3' },
    nuit: { label: 'nuit', sky: ['#0d1230', '#2c3360'], haze: 'rgba(30,35,80,0.25)', far: '#1d2347', tint: 'rgba(10,14,48,0.6)', stars: true },
  };

  let tiles = null;
  let bg = null;

  function makeTiles(th) {
    const r = rng(42);
    const road = off(T, T, (x) => {
      x.fillStyle = '#b98f78'; x.fillRect(0, 0, T, T);
      for (let i = 0; i < 9; i++) {
        x.fillStyle = r() < 0.5 ? '#9e7660' : '#cfac95';
        x.fillRect((r() * 15) | 0, (r() * 15) | 0, r() < 0.3 ? 2 : 1, 1);
      }
    });
    const top = off(T, T, (x) => {
      x.drawImage(road, 0, 0);
      x.fillStyle = '#d6b8a2'; x.fillRect(0, 0, T, 3);
      x.fillStyle = '#e4cbb8'; x.fillRect(0, 0, T, 1);
      x.fillStyle = '#a98470';
      for (let i = 0; i < 4; i++) x.fillRect(i * 4 + ((r() * 3) | 0), 3, 2, 1);
    });
    const brick = off(T, T, (x) => { // parpaings
      x.fillStyle = '#76726b'; x.fillRect(0, 0, T, T);
      for (let row = 0; row < 2; row++) {
        const o = row % 2 ? 8 : 0;
        for (let bx = -16 + o; bx < T; bx += 16) {
          x.fillStyle = '#a9a59c'; x.fillRect(bx + 1, row * 8 + 1, 14, 6);
          x.fillStyle = '#c4c0b7'; x.fillRect(bx + 1, row * 8 + 1, 14, 1);
          x.fillStyle = '#8e8a82'; x.fillRect(bx + 4, row * 8 + 3, 3, 2); x.fillRect(bx + 10, row * 8 + 3, 3, 2);
        }
      }
    });
    const bonus = [0, 1, 2, 3].map((f) => off(T, T, (x) => {
      x.fillStyle = '#7a4d00'; x.fillRect(0, 0, T, T);
      x.fillStyle = '#f6bd38'; x.fillRect(1, 1, 14, 14);
      x.fillStyle = '#ffe08a'; x.fillRect(1, 1, 14, 1); x.fillRect(1, 1, 1, 14);
      x.fillStyle = '#c98a10'; x.fillRect(1, 14, 14, 1); x.fillRect(14, 1, 1, 14);
      x.fillStyle = '#7a4d00';
      [[2, 2], [13, 2], [2, 13], [13, 13]].forEach(([a, b]) => x.fillRect(a, b, 1, 1));
      // étoile aux couleurs de la Guinée qui scintille
      const cols = ['#ffffff', '#ce1126', '#fcd116', '#009460'];
      x.fillStyle = cols[f];
      x.fillRect(7, 3, 2, 10); x.fillRect(3, 7, 10, 2);
      x.fillRect(5, 5, 6, 6);
    }));
    const used = off(T, T, (x) => { // tôle rouillée
      x.fillStyle = '#5a3a28'; x.fillRect(0, 0, T, T);
      x.fillStyle = '#9b6a4a'; x.fillRect(1, 1, 14, 14);
      x.fillStyle = '#b8855f';
      for (let i = 2; i < 14; i += 3) x.fillRect(i, 1, 1, 14);
      x.fillStyle = '#5a3a28';
      [[3, 3], [12, 3], [3, 12], [12, 12]].forEach(([a, b]) => x.fillRect(a, b, 1, 1));
    });
    const stone = off(T, T, (x) => { // bloc de béton
      x.fillStyle = '#6f6a62'; x.fillRect(0, 0, T, T);
      x.fillStyle = '#c9c3b8'; x.fillRect(1, 1, 14, 14);
      x.fillStyle = '#e2ddd3'; x.fillRect(1, 1, 14, 2); x.fillRect(1, 1, 2, 14);
      x.fillStyle = '#9a948a'; x.fillRect(1, 13, 14, 2); x.fillRect(13, 1, 2, 14);
      x.fillStyle = '#ada79c'; x.fillRect(5, 6, 2, 1); x.fillRect(9, 9, 2, 1);
    });
    const spikes = off(T, T, (x) => { // fers à béton rouillés
      for (let s = 0; s < 4; s++) {
        const h = 6 + ((s * 5) % 3) * 1;
        x.fillStyle = '#7a3e1d'; x.fillRect(s * 4 + 1, 16 - h, 2, h);
        x.fillStyle = '#b5652e'; x.fillRect(s * 4 + 1, 16 - h, 1, h);
        x.fillStyle = '#d8d1c7'; x.fillRect(s * 4 + 1, 16 - h, 2, 1);
      }
      x.fillStyle = '#8f8a82'; x.fillRect(0, 14, 16, 2);
    });
    const coin = off(10, 12, (x) => {
      x.fillStyle = '#8a5a00'; x.beginPath(); x.ellipse(5, 6, 5, 6, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffd23f'; x.beginPath(); x.ellipse(5, 6, 4, 5, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff3b0'; x.fillRect(3, 3, 1, 5);
      x.fillStyle = '#e0a800'; x.fillRect(6, 4, 1, 4);
    });
    const t = th.tint && th.label === 'nuit' ? 'rgba(10,14,48,0.35)' : th.tint;
    [road, top, brick, used, stone, spikes].forEach((c) => tint(c, t));
    bonus.forEach((c) => tint(c, th.label === 'nuit' ? 'rgba(10,14,48,0.15)' : null));
    return { road, top, brick, bonus, used, stone, spikes, coin };
  }

  // --- Le décor du quartier (inspiré de la rue de Sangoyah) ---
  const WALLS = ['#e7a6ad', '#eab993', '#efe3c8', '#9b9893', '#a9c6d6', '#f0ede6', '#d98f7c', '#c7d3a3'];
  const CLOTHES = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#7b2cbf', '#ffffff', '#3a86ff', '#ff70a6', '#06d6a0', '#fb8500', '#222222'];

  function drawPerson(x, px, baseY, r, night) {
    const h = 11 + ((r() * 4) | 0);
    const cloth = CLOTHES[(r() * CLOTHES.length) | 0];
    const skin = night ? '#2b1a10' : (r() < 0.5 ? '#5a3520' : '#6b3f22');
    x.fillStyle = '#2a2420'; // jambes
    x.fillRect(px + 1, baseY - 4, 1, 4); x.fillRect(px + 3, baseY - 4, 1, 4);
    x.fillStyle = cloth; // vêtement / pagne
    x.fillRect(px, baseY - h + 3, 5, h - 5);
    if (r() < 0.5) { x.fillStyle = CLOTHES[(r() * CLOTHES.length) | 0]; x.fillRect(px, baseY - 6, 5, 3); }
    x.fillStyle = skin; // tête
    x.fillRect(px + 1, baseY - h, 3, 3);
    if (r() < 0.25) { // bassine sur la tête
      x.fillStyle = r() < 0.5 ? '#c0c0c0' : '#3a86ff';
      x.fillRect(px - 2, baseY - h - 2, 9, 2);
    } else if (r() < 0.3) { // foulard
      x.fillStyle = CLOTHES[(r() * CLOTHES.length) | 0];
      x.fillRect(px + 1, baseY - h - 1, 3, 2);
    }
  }

  function drawHouse(x, hx, w, hgt, r, night) {
    const base = 206;
    const wall = WALLS[(r() * WALLS.length) | 0];
    const top = base - hgt;
    const blocky = wall === '#9b9893';
    x.fillStyle = wall; x.fillRect(hx, top, w, hgt);
    if (blocky) { // parpaings non crépis
      x.fillStyle = 'rgba(0,0,0,0.12)';
      for (let yy = top + 4; yy < base; yy += 5) x.fillRect(hx, yy, w, 1);
      for (let yy = top; yy < base; yy += 5) for (let xx = hx + ((yy / 5) % 2 ? 4 : 0); xx < hx + w; xx += 9) x.fillRect(xx, yy, 1, 5);
    }
    // bas du mur sali par la poussière rouge
    x.fillStyle = 'rgba(150,90,60,0.35)'; x.fillRect(hx, base - 6, w, 6);
    // étage
    const twoStorey = hgt > 70;
    if (twoStorey) { x.fillStyle = 'rgba(0,0,0,0.1)'; x.fillRect(hx, top + hgt / 2 - 2, w, 3); }
    // fenêtres et portes
    const lit = () => (night && r() < 0.6 ? '#ffd27a' : '#2b2522');
    const floors = twoStorey ? [top + 8, top + hgt / 2 + 6] : [top + 8];
    floors.forEach((fy, fi) => {
      for (let wx = hx + 5; wx < hx + w - 10; wx += 16) {
        const isDoor = fi === floors.length - 1 && r() < 0.35;
        if (isDoor) {
          x.fillStyle = r() < 0.5 ? '#3d5a80' : '#6d4c41'; x.fillRect(wx, base - 18, 8, 18);
        } else {
          x.fillStyle = '#e8e2d6'; x.fillRect(wx - 1, fy - 1, 10, 9);
          x.fillStyle = lit(); x.fillRect(wx, fy, 8, 7);
          x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(wx + 4, fy, 1, 7);
        }
      }
    });
    // toit en tôle ondulée
    const rusty = r() < 0.5;
    x.fillStyle = rusty ? '#8a5a3c' : '#8d9295';
    x.beginPath(); x.moveTo(hx - 4, top + 2); x.lineTo(hx + w + 4, top + 2); x.lineTo(hx + w - 2, top - 6); x.lineTo(hx + 2, top - 6); x.fill();
    x.fillStyle = rusty ? '#a8714c' : '#b0b5b8';
    for (let rx = hx - 2; rx < hx + w + 2; rx += 3) x.fillRect(rx, top - 5, 1, 7);
    // enseigne de boutique / auvent
    if (r() < 0.45) {
      const sw = Math.min(w - 6, 26 + ((r() * 10) | 0));
      x.fillStyle = r() < 0.6 ? '#2f6fd1' : '#e63946';
      x.fillRect(hx + 3, base - 32, sw, 9);
      x.fillStyle = '#ffffff';
      for (let i = 0; i < sw - 8; i += 4) x.fillRect(hx + 7 + i, base - 29, 2, 3);
    }
    if (r() < 0.35) { // auvent rayé
      const aw = Math.min(w, 30);
      for (let i = 0; i < aw; i += 4) {
        x.fillStyle = (i / 4) % 2 ? '#ffffff' : (r() < 0.5 ? '#e63946' : '#2a9d8f');
        x.fillRect(hx + 2 + i, base - 22, 4, 5);
      }
    }
  }

  function makeBackground(th) {
    const night = th.label === 'nuit';
    const r = rng(7 + THEME_ORDER.indexOf(th.label) * 101);
    const W = 512;
    // Plan lointain : silhouettes brumeuses de la ville et des manguiers
    const far = off(W, VIEW_H, (x) => {
      x.fillStyle = th.far;
      let bx = 0;
      while (bx < W) {
        const w = 20 + ((r() * 40) | 0), h = 30 + ((r() * 50) | 0);
        x.fillRect(bx, 200 - h, w, h + 40);
        if (r() < 0.5) { x.beginPath(); x.arc(bx + w + 8, 196 - h * 0.6, 14 + r() * 8, 0, Math.PI * 2); x.fill(); }
        bx += w + ((r() * 14) | 0);
      }
      x.fillStyle = th.haze; x.fillRect(0, 0, W, VIEW_H);
    });
    // Plan intermédiaire : la rue avec maisons, poteaux, fils, parasols et passants
    const street = off(W, VIEW_H, (x) => {
      // manguiers derrière les maisons
      for (let i = 0; i < 5; i++) {
        const tx = (r() * W) | 0, ty = 120 + ((r() * 30) | 0), rad = 14 + r() * 10;
        x.fillStyle = '#5b4030'; x.fillRect(tx - 2, ty, 4, 206 - ty);
        x.fillStyle = '#2f6b2f';
        [[0, 0, 1], [-10, 6, 0.8], [10, 6, 0.8], [0, -8, 0.7]].forEach(([dx, dy, s]) => {
          x.beginPath(); x.arc(tx + dx, ty + dy, rad * s, 0, Math.PI * 2); x.fill();
        });
        x.fillStyle = '#3f8a3a'; x.beginPath(); x.arc(tx - 4, ty - 4, rad * 0.5, 0, Math.PI * 2); x.fill();
      }
      // maisons
      let hx = 6;
      while (hx < W - 40) {
        const w = 40 + ((r() * 50) | 0);
        const h = r() < 0.35 ? 80 + ((r() * 25) | 0) : 44 + ((r() * 22) | 0);
        if (hx + w > W - 6) break;
        drawHouse(x, hx, w, h, r, night);
        hx += w + 6 + ((r() * 12) | 0);
      }
      // drapeau de la Guinée
      const fx = 60 + ((r() * 380) | 0);
      x.fillStyle = '#d0d0d0'; x.fillRect(fx, 100, 1, 50);
      x.fillStyle = '#ce1126'; x.fillRect(fx + 1, 100, 5, 10);
      x.fillStyle = '#fcd116'; x.fillRect(fx + 6, 100, 5, 10);
      x.fillStyle = '#009460'; x.fillRect(fx + 11, 100, 5, 10);
      // trottoir de terre
      x.fillStyle = '#a8826c'; x.fillRect(0, 204, W, 4);
      // parasols et étals
      for (let i = 0; i < 3; i++) {
        const ux = 30 + ((r() * (W - 60)) | 0);
        x.fillStyle = '#6b6b6b'; x.fillRect(ux, 186, 1, 20);
        x.fillStyle = r() < 0.5 ? '#ffffff' : '#9ec9ff';
        x.beginPath(); x.moveTo(ux - 12, 190); x.quadraticCurveTo(ux, 176, ux + 12, 190); x.fill();
        x.fillStyle = '#8b5a2b'; x.fillRect(ux - 8, 198, 16, 2); x.fillRect(ux - 7, 200, 1, 6); x.fillRect(ux + 6, 200, 1, 6);
        x.fillStyle = ['#f4a261', '#e63946', '#ffd23f'][i]; x.fillRect(ux - 6, 196, 12, 2);
      }
      // poteaux électriques en béton + fils qui pendent
      const poles = [0, 128, 256, 384, 512];
      poles.forEach((px) => {
        x.fillStyle = '#b5b1aa'; x.fillRect(px - 2, 40, 3, 166);
        x.fillStyle = '#8f8b84'; x.fillRect(px + 1, 40, 1, 166);
        x.fillStyle = '#6f6b64'; x.fillRect(px - 10, 46, 20, 2);
        if (night) { x.fillStyle = '#ffe08a'; x.fillRect(px + 2, 60, 6, 3); }
      });
      x.strokeStyle = night ? 'rgba(200,200,220,0.5)' : 'rgba(40,40,40,0.75)';
      x.lineWidth = 1;
      for (let i = 0; i < poles.length - 1; i++) {
        [[-9, 12], [-3, 16], [3, 10], [9, 14]].forEach(([dx, sag]) => {
          x.beginPath();
          x.moveTo(poles[i] + dx, 47);
          x.quadraticCurveTo(poles[i] + 64 + dx, 47 + sag * 2, poles[i + 1] + dx, 47);
          x.stroke();
        });
      }
      // la foule le long de la route
      let px = 4;
      while (px < W - 8) {
        if (r() < 0.55) drawPerson(x, px, 206, r, night);
        px += 5 + ((r() * 10) | 0);
      }
      // une moto garée
      const mx = 100 + ((r() * 300) | 0);
      x.fillStyle = '#222'; x.beginPath(); x.arc(mx, 203, 3, 0, Math.PI * 2); x.arc(mx + 14, 203, 3, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#c1121f'; x.fillRect(mx + 2, 196, 11, 4);
      x.fillStyle = '#444'; x.fillRect(mx + 11, 192, 2, 5);
      tint(x.canvas, th.tint);
      if (night) { // fenêtres et lampes allumées par-dessus l'obscurité
        x.globalCompositeOperation = 'lighter';
        poles.forEach((p) => {
          const g = x.createRadialGradient(p + 5, 62, 1, p + 5, 62, 30);
          g.addColorStop(0, 'rgba(255,220,140,0.35)'); g.addColorStop(1, 'rgba(255,220,140,0)');
          x.fillStyle = g; x.fillRect(p - 30, 30, 70, 70);
        });
        x.globalCompositeOperation = 'source-over';
      }
      x.fillStyle = th.haze; x.fillRect(0, 0, W, VIEW_H);
    });
    const sky = off(W, 160, (x) => {
      if (th.stars) {
        for (let i = 0; i < 80; i++) {
          x.fillStyle = r() < 0.2 ? '#ffe9a8' : '#ffffff';
          x.globalAlpha = 0.3 + r() * 0.7;
          x.fillRect((r() * W) | 0, (r() * 120) | 0, 1, 1);
        }
        x.globalAlpha = 1;
      } else {
        // nuages de brume
        x.fillStyle = 'rgba(255,255,255,0.55)';
        for (let i = 0; i < 5; i++) {
          const cx = (r() * W) | 0, cy = 20 + ((r() * 60) | 0);
          x.beginPath(); x.ellipse(cx, cy, 30 + r() * 30, 6 + r() * 5, 0, 0, Math.PI * 2); x.fill();
        }
      }
    });
    return { far, street, sky, W, th };
  }

  function setTheme(th) {
    tiles = makeTiles(th);
    bg = makeBackground(th);
  }

  // =====================================================================
  //  Générateur de stages (difficulté progressive, toujours franchissable)
  // =====================================================================
  function stageDef(i) {
    const d = i / (STAGES.length - 1); // 0 → 1
    const theme = THEME_ORDER[i % THEME_ORDER.length];
    return {
      name: STAGES[i], theme,
      build(b) {
        const r = rng(1000 + i * 7919);
        const ri = (a, z) => a + Math.floor(r() * (z - a + 1));
        const enemyType = () => (r() < 0.2 + d * 0.4 ? 'goat' : 'rat');
        const targetW = Math.round(130 + d * 90);
        let x = 0, power = 2, cp = false;

        const C = {
          flat() {
            const w = ri(4, 8); b.ground(x, x + w);
            if (r() < 0.5) b.coins(x + 1, ri(9, 10), w - 2);
            x += w;
          },
          enemies() {
            const w = ri(9, 12); b.ground(x, x + w);
            const n = ri(1, 1 + Math.round(d * 2));
            for (let k = 0; k < n; k++) b.enemy(enemyType(), x + 3 + k * 3);
            x += w;
          },
          blocks(force) {
            const w = 10; b.ground(x, x + w);
            const pat = ['B', '?', 'B', '?', 'B'];
            if (power > 0 && (force || r() < 0.3)) { pat[2] = 'P'; power--; }
            pat.forEach((c, k) => b.row(x + 2 + k, 9, c));
            if (r() < 0.4) b.row(x + 4, 5, '?');
            if (r() < 0.3 + d * 0.5) b.enemy('rat', x + 8);
            x += w;
          },
          pit() {
            const n = ri(2, d > 0.5 ? 4 : 3);
            b.coins(x, 9, n);
            x += n;
            b.ground(x, x + 4); x += 4;
          },
          pillars() {
            const w = 13; b.ground(x, x + w);
            b.column(x + 3, ri(1, 2));
            if (r() < 0.7) b.enemy(enemyType(), x + 6);
            b.column(x + 9, ri(2, 3));
            b.coins(x + 9, 8, 1);
            x += w;
          },
          stairs() {
            const n = ri(3, 4), w = 2 * n + 3;
            b.ground(x, x + w);
            b.stairsUp(x + 1, n); b.stairsDown(x + 1 + n, n);
            b.coins(x + n, 12 - n - 2, 2);
            x += w;
          },
          stairGap() {
            const n = 4, g = ri(2, d > 0.6 ? 4 : 3);
            b.ground(x, x + n + 1); b.stairsUp(x + 1, n);
            x += n + 1;
            b.coins(x, 12 - n - 1, g);
            x += g;
            b.ground(x, x + n + 2); b.stairsDown(x, n);
            x += n + 2;
          },
          platforms() {
            const k = ri(2, 3 + Math.round(d)), len = 3;
            let px = x + 2; let row = 11;
            for (let j = 0; j < k; j++) {
              b.row(px, row, 'X', len); b.coins(px, row - 1, len);
              px += len + 2;
              row = row === 11 ? 9 : 11;
            }
            x = px;
            b.ground(x, x + 4); x += 4;
          },
          spikes() {
            const w = 11; b.ground(x, x + w);
            if (d > 0.45 && r() < 0.6) {
              b.spikes(x + 2, 7); b.row(x + 4, 11, 'X', 3); b.coins(x + 4, 10, 3);
            } else {
              b.spikes(x + 4, ri(2, 3));
            }
            x += w;
          },
          bricks() {
            const w = 12; b.ground(x, x + w);
            b.row(x + 2, 9, 'B', 6); b.row(x + 4, 9, '?');
            b.coins(x + 2, 6, 6);
            if (r() < 0.6) b.enemy(enemyType(), x + 9);
            x += w;
          },
        };
        const pool = ['flat', 'enemies', 'enemies', 'blocks', 'pit', 'pillars', 'stairs', 'bricks'];
        if (d > 0.15) pool.push('platforms', 'spikes', 'pit');
        if (d > 0.4) pool.push('stairGap', 'platforms', 'spikes', 'enemies');
        if (d > 0.7) pool.push('stairGap', 'enemies', 'pit');

        // départ
        b.ground(0, 14); b.start(7); b.coins(10, 10, 3); x = 14;
        C.blocks(true);
        let last = 'blocks';
        while (x < targetW - 30) {
          if (!cp && x > targetW * 0.45) { b.ground(x, x + 8); b.checkpoint(x + 4); x += 8; cp = true; last = 'flat'; continue; }
          let c = pool[Math.floor(r() * pool.length)];
          if (c === last && c !== 'enemies') c = 'flat';
          C[c]();
          last = c;
        }
        // arrivée : grand escalier puis drapeau de la Guinée
        b.ground(x, x + 24);
        if (d > 0.3) b.enemy(enemyType(), x + 3);
        b.stairsUp(x + 6, 8);
        b.flag(x + 20);
        b.end(x + 24);
      },
    };
  }

  function buildLevel(def) {
    const MAXW = 400;
    const grid = [];
    for (let y = 0; y < ROWS; y++) grid.push(new Array(MAXW).fill('.'));
    const L = { grid, w: MAXW, enemies: [], start: 3, cp: null, flag: MAXW - 8, theme: THEMES[def.theme], name: def.name };
    const set = (x, y, c) => { if (x >= 0 && x < MAXW && y >= 0 && y < ROWS) grid[y][x] = c; };
    const b = {
      ground(a, z, h = 2) { for (let x = a; x < z; x++) for (let y = ROWS - h; y < ROWS; y++) set(x, y, '#'); },
      row(x, y, c, n = 1) { for (let i = 0; i < n; i++) set(x + i, y, c); },
      coins(x, y, n = 1) { for (let i = 0; i < n; i++) if (grid[y] && grid[y][x + i] === '.') set(x + i, y, 'o'); },
      spikes(x, n = 1) { for (let i = 0; i < n; i++) set(x + i, 12, '^'); },
      column(x, h) { for (let i = 0; i < h; i++) set(x, 12 - i, 'X'); },
      stairsUp(x, n) { for (let i = 0; i < n; i++) b.column(x + i, i + 1); },
      stairsDown(x, n) { for (let i = 0; i < n; i++) b.column(x + i, n - i); },
      enemy(type, x, row = 13) { L.enemies.push({ type, tx: x, row }); },
      start(x) { L.start = x; },
      checkpoint(x) { L.cp = x; },
      flag(x) { L.flag = x; set(x, 12, 'X'); },
      end(w) { L.w = w; grid.forEach((row) => { row.length = w; }); },
    };
    def.build(b);
    return L;
  }

  // =====================================================================
  //  État du jeu
  // =====================================================================
  const save = store.get('borila-save', { best: 0, unlocked: 1, char: 'talata' });
  if (!CHARS.find((c) => c.id === save.char)) save.char = 'talata';
  const G = {
    state: 'title', level: 0, lvl: null, score: 0, coins: 0, lives: 3,
    cpReached: false, keepPower: false, timer: 0, frame: 0, phase: '', clearTick: 0,
    char: CHARS.find((c) => c.id === save.char),
  };
  let player = null, enemies = [], items = [], particles = [], texts = [];
  let bumps = new Map();
  const cam = { x: 0 };

  function tileAt(tx, ty) {
    if (ty < 0 || ty >= ROWS || tx < 0 || tx >= G.lvl.w) return '.';
    return G.lvl.grid[ty][tx];
  }
  function solidAt(tx, ty) {
    if (tx < 0 || tx >= G.lvl.w) return true;
    if (ty < 0 || ty >= ROWS) return false;
    return SOLID.has(G.lvl.grid[ty][tx]);
  }

  function makeEnemy(d) {
    const rat = d.type === 'rat';
    const w = 14, h = rat ? 8 : 12;
    return {
      type: d.type, x: d.tx * T + 1, y: d.row * T - h, w, h,
      vx: rat ? -0.55 : -0.6, vy: 0, onGround: false, active: false,
      dead: false, flip: false, deadTimer: 0, anim: Math.random() * 20,
    };
  }

  function newPlayer(tx) {
    return {
      x: tx * T + 2, y: 13 * T - 14, w: 12, h: 14, vx: 0, vy: 0,
      onGround: false, facing: 1, powered: G.keepPower || !!G.char.startPower, inv: 0,
      coyote: 0, jumpBuf: 0, canDouble: false, anim: 0,
    };
  }

  function loadLevel(i, fromCp) {
    G.level = i;
    G.lvl = buildLevel(stageDef(i));
    setTheme(G.lvl.theme);
    if (!fromCp) G.cpReached = false;
    const sx = G.cpReached && G.lvl.cp != null ? G.lvl.cp : G.lvl.start;
    player = newPlayer(sx);
    enemies = G.lvl.enemies.filter((e) => !(G.cpReached && e.tx < sx + 6)).map(makeEnemy);
    items = []; particles = []; texts = []; bumps = new Map();
    cam.x = clamp(player.x - viewW * 0.4, 0, G.lvl.w * T - viewW);
  }

  function startLevel(i, fromCp = false) {
    loadLevel(i, fromCp);
    G.state = 'playing';
    hideMenu();
    showBanner(`Stage ${i + 1}`, STAGES[i]);
    updateHUD();
    Music.start();
  }

  function newGame(level = 0) {
    G.score = 0; G.coins = 0; G.lives = G.char.lives || 3; G.keepPower = false; G.cpReached = false;
    startLevel(level);
  }

  // =====================================================================
  //  Entrées : clavier + écran tactile
  // =====================================================================
  const keys = { left: false, right: false, jump: false };
  const touch = { left: false, right: false, jump: false };
  let jumpPressed = false;
  const input = {
    get left() { return keys.left || touch.left; },
    get right() { return keys.right || touch.right; },
    get jump() { return keys.jump || touch.jump; },
  };

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', KeyQ: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', Space: 'jump', KeyW: 'jump', KeyZ: 'jump',
  };
  window.addEventListener('keydown', (e) => {
    Sound.unlock();
    const k = KEYMAP[e.code];
    if (k) {
      if (k === 'jump' && !keys.jump) jumpPressed = true;
      keys[k] = true;
      e.preventDefault();
    }
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
    if (e.code === 'Enter') {
      const btn = document.querySelector('#menu:not(.hidden) button');
      if (btn) btn.click();
    }
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });

  const touchLayer = $('touch');
  const dpad = $('dpad');
  function onTouch(e) {
    e.preventDefault();
    Sound.unlock();
    let l = false, r = false, j = false;
    const dr = dpad.getBoundingClientRect();
    const mid = dr.left + dr.width / 2;
    for (const t of e.touches) {
      if (t.clientX < window.innerWidth * 0.5) {
        if (t.clientX < mid) l = true; else r = true;
      } else {
        j = true;
      }
    }
    if (j && !touch.jump) jumpPressed = true;
    touch.left = l; touch.right = r; touch.jump = j;
    $('bL').classList.toggle('on', l);
    $('bR').classList.toggle('on', r);
    $('bJ').classList.toggle('on', j);
  }
  document.addEventListener('touchend', () => Sound.unlock());
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((ev) =>
    touchLayer.addEventListener(ev, onTouch, { passive: false }));
  // Empêche le zoom / défilement d'iOS (sauf dans les menus qui défilent)
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (!(e.target.closest && e.target.closest('#menu'))) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // =====================================================================
  //  Physique
  // =====================================================================
  function moveX(e) {
    e.x += e.vx;
    const top = Math.floor(e.y / T), bot = Math.floor((e.y + e.h - 0.01) / T);
    let hit = false;
    if (e.vx > 0) {
      const tx = Math.floor((e.x + e.w - 0.01) / T);
      for (let ty = top; ty <= bot; ty++) if (solidAt(tx, ty)) { e.x = tx * T - e.w; hit = true; break; }
    } else if (e.vx < 0) {
      const tx = Math.floor(e.x / T);
      for (let ty = top; ty <= bot; ty++) if (solidAt(tx, ty)) { e.x = (tx + 1) * T; hit = true; break; }
    }
    return hit;
  }

  function moveY(e) {
    e.y += e.vy;
    e.onGround = false;
    const left = Math.floor(e.x / T), right = Math.floor((e.x + e.w - 0.01) / T);
    let head = null;
    if (e.vy > 0) {
      const ty = Math.floor((e.y + e.h) / T);
      for (let tx = left; tx <= right; tx++) {
        if (ty >= 0 && solidAt(tx, ty)) { e.y = ty * T - e.h; e.vy = 0; e.onGround = true; break; }
      }
    } else if (e.vy < 0) {
      const ty = Math.floor(e.y / T);
      let best = Infinity;
      for (let tx = left; tx <= right; tx++) {
        if (ty >= 0 && solidAt(tx, ty)) {
          const dd = Math.abs(tx * T + T / 2 - (e.x + e.w / 2));
          if (dd < best) { best = dd; head = [tx, ty]; }
        }
      }
      if (head) { e.y = (head[1] + 1) * T; e.vy = 0; }
    }
    return head;
  }

  // =====================================================================
  //  Effets
  // =====================================================================
  function burst(x, y, color, n = 8, speed = 2, grav = 0.15, life = 30) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, grav, life, max: life, color, size: 2 });
    }
  }
  function floatText(x, y, text) { texts.push({ x, y, text, life: 45 }); }
  function addScore(n, x, y) {
    G.score += n;
    if (x != null) floatText(x, y, String(n));
    updateHUD();
  }
  function addCoin(x, y) {
    G.coins++;
    G.score += 10;
    Sound.coin();
    if (G.coins >= 100) { G.coins -= 100; G.lives++; Sound.oneup(); floatText(x, y - 8, '1UP'); }
    burst(x, y, '#ffe066', 5, 1.5, 0.05, 18);
    updateHUD();
  }
  function coinPop(tx, ty) {
    particles.push({ kind: 'coin', x: tx * T + 3, y: ty * T - 12, vx: 0, vy: -4, grav: 0.3, life: 26, max: 26 });
  }

  // =====================================================================
  //  Logique
  // =====================================================================
  function hurtPlayer() {
    if (player.inv > 0 || G.state !== 'playing') return;
    if (player.powered) {
      player.powered = false;
      player.inv = 100;
      Sound.hurt();
      burst(player.x + 6, player.y + 7, '#ffd23f', 14, 2.5);
    } else {
      killPlayer();
    }
  }

  function killPlayer() {
    G.state = 'dying';
    G.timer = 130;
    G.keepPower = false;
    player.vy = -5.5;
    player.vx = 0;
    Music.stop();
    Sound.die();
  }

  function killEnemy(e, flip) {
    e.dead = true;
    e.flip = flip;
    e.deadTimer = flip ? 90 : 30;
    if (flip) { e.vy = -3.5; e.vx = player.x < e.x ? 1 : -1; }
    addScore(flip ? 200 : 100, e.x + 2, e.y - 4);
  }

  function bumpTile(tx, ty) {
    const grid = G.lvl.grid;
    const c = grid[ty][tx];
    const key = tx + ',' + ty;
    if (c === '?') {
      grid[ty][tx] = 'U'; bumps.set(key, 10);
      coinPop(tx, ty); addCoin(tx * T + 8, ty * T - 8);
    } else if (c === 'P') {
      grid[ty][tx] = 'U'; bumps.set(key, 10);
      items.push({ x: tx * T + 2, y: ty * T, w: 12, h: 12, vx: 0, vy: 0, emerge: 32, dir: player.facing || 1 });
      Sound.sprout();
    } else if (c === 'B') {
      if (player.powered) {
        grid[ty][tx] = '.';
        for (let i = 0; i < 4; i++) {
          particles.push({ x: tx * T + (i % 2) * 8 + 4, y: ty * T + (i < 2 ? 4 : 12), vx: (i % 2 ? 1.2 : -1.2), vy: i < 2 ? -4 : -2.5,
            grav: 0.25, life: 60, max: 60, color: '#a9a59c', size: 4 });
        }
        Sound.brick();
        addScore(50);
      } else {
        bumps.set(key, 10); Sound.bump();
      }
    } else {
      Sound.bump();
    }
    for (const e of enemies) {
      if (!e.dead && e.x + e.w > tx * T && e.x < tx * T + T && Math.abs(e.y + e.h - ty * T) < 3) killEnemy(e, true);
    }
    if (ty > 0 && grid[ty - 1][tx] === 'o') { grid[ty - 1][tx] = '.'; coinPop(tx, ty - 1); addCoin(tx * T + 8, (ty - 1) * T); }
  }

  function updatePlayer() {
    const p = player;
    const ch = G.char;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const MAXV = 2.3 * ch.speed;
    if (dir) {
      let acc = (p.onGround ? 0.16 : 0.12) * ch.speed;
      if (Math.sign(p.vx) === -dir) acc += p.onGround ? 0.2 : 0.06;
      p.vx = clamp(p.vx + dir * acc, -MAXV, MAXV);
      p.facing = dir;
    } else {
      const f = p.onGround ? 0.2 : 0.04;
      p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
    }

    // Saut : tampon + temps de grâce (coyote time) + double saut
    if (jumpPressed) p.jumpBuf = 7;
    if (p.onGround) { p.coyote = 6; p.canDouble = p.powered; } else if (p.coyote > 0) p.coyote--;
    if (p.jumpBuf > 0) {
      if (p.coyote > 0) {
        p.vy = -5.4 * ch.jump; p.coyote = 0; p.jumpBuf = 0; p.onGround = false;
        Sound.jump();
      } else if (jumpPressed && p.canDouble) {
        p.vy = -5 * ch.jump; p.canDouble = false; p.jumpBuf = 0;
        Sound.djump();
        burst(p.x + 6, p.y + 14, '#ffe08a', 10, 1.5, 0.05, 20);
      } else {
        p.jumpBuf--;
      }
    }

    const grav = p.vy < 0 ? (input.jump ? 0.27 : 0.75) : 0.42;
    p.vy = Math.min(p.vy + grav, 6.5);

    if (moveX(p)) p.vx = 0;
    const head = moveY(p);
    if (head) bumpTile(head[0], head[1]);

    if (p.inv > 0) p.inv--;
    p.anim += Math.abs(p.vx);

    if (p.powered && G.frame % 6 === 0) {
      particles.push({ x: p.x + Math.random() * 12, y: p.y + Math.random() * 14, vx: 0, vy: -0.3, grav: 0, life: 20, max: 20, color: '#fff3b0', size: 1 });
    }

    // pièces (aimant pour Gnash Baba) et fers à béton
    const reach = ch.magnet ? 40 : 0;
    const l = Math.floor((p.x - reach) / T), r = Math.floor((p.x + p.w + reach - 0.01) / T);
    const t = Math.floor((p.y - reach) / T), b = Math.floor((p.y + p.h + reach - 0.01) / T);
    const tl = Math.floor(p.x / T), tr = Math.floor((p.x + p.w - 0.01) / T);
    const tt = Math.floor(p.y / T), tb = Math.floor((p.y + p.h - 0.01) / T);
    for (let ty = t; ty <= b; ty++) {
      for (let tx = l; tx <= r; tx++) {
        const c = tileAt(tx, ty);
        const inside = tx >= tl && tx <= tr && ty >= tt && ty <= tb;
        if (c === 'o') {
          G.lvl.grid[ty][tx] = '.';
          if (!inside) particles.push({ kind: 'coin', x: tx * T + 3, y: ty * T + 2, vx: 0, vy: -1.5, grav: 0.15, life: 14, max: 14 });
          addCoin(tx * T + 8, ty * T + 6);
        } else if (inside && c === '^' && p.y + p.h > ty * T + 9) {
          if (p.inv <= 0) { hurtPlayer(); if (G.state === 'playing') p.vy = -4.5; }
        }
      }
    }

    if (p.y > VIEW_H + 16) { player.powered = false; player.inv = 0; killPlayer(); return; }

    if (G.lvl.cp != null && !G.cpReached && p.x > G.lvl.cp * T) {
      G.cpReached = true;
      Sound.checkpoint();
      floatText(G.lvl.cp * T, 9 * T, 'CHECKPOINT');
      burst(G.lvl.cp * T + 8, 10 * T, '#ffe066', 16, 2.5);
    }

    if (p.x + p.w >= G.lvl.flag * T - 1) {
      G.state = 'clear'; G.phase = 'slide'; G.timer = 0; G.clearTick = 0;
      const bonus = Math.max(100, (12 - Math.floor(p.y / T)) * 200);
      addScore(bonus, p.x, p.y - 8);
      p.x = G.lvl.flag * T + 2 - p.w; p.vx = 0; p.vy = 0;
      Music.stop();
      Sound.clear();
    }
  }

  function updateEnemies() {
    const p = player;
    for (const e of enemies) {
      if (!e.active) {
        if (e.x < cam.x + viewW + 32) e.active = true; else continue;
      }
      e.anim++;
      if (e.dead) {
        e.deadTimer--;
        if (e.flip) { e.vy += 0.3; e.y += e.vy; e.x += e.vx; }
        continue;
      }
      e.vy = Math.min(e.vy + 0.35, 6);
      if (moveX(e)) e.vx = -e.vx;
      moveY(e);
      // la chèvre fait demi-tour au bord des plateformes
      if (e.type === 'goat' && e.onGround) {
        const fx = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
        if (!solidAt(Math.floor(fx / T), Math.floor((e.y + e.h + 2) / T))) e.vx = -e.vx;
      }
      if (e.y > VIEW_H + 32) { e.dead = true; e.deadTimer = 0; continue; }

      if (G.state === 'playing' && overlap(p, e)) {
        const stomp = p.vy > 0 && p.y + p.h - e.y < 9;
        if (e.type === 'rat' && stomp) {
          killEnemy(e, false);
          p.vy = input.jump ? -6.2 : -3.8;
          p.canDouble = p.powered;
          Sound.stomp();
          burst(e.x + 7, e.y + 4, '#bdb6ae', 8, 1.8);
        } else {
          hurtPlayer();
        }
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.dead || !a.active) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.dead || !b.active || !overlap(a, b)) continue;
        if (a.x < b.x) { a.vx = -Math.abs(a.vx); b.vx = Math.abs(b.vx); } else { a.vx = Math.abs(a.vx); b.vx = -Math.abs(b.vx); }
      }
    }
    enemies = enemies.filter((e) => !e.dead || e.deadTimer > 0);
  }

  function updateItems() {
    for (const it of items) {
      if (it.emerge > 0) { it.y -= 0.5; it.emerge--; if (it.emerge <= 0) it.vx = 1 * it.dir; continue; }
      it.vy = Math.min(it.vy + 0.3, 5);
      if (moveX(it)) it.vx = -it.vx;
      moveY(it);
      if (it.onGround) it.vy = -2.5;
      if (G.state === 'playing' && overlap(player, it)) {
        it.gone = true;
        if (!player.powered) { player.powered = true; player.canDouble = true; }
        Sound.power();
        addScore(1000, it.x, it.y - 6);
        burst(it.x + 6, it.y + 6, '#ffd23f', 20, 3);
        showBanner('Mangue d\'or !', 'Double saut débloqué');
      }
      if (it.y > VIEW_H + 20) it.gone = true;
    }
    items = items.filter((i) => !i.gone);
  }

  function updateEffects() {
    for (const pt of particles) { pt.vy += pt.grav; pt.x += pt.vx; pt.y += pt.vy; pt.life--; }
    particles = particles.filter((p) => p.life > 0);
    for (const t of texts) { t.y -= 0.5; t.life--; }
    texts = texts.filter((t) => t.life > 0);
    for (const [k, v] of bumps) { if (v <= 1) bumps.delete(k); else bumps.set(k, v - 1); }
  }

  function updateCamera(instant) {
    const target = clamp(player.x + player.w / 2 - viewW * 0.4, 0, G.lvl.w * T - viewW);
    cam.x = instant ? target : cam.x + (target - cam.x) * 0.15;
  }

  function update() {
    G.frame++;
    switch (G.state) {
      case 'title':
        cam.x += 0.5;
        if (cam.x > G.lvl.w * T - viewW) cam.x = 0;
        break;
      case 'playing':
        updatePlayer();
        if (G.state === 'playing' || G.state === 'clear') updateEnemies();
        updateItems();
        updateEffects();
        updateCamera();
        break;
      case 'dying':
        player.vy += 0.3; player.y += player.vy;
        updateEffects();
        if (--G.timer <= 0) {
          G.lives--;
          updateHUD();
          if (G.lives <= 0) gameOver();
          else startLevel(G.level, true);
        }
        break;
      case 'clear': {
        const p = player;
        G.clearTick++;
        updateEnemies(); updateEffects();
        if (G.phase === 'slide') {
          p.vy = 2.5; moveY(p);
          if (p.onGround || ++G.timer > 90) { G.phase = 'walk'; G.timer = 0; p.facing = 1; }
        } else if (G.phase === 'walk') {
          p.x += 4; p.vx = 1.2; G.phase = 'walking';
        } else if (G.phase === 'walking') {
          p.vy = Math.min(p.vy + 0.4, 6); p.vx = 1.2;
          moveX(p); moveY(p); p.anim += 1.2;
          if (++G.timer === 30) showBanner(`${STAGES[G.level]} : réussi !`, `Score : ${G.score}`);
          if (G.timer > 130) levelDone();
        }
        updateCamera();
        break;
      }
      default: break;
    }
    jumpPressed = false;
  }

  function levelDone() {
    G.keepPower = player.powered;
    G.cpReached = false;
    const next = G.level + 1;
    if (next >= STAGES.length) { victory(); return; }
    save.unlocked = Math.max(save.unlocked, next + 1);
    store.set('borila-save', save);
    startLevel(next);
  }

  // =====================================================================
  //  Rendu
  // =====================================================================
  function drawBackground(cx) {
    const th = G.lvl.theme;
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, viewW, VIEW_H);
    if (th.stars) {
      ctx.fillStyle = '#fff6d5';
      ctx.beginPath(); ctx.arc(viewW - 70, 40, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(viewW - 64, 36, 10, 0, Math.PI * 2); ctx.fill();
    } else if (th.sun) {
      ctx.fillStyle = th.sun;
      ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(viewW * 0.72, th.label === 'soir' ? 120 : 45, 16, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    const layer = (img, f) => {
      const o = -Math.floor((cx * f) % bg.W);
      for (let x = o; x < viewW; x += bg.W) ctx.drawImage(img, x, 0);
    };
    layer(bg.sky, 0.05);
    layer(bg.far, 0.2);
    layer(bg.street, 0.45);
  }

  function drawTiles(cx) {
    const grid = G.lvl.grid;
    const x0 = Math.max(0, Math.floor(cx / T)), x1 = Math.min(G.lvl.w - 1, Math.floor((cx + viewW) / T));
    const bf = Math.floor(G.frame / 10) % 4;
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = grid[ty][tx];
        if (c === '.') continue;
        const x = tx * T - cx;
        let y = ty * T;
        const bump = bumps.get(tx + ',' + ty);
        if (bump) y -= Math.sin((bump / 10) * Math.PI) * 5;
        switch (c) {
          case '#': ctx.drawImage(ty > 0 && grid[ty - 1][tx] === '#' ? tiles.road : tiles.top, x, y); break;
          case 'B': ctx.drawImage(tiles.brick, x, y); break;
          case '?': case 'P': ctx.drawImage(tiles.bonus[bf], x, y); break;
          case 'U': ctx.drawImage(tiles.used, x, y); break;
          case 'X': ctx.drawImage(tiles.stone, x, y); break;
          case '^': ctx.drawImage(tiles.spikes, x, y); break;
          case 'o': {
            const w = Math.max(2, Math.round(Math.abs(Math.cos((G.frame + tx * 7) / 12)) * 10));
            ctx.drawImage(tiles.coin, x + 8 - w / 2, y + 2, w, 12);
            break;
          }
          default: break;
        }
      }
    }
  }

  function drawFlagAndCheckpoint(cx) {
    // drapeau de la Guinée à l'arrivée
    const fx = G.lvl.flag * T - cx;
    if (fx > -40 && fx < viewW + 40) {
      ctx.fillStyle = '#e9ecef'; ctx.fillRect(fx + 7, 2 * T, 2, 10 * T);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(fx + 8, 2 * T - 2, 4, 0, Math.PI * 2); ctx.fill();
      let fy = 2 * T + 4;
      if (G.state === 'clear') fy = Math.min(fy + G.clearTick * 2, 9 * T);
      const wave = Math.round(Math.sin(G.frame / 8));
      const cols = ['#009460', '#fcd116', '#ce1126'];
      cols.forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(fx + 7 - 24 + k * 8, fy + (k === 1 ? wave : 0), 8, 15); });
    }
    // point de contrôle : une lampe de kiosque qui s'allume
    if (G.lvl.cp != null) {
      const x = G.lvl.cp * T - cx;
      if (x > -20 && x < viewW + 20) {
        ctx.fillStyle = '#5b3a29'; ctx.fillRect(x + 7, 10 * T, 2, 3 * T);
        ctx.fillStyle = '#3e2a20'; ctx.fillRect(x + 3, 10 * T - 10, 10, 11);
        ctx.fillStyle = G.cpReached ? (G.frame % 20 < 10 ? '#ffe066' : '#ffd23f') : '#555b66';
        ctx.fillRect(x + 5, 10 * T - 8, 6, 7);
        if (G.cpReached) {
          ctx.fillStyle = 'rgba(255,224,102,0.25)';
          ctx.beginPath(); ctx.arc(x + 8, 10 * T - 5, 14, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  function drawEntities(cx) {
    for (const it of items) ctx.drawImage(SPR.mango, Math.round(it.x - 2 - cx), Math.round(it.y));
    for (const e of enemies) {
      if (!e.active) continue;
      const face = e.vx > 0 ? 'r' : 'l';
      let img;
      if (e.type === 'rat') img = e.dead && !e.flip ? SPR.ratFlat[face] : SPR.rat[Math.floor(e.anim / 8) % 2][face];
      else img = SPR.goat[Math.floor(e.anim / 10) % 2][face];
      const ox = Math.round(e.x - 1 - cx), oy = Math.round(e.y + e.h - 16);
      if (e.flip) {
        ctx.save(); ctx.translate(ox, oy + 16); ctx.scale(1, -1); ctx.drawImage(img, 0, 0); ctx.restore();
      } else {
        ctx.drawImage(img, ox, oy);
      }
    }
    const p = player;
    if (!(p.inv > 0 && Math.floor(p.inv / 4) % 2 === 0)) {
      let pose = 'idle';
      if (G.state === 'dying' || !p.onGround) pose = 'jump';
      else if (Math.abs(p.vx) > 0.25) pose = Math.floor(p.anim / 10) % 2 ? 'walk1' : 'walk2';
      const img = SPR.chars[G.char.id][pose][p.facing < 0 ? 'l' : 'r'];
      const x = Math.round(p.x - 2 - cx), y = Math.round(p.y - 2);
      if (p.powered) {
        ctx.fillStyle = 'rgba(255,210,63,0.25)';
        ctx.beginPath(); ctx.arc(x + 8, y + 9, 11 + Math.sin(G.frame / 6), 0, Math.PI * 2); ctx.fill();
      }
      if (G.state === 'dying') {
        ctx.save(); ctx.translate(x, y + 16); ctx.scale(1, -1); ctx.drawImage(img, 0, 0); ctx.restore();
      } else {
        ctx.drawImage(img, x, y);
      }
    }
  }

  function drawEffects(cx) {
    for (const pt of particles) {
      if (pt.kind === 'coin') {
        const w = Math.max(2, Math.round(Math.abs(Math.cos(pt.life / 3)) * 10));
        ctx.drawImage(tiles.coin, Math.round(pt.x - cx + 5 - w / 2), Math.round(pt.y), w, 12);
        continue;
      }
      ctx.globalAlpha = Math.min(1, pt.life / (pt.max * 0.5));
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - cx), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 8px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (const t of texts) {
      ctx.globalAlpha = Math.min(1, t.life / 20);
      ctx.fillStyle = '#000';
      ctx.fillText(t.text, Math.round(t.x - cx) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = '#fff';
      ctx.fillText(t.text, Math.round(t.x - cx), Math.round(t.y));
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    if (!G.lvl) return;
    const cx = Math.round(cam.x);
    drawBackground(cx);
    drawTiles(cx);
    drawFlagAndCheckpoint(cx);
    if (G.state !== 'title') drawEntities(cx);
    drawEffects(cx);
  }

  // =====================================================================
  //  Interface (HUD, menus, bannières)
  // =====================================================================
  const portraits = {};
  function portrait(id) {
    if (!portraits[id]) {
      const src = SPR.chars[id].idle.r;
      portraits[id] = off(64, 64, (x) => { x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, 64, 64); }).toDataURL();
    }
    return portraits[id];
  }

  const hud = { face: $('hFace'), lives: $('hLives'), coins: $('hCoins'), score: $('hScore'), world: $('hWorld') };
  function updateHUD() {
    hud.face.src = portrait(G.char.id);
    hud.lives.textContent = '× ' + Math.max(0, G.lives);
    hud.coins.textContent = '× ' + String(G.coins).padStart(2, '0');
    hud.score.textContent = String(G.score).padStart(6, '0');
    hud.world.textContent = `${G.level + 1}/${STAGES.length} · ${STAGES[G.level]}`;
  }

  let bannerTimer = null;
  function showBanner(title, sub) {
    const b = $('banner');
    b.innerHTML = `<strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('show'), 2200);
  }

  const menu = $('menu');
  function showMenu(html, cls = '') {
    menu.innerHTML = html;
    menu.className = cls;
    menu.scrollTop = 0;
    document.body.classList.add('in-menu');
  }
  function hideMenu() {
    menu.className = 'hidden';
    document.body.classList.remove('in-menu');
  }
  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    Sound.unlock();
    const act = btn.dataset.act;
    if (act === 'play') charScreen();
    else if (act === 'char') {
      G.char = CHARS.find((c) => c.id === btn.dataset.id);
      save.char = G.char.id; store.set('borila-save', save);
      if (save.unlocked > 1) stageScreen(); else newGame(0);
    } else if (act === 'level') newGame(Number(btn.dataset.level));
    else if (act === 'retry') { G.lives = G.char.lives || 3; G.score = 0; G.coins = 0; G.keepPower = false; startLevel(G.level); }
    else if (act === 'resume') togglePause();
    else if (act === 'quit') titleScreen();
  });

  function titleScreen() {
    G.state = 'title';
    Music.stop();
    loadLevel(7, false); // Sangoyah en fond
    cam.x = 0;
    showMenu(`
      <h1>BORILA<br>BORILLA</h1>
      <p class="tag">L'aventure dans les quartiers de Matoto</p>
      <button data-act="play">▶ Jouer</button>
      ${save.best ? `<p class="best">Meilleur score : ${save.best}</p>` : ''}
      <p class="help">Gauche de l'écran : avancer / reculer · Droite : sauter<br>
      Écrase les rats, évite les chèvres et les fers à béton.<br>
      Trouve la mangue d'or pour le double saut !</p>`, 'title');
  }

  function bar(v) {
    const n = Math.round(clamp((v - 0.9) / 0.25, 0, 1) * 4) + 1;
    return '■'.repeat(n) + '□'.repeat(5 - n);
  }
  function charScreen() {
    const cards = CHARS.map((c) => `
      <button class="card${c.id === G.char.id ? ' sel' : ''}" data-act="char" data-id="${c.id}">
        <img src="${portrait(c.id)}" alt="">
        <b>${c.name}</b>
        <span class="stats">Vitesse ${bar(c.speed)}<br>Saut ${bar(c.jump)}</span>
        <em>${c.desc}</em>
      </button>`).join('');
    showMenu(`<h2>Choisis ton personnage</h2><div class="cards">${cards}</div>
      <button class="small" data-act="quit">← Retour</button>`, 'list');
  }

  function stageScreen() {
    const btns = STAGES.map((n, i) => {
      const locked = i >= save.unlocked;
      return `<button class="stage" data-act="level" data-level="${i}" ${locked ? 'disabled' : ''}>
        <small>Stage ${i + 1}</small>${locked ? '🔒' : n}</button>`;
    }).join('');
    showMenu(`<h2>Choisis ton quartier</h2><div class="stages">${btns}</div>
      <button class="small" data-act="play">← Personnages</button>`, 'list');
  }

  function recordBest() {
    if (G.score > save.best) { save.best = G.score; store.set('borila-save', save); return true; }
    return false;
  }

  function gameOver() {
    G.state = 'over';
    const rec = recordBest();
    showMenu(`
      <h1 class="red">Game Over</h1>
      <p class="big">${STAGES[G.level]} · Score : ${G.score}${rec ? ' — nouveau record !' : ''}</p>
      <button data-act="retry">↻ Réessayer ce stage</button>
      <button class="small" data-act="quit">Menu principal</button>`);
  }

  function victory() {
    G.state = 'won';
    const rec = recordBest();
    save.unlocked = STAGES.length; store.set('borila-save', save);
    Sound.oneup();
    showMenu(`
      <h1>Bravo ${G.char.name} !</h1>
      <p class="big">Tu as traversé tous les quartiers de Matoto 🇬🇳</p>
      <p class="big">Score final : ${G.score}${rec ? ' — nouveau record !' : ''}</p>
      <button data-act="play">↻ Rejouer</button>
      <button class="small" data-act="quit">Menu principal</button>`);
  }

  function togglePause() {
    if (G.state === 'playing') {
      G.state = 'paused';
      Music.stop();
      showMenu(`
        <h1>Pause</h1>
        <p class="big">${STAGES[G.level]}</p>
        <button data-act="resume">▶ Reprendre</button>
        <button class="small" data-act="quit">Quitter</button>`);
    } else if (G.state === 'paused') {
      G.state = 'playing';
      jumpPressed = false;
      hideMenu();
      Music.start();
    }
  }

  $('pauseBtn').addEventListener('click', () => { Sound.unlock(); togglePause(); });
  const muteBtn = $('muteBtn');
  const refreshMute = () => { muteBtn.textContent = Sound.muted ? '🔇' : '🔊'; };
  muteBtn.addEventListener('click', () => { Sound.unlock(); Sound.setMuted(!Sound.muted); refreshMute(); });
  refreshMute();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (G.state === 'playing') togglePause();
      if (Sound.ctx) Sound.ctx.suspend();
    } else if (Sound.ctx && G.state !== 'paused') {
      Sound.ctx.resume();
    }
  });

  // =====================================================================
  //  Redimensionnement (s'adapte à tous les iPhone, en paysage)
  // =====================================================================
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const portraitMode = h > w;
    viewW = portraitMode ? 320 : Math.ceil(w / (h / VIEW_H));
    canvas.width = viewW;
    canvas.height = VIEW_H;
    ctx.imageSmoothingEnabled = false;
    document.body.classList.toggle('portrait', portraitMode);
    if (portraitMode && G.state === 'playing' && document.body.classList.contains('touch')) togglePause();
    if (G.lvl && player && G.state !== 'title') updateCamera(true);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');

  // =====================================================================
  //  Boucle principale (pas fixe à 60 Hz)
  // =====================================================================
  let last = performance.now(), acc = 0;
  function loop(now) {
    acc += Math.min(100, now - last);
    last = now;
    let n = 0;
    while (acc >= STEP && n < 5) {
      if (G.state !== 'paused' && G.state !== 'over' && G.state !== 'won') update();
      acc -= STEP; n++;
    }
    render();
    requestAnimationFrame(loop);
  }

  resize();
  titleScreen();
  updateHUD();
  requestAnimationFrame(loop);

  // Pour les tests automatisés
  window.__borila = { G, CHARS, STAGES, keys, press() { jumpPressed = true; }, step: update, get player() { return player; }, startLevel, newGame, buildLevel, stageDef, setChar(id) { G.char = CHARS.find((c) => c.id === id); } };
})();
