// Génère les icônes PNG de l'app à partir des sprites du jeu.
// Usage : node tools/make-icons.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const root = path.join(__dirname, '..');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');
  await page.addScriptTag({ content: fs.readFileSync(path.join(root, 'js/sprites.js'), 'utf8') });
  for (const size of [180, 192, 512]) {
    const data = await page.evaluate((size) => {
      const S = window.BorilaSprites;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, '#c9d2d8'); g.addColorStop(1, '#f1e1cf');
      x.fillStyle = g; x.fillRect(0, 0, size, size);
      x.fillStyle = '#bc9986'; x.fillRect(0, size * 0.8, size, size * 0.2);
      ['#ce1126', '#fcd116', '#009460'].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * size / 3, 0, size / 3, size * 0.08); });
      const hero = S.build().chars.talata.idle.r;
      x.imageSmoothingEnabled = false;
      const s = Math.floor(size * 0.62 / 16);
      x.drawImage(hero, (size - 16 * s) / 2, size * 0.8 - 16 * s, 16 * s, 16 * s);
      return c.toDataURL('image/png').split(',')[1];
    }, size);
    fs.writeFileSync(path.join(root, `icons/icon-${size}.png`), Buffer.from(data, 'base64'));
    console.log('icons/icon-' + size + '.png');
  }
  await browser.close();
})();
