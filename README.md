# 🇬🇳 BORILA BORILLA

Un jeu de plateforme rétro en 2D, **jouable sur iPhone**, qui se passe dans les quartiers de la commune de **Matoto** (Conakry, Guinée).
Le décor s'inspire de la rue de **Sangoyah** : route en latérite rouge, ciel brumeux, poteaux et fils électriques, maisons roses, crème et en parpaing avec toits de tôle, parasols, boutiques, la foule et le drapeau guinéen.

Écrit en HTML5 / JavaScript sans aucune dépendance : il tourne dans Safari et s'installe sur l'écran d'accueil comme une vraie app (plein écran, hors-ligne).

## Les 16 stages

| # | Quartier | # | Quartier |
|---|---|---|---|
| 1 | Secta Koui | 9 | Dabompa |
| 2 | Chicago | 10 | Dabondy |
| 3 | Baghdad | 11 | Kissosso |
| 4 | Bosquet | 12 | Gbessia |
| 5 | Pente Ma | 13 | Tombolia |
| 6 | Move Bas | 14 | Yimbaya |
| 7 | Pobom | 15 | Tanéné |
| 8 | Sangoyah | 16 | Matoto Centre |

La difficulté augmente d'un stage à l'autre, et l'heure change : matin brumeux, midi, coucher de soleil, nuit avec les lampadaires.
Chaque stage est généré à partir de son numéro (toujours le même), et un robot de test vérifie que les 16 sont franchissables.

## Les 7 personnages

| Personnage | Look | Atout |
|---|---|---|
| **Talata Yöndo** | casquette rouge | équilibré |
| **Satan** | petites cornes, tenue rouge | le plus rapide |
| **Kepler** | afro et lunettes | saute le plus haut |
| **King Boob** | couronne dorée | commence avec 5 vies |
| **DG** | costume, cravate, lunettes noires | commence chaque stage avec la mangue d'or |
| **Gnash Baba** | kufi blanc, barbe, boubou | attire les pièces comme un aimant |
| **Kitila** | maillot jaune, bandeau rouge | rapide et agile |

## Gameplay

- **Rats** : on les écrase en sautant dessus. **Chèvres** : trop costaudes, il faut les éviter.
- **Fers à béton** rouillés qui piquent, ravins, blocs de béton, escaliers.
- **Blocs bonus** (étoile aux couleurs de la Guinée) : pièces ou **mangue d'or**. La mangue donne le **double saut**, permet de casser les parpaings et protège d'un coup.
- 100 pièces = 1 vie. Une lampe de kiosque sert de point de sauvegarde au milieu du stage, et le drapeau de la Guinée marque l'arrivée.
- Musique et bruitages générés en direct, bouton pour couper le son. Sauvegarde du meilleur score, des stages débloqués et du personnage choisi.

## Commandes

| iPhone (tactile) | Clavier |
|---|---|
| Moitié gauche de l'écran : ◀ ▶ se déplacer | ← → (ou Q/A, D) |
| Moitié droite de l'écran : sauter (appui long = saut plus haut) | Espace / ↑ / Z / W |
| Bouton ⏸ en haut à droite | Échap / P |

Le jeu se joue en **mode paysage**.

## Jouer sur iPhone

1. Publier le jeu : sur GitHub, **Settings → Pages → Source : GitHub Actions**. Le workflow `.github/workflows/pages.yml` le met en ligne à chaque push sur `main`, à une adresse du type `https://<utilisateur>.github.io/app_services/`.
2. Ouvrir cette adresse dans **Safari** sur l'iPhone.
3. **Partager → « Sur l'écran d'accueil »**.
4. Lancer **Borila** depuis l'écran d'accueil : plein écran, et ensuite jouable hors-ligne.

> Si l'iPhone est en mode silencieux, le son du jeu est coupé (comportement normal d'iOS).

## Tester sur ordinateur

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Publier sur l'App Store (optionnel)

Avec [Capacitor](https://capacitorjs.com/) (nécessite un Mac avec Xcode et un compte Apple Developer) :

```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/ios
npx cap init "Borila Borilla" com.exemple.borila --web-dir www
mkdir www && cp -r index.html style.css manifest.webmanifest sw.js js icons assets www/
npx cap add ios
npx cap open ios
```

## Structure

```
index.html              page du jeu (méta iOS, HUD, commandes tactiles)
style.css               mise en page, boutons, menus
js/sprites.js           pixel-art : 7 personnages, rat, chèvre, mangue d'or
js/game.js              moteur : physique, décor, générateur de stages, son, menus
assets/sangoyah-pixel.png  photo de Sangoyah pixelisée (fond de l'écran titre)
manifest.webmanifest    configuration de l'app installable
sw.js                   cache hors-ligne
icons/                  icônes (régénérées par tools/make-icons.js)
```

## Ajouter un quartier ou un personnage

- **Quartier** : ajouter son nom dans la liste `STAGES` de `js/game.js` (Béhanzin, Simbaya, Enta… par exemple). Le stage est généré automatiquement.
- **Personnage** : ajouter son look dans `LOOKS` (`js/sprites.js`) et ses caractéristiques dans `CHARS` (`js/game.js`).
