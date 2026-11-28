// Génère les icônes PNG de l'app à partir du sprite de Kiko.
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
      const S = window.KikoSprites;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, '#4fb9f2'); g.addColorStop(1, '#c9f0ff');
      x.fillStyle = g; x.fillRect(0, 0, size, size);
      x.fillStyle = '#52b356';
      x.beginPath(); x.arc(size * 0.2, size * 1.05, size * 0.45, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(size * 0.85, size * 1.1, size * 0.45, 0, Math.PI * 2); x.fill();
      const hero = S.build().hero.idle.r;
      x.imageSmoothingEnabled = false;
      const s = Math.floor(size * 0.62 / 16);
      x.drawImage(hero, (size - 16 * s) / 2 + s, (size - 16 * s) / 2 + s * 0.5, 16 * s, 16 * s);
      return c.toDataURL('image/png').split(',')[1];
    }, size);
    fs.writeFileSync(path.join(root, `icons/icon-${size}.png`), Buffer.from(data, 'base64'));
    console.log('icons/icon-' + size + '.png');
  }
  await browser.close();
})();
