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
    { id: 'thoboy', name: 'Thoboy', desc: 'Commence chaque stage avec le piment 🔥', speed: 1.02, jump: 1, startFire: true },
  ];

  // =====================================================================
  //  Mondes (quartiers de Matoto) × 4 stages = 80 stages
  // =====================================================================
  const WORLDS = [
    'Secta Koui', 'Chicago', 'Baghdad', 'Bosquet', 'Pente Ma', 'Move Bas', 'Pobom',
    'Sangoyah', 'Dabompa', 'Dabondy', 'Kissosso', 'Gbessia', 'Tombolia', 'Yimbaya', 'Tanéné',
    'Béhanzin', 'Simbaya', 'Enta', 'Enco 5', 'Matoto Centre',
  ];
  const PER_WORLD = 4;
  const N_STAGES = WORLDS.length * PER_WORLD;
  const THEME_ORDER = ['matin', 'midi', 'soir', 'nuit'];
  const stageName = (i) => `${WORLDS[Math.floor(i / PER_WORLD)]} ${Math.floor(i / PER_WORLD) + 1}-${(i % PER_WORLD) + 1}`;

  // =====================================================================
  //  Fruits, super-pouvoirs et animaux
  // =====================================================================
  const FRUITS = {
    banane: 'Banane', orange: 'Orange', ananas: 'Ananas', papaye: 'Papaye',
    avocat: 'Avocat', coco: 'Noix de coco', pasteque: 'Pastèque', goyave: 'Goyave',
  };
  const FRUIT_IDS = Object.keys(FRUITS);
  const POWERS = {
    mangue: { name: 'Mangue d\'or', desc: 'Double saut !', weight: 3, emoji: '🥭' },
    piment: { name: 'Piment', desc: 'Lance du feu ! 🔥', weight: 3, emoji: '🌶️' },
    etoile: { name: 'Étoile', desc: 'Invincible !', weight: 1.5, emoji: '⭐', time: 600 },
    aimant: { name: 'Aimant', desc: 'Attire les pièces', weight: 1.5, emoji: '🧲', time: 900 },
    eclair: { name: 'Éclair', desc: 'Super vitesse !', weight: 1.5, emoji: '⚡', time: 720 },
  };
  const THANKS = ['Merci !', 'Barika !', 'Miam !', 'Yes !', 'Top !'];
  const ENEMY = {
    rat: { w: 14, h: 8, speed: 0.55, stomp: true, score: 100, foot: 15 },
    dog: { w: 14, h: 11, speed: 0.9, stomp: true, score: 200, chase: true },
    chicken: { w: 12, h: 12, speed: 0.45, stomp: true, score: 100, hop: true },
    snake: { w: 14, h: 5, speed: 0.35, stomp: true, score: 150 },
    goat: { w: 14, h: 12, speed: 0.6, stomp: false, score: 300, edge: true },
    crab: { w: 14, h: 9, speed: 0.5, stomp: false, score: 300, edge: true, foot: 15 },
    bat: { w: 14, h: 8, speed: 0.7, stomp: true, score: 200, fly: true },
  };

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
  function weighted(r, table) {
    let sum = 0;
    for (const k in table) sum += table[k].weight || 1;
    let v = r * sum;
    for (const k in table) { v -= table[k].weight || 1; if (v <= 0) return k; }
    return Object.keys(table)[0];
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
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // =====================================================================
  //  Options (sauvegardées sur l'appareil)
  // =====================================================================
  const DEFAULT_OPTS = {
    musicVol: 0.45, sfxVol: 0.8, musicSrc: 'synth',
    touchMode: 'zones', lefty: false, btnSize: 'M', btnOpacity: 0.3,
    enemies: 'beaucoup', superMode: false,
    keys: { left: 'KeyA', right: 'KeyD', jump: 'Space', fire: 'KeyX' },
  };
  const opts = Object.assign({}, DEFAULT_OPTS, store.get('borila-opts', {}));
  opts.keys = Object.assign({}, DEFAULT_OPTS.keys, opts.keys || {});
  const saveOpts = () => store.set('borila-opts', opts);
  const ENEMY_MULT = { normal: 1, beaucoup: 1.6, enorme: 2.3 };

  // =====================================================================
  //  Son (Web Audio) : effets synthétisés + musique (du jeu ou importée)
  // =====================================================================
  const Sound = {
    ctx: null, master: null, music: null, sfx: null, muted: store.get('borila-muted', false),
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.music = this.ctx.createGain();
        this.sfx = this.ctx.createGain();
        this.music.connect(this.master); this.sfx.connect(this.master);
        this.master.connect(this.ctx.destination);
        this.applyVolumes();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    applyVolumes() {
      if (!this.ctx) return;
      this.master.gain.value = this.muted ? 0 : 1;
      this.music.gain.value = opts.musicVol;
      this.sfx.gain.value = opts.sfxVol;
    },
    setMuted(m) { this.muted = m; store.set('borila-muted', m); this.applyVolumes(); },
    note(freq, when, dur, type = 'square', vol = 0.06, slideTo = 0, bus = this.sfx) {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, when);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, when + dur);
      g.gain.setValueAtTime(vol, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(bus);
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
      s.buffer = buf; s.connect(g); g.connect(this.sfx); s.start();
    },
    now() { return this.ctx ? this.ctx.currentTime : 0; },
    jump() { this.note(330, this.now(), 0.15, 'square', 0.05, 660); },
    djump() { this.note(520, this.now(), 0.15, 'triangle', 0.08, 1040); },
    coin() { this.seq([988, 1319], 0.07, 'square', 0.04, 0.15); },
    fruit() { this.seq([784, 988, 1175, 1568], 0.05, 'triangle', 0.08); },
    stomp() { this.note(260, this.now(), 0.12, 'square', 0.07, 90); },
    bump() { this.note(140, this.now(), 0.08, 'triangle', 0.1, 90); },
    brick() { this.noise(0.18, 0.12); },
    fire() { this.note(900, this.now(), 0.12, 'sawtooth', 0.04, 300); this.noise(0.08, 0.04); },
    burn() { this.noise(0.3, 0.1); this.note(200, this.now(), 0.25, 'sawtooth', 0.04, 60); },
    sprout() { this.seq([392, 523, 659, 784], 0.05, 'triangle', 0.07); },
    power() { this.seq([523, 659, 784, 1047, 784, 1047, 1319], 0.06, 'square', 0.05); },
    hurt() { this.note(440, this.now(), 0.35, 'sawtooth', 0.05, 110); },
    die() { this.seq([659, 523, 440, 349, 262, 196], 0.11, 'square', 0.05); },
    checkpoint() { this.seq([784, 988, 1175], 0.08, 'triangle', 0.08); },
    oneup() { this.seq([659, 784, 1319, 1047, 1175, 1568], 0.07, 'square', 0.04); },
    clear() { this.seq([523, 659, 784, 1047, 0, 784, 1047], 0.12, 'square', 0.05, 0.2); },
  };

  // Musique importée par le joueur (fichier audio gardé sur l'appareil)
  function idb(mode, value) {
    return new Promise((res, rej) => {
      if (!window.indexedDB) { rej(new Error('indexedDB indisponible')); return; }
      const req = indexedDB.open('borila', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('files');
      req.onerror = () => rej(req.error);
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction('files', mode === 'get' ? 'readonly' : 'readwrite');
          const st = tx.objectStore('files');
          const r = mode === 'get' ? st.get('music') : mode === 'put' ? st.put(value, 'music') : st.delete('music');
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        } catch (e) { rej(e); }
      };
    });
  }
  const MusicFile = {
    audio: null, url: null, name: '', node: null,
    set(blob, name, persist = true) {
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(blob);
      this.name = name || 'ma musique';
      if (!this.audio) {
        this.audio = new Audio();
        this.audio.loop = true;
        this.audio.preload = 'auto';
        this.audio.setAttribute('playsinline', '');
      }
      this.audio.src = this.url;
      if (persist) idb('put', { blob, name: this.name }).catch(() => {});
    },
    clear() {
      if (this.audio) { this.audio.pause(); this.audio.removeAttribute('src'); }
      this.name = '';
      idb('delete').catch(() => {});
    },
    connect() {
      if (this.node || !Sound.ctx || !this.audio) return;
      try { this.node = Sound.ctx.createMediaElementSource(this.audio); this.node.connect(Sound.music); } catch (e) { /* lecture directe */ }
    },
    load() {
      idb('get').then((rec) => { if (rec && rec.blob) this.set(rec.blob, rec.name, false); }).catch(() => {});
    },
  };
  MusicFile.load();

  // Petite musique originale (rythme dansant, gamme pentatonique)
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const Music = {
    timer: null, step: 0, next: 0, tempo: 0.14, playing: false,
    melody: [72, 0, 74, 72, 0, 69, 67, 0, 69, 0, 72, 0, 74, 76, 74, 0,
             72, 0, 69, 67, 0, 64, 67, 0, 69, 72, 0, 69, 67, 0, 0, 0],
    bass: [48, 0, 48, 55, 0, 55, 53, 0, 50, 0, 50, 57, 0, 55, 52, 0],
    start() {
      if (!Sound.ctx || this.playing) return;
      this.playing = true;
      if (opts.musicSrc === 'file' && MusicFile.name && MusicFile.audio) {
        MusicFile.connect();
        MusicFile.audio.play().catch(() => {});
        return;
      }
      this.next = Sound.ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 40);
    },
    stop() {
      this.playing = false;
      clearInterval(this.timer); this.timer = null;
      if (MusicFile.audio) MusicFile.audio.pause();
    },
    restart() { const was = this.playing; this.stop(); if (was) this.start(); },
    tick() {
      const c = Sound.ctx;
      while (this.next < c.currentTime + 0.25) {
        const m = this.melody[this.step % this.melody.length];
        const b = this.bass[this.step % this.bass.length];
        if (m) Sound.note(midi(m), this.next, this.tempo * 1.1, 'square', 0.05, 0, Sound.music);
        if (b) Sound.note(midi(b), this.next, this.tempo * 1.8, 'triangle', 0.15, 0, Sound.music);
        if (this.step % 2 === 0) Sound.note(this.step % 4 ? 2400 : 180, this.next, 0.04, this.step % 4 ? 'square' : 'sine', 0.03, 0, Sound.music);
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
  const themeCache = {};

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
      const cols = ['#ffffff', '#ce1126', '#fcd116', '#009460'];
      x.fillStyle = cols[f];
      x.fillRect(7, 3, 2, 10); x.fillRect(3, 7, 10, 2); x.fillRect(5, 5, 6, 6);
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
        const h = 6 + ((s * 5) % 3);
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
    const t = th.label === 'nuit' ? 'rgba(10,14,48,0.35)' : th.tint;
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
    x.fillStyle = '#2a2420';
    x.fillRect(px + 1, baseY - 4, 1, 4); x.fillRect(px + 3, baseY - 4, 1, 4);
    x.fillStyle = cloth;
    x.fillRect(px, baseY - h + 3, 5, h - 5);
    if (r() < 0.5) { x.fillStyle = CLOTHES[(r() * CLOTHES.length) | 0]; x.fillRect(px, baseY - 6, 5, 3); }
    x.fillStyle = skin;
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
    x.fillStyle = wall; x.fillRect(hx, top, w, hgt);
    if (wall === '#9b9893') { // parpaings non crépis
      x.fillStyle = 'rgba(0,0,0,0.12)';
      for (let yy = top + 4; yy < base; yy += 5) x.fillRect(hx, yy, w, 1);
      for (let yy = top; yy < base; yy += 5) for (let xx = hx + ((yy / 5) % 2 ? 4 : 0); xx < hx + w; xx += 9) x.fillRect(xx, yy, 1, 5);
    }
    // traces d'humidité et poussière rouge en bas du mur
    x.fillStyle = 'rgba(80,60,50,0.12)';
    for (let i = 0; i < 3; i++) x.fillRect(hx + ((r() * w) | 0), top + 4, 2, 10 + ((r() * 20) | 0));
    x.fillStyle = 'rgba(150,90,60,0.35)'; x.fillRect(hx, base - 6, w, 6);
    const twoStorey = hgt > 70;
    if (twoStorey) {
      x.fillStyle = 'rgba(0,0,0,0.1)'; x.fillRect(hx, top + hgt / 2 - 2, w, 3);
      if (r() < 0.6) { // balcon avec linge qui sèche
        x.fillStyle = '#6f6a62'; x.fillRect(hx + 4, top + hgt / 2 - 6, w - 8, 1);
        for (let lx = hx + 6; lx < hx + w - 8; lx += 6) {
          x.fillStyle = CLOTHES[(r() * CLOTHES.length) | 0]; x.fillRect(lx, top + hgt / 2 - 5, 4, 5);
        }
      }
    }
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
    if (r() < 0.4) { x.fillStyle = '#5f5b57'; x.fillRect(hx + 4, top - 10, 6, 4); } // pneu posé sur le toit
    if (r() < 0.45) { // enseigne de boutique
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
    const far = off(W, VIEW_H, (x) => {
      x.fillStyle = th.far;
      let bx = 0;
      while (bx < W) {
        const w = 20 + ((r() * 40) | 0), h = 30 + ((r() * 50) | 0);
        x.fillRect(bx, 200 - h, w, h + 40);
        if (r() < 0.3) x.fillRect(bx + w / 2, 200 - h - 12, 1, 12); // antenne
        if (r() < 0.5) { x.beginPath(); x.arc(bx + w + 8, 196 - h * 0.6, 14 + r() * 8, 0, Math.PI * 2); x.fill(); }
        bx += w + ((r() * 14) | 0);
      }
      x.fillStyle = th.haze; x.fillRect(0, 0, W, VIEW_H);
    });
    const poles = [0, 128, 256, 384, 512];
    const street = off(W, VIEW_H, (x) => {
      for (let i = 0; i < 5; i++) { // manguiers chargés de mangues
        const tx = (r() * W) | 0, ty = 120 + ((r() * 30) | 0), rad = 14 + r() * 10;
        x.fillStyle = '#5b4030'; x.fillRect(tx - 2, ty, 4, 206 - ty);
        x.fillStyle = '#2f6b2f';
        [[0, 0, 1], [-10, 6, 0.8], [10, 6, 0.8], [0, -8, 0.7]].forEach(([dx, dy, s]) => {
          x.beginPath(); x.arc(tx + dx, ty + dy, rad * s, 0, Math.PI * 2); x.fill();
        });
        x.fillStyle = '#3f8a3a'; x.beginPath(); x.arc(tx - 4, ty - 4, rad * 0.5, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#e9a92a'; for (let m = 0; m < 4; m++) x.fillRect(tx - 10 + ((r() * 20) | 0), ty - 4 + ((r() * 14) | 0), 2, 2);
      }
      let hx = 6;
      while (hx < W - 40) {
        const w = 40 + ((r() * 50) | 0);
        const h = r() < 0.35 ? 80 + ((r() * 25) | 0) : 44 + ((r() * 22) | 0);
        if (hx + w > W - 6) break;
        drawHouse(x, hx, w, h, r, night);
        hx += w + 6 + ((r() * 12) | 0);
      }
      const fx = 60 + ((r() * 380) | 0); // drapeau de la Guinée
      x.fillStyle = '#d0d0d0'; x.fillRect(fx, 100, 1, 50);
      x.fillStyle = '#ce1126'; x.fillRect(fx + 1, 100, 5, 10);
      x.fillStyle = '#fcd116'; x.fillRect(fx + 6, 100, 5, 10);
      x.fillStyle = '#009460'; x.fillRect(fx + 11, 100, 5, 10);
      x.fillStyle = '#a8826c'; x.fillRect(0, 204, W, 4);
      x.fillStyle = '#6e5a4c'; x.fillRect(0, 207, W, 1); // caniveau
      for (let i = 0; i < 3; i++) { // parasols et étals de fruits
        const ux = 30 + ((r() * (W - 60)) | 0);
        x.fillStyle = '#6b6b6b'; x.fillRect(ux, 186, 1, 20);
        x.fillStyle = r() < 0.5 ? '#ffffff' : '#9ec9ff';
        x.beginPath(); x.moveTo(ux - 12, 190); x.quadraticCurveTo(ux, 176, ux + 12, 190); x.fill();
        x.fillStyle = '#8b5a2b'; x.fillRect(ux - 8, 198, 16, 2); x.fillRect(ux - 7, 200, 1, 6); x.fillRect(ux + 6, 200, 1, 6);
        for (let k = 0; k < 5; k++) { x.fillStyle = ['#f4a261', '#e63946', '#ffd23f', '#52b788', '#f77f00'][k]; x.fillRect(ux - 6 + k * 2.5, 196, 2, 2); }
      }
      poles.forEach((px) => { // poteaux électriques en béton
        x.fillStyle = '#b5b1aa'; x.fillRect(px - 2, 40, 3, 166);
        x.fillStyle = '#8f8b84'; x.fillRect(px + 1, 40, 1, 166);
        x.fillStyle = '#6f6b64'; x.fillRect(px - 10, 46, 20, 2);
        x.fillStyle = '#55524d'; x.fillRect(px + 2, 70, 5, 7); // transformateur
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
      let px = 4; // la foule
      while (px < W - 8) {
        if (r() < 0.55) drawPerson(x, px, 206, r, night);
        px += 5 + ((r() * 10) | 0);
      }
      tint(x.canvas, th.tint);
      if (night) {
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
    if (!themeCache[th.label]) themeCache[th.label] = { tiles: makeTiles(th), bg: makeBackground(th) };
    tiles = themeCache[th.label].tiles;
    bg = themeCache[th.label].bg;
  }

  // =====================================================================
  //  Générateur de stages (difficulté progressive, toujours franchissable)
  // =====================================================================
  function stageDef(i) {
    const d = i / (N_STAGES - 1); // 0 → 1
    const theme = THEME_ORDER[i % PER_WORLD];
    const mult = ENEMY_MULT[opts.enemies] || 1;
    return {
      name: stageName(i), theme,
      build(b) {
        const r = rng(1000 + i * 7919);
        const ri = (a, z) => a + Math.floor(r() * (z - a + 1));
        const ground = ['rat', 'rat', 'chicken'];
        if (d > 0.04) ground.push('dog', 'chicken');
        if (d > 0.1) ground.push('goat', 'snake');
        if (d > 0.22) ground.push('crab', 'dog');
        if (d > 0.4) ground.push('goat', 'crab', 'snake');
        const enemyType = () => ground[Math.floor(r() * ground.length)];
        const count = (base) => Math.max(1, Math.round(base * mult));
        const targetW = Math.round(120 + d * 110);
        let x = 0, power = 2, cp = false;
        const fruitOrCoins = (fx, row, n) => {
          for (let k = 0; k < n; k++) { if (r() < 0.18) b.fruit(fx + k, row); else b.coins(fx + k, row, 1); }
        };

        const C = {
          flat() {
            const w = ri(4, 8); b.ground(x, x + w);
            if (r() < 0.6) fruitOrCoins(x + 1, ri(9, 10), w - 2);
            if (r() < 0.25 * mult) b.enemy(enemyType(), x + w - 2);
            x += w;
          },
          enemies() {
            const w = ri(10, 14); b.ground(x, x + w);
            const n = Math.min(4, count(1 + d * 2));
            for (let k = 0; k < n; k++) b.enemy(enemyType(), x + 3 + k * 3);
            if (r() < 0.5) b.fruit(x + ri(2, w - 3), 9);
            x += w;
          },
          blocks(force) {
            const w = 10; b.ground(x, x + w);
            const pat = [0, 1, 2, 3, 4].map(() => (r() < 0.5 ? 'B' : '?'));
            if (power > 0 && (force || r() < 0.35)) { pat[2] = 'P'; power--; }
            pat.forEach((c, k) => b.row(x + 2 + k, 9, c));
            if (r() < 0.45) b.row(x + 4, 5, r() < 0.3 ? 'P' : '?');
            if (r() < (0.3 + d * 0.5) * mult) b.enemy(enemyType(), x + 8);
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
            if (r() < 0.8) b.enemy(enemyType(), x + 6);
            b.column(x + 9, ri(2, 3));
            b.fruit(x + 9, 8);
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
              b.row(px, row, 'X', len); fruitOrCoins(px, row - 1, len);
              px += len + 2;
              row = row === 11 ? 9 : 11;
            }
            if (d > 0.15) b.enemy('bat', x + 4, 6);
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
            b.row(x + 2, 9, 'B', 6); b.row(x + ri(3, 6), 9, '?');
            fruitOrCoins(x + 2, 6, 6);
            if (r() < 0.7 * mult) b.enemy(enemyType(), x + 9);
            x += w;
          },
          bats() {
            const w = ri(10, 13); b.ground(x, x + w);
            const n = Math.min(3, count(1 + d));
            for (let k = 0; k < n; k++) b.enemy('bat', x + 3 + k * 4, ri(7, 9));
            b.coins(x + 2, 11, w - 4);
            x += w;
          },
        };
        const pool = ['flat', 'enemies', 'enemies', 'blocks', 'blocks', 'pit', 'pillars', 'stairs', 'bricks', 'bricks'];
        if (d > 0.08) pool.push('platforms', 'spikes', 'pit', 'enemies');
        if (d > 0.15 || theme === 'soir' || theme === 'nuit') pool.push('bats');
        if (d > 0.4) pool.push('stairGap', 'platforms', 'spikes', 'enemies', 'bats');
        if (d > 0.7) pool.push('stairGap', 'enemies', 'pit');

        b.ground(0, 14); b.start(7); b.coins(10, 10, 3); x = 14;
        C.blocks(true);
        let last = 'blocks';
        while (x < targetW - 30) {
          if (!cp && x > targetW * 0.45) { b.ground(x, x + 8); b.checkpoint(x + 4); b.fruit(x + 6, 10); x += 8; cp = true; last = 'flat'; continue; }
          let c = pool[Math.floor(r() * pool.length)];
          if (c === last && c !== 'enemies') c = 'flat';
          C[c]();
          last = c;
        }
        b.ground(x, x + 24);
        if (d > 0.2) b.enemy(enemyType(), x + 3);
        b.stairsUp(x + 6, 8);
        b.flag(x + 20);
        b.end(x + 24);
      },
    };
  }

  function buildLevel(def) {
    const MAXW = 420;
    const grid = [];
    for (let y = 0; y < ROWS; y++) grid.push(new Array(MAXW).fill('.'));
    const L = { grid, w: MAXW, enemies: [], fruits: [], start: 3, cp: null, flag: MAXW - 8, theme: THEMES[def.theme], name: def.name };
    const set = (x, y, c) => { if (x >= 0 && x < MAXW && y >= 0 && y < ROWS) grid[y][x] = c; };
    const free = (x, y) => grid[y] && grid[y][x] === '.';
    const b = {
      ground(a, z, h = 2) { for (let x = a; x < z; x++) for (let y = ROWS - h; y < ROWS; y++) set(x, y, '#'); },
      row(x, y, c, n = 1) { for (let i = 0; i < n; i++) set(x + i, y, c); },
      coins(x, y, n = 1) { for (let i = 0; i < n; i++) if (free(x + i, y)) set(x + i, y, 'o'); },
      fruit(x, y) { if (free(x, y)) L.fruits.push({ tx: x, ty: y }); },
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
  if (save.v !== 3) { save.unlocked = Math.min(N_STAGES, ((save.unlocked || 1) - 1) * PER_WORLD + 1); save.v = 3; store.set('borila-save', save); }
  if (!CHARS.find((c) => c.id === save.char)) save.char = 'talata';
  const G = {
    state: 'title', level: 0, lvl: null, score: 0, coins: 0, fruits: 0, lives: 3,
    cpReached: false, keep: null, timer: 0, frame: 0, phase: '', clearTick: 0, shake: 0,
    char: CHARS.find((c) => c.id === save.char), rebinding: null, optsFrom: 'title',
  };
  let player = null, enemies = [], items = [], particles = [], texts = [], fireballs = [];
  let traffic = [], birds = [];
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
    const D = ENEMY[d.type];
    const y = D.fly ? d.row * T : d.row * T - D.h;
    return {
      type: d.type, x: d.tx * T + 1, y, baseY: y, w: D.w, h: D.h,
      vx: -D.speed, vy: 0, onGround: false, active: false, t: Math.random() * 100,
      dead: false, mode: '', deadTimer: 0, anim: Math.random() * 20,
    };
  }

  function newPlayer(tx) {
    const p = {
      x: tx * T + 2, y: 13 * T - 14, w: 12, h: 14, vx: 0, vy: 0,
      onGround: false, facing: 1, inv: 0, coyote: 0, jumpBuf: 0, canDouble: false, anim: 0,
      double: false, fire: false, starT: 0, magnetT: 0, boltT: 0, fireCd: 0,
      happyT: 0, bubble: '', wasGround: true,
    };
    if (G.keep) { p.double = G.keep.double; p.fire = G.keep.fire; }
    if (G.char.startPower) p.double = true;
    if (G.char.startFire) p.fire = true;
    if (opts.superMode) { p.double = true; p.fire = true; }
    return p;
  }

  function makeAmbient() {
    const r = rng(G.level * 31 + 5);
    const COLS = ['#f1c40f', '#e74c3c', '#ecf0f1', '#3498db', '#2ecc71', '#95a5a6', '#f39c12'];
    traffic = [];
    for (let i = 0; i < 5; i++) {
      traffic.push({ x: r() * 900, speed: (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.7), kind: r() < 0.5 ? 'moto' : 'car', color: COLS[(r() * COLS.length) | 0] });
    }
    birds = [];
    for (let i = 0; i < 4; i++) birds.push({ x: r() * 600, y: 25 + r() * 60, speed: 0.3 + r() * 0.4, phase: r() * 10 });
  }

  function loadLevel(i, fromCp) {
    G.level = i;
    G.lvl = buildLevel(stageDef(i));
    setTheme(G.lvl.theme);
    if (!fromCp) G.cpReached = false;
    const sx = G.cpReached && G.lvl.cp != null ? G.lvl.cp : G.lvl.start;
    player = newPlayer(sx);
    enemies = G.lvl.enemies.filter((e) => !(G.cpReached && e.tx < sx + 6)).map(makeEnemy);
    items = G.lvl.fruits.filter((f) => !(G.cpReached && f.tx < sx)).map((f) => ({
      kind: 'fruit', type: FRUIT_IDS[(f.tx * 7 + f.ty) % FRUIT_IDS.length],
      x: f.tx * T + 2, y: f.ty * T + 2, w: 12, h: 12, vx: 0, vy: 0, emerge: 0, fixed: true, t: f.tx,
    }));
    particles = []; texts = []; fireballs = []; bumps = new Map();
    makeAmbient();
    cam.x = clamp(player.x - viewW * 0.4, 0, G.lvl.w * T - viewW);
  }

  function startLevel(i, fromCp = false) {
    loadLevel(i, fromCp);
    G.state = 'playing';
    hideMenu();
    const w = Math.floor(i / PER_WORLD);
    showBanner(`Monde ${w + 1}-${(i % PER_WORLD) + 1}`, WORLDS[w]);
    updateHUD();
    Music.start();
  }

  function newGame(level = 0) {
    G.score = 0; G.coins = 0; G.fruits = 0; G.lives = G.char.lives || 3; G.keep = null; G.cpReached = false;
    startLevel(level);
  }

  // =====================================================================
  //  Entrées : clavier (touches personnalisables) + écran tactile
  // =====================================================================
  const keys = { left: false, right: false, jump: false, fire: false };
  const touch = { left: false, right: false, jump: false, fire: false };
  let jumpPressed = false, firePressed = false;
  const input = {
    get left() { return keys.left || touch.left; },
    get right() { return keys.right || touch.right; },
    get jump() { return keys.jump || touch.jump; },
    get fire() { return keys.fire || touch.fire; },
  };
  const FIXED_KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump' };
  function actionFor(code) {
    for (const a in opts.keys) if (opts.keys[a] === code) return a;
    return FIXED_KEYS[code];
  }
  const keyLabel = (code) => ({ Space: 'Espace', ShiftLeft: 'Maj', ShiftRight: 'Maj', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: 'Entrée' }[code] || code.replace(/^Key|^Digit/, ''));

  window.addEventListener('keydown', (e) => {
    Sound.unlock();
    if (G.rebinding) {
      e.preventDefault();
      if (e.code !== 'Escape') { opts.keys[G.rebinding] = e.code; saveOpts(); }
      G.rebinding = null;
      optionsScreen(G.optsFrom);
      return;
    }
    const k = actionFor(e.code);
    if (k) {
      if (k === 'jump' && !keys.jump) jumpPressed = true;
      if (k === 'fire' && !keys.fire) firePressed = true;
      keys[k] = true;
      e.preventDefault();
    }
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
    if (e.code === 'Enter') {
      const btn = document.querySelector('#menu:not(.hidden) button[data-act]');
      if (btn) btn.click();
    }
  });
  window.addEventListener('keyup', (e) => { const k = actionFor(e.code); if (k) keys[k] = false; });

  const touchLayer = $('touch');
  const dpad = $('dpad');
  function rectOf(el, pad) {
    const b = el.getBoundingClientRect();
    return { l: b.left - pad, r: b.right + pad, t: b.top - pad, b: b.bottom + pad };
  }
  const inRect = (t, q) => t.clientX >= q.l && t.clientX <= q.r && t.clientY >= q.t && t.clientY <= q.b;
  function onTouch(e) {
    e.preventDefault();
    Sound.unlock();
    let l = false, r = false, j = false, f = false;
    const W = window.innerWidth;
    const fireOn = document.body.classList.contains('has-fire');
    const fR = fireOn ? rectOf($('bF'), 16) : null;
    const dr = dpad.getBoundingClientRect();
    const mid = dr.left + dr.width / 2;
    for (const t of e.touches) {
      if (opts.touchMode === 'buttons') {
        if (inRect(t, rectOf($('bL'), 14))) l = true;
        else if (inRect(t, rectOf($('bR'), 14))) r = true;
        else if (fR && inRect(t, fR)) f = true;
        else if (inRect(t, rectOf($('bJ'), 18))) j = true;
      } else {
        const moveSide = opts.lefty ? t.clientX > W / 2 : t.clientX < W / 2;
        if (moveSide) { if (t.clientX < mid) l = true; else r = true; }
        else if (fR && inRect(t, fR)) f = true;
        else j = true;
      }
    }
    if (j && !touch.jump) jumpPressed = true;
    if (f && !touch.fire) firePressed = true;
    touch.left = l; touch.right = r; touch.jump = j; touch.fire = f;
    $('bL').classList.toggle('on', l);
    $('bR').classList.toggle('on', r);
    $('bJ').classList.toggle('on', j);
    $('bF').classList.toggle('on', f);
  }
  document.addEventListener('touchend', () => Sound.unlock());
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((ev) =>
    touchLayer.addEventListener(ev, onTouch, { passive: false }));
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (!(e.target.closest && e.target.closest('#menu'))) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());

  function applyOpts() {
    const body = document.body;
    body.classList.toggle('lefty', !!opts.lefty);
    body.classList.toggle('mode-buttons', opts.touchMode === 'buttons');
    body.style.setProperty('--btn-scale', { S: 0.8, M: 1, L: 1.25 }[opts.btnSize] || 1);
    body.style.setProperty('--btn-op', opts.btnOpacity);
    Sound.applyVolumes();
  }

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
  function burst(x, y, color, n = 8, speed = 2, grav = 0.15, life = 30, size = 2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, grav, life, max: life, color, size });
    }
  }
  function dust(x, y, n = 4, dir = 0) {
    for (let i = 0; i < n; i++) {
      particles.push({ x: x + Math.random() * 6 - 3, y: y - Math.random() * 2, vx: dir * 0.4 + (Math.random() - 0.5) * 0.8, vy: -Math.random() * 0.6,
        grav: -0.01, life: 22, max: 22, color: 'rgba(214,184,162,0.8)', size: 2 + (Math.random() < 0.4 ? 1 : 0) });
    }
  }
  function smoke(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      particles.push({ x: x + Math.random() * 10 - 5, y: y + Math.random() * 6 - 3, vx: (Math.random() - 0.5) * 0.6, vy: -0.4 - Math.random() * 0.6,
        grav: -0.005, life: 45, max: 45, color: 'rgba(70,70,70,0.7)', size: 3 });
    }
  }
  function floatText(x, y, text) { texts.push({ x, y, text, life: 45 }); }
  function addScore(n, x, y) {
    G.score += n;
    if (x != null) floatText(x, y, String(n));
    updateHUD();
  }
  function oneUp(x, y) { G.lives++; Sound.oneup(); floatText(x, y - 10, '1UP'); }
  function addCoin(x, y) {
    G.coins++;
    G.score += 10;
    Sound.coin();
    if (G.coins >= 100) { G.coins -= 100; oneUp(x, y); }
    burst(x, y, '#ffe066', 5, 1.5, 0.05, 18);
    updateHUD();
  }
  function coinPop(tx, ty) {
    particles.push({ kind: 'coin', x: tx * T + 3, y: ty * T - 12, vx: 0, vy: -4, grav: 0.3, life: 26, max: 26 });
  }
  function rejoice(text) {
    player.happyT = 75;
    player.bubble = text;
  }

  // =====================================================================
  //  Logique
  // =====================================================================
  function hurtPlayer() {
    const p = player;
    if (p.inv > 0 || p.starT > 0 || G.state !== 'playing') return;
    if (p.double || p.fire) {
      p.double = false; p.fire = false;
      p.inv = 100;
      Sound.hurt();
      G.shake = 10;
      burst(p.x + 6, p.y + 7, '#ffd23f', 14, 2.5);
      updateHUD();
    } else {
      killPlayer();
    }
  }

  function killPlayer() {
    G.state = 'dying';
    G.timer = 130;
    G.keep = null;
    G.shake = 14;
    player.vy = -5.5;
    player.vx = 0;
    Music.stop();
    Sound.die();
  }

  function killEnemy(e, mode) {
    const D = ENEMY[e.type];
    e.dead = true;
    e.mode = mode;
    e.deadTimer = mode === 'stomp' ? 30 : 90;
    if (mode !== 'stomp') { e.vy = -3.5; e.vx = player.x < e.x ? 1 : -1; }
    if (mode === 'burn') { smoke(e.x + 7, e.y + 4, 10); burst(e.x + 7, e.y + 4, '#ff8c00', 10, 2, 0.1, 25); Sound.burn(); G.shake = 6; }
    addScore(D.score * (mode === 'stomp' ? 1 : 2), e.x + 2, e.y - 4);
  }

  function spawnItem(tx, ty, kind, type) {
    items.push({ kind, type, x: tx * T + 2, y: ty * T, w: 12, h: 12, vx: 0, vy: 0, emerge: 32, dir: player.facing || 1, fixed: kind === 'fruit', t: 0 });
    Sound.sprout();
  }
  function randomPower() { return weighted(Math.random(), POWERS); }
  function randomFruit() { return FRUIT_IDS[(Math.random() * FRUIT_IDS.length) | 0]; }

  function bumpTile(tx, ty) {
    const grid = G.lvl.grid;
    const c = grid[ty][tx];
    const key = tx + ',' + ty;
    const r = Math.random();
    if (c === '?') {
      grid[ty][tx] = 'U'; bumps.set(key, 10);
      if (r < 0.5) { coinPop(tx, ty); addCoin(tx * T + 8, ty * T - 8); }
      else if (r < 0.82) spawnItem(tx, ty, 'fruit', randomFruit());
      else spawnItem(tx, ty, 'power', randomPower());
    } else if (c === 'P') {
      grid[ty][tx] = 'U'; bumps.set(key, 10);
      spawnItem(tx, ty, 'power', randomPower());
    } else if (c === 'B') {
      // tout le monde casse les parpaings… et ils cachent des récompenses
      grid[ty][tx] = '.';
      for (let i = 0; i < 4; i++) {
        particles.push({ x: tx * T + (i % 2) * 8 + 4, y: ty * T + (i < 2 ? 4 : 12), vx: (i % 2 ? 1.2 : -1.2), vy: i < 2 ? -4 : -2.5,
          grav: 0.25, life: 60, max: 60, color: '#a9a59c', size: 4 });
      }
      dust(tx * T + 8, ty * T + 14, 6);
      Sound.brick();
      G.shake = 4;
      addScore(50);
      if (r < 0.35) { coinPop(tx, ty); addCoin(tx * T + 8, ty * T - 8); }
      else if (r < 0.6) spawnItem(tx, ty, 'fruit', randomFruit());
      else if (r < 0.75) spawnItem(tx, ty, 'power', randomPower());
    } else {
      Sound.bump();
    }
    for (const e of enemies) {
      if (!e.dead && e.x + e.w > tx * T && e.x < tx * T + T && Math.abs(e.y + e.h - ty * T) < 3) killEnemy(e, 'flip');
    }
    if (ty > 0 && grid[ty - 1][tx] === 'o') { grid[ty - 1][tx] = '.'; coinPop(tx, ty - 1); addCoin(tx * T + 8, (ty - 1) * T); }
  }

  function collect(it) {
    const p = player;
    it.gone = true;
    if (it.kind === 'fruit') {
      G.fruits++;
      Sound.fruit();
      addScore(300, it.x, it.y - 6);
      burst(it.x + 6, it.y + 6, '#ff70a6', 10, 2, 0.05, 25);
      if (G.fruits % 10 === 0) oneUp(it.x, it.y);
      rejoice(THANKS[(Math.random() * THANKS.length) | 0]);
      return;
    }
    const P = POWERS[it.type];
    if (it.type === 'mangue') { p.double = true; p.canDouble = true; }
    else if (it.type === 'piment') p.fire = true;
    else if (it.type === 'etoile') p.starT = P.time;
    else if (it.type === 'aimant') p.magnetT = P.time;
    else if (it.type === 'eclair') p.boltT = P.time;
    Sound.power();
    addScore(1000, it.x, it.y - 6);
    burst(it.x + 6, it.y + 6, '#ffd23f', 20, 3);
    showBanner(`${P.emoji} ${P.name}`, P.desc);
    rejoice('Super !');
    updateHUD();
  }

  function shoot() {
    const p = player;
    if (!p.fire || p.fireCd > 0 || fireballs.length >= 3) return;
    fireballs.push({ x: p.facing > 0 ? p.x + p.w : p.x - 8, y: p.y + 4, w: 8, h: 8, vx: p.facing * 3.8, vy: 1, life: 110 });
    p.fireCd = 12;
    Sound.fire();
  }

  function updatePlayer() {
    const p = player;
    const ch = G.char;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const boost = p.boltT > 0 ? 1.4 : 1;
    const MAXV = 2.3 * ch.speed * boost;
    if (dir) {
      let acc = (p.onGround ? 0.16 : 0.12) * ch.speed * boost;
      if (Math.sign(p.vx) === -dir) {
        acc += p.onGround ? 0.2 : 0.06;
        if (p.onGround && Math.abs(p.vx) > 1.5 && G.frame % 3 === 0) dust(p.x + 6, p.y + p.h, 1, -dir);
      }
      p.vx = clamp(p.vx + dir * acc, -MAXV, MAXV);
      p.facing = dir;
    } else {
      const f = p.onGround ? 0.2 : 0.04;
      p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
    }

    // Saut : tampon + temps de grâce + double saut
    if (jumpPressed) p.jumpBuf = 7;
    if (p.onGround) { p.coyote = 6; p.canDouble = p.double; } else if (p.coyote > 0) p.coyote--;
    if (p.jumpBuf > 0) {
      if (p.coyote > 0) {
        p.vy = -5.4 * ch.jump; p.coyote = 0; p.jumpBuf = 0; p.onGround = false;
        Sound.jump();
        dust(p.x + 6, p.y + p.h, 3);
      } else if (jumpPressed && p.canDouble) {
        p.vy = -5 * ch.jump; p.canDouble = false; p.jumpBuf = 0;
        Sound.djump();
        burst(p.x + 6, p.y + 14, '#ffe08a', 10, 1.5, 0.05, 20);
      } else {
        p.jumpBuf--;
      }
    }
    if (firePressed) shoot();
    if (p.fireCd > 0) p.fireCd--;

    const grav = p.vy < 0 ? (input.jump ? 0.27 : 0.75) : 0.42;
    p.vy = Math.min(p.vy + grav, 6.5);
    const fallSpeed = p.vy;

    if (moveX(p)) p.vx = 0;
    const head = moveY(p);
    if (head) bumpTile(head[0], head[1]);
    if (p.onGround && !p.wasGround && fallSpeed > 3) dust(p.x + 6, p.y + p.h, 6);
    p.wasGround = p.onGround;
    if (p.onGround && Math.abs(p.vx) > 2 && G.frame % 10 === 0) dust(p.x + 6 - p.facing * 4, p.y + p.h, 1, -p.facing);

    if (p.inv > 0) p.inv--;
    if (p.happyT > 0) p.happyT--;
    const hadTimed = p.starT || p.magnetT || p.boltT;
    if (p.starT > 0) p.starT--;
    if (p.magnetT > 0) p.magnetT--;
    if (p.boltT > 0) { p.boltT--; if (G.frame % 3 === 0) particles.push({ x: p.x + 6, y: p.y + 4 + Math.random() * 8, vx: -p.facing * 0.5, vy: 0, grav: 0, life: 12, max: 12, color: '#ffea00', size: 2 }); }
    if (hadTimed && !(p.starT || p.magnetT || p.boltT)) updateHUD();
    if (G.frame % 15 === 0) updatePowersHUD();
    p.anim += Math.abs(p.vx);

    if ((p.double || p.fire || p.starT) && G.frame % 6 === 0) {
      particles.push({ x: p.x + Math.random() * 12, y: p.y + Math.random() * 14, vx: 0, vy: -0.3, grav: 0, life: 20, max: 20, color: p.starT ? `hsl(${G.frame * 8 % 360},90%,70%)` : '#fff3b0', size: 1 });
    }

    // pièces (aimant), fruits et fers à béton
    const reach = p.magnetT > 0 ? 56 : ch.magnet ? 40 : 0;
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
          if (p.inv <= 0 && p.starT <= 0) { hurtPlayer(); if (G.state === 'playing') p.vy = -4.5; }
        }
      }
    }

    if (p.y > VIEW_H + 16) { p.double = false; p.fire = false; p.inv = 0; p.starT = 0; killPlayer(); return; }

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
        if (e.x < cam.x + viewW + 40) e.active = true; else continue;
      }
      const D = ENEMY[e.type];
      e.anim++; e.t++;
      if (e.dead) {
        e.deadTimer--;
        if (e.mode !== 'stomp') { e.vy += 0.3; e.y += e.vy; e.x += e.vx; }
        if (e.mode === 'burn' && G.frame % 4 === 0) smoke(e.x + 7, e.y + 4, 1);
        continue;
      }
      if (D.fly) {
        e.x += e.vx;
        const fx = e.vx > 0 ? e.x + e.w : e.x;
        if (solidAt(Math.floor(fx / T), Math.floor((e.y + e.h / 2) / T)) || e.t % 240 === 0) e.vx = -e.vx;
        e.y = e.baseY + Math.sin(e.t / 22) * 14;
      } else {
        if (D.chase && Math.abs(p.x - e.x) < 150 && Math.abs(p.y - e.y) < 48 && e.onGround) {
          e.vx = Math.sign(p.x - e.x || 1) * D.speed * 1.4;
        }
        if (D.hop && e.onGround && Math.random() < 0.012) { e.vy = -3.2; e.vx = -e.vx; }
        e.vy = Math.min(e.vy + 0.35, 6);
        if (moveX(e)) e.vx = -e.vx;
        moveY(e);
        if (D.edge && e.onGround) {
          const fx = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
          if (!solidAt(Math.floor(fx / T), Math.floor((e.y + e.h + 2) / T))) e.vx = -e.vx;
        }
        if (e.y > VIEW_H + 32) { e.dead = true; e.deadTimer = 0; continue; }
      }

      if (G.state === 'playing' && overlap(p, e)) {
        if (p.starT > 0) { killEnemy(e, 'flip'); continue; }
        const stomp = p.vy > 0 && p.y + p.h - e.y < 9;
        if (D.stomp && stomp) {
          killEnemy(e, 'stomp');
          p.vy = input.jump ? -6.2 : -3.8;
          p.canDouble = p.double;
          Sound.stomp();
          G.shake = 3;
          burst(e.x + 7, e.y + 4, '#bdb6ae', 8, 1.8);
        } else {
          hurtPlayer();
        }
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.dead || !a.active || ENEMY[a.type].fly) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.dead || !b.active || ENEMY[b.type].fly || !overlap(a, b)) continue;
        if (a.x < b.x) { a.vx = -Math.abs(a.vx); b.vx = Math.abs(b.vx); } else { a.vx = Math.abs(a.vx); b.vx = -Math.abs(b.vx); }
      }
    }
    enemies = enemies.filter((e) => !e.dead || e.deadTimer > 0);
  }

  function updateFireballs() {
    for (const f of fireballs) {
      f.vy = Math.min(f.vy + 0.35, 5);
      if (moveX(f)) { f.life = 0; smoke(f.x + 4, f.y + 4, 3); continue; }
      moveY(f);
      if (f.onGround) f.vy = -2.8;
      if (--f.life <= 0 || f.y > VIEW_H || f.x < cam.x - 20 || f.x > cam.x + viewW + 20) { f.life = 0; continue; }
      if (G.frame % 2 === 0) particles.push({ x: f.x + 4, y: f.y + 4, vx: 0, vy: -0.2, grav: 0, life: 10, max: 10, color: '#ff8c00', size: 2 });
      for (const e of enemies) {
        if (!e.dead && e.active && overlap(f, e)) { killEnemy(e, 'burn'); f.life = 0; break; }
      }
    }
    fireballs = fireballs.filter((f) => f.life > 0);
  }

  function updateItems() {
    for (const it of items) {
      it.t++;
      if (it.emerge > 0) {
        it.y -= 0.5; it.emerge--;
        if (it.emerge <= 0 && !it.fixed) it.vx = (it.type === 'etoile' ? 1.3 : 0.9) * it.dir;
        continue;
      }
      if (!it.fixed) {
        it.vy = Math.min(it.vy + 0.3, 5);
        if (moveX(it)) it.vx = -it.vx;
        moveY(it);
        if (it.onGround) it.vy = it.type === 'etoile' ? -4.5 : -2.5;
        if (it.y > VIEW_H + 20) it.gone = true;
      }
      if (G.state === 'playing' && overlap(player, it)) collect(it);
    }
    items = items.filter((i) => !i.gone);
  }

  function updateEffects() {
    for (const pt of particles) { pt.vy += pt.grav; pt.x += pt.vx; pt.y += pt.vy; pt.life--; }
    particles = particles.filter((p) => p.life > 0);
    if (particles.length > 400) particles.splice(0, particles.length - 400);
    for (const t of texts) { t.y -= 0.5; t.life--; }
    texts = texts.filter((t) => t.life > 0);
    for (const [k, v] of bumps) { if (v <= 1) bumps.delete(k); else bumps.set(k, v - 1); }
    for (const v of traffic) v.x += v.speed;
    for (const b of birds) { b.x += b.speed; b.phase += 0.15; }
    if (G.shake > 0) G.shake--;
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
        updateEffects();
        break;
      case 'playing':
        updatePlayer();
        if (G.state === 'playing' || G.state === 'clear') updateEnemies();
        updateFireballs();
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
        updateEnemies(); updateFireballs(); updateEffects();
        if (G.phase === 'slide') {
          p.vy = 2.5; moveY(p);
          if (p.onGround || ++G.timer > 90) { G.phase = 'walk'; G.timer = 0; p.facing = 1; }
        } else if (G.phase === 'walk') {
          p.x += 4; p.vx = 1.2; G.phase = 'walking';
        } else if (G.phase === 'walking') {
          p.vy = Math.min(p.vy + 0.4, 6);
          p.vx = G.timer > 70 ? 0 : 1.2;
          moveX(p); moveY(p); p.anim += p.vx;
          G.timer++;
          if (G.timer === 30) showBanner(`${stageName(G.level)} : réussi !`, `Score : ${G.score}`);
          if (G.timer === 71) rejoice('Yes !');
          if (p.happyT > 0) p.happyT--;
          if (G.timer > 150) levelDone();
        }
        updateCamera();
        break;
      }
      default: break;
    }
    jumpPressed = false;
    firePressed = false;
  }

  function levelDone() {
    G.keep = { double: player.double, fire: player.fire };
    G.cpReached = false;
    const next = G.level + 1;
    if (next >= N_STAGES) { victory(); return; }
    save.unlocked = Math.max(save.unlocked, next + 1);
    store.set('borila-save', save);
    startLevel(next);
  }

  // =====================================================================
  //  Rendu
  // =====================================================================
  function drawVehicle(v, sx, night) {
    const y = 206;
    if (v.kind === 'car') {
      ctx.fillStyle = v.color; ctx.fillRect(sx, y - 9, 26, 6); ctx.fillRect(sx + 6, y - 14, 13, 6);
      ctx.fillStyle = night ? '#ffd27a' : '#9ec9ff'; ctx.fillRect(sx + 8, y - 13, 4, 4); ctx.fillRect(sx + 13, y - 13, 4, 4);
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(sx + 6, y - 2, 2.5, 0, Math.PI * 2); ctx.arc(sx + 20, y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
      if (night) { ctx.fillStyle = 'rgba(255,240,180,0.9)'; ctx.fillRect(v.speed > 0 ? sx + 25 : sx - 1, y - 8, 2, 2); }
    } else {
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(sx + 2, y - 2, 2.5, 0, Math.PI * 2); ctx.arc(sx + 14, y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = v.color; ctx.fillRect(sx + 3, y - 7, 10, 3);
      ctx.fillStyle = '#2b2522'; ctx.fillRect(sx + 6, y - 14, 4, 7);
      ctx.fillStyle = v.color; ctx.fillRect(sx + 6, y - 18, 4, 4); // casque
      if (night) { ctx.fillStyle = 'rgba(255,240,180,0.9)'; ctx.fillRect(v.speed > 0 ? sx + 15 : sx - 2, y - 7, 2, 2); }
    }
  }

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
    ctx.fillStyle = th.stars ? '#5a5f80' : '#3a3530'; // oiseaux
    for (const b of birds) {
      const sx = ((b.x - cx * 0.08) % (viewW + 40) + viewW + 40) % (viewW + 40) - 20;
      const up = Math.sin(b.phase) > 0 ? 1 : 0;
      ctx.fillRect(sx, b.y + up, 2, 1); ctx.fillRect(sx + 2, b.y + 1, 1, 1); ctx.fillRect(sx + 3, b.y + up, 2, 1);
    }
    layer(bg.far, 0.2);
    layer(bg.street, 0.45);
    const span = viewW + 160; // circulation : voitures et motos
    for (const v of traffic) {
      const sx = ((v.x - cx * 0.45) % span + span) % span - 80;
      drawVehicle(v, sx, !!th.stars);
    }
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
    const fx = G.lvl.flag * T - cx;
    if (fx > -40 && fx < viewW + 40) {
      ctx.fillStyle = '#e9ecef'; ctx.fillRect(fx + 7, 2 * T, 2, 10 * T);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(fx + 8, 2 * T - 2, 4, 0, Math.PI * 2); ctx.fill();
      let fy = 2 * T + 4;
      if (G.state === 'clear') fy = Math.min(fy + G.clearTick * 2, 9 * T);
      const wave = Math.round(Math.sin(G.frame / 8));
      ['#009460', '#fcd116', '#ce1126'].forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(fx + 7 - 24 + k * 8, fy + (k === 1 ? wave : 0), 8, 15); });
    }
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

  // ombre portée au sol (réalisme)
  function shadow(cx, midX, bottom, w) {
    const tx = Math.floor(midX / T);
    const startRow = Math.max(0, Math.floor(bottom / T));
    for (let ty = startRow; ty < ROWS && ty < startRow + 5; ty++) {
      if (solidAt(tx, ty)) {
        const dist = ty * T - bottom;
        const a = clamp(0.32 - dist / 160, 0.05, 0.32);
        ctx.fillStyle = `rgba(40,20,10,${a})`;
        ctx.beginPath(); ctx.ellipse(midX - cx, ty * T, Math.max(2, w / 2 * (1 - dist / 200)), 2, 0, 0, Math.PI * 2); ctx.fill();
        return;
      }
    }
  }

  function drawEntities(cx) {
    for (const it of items) {
      const bob = it.fixed && it.emerge <= 0 ? Math.round(Math.sin(it.t / 15) * 1.5) : 0;
      if (it.kind === 'power') {
        ctx.fillStyle = `rgba(255,240,150,${0.25 + Math.sin(it.t / 6) * 0.1})`;
        ctx.beginPath(); ctx.arc(it.x + 6 - cx, it.y + 6, 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.drawImage(SPR.icons[it.type], Math.round(it.x - 2 - cx), Math.round(it.y - 2 + bob));
    }
    for (const e of enemies) {
      if (!e.active) continue;
      const D = ENEMY[e.type];
      const S = SPR.enemies[e.type];
      const face = e.vx > 0 ? 'r' : 'l';
      if (!e.dead && !D.fly) shadow(cx, e.x + e.w / 2, e.y + e.h, e.w);
      let img;
      if (e.dead && e.mode === 'burn') img = S.burnt[face];
      else if (e.dead && e.mode === 'stomp') img = S.frames[0][face];
      else img = S.frames[Math.floor(e.anim / (D.fly ? 7 : 9)) % 2][face];
      const ox = Math.round(e.x - 1 - cx);
      const oy = D.fly ? Math.round(e.y - 5) : Math.round(e.y + e.h - (D.foot || 16));
      if (e.dead && e.mode === 'stomp') {
        ctx.drawImage(img, 0, 4, 16, 12, ox - 1, oy + 11, 18, 5); // écrasé
      } else if (e.dead) {
        ctx.save(); ctx.translate(ox, oy + 16); ctx.scale(1, -1); ctx.drawImage(img, 0, 0); ctx.restore();
      } else {
        ctx.drawImage(img, ox, oy);
      }
    }
    for (const f of fireballs) {
      if (G.lvl.theme.stars) { ctx.fillStyle = 'rgba(255,140,0,0.25)'; ctx.beginPath(); ctx.arc(f.x + 4 - cx, f.y + 4, 12, 0, Math.PI * 2); ctx.fill(); }
      ctx.drawImage(SPR.fire[Math.floor(G.frame / 3) % 4], Math.round(f.x - cx), Math.round(f.y));
    }
    const p = player;
    if (G.state !== 'dying') shadow(cx, p.x + p.w / 2, p.y + p.h, 12);
    if (!(p.inv > 0 && Math.floor(p.inv / 4) % 2 === 0)) {
      let pose = 'idle';
      if (G.state === 'dying' || !p.onGround) pose = 'jump';
      else if (Math.abs(p.vx) > 0.25) pose = Math.floor(p.anim / 10) % 2 ? 'walk1' : 'walk2';
      if (p.happyT > 0 && p.onGround && Math.abs(p.vx) < 0.8 && G.state !== 'dying') pose = 'happy';
      const img = SPR.chars[G.char.id][pose][p.facing < 0 ? 'l' : 'r'];
      const x = Math.round(p.x - 2 - cx), y = Math.round(p.y - 2);
      if (p.starT > 0) {
        ctx.fillStyle = `hsla(${G.frame * 10 % 360},90%,60%,0.4)`;
        ctx.beginPath(); ctx.arc(x + 8, y + 9, 12, 0, Math.PI * 2); ctx.fill();
      } else if (p.double || p.fire) {
        ctx.fillStyle = p.fire ? 'rgba(255,120,40,0.22)' : 'rgba(255,210,63,0.25)';
        ctx.beginPath(); ctx.arc(x + 8, y + 9, 11 + Math.sin(G.frame / 6), 0, Math.PI * 2); ctx.fill();
      }
      if (G.state === 'dying') {
        ctx.save(); ctx.translate(x, y + 16); ctx.scale(1, -1); ctx.drawImage(img, 0, 0); ctx.restore();
      } else {
        ctx.drawImage(img, x, y);
      }
      // bulle de remerciement
      if (p.happyT > 0 && G.state !== 'dying') {
        ctx.font = 'bold 7px -apple-system, sans-serif';
        const tw = Math.ceil(ctx.measureText(p.bubble).width) + 8;
        const bx = clamp(x + 8 - tw / 2, 2, viewW - tw - 2), by = y - 16;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, tw, 11); ctx.fillRect(bx + 1, by - 1, tw - 2, 13);
        ctx.fillRect(x + 6, by + 11, 3, 2); ctx.fillRect(x + 7, by + 13, 1, 1);
        ctx.fillStyle = '#1e1410'; ctx.textAlign = 'center'; ctx.fillText(p.bubble, bx + tw / 2, by + 8);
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
    ctx.save();
    if (G.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * G.shake * 0.6), Math.round((Math.random() - 0.5) * G.shake * 0.6));
    drawBackground(cx);
    drawTiles(cx);
    drawFlagAndCheckpoint(cx);
    if (G.state !== 'title') drawEntities(cx);
    drawEffects(cx);
    ctx.restore();
  }

  // =====================================================================
  //  Interface (HUD, menus, bannières)
  // =====================================================================
  const portraits = {};
  function portrait(id, pose = 'idle') {
    const k = id + pose;
    if (!portraits[k]) {
      const src = SPR.chars[id][pose].r;
      portraits[k] = off(64, 64, (x) => { x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, 64, 64); }).toDataURL();
    }
    return portraits[k];
  }

  const hud = { face: $('hFace'), lives: $('hLives'), coins: $('hCoins'), fruits: $('hFruits'), score: $('hScore'), world: $('hWorld'), powers: $('powers') };
  function updatePowersHUD() {
    const p = player;
    if (!p) return;
    const chips = [];
    if (p.double) chips.push('<span>🥭</span>');
    if (p.fire) chips.push('<span>🌶️</span>');
    if (p.starT > 0) chips.push(`<span>⭐ ${Math.ceil(p.starT / 60)}</span>`);
    if (p.magnetT > 0) chips.push(`<span>🧲 ${Math.ceil(p.magnetT / 60)}</span>`);
    if (p.boltT > 0) chips.push(`<span>⚡ ${Math.ceil(p.boltT / 60)}</span>`);
    const html = chips.join('');
    if (hud.powers.innerHTML !== html) hud.powers.innerHTML = html;
    document.body.classList.toggle('has-fire', !!p.fire);
  }
  function updateHUD() {
    hud.face.src = portrait(G.char.id);
    hud.lives.textContent = '× ' + Math.max(0, G.lives);
    hud.coins.textContent = '× ' + String(G.coins).padStart(2, '0');
    hud.fruits.textContent = '× ' + G.fruits;
    hud.score.textContent = String(G.score).padStart(6, '0');
    hud.world.textContent = stageName(G.level);
    updatePowersHUD();
  }

  let bannerTimer = null;
  function showBanner(title, sub) {
    const b = $('banner');
    b.innerHTML = `<strong>${esc(title)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}`;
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
    else if (act === 'retry') { G.lives = G.char.lives || 3; G.score = 0; G.coins = 0; G.fruits = 0; G.keep = null; startLevel(G.level); }
    else if (act === 'resume') togglePause();
    else if (act === 'quit') titleScreen();
    else if (act === 'options') optionsScreen(btn.dataset.from || 'title');
    else if (act === 'opts-back') { Music.stop(); G.rebinding = null; if (G.optsFrom === 'pause') pauseScreen(); else titleScreen(); }
    else if (act === 'rebind') { G.rebinding = btn.dataset.key; btn.textContent = 'Appuie sur une touche…'; }
    else if (act === 'listen') { if (Music.playing) Music.stop(); else Music.start(); btn.textContent = Music.playing ? '⏹ Arrêter' : '▶ Écouter'; }
    else if (act === 'music-clear') { Music.stop(); MusicFile.clear(); opts.musicSrc = 'synth'; saveOpts(); optionsScreen(G.optsFrom); }
    else if (act === 'opts-reset') {
      const keep = { musicSrc: opts.musicSrc };
      Object.assign(opts, JSON.parse(JSON.stringify(DEFAULT_OPTS)), keep);
      saveOpts(); applyOpts(); optionsScreen(G.optsFrom);
    }
  });
  menu.addEventListener('input', (e) => {
    const el = e.target;
    const k = el.dataset && el.dataset.opt;
    if (!k) return;
    opts[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
    saveOpts(); applyOpts();
    if (k === 'musicSrc') Music.restart();
    const out = menu.querySelector(`output[data-for="${k}"]`);
    if (out) out.textContent = Math.round(opts[k] * 100) + '%';
  });
  menu.addEventListener('change', (e) => {
    if (e.target.id !== 'musicFile' || !e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    Music.stop();
    MusicFile.set(file, file.name);
    opts.musicSrc = 'file'; saveOpts();
    optionsScreen(G.optsFrom);
  });

  function titleScreen() {
    G.state = 'title';
    Music.stop();
    loadLevel(7 * PER_WORLD, false); // Sangoyah en fond
    cam.x = 0;
    showMenu(`
      <h1>BORILA<br>BORILLA</h1>
      <p class="tag">L'aventure dans les quartiers de Matoto</p>
      <button data-act="play">▶ Jouer</button>
      <button class="small" data-act="options" data-from="title">⚙️ Options</button>
      ${save.best ? `<p class="best">Meilleur score : ${save.best}</p>` : ''}
      <p class="help">${WORLDS.length} quartiers · ${N_STAGES} stages · 5 super-pouvoirs · 8 fruits · 7 animaux<br>
      Écrase rats, chiens, poulets, serpents et chauves-souris. Brûle chèvres et crabes avec le piment !<br>
      Casse les parpaings : ils cachent des fruits et des super-pouvoirs.</p>`, 'title');
  }

  function bar(v) {
    const n = Math.round(clamp((v - 0.9) / 0.25, 0, 1) * 4) + 1;
    return '■'.repeat(n) + '□'.repeat(5 - n);
  }
  function charScreen() {
    const cards = CHARS.map((c) => `
      <button class="card${c.id === G.char.id ? ' sel' : ''}" data-act="char" data-id="${c.id}">
        <img src="${portrait(c.id, c.id === G.char.id ? 'happy' : 'idle')}" alt="">
        <b>${esc(c.name)}</b>
        <span class="stats">Vitesse ${bar(c.speed)}<br>Saut ${bar(c.jump)}</span>
        <em>${esc(c.desc)}</em>
      </button>`).join('');
    showMenu(`<h2>Choisis ton personnage</h2><div class="cards">${cards}</div>
      <button class="small" data-act="quit">← Retour</button>`, 'list');
  }

  function stageScreen() {
    const rows = WORLDS.map((w, wi) => {
      const btns = [0, 1, 2, 3].map((s) => {
        const i = wi * PER_WORLD + s;
        const locked = i >= save.unlocked;
        return `<button class="stage" data-act="level" data-level="${i}" ${locked ? 'disabled' : ''}>${locked ? '🔒' : `${wi + 1}-${s + 1}`}</button>`;
      }).join('');
      return `<div class="world"><span>${wi + 1}. ${esc(w)}</span><div>${btns}</div></div>`;
    }).join('');
    showMenu(`<h2>Choisis ton stage</h2><div class="worlds">${rows}</div>
      <button class="small" data-act="play">← Personnages</button>`, 'list');
  }

  const sel = (k, choices) => `<select data-opt="${k}">${choices.map(([v, l]) => `<option value="${v}" ${opts[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const range = (k, min, max, step) => `<span class="rng"><input type="range" data-opt="${k}" min="${min}" max="${max}" step="${step}" value="${opts[k]}"><output data-for="${k}">${Math.round(opts[k] * 100)}%</output></span>`;
  function optionsScreen(from) {
    G.optsFrom = from;
    const keyRow = (k, label) => `<label>${label}<button class="small key" data-act="rebind" data-key="${k}">${esc(keyLabel(opts.keys[k]))}</button></label>`;
    showMenu(`
      <h2>⚙️ Options</h2>
      <div class="opts">
        <section>
          <h3>🎵 Musique</h3>
          <label>Musique de fond ${sel('musicSrc', [['synth', 'Musique du jeu'], ['file', 'Ma musique']])}</label>
          <label class="filebtn">📂 Importer ma musique (MP3, M4A…)<input type="file" id="musicFile" accept="audio/*"></label>
          <p class="note">${MusicFile.name ? `Fichier : <b>${esc(MusicFile.name)}</b> <button class="small" data-act="music-clear">✕</button>` : 'Aucun fichier. Choisis un morceau sur ton téléphone : il jouera en boucle pendant la partie.'}</p>
          <label>Volume musique ${range('musicVol', 0, 1, 0.05)}</label>
          <label>Volume effets ${range('sfxVol', 0, 1, 0.05)}</label>
          <button class="small" data-act="listen">${Music.playing ? '⏹ Arrêter' : '▶ Écouter'}</button>
        </section>
        <section>
          <h3>🎮 Commandes</h3>
          <label>Tactile ${sel('touchMode', [['zones', 'Grandes zones'], ['buttons', 'Boutons précis']])}</label>
          <label>Mode gaucher <input type="checkbox" data-opt="lefty" ${opts.lefty ? 'checked' : ''}></label>
          <label>Taille des boutons ${sel('btnSize', [['S', 'Petits'], ['M', 'Moyens'], ['L', 'Grands']])}</label>
          <label>Visibilité ${range('btnOpacity', 0.05, 0.8, 0.05)}</label>
          ${keyRow('left', 'Clavier : gauche')}${keyRow('right', 'Clavier : droite')}${keyRow('jump', 'Clavier : sauter')}${keyRow('fire', 'Clavier : feu')}
        </section>
        <section>
          <h3>⚡ Jeu</h3>
          <label>Ennemis ${sel('enemies', [['normal', 'Normal'], ['beaucoup', 'Beaucoup'], ['enorme', 'Énormément']])}</label>
          <label>Mode super-héros (feu + double saut dès le départ) <input type="checkbox" data-opt="superMode" ${opts.superMode ? 'checked' : ''}></label>
          <button class="small" data-act="opts-reset">Réglages par défaut</button>
        </section>
      </div>
      <button data-act="opts-back">✓ OK</button>`, 'list');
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
      <p class="big">${esc(stageName(G.level))} · Score : ${G.score}${rec ? ' — nouveau record !' : ''}</p>
      <button data-act="retry">↻ Réessayer ce stage</button>
      <button class="small" data-act="quit">Menu principal</button>`);
  }

  function victory() {
    G.state = 'won';
    const rec = recordBest();
    save.unlocked = N_STAGES; store.set('borila-save', save);
    Sound.oneup();
    showMenu(`
      <img class="hero" src="${portrait(G.char.id, 'happy')}" alt="">
      <h1>Bravo ${esc(G.char.name)} !</h1>
      <p class="big">Tu as traversé les ${N_STAGES} stages de Matoto 🇬🇳</p>
      <p class="big">Score final : ${G.score} · ${G.fruits} fruits${rec ? ' — nouveau record !' : ''}</p>
      <button data-act="play">↻ Rejouer</button>
      <button class="small" data-act="quit">Menu principal</button>`);
  }

  function pauseScreen() {
    showMenu(`
      <h1>Pause</h1>
      <p class="big">${esc(stageName(G.level))}</p>
      <button data-act="resume">▶ Reprendre</button>
      <button class="small" data-act="options" data-from="pause">⚙️ Options</button>
      <button class="small" data-act="quit">Quitter</button>`);
  }

  function togglePause() {
    if (G.state === 'playing') {
      G.state = 'paused';
      Music.stop();
      pauseScreen();
    } else if (G.state === 'paused') {
      G.state = 'playing';
      jumpPressed = false; firePressed = false;
      G.rebinding = null;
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
      if (MusicFile.audio) MusicFile.audio.pause();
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

  applyOpts();
  resize();
  titleScreen();
  updateHUD();
  requestAnimationFrame(loop);

  // Pour les tests automatisés
  window.__borila = {
    G, CHARS, WORLDS, N_STAGES, keys, opts,
    press() { jumpPressed = true; }, fire() { firePressed = true; }, step: update,
    get player() { return player; }, get enemies() { return enemies; }, get items() { return items; },
    startLevel, newGame, buildLevel, stageDef, collect, spawnItem,
    setChar(id) { G.char = CHARS.find((c) => c.id === id); },
  };
})();
