# IozyTest — Avatars v3 : moteur raster piloté par manifeste (prototype)

Prototype de la refonte « collection d'avatars semi-personnalisables ». Le moteur ne dessine aucun personnage : il charge
une illustration et ses masques de zones, recolore chaque zone dans l'espace OKLab en gardant les ombres, les reflets
et l'encre, puis dessine depuis un cache.

**Les assets fournis sont des assets de TEST** : ils sont découpés et masqués automatiquement à partir des références
Pulsar (portrait de 300 px, têtes de 96 px). Ils ne remplacent pas la production décrite dans le dossier de refonte.

## Prérequis

- Node.js 18 ou plus récent (testé avec Node 22). Aucune dépendance npm.
- Python 3 avec numpy et Pillow, seulement pour régénérer les assets de test.

## Commandes

```bash
npm test             # 8 tests Node (manifestes, résolution des configurations, format réseau, recoloration sur les vrais PNG, performance)
npm run lab          # construit out/avatar-lab-v3.html (Lab + maquettes UX, une seule page autonome)
# npm run assets:test : régénère les assets de test, mais les références sources (avatar-pulsar/references) ne sont pas dans ce kit ; les assets générés sont déjà dans assets/
```

Ouvre ensuite `out/avatar-lab-v3.html` dans un navigateur. `#maquettes` à la fin de l'URL ouvre directement l'onglet des maquettes.

## Structure

| Chemin | Rôle |
|---|---|
| `src/recolor.js` | Recoloration par zones en OKLab ; fonction pure, sans DOM (navigateur, worker, Node) |
| `src/manifest.js` | Schéma `iozytest.avatar/3` : validation, assets manquants, résolution d'une configuration, format réseau |
| `src/renderer.js` | Navigateur : chargement, cuisson en cache, réductions successives, effets, vues, boucle d'animation unique |
| `assets/<avatar>/` | `manifest.json` + textures (image, masques en RGB avec alpha opaque, patchs) |
| `tools/make_test_asset.py` | Fabrique les assets de test : détourage, masques, couleurs sources |
| `tools/bundle.js`, `lab/` | Construction du Lab autonome |
| `test/` | Tests et petit décodeur PNG, pour faire tourner le vrai moteur sur les vrais fichiers |

## Ajouter un avatar

1. Créer `assets/<id>/` avec ses images et un `manifest.json` (schéma : voir les deux exemples et la section 8 du dossier).
2. Le charger dans le Lab avec « Importer » pour vérifier la validation, les zones, les tailles et les thèmes.
3. Lancer `npm run lab` : le Lab et les maquettes l'incluent automatiquement.

Aucune ligne de moteur ni d'interface à écrire tant que l'avatar n'utilise que des types d'options et d'effets existants.

## Limites connues

- Les masques de test fuient par endroits ; les sources de test sont petites (300 et 96 px).
- Il n'y a pas encore de variantes qui échangent des calques (casquettes de Groove, par exemple) ; elles sont prévues dans le schéma.
- La recoloration tourne sur le fil principal ; le worker reste à faire.
- Les performances n'ont pas été mesurées sur mobile.
