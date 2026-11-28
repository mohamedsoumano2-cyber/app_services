# 🦊 Kiko – l'aventure du petit renard

Un jeu de plateforme rétro en 2D, dans l'esprit des grands classiques du genre, **conçu pour iPhone**.
Il est écrit en HTML5 / JavaScript, sans aucune dépendance : il tourne dans Safari et s'installe sur l'écran d'accueil comme une vraie app (plein écran, hors-ligne).

## Contenu du jeu

- **Kiko**, un petit renard explorateur : course, saut à hauteur variable, sauts tolérants (« coyote time » + saut mémorisé)
- **3 mondes** : *Prairie Douce* (jour), *Collines du Couchant* (crépuscule), *Nuit Étoilée* (nuit)
- **Ennemis** : les *Gloops* (gelées violettes, on peut les écraser en sautant dessus) et les *Piquos* (hérissons, à éviter)
- **Blocs bonus** ✦ qui donnent des pièces ou la **gemme étoile** : elle débloque le **double saut**, permet de casser les briques et protège d'un coup
- Pièces (100 pièces = 1 vie), pics, ravins, lanternes de checkpoint, drapeau d'arrivée
- Musique et bruitages générés en direct (Web Audio), bouton pour couper le son
- Sauvegarde du meilleur score et des mondes débloqués

## Commandes

| iPhone (tactile) | Clavier |
|---|---|
| Moitié gauche de l'écran : ◀ ▶ se déplacer | ← → (ou Q/A, D) |
| Moitié droite de l'écran : sauter (appui long = saut plus haut) | Espace / ↑ / Z / W |
| Bouton ⏸ en haut à droite | Échap / P |

Le jeu se joue en **mode paysage**.

## Jouer sur iPhone

1. Publier le jeu en ligne : sur GitHub, **Settings → Pages → Source : GitHub Actions**. Le workflow `.github/workflows/pages.yml` le déploie à chaque push sur `main`.
   L'adresse sera du type `https://<utilisateur>.github.io/app_services/`.
2. Sur l'iPhone, ouvrir cette adresse dans **Safari**.
3. Appuyer sur **Partager → « Sur l'écran d'accueil »**.
4. Lancer **Kiko** depuis l'écran d'accueil : le jeu s'ouvre en plein écran et fonctionne ensuite hors-ligne.

> Astuce : si l'iPhone est en mode silencieux, le son du jeu est coupé (comportement normal d'iOS).

## Tester sur ordinateur

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Publier sur l'App Store (optionnel)

Le jeu étant une app web, on peut l'emballer en app iOS native avec [Capacitor](https://capacitorjs.com/) (nécessite un Mac avec Xcode et un compte Apple Developer) :

```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/ios
npx cap init Kiko com.exemple.kiko --web-dir www
mkdir www && cp -r index.html style.css manifest.webmanifest sw.js js icons www/
npx cap add ios
npx cap open ios   # puis lancer sur un iPhone / simulateur depuis Xcode
```

## Structure

```
index.html            page du jeu (méta iOS, HUD, commandes tactiles)
style.css             mise en page, boutons tactiles, menus
js/sprites.js         pixel-art (héros, ennemis, gemme)
js/game.js            moteur : physique, niveaux, ennemis, son, rendu
manifest.webmanifest  configuration de l'app installable
sw.js                 cache hors-ligne
icons/                icônes de l'app
tools/make-icons.js   régénère les icônes (node + Playwright)
```

## Ajouter un niveau

Les niveaux sont décrits dans `LEVELS` (`js/game.js`) avec un mini-langage :

```js
b.ground(0, 40);          // sol de la colonne 0 à 39
b.row(14, 9, '?');        // bloc bonus (pièce) ; 'P' = gemme, 'B' = brique, 'X' = pierre
b.coins(8, 10, 4);        // 4 pièces
b.enemy('slime', 22);     // ou 'hedge'
b.spikes(30, 3);          // pics
b.stairsUp(150, 8);       // escalier
b.checkpoint(76); b.flag(164);
```
