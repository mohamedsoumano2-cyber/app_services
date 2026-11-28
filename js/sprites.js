'use strict';
// Pixel-art du jeu, définie sous forme de grilles de caractères.
// Chaque caractère correspond à une couleur de la palette ('.' = transparent).
window.KikoSprites = (() => {
  const PAL = {
    k: '#2a1a12', // contour
    o: '#f28c28', // pelage orange
    d: '#b85a12', // orange foncé
    w: '#fff4e0', // blanc crème
    e: '#1a1a1a', // yeux / nez
    g: '#3cb371', // écharpe
    G: '#23824f', // écharpe foncée
    l: '#9b5de5', // gloop (violet)
    m: '#6a3bb0', // gloop foncé
    s: '#5b3a29', // piquants
    b: '#d9a066', // museau hérisson
    c: '#4cc9f0', // gemme
    C: '#277da1', // gemme foncée
    p: '#ff8fab', // joues
  };
  const POWER_PAL = Object.assign({}, PAL, { g: '#ffd23f', G: '#e09a00' });

  // --- Kiko, le petit renard (16x16, regarde à droite) ---
  const HEAD = [
    '..k.....k.......',
    '.kok...kok......',
    '.kookkkkook.....',
    '.kooooooooook...',
    'kooooooeooeok...',
    'koooopoeooeook..',
    'koooooowwwwwwek.',
    '.kooooowwwwwwk..',
  ];
  const BODY = [
    '..kggggggggk....',
    'dkkGgggggGgk....',
    'dokooowwwwook...',
    '.dkooowwwwook...',
    '..kooowwwwook...',
  ];
  const LEGS = {
    idle: ['..kddk..kddk....', '..kkkk..kkkk....', '................'],
    walk1: ['.kddk.....kddk..', '.kkkk.....kkkk..', '................'],
    walk2: ['....kddkddk.....', '....kkkkkkk.....', '................'],
    jump: ['.kddk....kddk...', 'kkk.......kkk...', '................'],
  };
  // Tête (8 lignes) + corps (5) + jambes (3) = 16 lignes.
  const hero = {};
  for (const k in LEGS) hero[k] = HEAD.concat(BODY, LEGS[k]);

  // --- Gloop, la gelée violette ---
  const SLIME1 = [
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '...kkllllllkk...',
    '..kllllllllllk..',
    '.kllwwllllwwllk.',
    '.kllwellllwellk.',
    'kllllllllllllllk',
    'kllllllllllllllk',
    'klllllkkkklllllk',
    'kllllllllllllllk',
    'kmmmmmmmmmmmmmmk',
    '.kmmmmmmmmmmmmk.',
    '..kkkkkkkkkkkk..',
  ];
  const SLIME2 = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '......kkkk......',
    '...kkkllllkkk...',
    '.kkllllllllllkk.',
    'kllwwllllllwwllk',
    'kllwellllllwellk',
    'kllllllllllllllk',
    'klllllkkkklllllk',
    'kllllllllllllllk',
    'kmmmmmmmmmmmmmmk',
    'kmmmmmmmmmmmmmmk',
    '.kkkkkkkkkkkkkk.',
  ];
  const SLIME_FLAT = [
    '................', '................', '................', '................',
    '................', '................', '................', '................',
    '................', '................', '................', '................',
    '..kkkkkkkkkkkk..',
    '.kllwkllllkwllk.',
    'kmmmmmmmmmmmmmmk',
    'kkkkkkkkkkkkkkkk',
  ];

  // --- Piquo, le hérisson (on ne peut pas lui sauter dessus !) ---
  const HEDGE1 = [
    '................', '................', '................', '................',
    '................',
    '...k.k.k.k......',
    '..kskskskskk....',
    '.kssssssssssk...',
    'kssssssssssbbk..',
    'ksssssssssbbwek.',
    'ksssssssssbbbbbk',
    'ksssssssssbbbbek',
    '.kssssssbbbbbbk.',
    '..kkbbkkkkbbkk..',
    '...kbbk..kbbk...',
    '....kk....kk....',
  ];
  const HEDGE2 = HEDGE1.slice(0, 13).concat([
    '..kkkbbkkbbkkk..',
    '....kbbkkbbk....',
    '.....kk..kk.....',
  ]);

  // --- Gemme étoile (pouvoir : double saut + protection) ---
  const GEM = [
    '................',
    '....kkkkkkkk....',
    '...kwwccccCCk...',
    '..kwwccccccCCk..',
    '.kkkkkkkkkkkkkk.',
    '.kwccccccccccCk.',
    '..kwccccccccCk..',
    '...kwcccccccCk..',
    '....kwccccCk....',
    '.....kwccCk.....',
    '......kcCk......',
    '.......kk.......',
  ];

  function make(rows, pal = PAL) {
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

  function build() {
    const out = { hero: {}, heroPower: {} };
    for (const k in hero) {
      out.hero[k] = pair(hero[k], PAL);
      out.heroPower[k] = pair(hero[k], POWER_PAL);
    }
    out.slime = [pair(SLIME1), pair(SLIME2)];
    out.slimeFlat = pair(SLIME_FLAT);
    out.hedge = [pair(HEDGE1), pair(HEDGE2)];
    out.gem = make(GEM);
    return out;
  }

  return { PAL, build, rows: { hero, GEM } };
})();
