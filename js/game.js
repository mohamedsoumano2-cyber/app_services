'use strict';
(() => {
  // =====================================================================
  //  Constantes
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

  const SPR = window.KikoSprites.build();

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

  // =====================================================================
  //  Son (Web Audio, synthétisé — aucun fichier à charger)
  // =====================================================================
  const Sound = {
    ctx: null, master: null, muted: store.get('kiko-muted', false),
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
      this.muted = m; store.set('kiko-muted', m);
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

  // Petite musique originale en boucle (gamme pentatonique)
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const Music = {
    timer: null, step: 0, next: 0, tempo: 0.15,
    melody: [72, 0, 69, 0, 67, 69, 72, 0, 74, 0, 72, 69, 67, 0, 64, 0,
             67, 0, 69, 72, 74, 0, 76, 74, 72, 0, 69, 67, 69, 0, 0, 0],
    bass: [48, 0, 55, 0, 53, 0, 57, 0, 50, 0, 57, 0, 55, 0, 52, 0],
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
        this.next += this.tempo;
        this.step++;
      }
    },
  };

  // =====================================================================
  //  Thèmes visuels et tuiles
  // =====================================================================
  const THEMES = {
    day: { sky: ['#4fb9f2', '#c9f0ff'], far: '#9edc9b', near: '#52b356', grass: '#5cd65c', grassDark: '#2e9e3e',
           dirt: '#b9773b', dirtDark: '#8a5326', brick: '#d0603f', brickDark: '#7f3020', cloud: '#ffffff', stars: false },
    dusk: { sky: ['#f76b5c', '#ffc785'], far: '#c97b8e', near: '#7a5f86', grass: '#f0c75e', grassDark: '#b58a2a',
            dirt: '#9c6644', dirtDark: '#6b4226', brick: '#b5543c', brickDark: '#6e2e1e', cloud: '#ffe0cc', stars: false },
    night: { sky: ['#070b22', '#2b3a6b'], far: '#1f2b57', near: '#151f40', grass: '#4ecdc4', grassDark: '#24857f',
             dirt: '#5a4e7c', dirtDark: '#3b3355', brick: '#7a6490', brickDark: '#3e3150', cloud: '#34416e', stars: true },
  };

  let tiles = null;
  let bg = null;

  function makeTiles(th) {
    const r = rng(42);
    const dirt = off(T, T, (x) => {
      x.fillStyle = th.dirt; x.fillRect(0, 0, T, T);
      x.fillStyle = th.dirtDark;
      for (let i = 0; i < 7; i++) x.fillRect((r() * 14) | 0, (r() * 15) | 0, 2, 1);
      x.fillRect(0, 15, T, 1);
    });
    const top = off(T, T, (x) => {
      x.drawImage(dirt, 0, 0);
      x.fillStyle = th.grass; x.fillRect(0, 0, T, 5);
      x.fillStyle = th.grassDark;
      x.fillRect(0, 5, T, 1);
      for (let i = 0; i < 4; i++) x.fillRect(i * 4 + 1, 6, 2, 1);
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(0, 0, T, 1);
    });
    const brick = off(T, T, (x) => {
      x.fillStyle = th.brickDark; x.fillRect(0, 0, T, T);
      for (let row = 0; row < 4; row++) {
        const o = row % 2 ? 4 : 0;
        for (let bx = -8 + o; bx < T; bx += 8) {
          x.fillStyle = th.brick; x.fillRect(bx, row * 4, 7, 3);
          x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(bx, row * 4, 7, 1);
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
      // gemme au centre, qui scintille
      const cols = ['#ffffff', '#bdf2ff', '#4cc9f0', '#bdf2ff'];
      x.fillStyle = cols[f];
      for (let i = 0; i < 4; i++) x.fillRect(8 - i, 4 + i, i * 2, 1);
      for (let i = 0; i < 4; i++) x.fillRect(5 + i, 8 + i, 6 - i * 2, 1);
    }));
    const used = off(T, T, (x) => {
      x.fillStyle = '#3e2a20'; x.fillRect(0, 0, T, T);
      x.fillStyle = '#9b7653'; x.fillRect(1, 1, 14, 14);
      x.fillStyle = '#6e5038'; x.fillRect(1, 14, 14, 1); x.fillRect(14, 1, 1, 14);
      x.fillStyle = '#3e2a20';
      [[3, 3], [12, 3], [3, 12], [12, 12]].forEach(([a, b]) => x.fillRect(a, b, 1, 1));
    });
    const stone = off(T, T, (x) => {
      x.fillStyle = '#4b5560'; x.fillRect(0, 0, T, T);
      x.fillStyle = '#9aa5b1'; x.fillRect(1, 1, 14, 14);
      x.fillStyle = '#cfd8e0'; x.fillRect(1, 1, 14, 2); x.fillRect(1, 1, 2, 14);
      x.fillStyle = '#6c7680'; x.fillRect(1, 13, 14, 2); x.fillRect(13, 1, 2, 14);
    });
    const spikes = off(T, T, (x) => {
      for (let s = 0; s < 4; s++) {
        for (let i = 0; i < 8; i++) {
          const w = Math.max(1, Math.floor(i / 2) * 2);
          x.fillStyle = i < 2 ? '#ffffff' : '#c3ccd6';
          x.fillRect(s * 4 + 2 - w / 2, 8 + i, w || 1, 1);
          x.fillStyle = '#7d8894';
          if (w > 1) x.fillRect(s * 4 + 2 - w / 2 + w - 1, 8 + i, 1, 1);
        }
      }
    });
    const coin = off(10, 12, (x) => {
      x.fillStyle = '#8a5a00'; x.beginPath(); x.ellipse(5, 6, 5, 6, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffd23f'; x.beginPath(); x.ellipse(5, 6, 4, 5, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff3b0'; x.fillRect(3, 3, 1, 5);
      x.fillStyle = '#e0a800'; x.fillRect(6, 4, 1, 4);
    });
    return { dirt, top, brick, bonus, used, stone, spikes, coin };
  }

  function makeBackground(th) {
    const r = rng(7);
    const W = 384;
    const far = off(W, VIEW_H, (x) => {
      x.fillStyle = th.far;
      for (let i = 0; i < 5; i++) {
        const cx = i * 80 + r() * 30, rad = 50 + r() * 40;
        x.beginPath(); x.arc(cx, 205 + rad * 0.3, rad, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.arc(cx + W, 205 + rad * 0.3, rad, 0, Math.PI * 2); x.fill();
      }
      x.fillRect(0, 200, W, 40);
    });
    const near = off(W, VIEW_H, (x) => {
      x.fillStyle = th.near;
      for (let i = 0; i < 7; i++) {
        const cx = i * 60 + r() * 20, rad = 20 + r() * 22;
        x.beginPath(); x.arc(cx, 212, rad, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.arc(cx + W, 212, rad, 0, Math.PI * 2); x.fill();
      }
      x.fillRect(0, 212, W, 30);
    });
    const clouds = off(W, VIEW_H, (x) => {
      if (th.stars) {
        for (let i = 0; i < 70; i++) {
          x.fillStyle = r() < 0.2 ? '#ffe9a8' : '#ffffff';
          x.globalAlpha = 0.4 + r() * 0.6;
          x.fillRect((r() * W) | 0, (r() * 150) | 0, 1, 1);
        }
        x.globalAlpha = 1;
      }
      x.fillStyle = th.cloud;
      for (let i = 0; i < 4; i++) {
        const cx = i * 96 + r() * 40, cy = 30 + r() * 70;
        [[0, 0, 12], [12, -5, 14], [26, 0, 11], [12, 4, 12]].forEach(([dx, dy, rad]) => {
          x.beginPath(); x.arc(cx + dx, cy + dy, rad, 0, Math.PI * 2); x.fill();
        });
      }
    });
    return { far, near, clouds, W, th };
  }

  function setTheme(th) {
    tiles = makeTiles(th);
    bg = makeBackground(th);
  }

  // =====================================================================
  //  Niveaux (construits avec un mini-langage pour rester lisibles)
  // =====================================================================
  const LEVELS = [
    {
      name: 'Prairie Douce', theme: 'day', width: 172,
      build(b) {
        b.ground(0, 41); b.ground(44, 81); b.ground(84, 121); b.ground(124, 172);
        b.start(7);
        b.coins(7, 10, 4);
        b.row(14, 9, '?'); b.row(16, 9, 'B'); b.row(17, 9, 'P'); b.row(18, 9, 'B'); b.row(19, 9, '?');
        b.row(17, 5, '?');
        b.enemy('slime', 23);
        b.column(28, 2); b.column(34, 3);
        b.enemy('slime', 31); b.enemy('slime', 38);
        b.coins(41, 9, 3);
        b.row(48, 9, 'X', 4); b.coins(48, 8, 4);
        b.enemy('hedge', 55);
        b.row(60, 9, 'B', 7); b.row(63, 9, '?'); b.coins(60, 6, 7);
        b.enemy('slime', 67); b.enemy('slime', 70);
        b.checkpoint(76);
        b.coins(81, 10, 3);
        b.stairsUp(88, 4); b.stairsDown(94, 4);
        b.coins(91, 7, 3);
        b.enemy('slime', 101); b.enemy('slime', 104);
        b.row(107, 9, '?'); b.row(109, 9, 'B'); b.row(110, 9, '?'); b.row(111, 9, 'B');
        b.enemy('hedge', 114);
        b.coins(121, 9, 3);
        b.enemy('slime', 130); b.enemy('hedge', 140);
        b.row(134, 9, 'B', 3); b.row(135, 9, '?');
        b.stairsUp(150, 8);
        b.flag(164);
      },
    },
    {
      name: 'Collines du Couchant', theme: 'dusk', width: 192,
      build(b) {
        b.ground(0, 31); b.ground(34, 61); b.ground(79, 120); b.ground(124, 192);
        b.start(7);
        b.coins(6, 10, 4);
        b.row(10, 9, '?'); b.row(12, 9, 'P'); b.row(14, 9, '?');
        b.enemy('slime', 17); b.enemy('slime', 20); b.enemy('hedge', 26);
        b.coins(31, 9, 3);
        b.column(38, 2);
        b.row(42, 9, 'B', 5); b.row(44, 9, '?'); b.coins(42, 8, 1); b.coins(46, 8, 1);
        b.enemy('slime', 48); b.enemy('slime', 50); b.enemy('slime', 52); b.enemy('hedge', 57);
        // grand ravin avec plateformes flottantes
        b.row(63, 11, 'X', 3); b.coins(63, 10, 3);
        b.row(68, 9, 'X', 3); b.coins(68, 8, 3);
        b.row(73, 11, 'X', 3); b.coins(73, 10, 3);
        b.checkpoint(84);
        b.enemy('hedge', 90);
        b.column(95, 3); b.enemy('slime', 98); b.enemy('slime', 101); b.column(105, 4);
        b.enemy('hedge', 100);
        b.row(108, 9, 'B', 5); b.row(110, 9, 'P'); b.coins(108, 6, 5);
        b.stairsUp(116, 4); b.stairsDown(124, 4);
        b.coins(120, 7, 4);
        b.enemy('slime', 132); b.enemy('slime', 134); b.enemy('slime', 136); b.enemy('hedge', 141);
        b.row(145, 9, 'X', 5); b.row(147, 5, '?'); b.coins(145, 8, 5);
        b.enemy('hedge', 158); b.enemy('slime', 163);
        b.stairsUp(170, 8);
        b.flag(184);
      },
    },
    {
      name: 'Nuit Étoilée', theme: 'night', width: 206,
      build(b) {
        b.ground(0, 25); b.ground(29, 40); b.ground(58, 100); b.ground(104, 206);
        b.start(7);
        b.row(8, 9, 'P'); b.coins(5, 10, 2); b.coins(10, 10, 2);
        b.spikes(14, 3); b.enemy('slime', 20);
        b.coins(25, 9, 4);
        b.spikes(33, 3); b.enemy('hedge', 37);
        // escalier céleste au-dessus du vide
        b.row(42, 11, 'X', 2); b.row(46, 9, 'X', 2); b.row(50, 7, 'X', 2); b.row(54, 9, 'X', 2);
        b.coins(50, 6, 2); b.row(51, 3, '?');
        b.checkpoint(62);
        b.enemy('slime', 66); b.enemy('slime', 68); b.enemy('slime', 70);
        b.column(74, 2); b.spikes(76, 3); b.column(80, 3);
        b.enemy('hedge', 84);
        b.row(86, 9, 'B', 7); b.row(88, 9, '?'); b.row(90, 9, 'P'); b.coins(86, 6, 7);
        b.enemy('slime', 95);
        b.coins(100, 9, 4);
        b.enemy('hedge', 110); b.enemy('hedge', 118); b.enemy('slime', 122); b.enemy('hedge', 126);
        b.spikes(131, 8); b.row(133, 10, 'X', 4); b.coins(133, 9, 4);
        b.stairsUp(144, 5); b.stairsDown(153, 5);
        b.coins(149, 6, 4);
        b.enemy('slime', 165); b.enemy('slime', 167); b.enemy('hedge', 172);
        b.row(176, 9, '?', 3); b.row(177, 5, '?');
        b.stairsUp(185, 8);
        b.flag(198);
      },
    },
  ];

  function buildLevel(def) {
    const W = def.width;
    const grid = [];
    for (let y = 0; y < ROWS; y++) grid.push(new Array(W).fill('.'));
    const L = { grid, w: W, enemies: [], start: 3, cp: null, flag: W - 8, theme: THEMES[def.theme], name: def.name };
    const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < ROWS) grid[y][x] = c; };
    const b = {
      ground(a, z, h = 2) { for (let x = a; x < z; x++) for (let y = ROWS - h; y < ROWS; y++) set(x, y, '#'); },
      row(x, y, c, n = 1) { for (let i = 0; i < n; i++) set(x + i, y, c); },
      coins(x, y, n = 1) { for (let i = 0; i < n; i++) set(x + i, y, 'o'); },
      spikes(x, n = 1) { for (let i = 0; i < n; i++) set(x + i, 12, '^'); },
      column(x, h) { for (let i = 0; i < h; i++) set(x, 12 - i, 'X'); },
      stairsUp(x, n) { for (let i = 0; i < n; i++) b.column(x + i, i + 1); },
      stairsDown(x, n) { for (let i = 0; i < n; i++) b.column(x + i, n - i); },
      enemy(type, x, row = 13) { L.enemies.push({ type, tx: x, row }); },
      start(x) { L.start = x; },
      checkpoint(x) { L.cp = x; },
      flag(x) { L.flag = x; set(x, 12, 'X'); },
    };
    def.build(b);
    return L;
  }

  // =====================================================================
  //  État du jeu
  // =====================================================================
  const save = store.get('kiko-save', { best: 0, unlocked: 1 });
  const G = {
    state: 'title', level: 0, lvl: null, score: 0, coins: 0, lives: 3,
    cpReached: false, keepPower: false, timer: 0, frame: 0, phase: '',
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
    const slime = d.type === 'slime';
    const w = 14, h = slime ? 11 : 10;
    return {
      type: d.type, x: d.tx * T + 1, y: d.row * T - h, w, h,
      vx: slime ? -0.45 : -0.6, vy: 0, onGround: false, active: false,
      dead: false, flip: false, deadTimer: 0, anim: Math.random() * 20,
    };
  }

  function newPlayer(tx) {
    return {
      x: tx * T + 2, y: 13 * T - 14, w: 12, h: 14, vx: 0, vy: 0,
      onGround: false, facing: 1, powered: G.keepPower, inv: 0,
      coyote: 0, jumpBuf: 0, canDouble: false, anim: 0,
    };
  }

  function loadLevel(i, fromCp) {
    G.level = i;
    G.lvl = buildLevel(LEVELS[i]);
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
    showBanner(`Monde ${i + 1}`, LEVELS[i].name);
    updateHUD();
    Music.start();
  }

  function newGame(level = 0) {
    G.score = 0; G.coins = 0; G.lives = 3; G.keepPower = false; G.cpReached = false;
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
  // Empêche le zoom / défilement d'iOS
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (e.target.closest && !e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });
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
        if (solidAt(tx, ty) && ty >= 0) { e.y = ty * T - e.h; e.vy = 0; e.onGround = true; break; }
      }
    } else if (e.vy < 0) {
      const ty = Math.floor(e.y / T);
      let best = Infinity;
      for (let tx = left; tx <= right; tx++) {
        if (ty >= 0 && solidAt(tx, ty)) {
          const d = Math.abs(tx * T + T / 2 - (e.x + e.w / 2));
          if (d < best) { best = d; head = [tx, ty]; }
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
            grav: 0.25, life: 60, max: 60, color: G.lvl.theme.brick, size: 4 });
        }
        Sound.brick();
        addScore(50);
      } else {
        bumps.set(key, 10); Sound.bump();
      }
    } else {
      Sound.bump();
    }
    // élimine les ennemis posés sur le bloc
    for (const e of enemies) {
      if (!e.dead && e.x + e.w > tx * T && e.x < tx * T + T && Math.abs(e.y + e.h - ty * T) < 3) killEnemy(e, true);
    }
    // ramasse une pièce posée sur le bloc
    if (ty > 0 && grid[ty - 1][tx] === 'o') { grid[ty - 1][tx] = '.'; coinPop(tx, ty - 1); addCoin(tx * T + 8, (ty - 1) * T); }
  }

  function updatePlayer() {
    const p = player;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const MAXV = 2.3;
    if (dir) {
      let acc = p.onGround ? 0.16 : 0.12;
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
        p.vy = -5.4; p.coyote = 0; p.jumpBuf = 0; p.onGround = false;
        Sound.jump();
      } else if (jumpPressed && p.canDouble) {
        p.vy = -5; p.canDouble = false; p.jumpBuf = 0;
        Sound.djump();
        burst(p.x + 6, p.y + 14, '#bdf2ff', 10, 1.5, 0.05, 20);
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

    // pièces et pics
    const l = Math.floor(p.x / T), r = Math.floor((p.x + p.w - 0.01) / T);
    const t = Math.floor(p.y / T), b = Math.floor((p.y + p.h - 0.01) / T);
    for (let ty = t; ty <= b; ty++) {
      for (let tx = l; tx <= r; tx++) {
        const c = tileAt(tx, ty);
        if (c === 'o') { G.lvl.grid[ty][tx] = '.'; addCoin(tx * T + 8, ty * T + 6); }
        else if (c === '^' && p.y + p.h > ty * T + 9) {
          if (p.inv <= 0) { hurtPlayer(); if (G.state === 'playing') p.vy = -4.5; }
        }
      }
    }

    // tombe dans le vide
    if (p.y > VIEW_H + 16) { player.powered = false; player.inv = 0; killPlayer(); return; }

    // point de contrôle
    if (G.lvl.cp != null && !G.cpReached && p.x > G.lvl.cp * T) {
      G.cpReached = true;
      Sound.checkpoint();
      floatText(G.lvl.cp * T, 9 * T, 'CHECKPOINT');
      burst(G.lvl.cp * T + 8, 10 * T, '#ffe066', 16, 2.5);
    }

    // drapeau d'arrivée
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
      // le hérisson fait demi-tour au bord des plateformes
      if (e.type === 'hedge' && e.onGround) {
        const fx = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
        if (!solidAt(Math.floor(fx / T), Math.floor((e.y + e.h + 2) / T))) e.vx = -e.vx;
      }
      if (e.y > VIEW_H + 32) { e.dead = true; e.deadTimer = 0; continue; }

      if (G.state === 'playing' && overlap(p, e)) {
        const stomp = p.vy > 0 && p.y + p.h - e.y < 9;
        if (e.type === 'slime' && stomp) {
          killEnemy(e, false);
          p.vy = input.jump ? -6.2 : -3.8;
          p.canDouble = p.powered;
          Sound.stomp();
          burst(e.x + 7, e.y + 6, '#c9a3ff', 8, 1.8);
        } else {
          hurtPlayer();
        }
      }
    }
    // les ennemis rebondissent les uns contre les autres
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
      if (it.onGround) it.vy = -2.5; // la gemme rebondit joyeusement
      if (G.state === 'playing' && overlap(player, it)) {
        it.gone = true;
        if (!player.powered) { player.powered = true; player.canDouble = true; }
        Sound.power();
        addScore(1000, it.x, it.y - 6);
        burst(it.x + 6, it.y + 6, '#4cc9f0', 20, 3);
        showBanner('Gemme étoile !', 'Double saut débloqué');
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
      case 'title': {
        cam.x += 0.5;
        if (cam.x > G.lvl.w * T - viewW) cam.x = 0;
        updateEffects();
        break;
      }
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
          if (++G.timer === 30) showBanner('Niveau terminé !', `Score : ${G.score}`);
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
    if (next >= LEVELS.length) { victory(); return; }
    save.unlocked = Math.max(save.unlocked, next + 1);
    store.set('kiko-save', save);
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
      ctx.beginPath(); ctx.arc(viewW - 60, 40, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(viewW - 54, 36, 12, 0, Math.PI * 2); ctx.fill();
    } else if (G.lvl.theme === THEMES.dusk) {
      ctx.fillStyle = 'rgba(255,240,180,0.9)';
      ctx.beginPath(); ctx.arc(viewW * 0.7, 150, 28, 0, Math.PI * 2); ctx.fill();
    }
    const layer = (img, f, dy = 0) => {
      const o = -Math.floor((cx * f) % bg.W);
      for (let x = o; x < viewW; x += bg.W) ctx.drawImage(img, x, dy);
    };
    layer(bg.clouds, 0.1, Math.sin(G.frame / 120) * 2);
    layer(bg.far, 0.25);
    layer(bg.near, 0.5);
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
          case '#': ctx.drawImage(ty > 0 && grid[ty - 1][tx] === '#' ? tiles.dirt : tiles.top, x, y); break;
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
    // drapeau d'arrivée
    const fx = G.lvl.flag * T - cx;
    if (fx > -40 && fx < viewW + 40) {
      ctx.fillStyle = '#e9ecef'; ctx.fillRect(fx + 7, 2 * T, 2, 10 * T);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(fx + 8, 2 * T - 2, 4, 0, Math.PI * 2); ctx.fill();
      let fy = 2 * T + 4;
      if (G.state === 'clear') fy = Math.min(fy + G.clearTick * 2, 9 * T);
      const wave = Math.sin(G.frame / 8) * 2;
      ctx.fillStyle = '#f28c28';
      ctx.beginPath(); ctx.moveTo(fx + 7, fy); ctx.lineTo(fx - 16, fy + 7 + wave); ctx.lineTo(fx + 7, fy + 14); ctx.fill();
      ctx.fillStyle = '#fff4e0'; ctx.fillRect(fx - 4, fy + 5, 4, 4);
    }
    // point de contrôle : une lanterne qui s'allume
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
    for (const it of items) {
      ctx.drawImage(SPR.gem, Math.round(it.x - 2 - cx), Math.round(it.y));
    }
    for (const e of enemies) {
      if (!e.active) continue;
      const face = e.vx > 0 ? 'r' : 'l';
      let img;
      if (e.type === 'slime') img = e.dead && !e.flip ? SPR.slimeFlat[face] : SPR.slime[Math.floor(e.anim / 12) % 2][face];
      else img = SPR.hedge[Math.floor(e.anim / 8) % 2][e.vx > 0 ? 'r' : 'l'];
      const ox = Math.round(e.x - 1 - cx), oy = Math.round(e.y + e.h - 16);
      if (e.flip) {
        ctx.save(); ctx.translate(ox, oy + 16); ctx.scale(1, -1); ctx.drawImage(img, 0, 0); ctx.restore();
      } else {
        ctx.drawImage(img, ox, oy);
      }
    }
    // joueur
    const p = player;
    if (!(p.inv > 0 && Math.floor(p.inv / 4) % 2 === 0)) {
      let pose = 'idle';
      if (G.state === 'dying' || !p.onGround) pose = 'jump';
      else if (Math.abs(p.vx) > 0.25) pose = Math.floor(p.anim / 10) % 2 ? 'walk1' : 'walk2';
      const set = p.powered ? SPR.heroPower : SPR.hero;
      const img = set[pose][p.facing < 0 ? 'l' : 'r'];
      const x = Math.round(p.x - 2 - cx), y = Math.round(p.y - 2);
      if (p.powered) {
        ctx.fillStyle = 'rgba(255,230,120,0.22)';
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
  const hud = { lives: $('hLives'), coins: $('hCoins'), score: $('hScore'), world: $('hWorld') };
  function updateHUD() {
    hud.lives.textContent = '× ' + Math.max(0, G.lives);
    hud.coins.textContent = '× ' + String(G.coins).padStart(2, '0');
    hud.score.textContent = String(G.score).padStart(6, '0');
    hud.world.textContent = (G.level + 1) + '/' + LEVELS.length;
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
  function showMenu(html) {
    menu.innerHTML = html;
    menu.classList.remove('hidden');
    document.body.classList.add('in-menu');
  }
  function hideMenu() {
    menu.classList.add('hidden');
    document.body.classList.remove('in-menu');
  }
  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    Sound.unlock();
    const act = btn.dataset.act;
    if (act === 'play') newGame(0);
    else if (act === 'level') newGame(Number(btn.dataset.level));
    else if (act === 'resume') togglePause();
    else if (act === 'quit') titleScreen();
  });

  function titleScreen() {
    G.state = 'title';
    Music.stop();
    loadLevel(0, false);
    cam.x = 0;
    let levels = '';
    if (save.unlocked > 1) {
      levels = '<div class="levels">' + LEVELS.slice(0, save.unlocked).map((l, i) =>
        `<button class="small" data-act="level" data-level="${i}">${i + 1} · ${l.name}</button>`).join('') + '</div>';
    }
    showMenu(`
      <h1>Kiko<small>l'aventure du petit renard</small></h1>
      <button data-act="play">▶ Jouer</button>
      ${levels}
      ${save.best ? `<p class="best">Meilleur score : ${save.best}</p>` : ''}
      <p class="help">Gauche de l'écran : se déplacer · Droite : sauter<br>
      Saute sur les Gloops violets, évite les hérissons et les pics.<br>
      Trouve la gemme étoile pour le double saut !</p>`);
  }

  function recordBest() {
    if (G.score > save.best) { save.best = G.score; store.set('kiko-save', save); return true; }
    return false;
  }

  function gameOver() {
    G.state = 'over';
    const rec = recordBest();
    showMenu(`
      <h1 class="red">Game Over</h1>
      <p class="big">Score : ${G.score}${rec ? ' — nouveau record !' : ''}</p>
      <button data-act="level" data-level="${G.level}">↻ Réessayer ce monde</button>
      <button class="small" data-act="quit">Menu principal</button>`);
  }

  function victory() {
    G.state = 'won';
    const rec = recordBest();
    save.unlocked = LEVELS.length; store.set('kiko-save', save);
    Sound.oneup();
    showMenu(`
      <h1>Bravo !</h1>
      <p class="big">Kiko a traversé tous les mondes 🦊✨</p>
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
    const portrait = h > w;
    if (portrait) {
      viewW = 320;
    } else {
      viewW = Math.ceil(w / (h / VIEW_H));
    }
    canvas.width = viewW;
    canvas.height = VIEW_H;
    ctx.imageSmoothingEnabled = false;
    document.body.classList.toggle('portrait', portrait);
    if (portrait && G.state === 'playing' && document.body.classList.contains('touch')) togglePause();
    if (G.lvl && player) updateCamera(true);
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
  window.__kiko = { G, get player() { return player; }, startLevel, newGame };
})();
