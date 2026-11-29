'use strict';
// Pixel-art de BORILA BORILLA, défini sous forme de grilles de caractères
// (chaque caractère = une couleur de la palette, '.' = transparent),
// plus quelques objets dessinés directement (fruits, pouvoirs, boules de feu).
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
  // Pose « contente » : grand sourire + bras levé (pouce en l'air)
  const HAPPY_PIX = [[7, 7, 'w'], [8, 7, 'w'], [9, 7, 'w'],
    [13, 2, 'k'], [13, 3, 's'], [14, 3, 'k'], [13, 4, 's'], [13, 5, 't'], [13, 6, 't'], [13, 7, 't'], [12, 8, 't'], [11, 10, 'T'], [11, 11, 'T']];

  // --- Les 7 personnages ---
  const LOOKS = {
    talata: { // Talata Yöndo : casquette rouge
      pal: { h: '#151515', t: '#2a9d8f', T: '#1f7a6f', p: '#264653', a: '#e63946', A: '#a4161a' },
      rows: { 1: '.....kkkkkk.....', 2: '....kaaaaaak....', 3: '...kaaaaaaaaAAk.' },
    },
    satan: { // Satan : petites cornes et tenue rouge
      pal: { h: '#151515', t: '#c1121f', T: '#8d0b16', p: '#1b1b1b', b: '#ff4d4d' },
      rows: { 0: '....b......b....', 1: '....bkkkkkkb....' },
    },
    kepler: { // Kepler : coupe afro et lunettes
      pal: { h: '#2b2b2b', t: '#f1f3f5', T: '#c9ced3', p: '#6c584c', b: '#8d99ae' },
      rows: { 1: '....kkkkkkkk....', 2: '...khhhhhhhhk...', 3: '..khhhhhhhhhhk..', 5: '...kSssbbbebk...' },
    },
    king: { // King Boob : couronne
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
    thoboy: { // Thoboy : dreadlocks, maillot vert, chaîne en or, baskets blanches
      pal: { h: '#2a1c12', t: '#2d6a4f', T: '#1f4e3a', p: '#3a6ea5', f: '#f1f1f1', y: '#ffd23f' },
      rows: { 2: '....khhhhhhk....', 3: '..khhhhhhhhhk...' },
      pix: [[2, 4, 'h'], [2, 5, 'h'], [2, 6, 'h'], [2, 7, 'h'], [3, 8, 'h'], [1, 5, 'h'], [1, 6, 'h'],
        [6, 8, 'y'], [9, 8, 'y'], [7, 9, 'y'], [8, 9, 'y']],
    },
    kitila: { // Kitila : maillot jaune, bandeau rouge
      pal: { h: '#151515', t: '#fcd116', T: '#d4ac0d', p: '#009460', r: '#ce1126' },
      rows: { 3: '...krrrrrrrrk...' },
    },
  };

  // --- Animaux ---
  const E = '................';
  const RAT1 = [E, E, E, E, E, E,
    '...........kk...',
    '..........kGGk..',
    '...kkkkkkkgggk..',
    '..kggggggggggekk',
    '.kgggggggggggggp',
    'pkGggggggggggkk.',
    'p.kGGGGGGGGGk...',
    '.p.kGk...kGk....',
    '..pkkk...kkk....',
    E];
  const RAT2 = RAT1.slice(0, 12).concat(['p.kGGGGGGGGGk...', '.p..kGk.kGk.....', '..p.kkk.kkk.....', E]);
  const GOAT1 = [E, E,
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
    '.kkk.....kkk....'];
  const GOAT2 = GOAT1.slice(0, 12).concat(['.kwwkkkkkkwwk...', '..kwk...kwk.....', '..kwk...kwk.....', '..kkk...kkk.....']);
  const DOG1 = [E, E, E, E,
    '...........kk...',
    '..........kNnk..',
    '..........knnnk.',
    '..........knennk',
    '.k.......kknnnek',
    '..k.kkkkkknnnnk.',
    '...knnnnnnnnnk..',
    '...knnnnnnnnnk..',
    '...knNnnnnnNnk..',
    '...knk.....knk..',
    '...knk.....knk..',
    '...kk......kk...'];
  const DOG2 = DOG1.slice(0, 13).concat(['....knk...knk...', '....knk...knk...', '....kk....kk....']);
  const CHICK1 = [E, E, E,
    '..........rr....',
    '.........krrk...',
    '.........kwwk...',
    '........kwwewk..',
    '........kwwwwyy.',
    '..k.....kwwwk...',
    '.kwk...kwwwwk...',
    '.kwwkkkwwwwwk...',
    '.kwwwwwWWwwwk...',
    '..kwwwWWwwwk....',
    '...kwwwwwwk.....',
    '.....y..y.......',
    '....yy.yy.......'];
  const CHICK2 = CHICK1.slice(0, 9).concat(['.kwk..kWWWWk....', '.kwwkkWWWwwk....', '.kwwwwwwwwwwk...', '..kwwwwwwwwk....', '...kwwwwwwk.....', '......y.y.......', '.....yy.yy......']);
  const SNAKE1 = [E, E, E, E, E, E, E, E, E, E,
    '............kk..',
    '...........kgek.',
    '..kkk.....kgggkr',
    '.kgGgk...kgGgk..',
    'kgk.kgk.kggk....',
    '.k...kgggk......'];
  const SNAKE2 = SNAKE1.slice(0, 10).concat([
    '............kk..',
    '...........kgek.',
    '...........kgggr',
    '.kkk..kkk.kgGk..',
    'kgGgkkgGgkkgk...',
    '.kkk..kkk.kk....']);
  const BAT1 = [E, E, E, E,
    'k..............k',
    'kk............kk',
    'kbk..........kbk',
    'kbbk..kkkk..kbbk',
    'kbbbkkbbbbkkbbbk',
    '.kbbbbbebebbbbk.',
    '..kbbbbbbbbbbk..',
    '....kk.bb.kk....',
    '.......kk.......',
    E, E, E];
  const BAT2 = [E, E, E, E, E, E,
    '......kkkk......',
    '.....kbbbbk.....',
    '...kkbebbebkk...',
    '..kbbbbbbbbbbk..',
    '.kbbbkkbbkkbbbk.',
    'kbbk...kk...kbbk',
    'kbk..........kbk',
    'kk............kk',
    E, E];
  const CRAB1 = [E, E, E, E, E, E,
    '.kk..........kk.',
    'kock........kock',
    'kook..k..k..kook',
    '.kkk.kek.kek.kkk',
    '...kkkokkkokkk..',
    '..koooooooooook.',
    '.kooooOOOOooooook',
    '..kokkkkkkkkok..',
    '.k.k.k....k.k.k.',
    E];
  const CRAB2 = CRAB1.slice(0, 14).concat(['..k.k.k..k.k.k..', E]);
  const ENEMY_PAL = {
    k: '#1e1410', g: '#8d8a87', G: '#5f5b57', e: '#111', p: '#f4a3b4', x: '#3a3a3a',
    w: '#f1ede4', n: '#a0703f', N: '#6e4a26', b: '#cbb994',
    r: '#e63946', y: '#ffb703', W: '#d6d0c4',
  };
  const SNAKE_PAL = { k: '#12230e', g: '#52b043', G: '#2d7a2a', e: '#111', r: '#e63946' };
  const BAT_PAL = { k: '#140c14', b: '#5a3d5c', e: '#ff4d4d' };
  const CRAB_PAL = { k: '#3a1002', o: '#e85d04', O: '#ff8c42', c: '#ffba08', e: '#111' };

  // --- Mangue d'or ---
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

  // ------------------------------------------------------------------
  function canvas(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    draw(x);
    return c;
  }
  function make(rows, pal) {
    return canvas(16, rows.length, (x) => {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length && i < 16; i++) {
          const col = pal[row[i]];
          if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); }
        }
      });
    });
  }
  function flip(c) {
    return canvas(c.width, c.height, (x) => { x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); });
  }
  function burnt(c) { // version carbonisée d'un sprite
    return canvas(c.width, c.height, (x) => {
      x.drawImage(c, 0, 0);
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = 'rgba(30,18,12,0.85)'; x.fillRect(0, 0, c.width, c.height);
    });
  }
  const pair = (rows, pal) => { const r = make(rows, pal); return { r, l: flip(r) }; };
  const withBurnt = (frames) => ({ frames, burnt: { r: burnt(frames[0].r), l: burnt(frames[0].l) } });

  function charRows(id, pose) {
    const look = LOOKS[id];
    const rows = HEAD.concat(BODY, LEGS[pose === 'happy' ? 'idle' : pose]);
    for (const i in look.rows || {}) rows[i] = look.rows[i];
    const pix = (look.pix || []).concat(pose === 'happy' ? HAPPY_PIX : []);
    for (const [x, y, c] of pix) rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1);
    return rows;
  }

  // --- Fruits et pouvoirs dessinés au pinceau ---
  const OUT = '#2a1a0a';
  function blob(x, cx, cy, rx, ry, fill, rot = 0) {
    x.fillStyle = OUT; x.beginPath(); x.ellipse(cx, cy, rx + 1, ry + 1, rot, 0, Math.PI * 2); x.fill();
    x.fillStyle = fill; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); x.fill();
  }
  function leaf(x, cx, cy) { x.fillStyle = '#2d6a4f'; x.fillRect(cx, cy, 3, 2); x.fillStyle = '#52b788'; x.fillRect(cx + 1, cy, 2, 1); }
  function shine(x, cx, cy) { x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(cx, cy, 2, 1); x.fillRect(cx, cy + 1, 1, 1); }
  const ICONS = {
    banane(x) {
      x.lineCap = 'round';
      x.strokeStyle = OUT; x.lineWidth = 6; x.beginPath(); x.arc(8, 1, 10, 0.3 * Math.PI, 0.75 * Math.PI); x.stroke();
      x.strokeStyle = '#ffd23f'; x.lineWidth = 4; x.beginPath(); x.arc(8, 1, 10, 0.3 * Math.PI, 0.75 * Math.PI); x.stroke();
      x.fillStyle = '#7a5200'; x.fillRect(13, 6, 2, 2); x.fillRect(1, 7, 2, 2);
    },
    orange(x) { blob(x, 8, 9, 6, 6, '#f77f00'); shine(x, 5, 6); leaf(x, 8, 1); x.fillStyle = OUT; x.fillRect(8, 2, 1, 2); },
    ananas(x) {
      x.fillStyle = '#2d6a4f';
      [[4, 0], [7, 0], [10, 0], [5, 2], [9, 2]].forEach(([a, b]) => x.fillRect(a, b, 2, 5));
      blob(x, 8, 10, 5, 5.5, '#e9a92a');
      x.fillStyle = '#9c6411';
      for (let i = 0; i < 4; i++) { x.fillRect(4 + i * 2, 7 + (i % 2) * 2, 1, 1); x.fillRect(5 + i * 2, 11 + (i % 2), 1, 1); }
    },
    papaye(x) { blob(x, 8, 9, 4.5, 7, '#f4a261', 0.5); x.fillStyle = '#80b918'; x.fillRect(5, 4, 2, 4); shine(x, 9, 6); },
    avocat(x) { blob(x, 8, 10, 5.5, 5.5, '#4f772d'); blob(x, 8, 5, 3.5, 4, '#4f772d'); x.fillStyle = '#90a955'; x.fillRect(6, 8, 4, 4); x.fillStyle = '#7f4f24'; x.fillRect(7, 9, 2, 2); },
    coco(x) { blob(x, 8, 9, 6, 6, '#6f4518'); x.fillStyle = '#2b1a0a'; x.fillRect(6, 6, 1, 1); x.fillRect(9, 6, 1, 1); x.fillRect(7, 8, 2, 1); shine(x, 4, 7); },
    pasteque(x) {
      x.fillStyle = OUT; x.beginPath(); x.arc(8, 5, 8, 0, Math.PI); x.fill();
      x.fillStyle = '#2d6a4f'; x.beginPath(); x.arc(8, 5, 7, 0, Math.PI); x.fill();
      x.fillStyle = '#e63946'; x.beginPath(); x.arc(8, 5, 5.5, 0, Math.PI); x.fill();
      x.fillStyle = '#111'; [[5, 7], [8, 8], [11, 7], [7, 6], [10, 6]].forEach(([a, b]) => x.fillRect(a, b, 1, 1));
    },
    goyave(x) { blob(x, 8, 9, 6, 6, '#a7c957'); blob(x, 8, 9, 3.5, 3.5, '#ff8fab'); x.fillStyle = '#c9184a'; x.fillRect(7, 8, 1, 1); x.fillRect(9, 10, 1, 1); leaf(x, 9, 2); },
    piment(x) {
      blob(x, 8, 9, 3, 7, '#d00000', -0.5);
      x.fillStyle = '#ff6b6b'; x.fillRect(7, 6, 1, 4);
      x.fillStyle = '#2d6a4f'; x.fillRect(10, 1, 2, 3); x.fillRect(11, 0, 2, 1);
    },
    etoile(x) {
      const star = (r, col) => {
        x.fillStyle = col; x.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
          x.lineTo(8 + Math.cos(a) * rr, 8.5 + Math.sin(a) * rr);
        }
        x.fill();
      };
      star(8.2, OUT); star(7, '#ffd23f');
      x.fillStyle = '#111'; x.fillRect(6, 7, 1, 2); x.fillRect(9, 7, 1, 2);
    },
    aimant(x) {
      x.lineCap = 'butt';
      x.strokeStyle = OUT; x.lineWidth = 6; x.beginPath(); x.arc(8, 7, 5, 0, Math.PI, true); x.stroke();
      x.strokeStyle = '#e63946'; x.lineWidth = 4; x.beginPath(); x.arc(8, 7, 5, 0, Math.PI, true); x.stroke();
      x.fillStyle = OUT; x.fillRect(1, 7, 6, 7); x.fillRect(9, 7, 6, 7);
      x.fillStyle = '#e63946'; x.fillRect(2, 7, 4, 3); x.fillRect(10, 7, 4, 3);
      x.fillStyle = '#d9d9d9'; x.fillRect(2, 10, 4, 3); x.fillRect(10, 10, 4, 3);
    },
    eclair(x) {
      const pts = [[10, 0], [3, 9], [7, 9], [5, 16], [13, 6], [9, 6], [11, 0]];
      x.fillStyle = OUT; x.beginPath(); pts.forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); x.lineWidth = 2; x.strokeStyle = OUT; x.stroke();
      x.fillStyle = '#ffea00'; x.beginPath(); pts.forEach(([a, b]) => x.lineTo(a, b)); x.fill();
    },
  };

  function build() {
    const out = { chars: {} };
    for (const id in LOOKS) {
      const pal = Object.assign({}, BASE, LOOKS[id].pal);
      out.chars[id] = {};
      for (const pose of Object.keys(LEGS).concat('happy')) out.chars[id][pose] = pair(charRows(id, pose), pal);
    }
    out.enemies = {
      rat: withBurnt([pair(RAT1, ENEMY_PAL), pair(RAT2, ENEMY_PAL)]),
      goat: withBurnt([pair(GOAT1, ENEMY_PAL), pair(GOAT2, ENEMY_PAL)]),
      dog: withBurnt([pair(DOG1, ENEMY_PAL), pair(DOG2, ENEMY_PAL)]),
      chicken: withBurnt([pair(CHICK1, ENEMY_PAL), pair(CHICK2, ENEMY_PAL)]),
      snake: withBurnt([pair(SNAKE1, SNAKE_PAL), pair(SNAKE2, SNAKE_PAL)]),
      bat: withBurnt([pair(BAT1, BAT_PAL), pair(BAT2, BAT_PAL)]),
      crab: withBurnt([pair(CRAB1, CRAB_PAL), pair(CRAB2, CRAB_PAL)]),
    };
    out.icons = { mangue: make(MANGO, MANGO_PAL) };
    for (const k in ICONS) out.icons[k] = canvas(16, 16, ICONS[k]);
    out.fire = [0, 1, 2, 3].map((f) => canvas(8, 8, (x) => {
      x.fillStyle = '#d00000'; x.beginPath(); x.arc(4, 4, 4, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ff8c00'; x.beginPath(); x.arc(4, 4, 3, 0, Math.PI * 2); x.fill();
      const a = f * Math.PI / 2;
      x.fillStyle = '#ffea00'; x.beginPath(); x.arc(4 + Math.cos(a), 4 + Math.sin(a), 1.6, 0, Math.PI * 2); x.fill();
    }));
    return out;
  }

  return { build, ids: Object.keys(LOOKS) };
})();
