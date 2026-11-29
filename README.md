# 🇬🇳 BORILA BORILLA

Un jeu de plateforme rétro en 2D, **jouable sur iPhone**, qui se passe dans les quartiers de la commune de **Matoto** (Conakry, Guinée).
Le décor s'inspire de la rue de **Sangoyah** : route en latérite rouge, ciel brumeux, poteaux et fils électriques, maisons roses, crème et en parpaing avec toits de tôle, parasols, boutiques, la foule et le drapeau guinéen.

Écrit en HTML5 / JavaScript sans aucune dépendance : il tourne dans Safari et s'installe sur l'écran d'accueil comme une vraie app (plein écran, hors-ligne).

## 80 stages dans 20 quartiers

Chaque quartier est un monde de 4 stages (matin, midi, coucher de soleil, nuit) :
Secta Koui, Chicago, Baghdad, Bosquet, Pente Ma, Move Bas, Pobom, Sangoyah, Dabompa, Dabondy,
Kissosso, Gbessia, Tombolia, Yimbaya, Tanéné, Béhanzin, Simbaya, Enta, Enco 5, Matoto Centre.
La difficulté et le nombre d'animaux augmentent au fil des stages. Un robot de test vérifie que les 80 sont franchissables.

## Les 8 personnages

| Personnage | Atout |
|---|---|
| **Talata Yöndo** | équilibré |
| **Satan** | le plus rapide |
| **Kepler** | saute le plus haut |
| **King Boob** | commence avec 5 vies |
| **DG** | commence chaque stage avec la mangue d'or |
| **Gnash Baba** | attire les pièces comme un aimant |
| **Kitila** | rapide et agile |
| **Thoboy** | commence chaque stage avec le piment (feu) |

Quand un personnage attrape un fruit ou un pouvoir, il **sourit, lève le pouce** et dit merci (« Merci ! », « Barika ! »…).

## Super-pouvoirs (dans les blocs et les parpaings)

| Pouvoir | Effet |
|---|---|
| 🥭 Mangue d'or | double saut |
| 🌶️ Piment | lance des boules de feu (bouton 🔥) qui brûlent tous les animaux |
| ⭐ Étoile | invincible 10 secondes |
| 🧲 Aimant | attire les pièces 15 secondes |
| ⚡ Éclair | super vitesse 12 secondes |

Tout le monde peut casser les parpaings, et ils cachent pièces, fruits et pouvoirs. 8 fruits à ramasser
(banane, orange, ananas, papaye, avocat, noix de coco, pastèque, goyave) : 10 fruits = 1 vie.

## Les animaux

Rats, chiens (qui te poursuivent), poulets (qui sautillent), serpents et chauves-souris : on les écrase en sautant dessus.
Chèvres et crabes : trop costauds pour être écrasés, il faut les éviter ou les brûler avec le piment.

## Options

- **Musique** : musique du jeu ou **ta propre musique** (bouton « Importer ma musique », fichier MP3/M4A choisi sur le téléphone, gardé sur l'appareil et joué en boucle), volumes séparés pour la musique et les effets.
- **Commandes** : grandes zones ou boutons précis, mode gaucher, taille et visibilité des boutons, touches du clavier personnalisables.
- **Jeu** : nombre d'ennemis (normal, beaucoup, énormément), mode super-héros (feu + double saut dès le départ).

## Commandes

| iPhone (tactile) | Clavier |
|---|---|
| Moitié gauche de l'écran : ◀ ▶ se déplacer | ← → (ou A, D) |
| Moitié droite de l'écran : sauter (appui long = saut plus haut) | Espace / ↑ |
| Bouton 🔥 (avec le piment) : lancer du feu | X |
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
js/sprites.js           pixel-art : 8 personnages, 7 animaux, fruits et pouvoirs
js/game.js              moteur : physique, décor, générateur de stages, son, menus
assets/sangoyah-pixel.png  photo de Sangoyah pixelisée (fond de l'écran titre)
manifest.webmanifest    configuration de l'app installable
sw.js                   cache hors-ligne
icons/                  icônes (régénérées par tools/make-icons.js)
```

## Ajouter un quartier ou un personnage

- **Quartier** : ajouter son nom dans la liste `WORLDS` de `js/game.js`. Ses 4 stages sont générés automatiquement.
- **Personnage** : ajouter son look dans `LOOKS` (`js/sprites.js`) et ses caractéristiques dans `CHARS` (`js/game.js`).
