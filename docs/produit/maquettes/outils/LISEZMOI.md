# Outils des maquettes

Trois scripts pour refaire les images et la galerie. Ils ne font pas partie de l'application : rien ici n'est construit ni déployé, et `npm test` à la racine ne les lance pas.

## Installer (une fois)

Depuis ce dossier :

```powershell
npm install
npx playwright install chromium
```

`node_modules/` est ignoré par git.

## Utiliser

| Commande (depuis ce dossier) | Effet |
|---|---|
| `node render.mjs` | Rend chaque écran (`figure.shot[id]`) de toutes les pages dans `../rendus/<id>.png`, à l'échelle 1. Range une vue pleine page de chaque page dans le dossier temporaire du système, pour contrôle. Code 1 si une page écrit une erreur dans la console. |
| `node render.mjs salon.html` | Idem, pour une seule page. |
| `node prototype-test.mjs` | Joue trois parties complètes dans `../prototype.html` (règle proposée au bureau, règle actuelle, règle proposée en manette), vérifie les retours affichés et refait `../rendus/proto-*.png`. Code 1 au premier écart. Environ 5 minutes. |
| `node prototype-test.mjs captures` | Même chose sans la partie à la règle actuelle. |
| `python galerie.py` | Refait `../index.html` : l'inventaire des écrans est relu dans les pages, les parcours sont décrits en tête du script. Échoue si un parcours cite un écran absent ou sans rendu. |

Ordre conseillé après une modification : `render.mjs`, puis `galerie.py`.

Le son est coupé (`--mute-audio`). Les pages sont ouvertes en `file://`, sans serveur.
