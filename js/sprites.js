'use strict';
// Pixel-art de BORILA BORILLA, défini sous forme de grilles de caractères.
// Chaque caractère correspond à une couleur de la palette ('.' = transparent).
window.BorilaSprites = (() => {
  const BASE = {
    k: '#1e1410', // contour
    e: '#111111', // yeux
    w: '#ffffff',
    s: '#6b3f22', // peau
    S: '#4f2d18', // peau ombrée
    f: '#222222', // chaussures
  };

  // --- Gabarit d'un personnage (16x16, regarde à droite) ---
  const HEAD = [
    '................',
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '...khhhhhhhhk...',
    '...khsssssssk...',
    '...kSsssswesk...',
    '...kSsssssssk...',
    '....kSsseesk....',
  ];
  const BODY = [
    '....kttttttk....',
    '...kttttttttk...',
    '...ktTttttTsk...',
    '...ksTttttTsk...',
    '....kppppppk....',
  ];
  const LEGS = {
    idle: ['....kppkkppk....', '....kpk..kpk....', '...kffk..kffk...'],
    walk1: ['...kppk..kppk...', '..kpk.....kpk...', '.kffk.....kffk..'],
    walk2: ['....kppppk......', '.....kppk.......', '.....kffk.......'],
    jump: ['...kppk.kppk....', '..kffk...kpk....', '.........kffk...'],
  };

  // --- Les 7 personnages ---
  const LOOKS = {
    talata: { // Talata Yöndo : casquette rouge
      pal: { h: '#151515', t: '#2a9d8f', T: '#1f7a6f', p: '#264653', a: '#e63946', A: '#a4161a' },
      rows: { 1: '.....kkkkkk.....', 2: '....kaaaaaak....', 3: '...kaaaaaaaaAAk.' },
    },
    satan: { // Satan : petites cornes et tenue rouge
      pal: { h: '#151515', t: '#c1121f', T: '#8d0b16', p: '#1b1b1b', b: '#ff4d4d' },
      rows: { 0: '....b......b....', 1: '....bkkkkkkb....' },
      pix: [[12, 7, 'h'], [11, 7, 'h']],
    },
    kepler: { // Kepler : coupe afro et lunettes
      pal: { h: '#2b2b2b', t: '#f1f3f5', T: '#c9ced3', p: '#6c584c', b: '#8d99ae' },
      rows: { 1: '....kkkkkkkk....', 2: '...khhhhhhhhk...', 3: '..khhhhhhhhhhk..', 5: '...kSssbbbebk...' },
    },
    king: { // King Boob : couronne et cape royale
      pal: { h: '#151515', t: '#7b2cbf', T: '#5a189a', p: '#240046', y: '#ffd23f', Y: '#e09a00' },
      rows: { 0: '....y.y..y.y....', 1: '....yYyyyyYy....', 2: '....kyyyyyyk....' },
    },
    dg: { // DG : costume, cravate et lunettes noires
      pal: { h: '#0d0d0d', t: '#1d3557', T: '#14213d', p: '#14213d', b: '#000000', r: '#d62828' },
      rows: { 5: '...kSsssbbbbk...' },
      pix: [[8, 8, 'w'], [8, 9, 'r'], [8, 10, 'r'], [8, 11, 'r']],
    },
    gnash: { // Gnash Baba : kufi blanc, barbe et boubou
      pal: { h: '#151515', t: '#4895ef', T: '#2f6fd1', p: '#4895ef', a: '#f1faee', g: '#cfcfcf' },
      rows: { 1: '.....aaaaaa.....', 2: '....kaaaaaak....', 6: '...kSssssgggk...', 7: '....kggggggk....' },
    },
    kitila: { // Kitila : maillot jaune, bandeau rouge
      pal: { h: '#151515', t: '#fcd116', T: '#d4ac0d', p: '#009460', r: '#ce1126' },
      rows: { 3: '...krrrrrrrrk...' },
    },
  };

  // --- Ennemis ---
  const RAT1 = [
    '................', '................', '................', '................',
    '................', '................',
    '...........kk...',
    '..........kGGk..',
    '...kkkkkkkgggk..',
    '..kggggggggggekk',
    '.kgggggggggggggp',
    'pkGggggggggggkk.',
    'p.kGGGGGGGGGk...',
    '.p.kGk...kGk....',
    '..pkkk...kkk....',
    '................',
  ];
  const RAT2 = RAT1.slice(0, 12).concat([
    'p.kGGGGGGGGGk...',
    '.p..kGk.kGk.....',
    '..p.kkk.kkk.....',
    '................',
  ]);
  const RAT_FLAT = [
    '................', '................', '................', '................',
    '................', '................', '................', '................',
    '................', '................', '................', '................',
    '................',
    '..kkkkkkkkkkkkk.',
    'pkgggggggggxgxgp',
    '.kkkkkkkkkkkkkk.',
  ];
  const GOAT1 = [
    '................',
    '................',
    '...........kk...',
    '..........kbbk..',
    '...........kkwk.',
    '..........kwwwwk',
    '..........kwewwk',
    '..kkkkkkkkkwwwk.',
    '.kwwwwwwwwwwwk..',
    'kwwwnnwwwwwwk...',
    'kwwnnnwwwwwwk...',
    'kwwwwwwwwwwwk...',
    '.kwwkkkkkkwwk...',
    '.kwk.....kwk....',
    '.kwk.....kwk....',
    '.kkk.....kkk....',
  ];
  const GOAT2 = GOAT1.slice(0, 12).concat([
    '.kwwkkkkkkwwk...',
    '..kwk...kwk.....',
    '..kwk...kwk.....',
    '..kkk...kkk.....',
  ]);
  const ENEMY_PAL = {
    k: '#1e1410', g: '#8d8a87', G: '#5f5b57', e: '#111', p: '#f4a3b4', x: '#3a3a3a',
    w: '#f1ede4', n: '#8b5a2b', b: '#cbb994',
  };

  // --- Mangue d'or (bonus : double saut + protection) ---
  const MANGO = [
    '........k.......',
    '.......kGGk.....',
    '......kGGk......',
    '....kkkkkk......',
    '...kooywyyk.....',
    '..kooywyyyyk....',
    '..koyyyyyyyk....',
    '..kyyyyyyyyyk...',
    '..kryyyyyyyyk...',
    '...krryyyyyk....',
    '....krrrryk.....',
    '.....kkkkk......',
  ];
  const MANGO_PAL = { k: '#3b2200', G: '#38b000', o: '#ff9f1c', y: '#ffd23f', w: '#fff6c8', r: '#f77f00' };

  function make(rows, pal) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = rows.length;
    const x = c.getContext('2d');
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length && i < 16; i++) {
        const col = pal[row[i]];
        if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); }
      }
    });
    return c;
  }
  function flip(c) {
    const f = document.createElement('canvas');
    f.width = c.width; f.height = c.height;
    const x = f.getContext('2d');
    x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0);
    return f;
  }
  const pair = (rows, pal) => { const r = make(rows, pal); return { r, l: flip(r) }; };

  function charRows(id, pose) {
    const look = LOOKS[id];
    const rows = HEAD.concat(BODY, LEGS[pose]);
    for (const i in look.rows || {}) rows[i] = look.rows[i];
    for (const [x, y, c] of look.pix || []) {
      rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1);
    }
    return rows;
  }

  function build() {
    const out = { chars: {} };
    for (const id in LOOKS) {
      const pal = Object.assign({}, BASE, LOOKS[id].pal);
      out.chars[id] = {};
      for (const pose in LEGS) out.chars[id][pose] = pair(charRows(id, pose), pal);
    }
    out.rat = [pair(RAT1, ENEMY_PAL), pair(RAT2, ENEMY_PAL)];
    out.ratFlat = pair(RAT_FLAT, ENEMY_PAL);
    out.goat = [pair(GOAT1, ENEMY_PAL), pair(GOAT2, ENEMY_PAL)];
    out.mango = make(MANGO, MANGO_PAL);
    return out;
  }

  return { build, ids: Object.keys(LOOKS) };
})();
