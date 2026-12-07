# Phase 0 : audit, plan d'intégration, décisions à valider

Date : 2026-12-07. Aucune ligne de code de production n'a été écrite. Réponse à la section 11.1 de [PROMPT-CLAUDE.md](PROMPT-CLAUDE.md).

## 1. Commandes réellement lancées

| Commande | Résultat |
|---|---|
| `node --test test/engine.test.js` (prototype, Node 24.12) | 8 tests, 8 réussis, code de sortie 0 |
| `node lab/build.js` | `out/avatar-lab-v3.html` construit (1 153 Ko), code 0. Non commité (`out/` ignoré) |
| Banc de cuisson à 1024 × 1536 (portrait de test répété en mosaïque, 7 zones, 71 % de pixels opaques, script hors dépôt) | **237 ms** en médiane sur 5 passes, fil principal, Node sur PC de bureau |

Non lancé : aucune mesure sur mobile, aucun test du dépôt (rien n'y a changé), Lab non ouvert dans un navigateur.

## 2. Audit du dépôt

### Ce qui existe déjà

| Sujet | État |
|---|---|
| Pile | React 19 + Vite 7 + TypeScript (`src/`), Express + Socket.IO en JS ESM (`server/`). Tests : `node:test` (back), vitest + jsdom (front). Pas de Playwright, pas de captures de référence. |
| Avatar actuel | **« Personnage 2D »** : poupée SVG procédurale en calques. `src/components/character/parts.ts` (1 806 lignes) + `Character.module.scss` (749 lignes), 20 cases (`skin`, `hair`, `eyes`, `outfit`, `stance`, `idle`, `cheer`, `aura`…). Expressions neutre/joie/triste/surpris/malice, poses repos/salut/victoire, cadrages corps/buste/tête. C'est exactement l'approche que le kit déclare sans issue (v1/v2 : « le code dessine les personnages »). |
| Côté serveur | `server/domain/character.js` : catalogue d'ids + `unlock`. `checkCharacter` valide `PATCH /api/account/me { look: { character } }`. Le personnage voyage dans `player.look.character` (`room:state`, `game:start`, `game:end`, aperçu de salon, salons publics). Un compte sans personnage composé reçoit `seededCharacter(id)`. |
| Invités | Décision du 2026-12-05 : **sans compte, pas de personnage**, avatar « Invité » unique et non modifiable. |
| Ancien avatar emoji | Toujours stocké (`account.avatar`, `isBaseAllowed`, soirées) mais plus affiché. |
| Consommateurs du personnage | ~20 fichiers : `PlayerAvatar`, `PlayerList`, `ui/Troupe` (manche), `ui/Podium`, `ScreenPage` (télé), `PublicRooms`, `AccountLink` (en-tête), `ProfilePage` + `CharacterWorkshop` + `DecorWorkshop`, `NameSheet`, `EveningPanel`, `RecapList`. |
| Progression | XP et niveaux (`xpForLevel(n) = 50·(n−1)·n`), 16 succès, compteurs `wins`, `podiums`, `found`, `foundByCategory`… Pièces `COSMETICS` : fond, cadre, accessoire, titre, avec `unlock: { level } \| { achievement }`. Annonce des déblocages en fin de partie (`account:progress`). |
| Économie | **Aucune monnaie, aucune boutique, aucune saison, aucun défi par avatar.** Seulement niveaux et succès. |
| Présentation | Fond, cadre et titre existent déjà et couvrent la ligne « Présentation » du modèle de données (section 3.3). |
| Drapeaux | Aucun système de drapeau de fonctionnalité. Une seule image Docker sert le front et l'API. |
| Docker | L'image finale copie `server/`, `data/` et `dist/`, **pas `public/`**. |
| Maquettes non commitées | `docs/produit/maquettes/personnage-chibi.html` et `assets/chibi.js` : chibis **dessinés en SVG à la main** (Léa, Paul, Mina…), d'une session précédente. Contraires à la section 14 s'ils devenaient du code de production. |

### Points de friction

1. **Deux systèmes d'avatar à faire cohabiter jusqu'à la phase 3.** Le personnage SVG est branché partout ; le chibi v4 doit vivre à côté, dans `look`, sans rien casser.
2. **Le mot « avatar » est déjà pris** (l'emoji du compte, `player.avatar`). Le nouveau champ doit porter un autre nom (proposition : `look.chibi`).
3. **Pas d'économie** : la « boutique de rotation » et les coûts du catalogue n'ont rien sur quoi s'appuyer. Les saisons et les défis par avatar sont à créer (phase 4).
4. **Performance à la taille réelle** : 237 ms pour une cuisson 1024 × 1536 sur un PC de bureau, soit **au-dessus du budget de 150 ms**, et un mobile moyen sera 3 à 5 fois plus lent. En salon et en jeu (64 à 96 px), la source 512 suffit : un quart des pixels, donc environ 60 ms à extrapoler (non mesuré).
5. **Les assets de test ne sont pas des chibis.** `pulsar-headphones` est un buste de 300 × 268 px ; `pulsar-headband` est un jeu de têtes de 96 px avec des expressions (joie, rire, surprise, déception), pas les poses de jeu. Ils montrent aussi la dérive d'identité (casque d'un côté, bandeau de l'autre). L'« avatar de test Pulsar » de la phase 1 sera donc un buste, qui prouve le moteur, le cache et le budget, mais pas la mise en page en pied.
6. **Le serveur doit connaître le catalogue** (ids de tenues et de palettes, conditions de déblocage) pour valider une configuration, mais l'image Docker ne contient pas `public/`.
7. **Le prototype est écrit en scripts UMD/CommonJS**, le dépôt en ESM et TypeScript : il faut un portage, pas une copie.

## 3. Plan d'intégration proposé

```
public/avatars/                      catalogue servi tel quel (Vite le copie dans dist/)
  catalogue.json                     index : avatars, raretés, état, drapeau
  pulsar-test/manifest.json + images asset de test (phase 1), étiqueté comme tel
src/lib/avatar/                      moteur (client)
  recolor.ts                         recolor.js porté tel quel, pur
  manifest.ts                        schéma v4 : validate, resolveConfig, encode/decode (format réseau)
  bake.worker.ts                     cuisson dans un worker (OffscreenCanvas), Vite le gère nativement
  renderer.ts                        chargement, cache LRU (avatar, tenue, palette, peau, pose, taille),
                                     une seule boucle rAF, mouvements breath/hop/shake/cheer/slump, effets
src/components/avatar/ChibiView.tsx  la vue React (pose, cadrage full/head/chip, décalage 60–90 ms,
                                     reduced-motion)
server/domain/chibi.js               lit public/avatars/catalogue.json + manifestes, valide un format
                                     réseau, vérifie les déblocages avec isUnlocked (progress.js)
```

- **Cohabitation** : `look.chibi` (format réseau, moins de 160 octets) s'ajoute à côté de `look.character`. Un seul aiguillage (`PlayerAvatar`, `Troupe`, `Podium`) : drapeau actif et `look.chibi` présent → `ChibiView`, sinon le personnage SVG actuel. Un salon mélangé fonctionne. Rien n'est supprimé avant la phase 3.
- **API** : on réutilise ce qui existe au lieu des routes `/api/avatars/*` du kit. `PATCH /api/account/me { look: { chibi } }` passe par un `checkChibi` jumeau de `checkCharacter` ; `GET /api/account/progress` porte déjà les pièces verrouillées avec leur indice ; `account:progress` annonce déjà les déblocages. Les 3 favoris (`look.chibiFavorites`) arrivent en phase 3.
- **Réseau** : rien de nouveau. `look.chibi` voyage avec `player.look` dans `room:state`, comme le personnage. Les réactions découlent des événements existants (`game:answers-validated`, `game:end`).
- **Drapeau** : `IOZYTEST_AVATARS_V4` côté serveur, transmis au client par `GET /api/account/me` (une seule image Docker, donc pas de variable de build).
- **Docker** : une ligne `COPY public/avatars ./public/avatars` pour que le serveur lise le catalogue.
- **Lab** : une page réservée aux admins dans l'app (`/atelier-avatars`), qui utilise le vrai moteur et le vrai catalogue au lieu d'un second paquet autonome. Import d'un dossier par sélecteur de fichiers, validation, zones, tailles 32 à 300, fonds clair/sombre/damier, 12 joueurs avec compteurs. L'éditeur de palettes et le pinceau de masques viennent en phase 2.
- **Outil d'import** : `make_test_asset.py` déplacé dans `tools/avatars/` en phase 2 (Python 3.10 présent sur ce PC ; numpy et Pillow à vérifier).
- **Tailles de cuisson** : source 512 pour tout affichage jusqu'à 160 px (salon, jeu, pastilles, podium), 1024 seulement pour le profil et la personnalisation.

### Phase 1, contenu exact

1. Portage du moteur en TS (`recolor`, `manifest` v4) avec les 8 tests du prototype convertis en vitest, plus ceux du schéma v4 : poses, replis, rareté, format réseau, `.a` refusé, champ inconnu = avertissement.
2. Worker de cuisson, cache LRU, mouvements et décalage entre joueurs, `ChibiView`.
3. `pulsar-test` : asset de test (buste) converti au schéma v4. Les expressions existantes servent de poses : `correct` ← joie, `victory` ← rire, `wrong` ← déception, `thinking` → repli sur `neutral`. Tout est étiqueté « asset de test ».
4. Lab v4 minimal (route admin) avec la scène de 12 joueurs et les compteurs.
5. `server/domain/chibi.js` + `checkChibi` + tests `node:test`, le tout derrière le drapeau.
6. Mesures : cuisson à 512 et à 1024 dans le worker, coût de dessin de 12 vues, mémoire. **La mesure sur mobile réel demande ton téléphone** : je fournis la page et les compteurs, tu lis les chiffres.

## 4. Décisions à valider

| # | Décision | Ma recommandation |
|---|---|---|
| 1 | Niveau de « kawaii » | Modéré : 2,5 à 3 têtes, pas d'oreilles d'animal par défaut (comme le kit). |
| 2 | Retouches d'identité | ~~Peau toujours libre~~ : abandonné le 2026-12-07, le teint est celui dessiné. Couleurs seulement par palettes. |
| 3 | Collection de lancement | **Le trio d'abord** (Pulsar, Groove, Orbit-7), 1 tenue standard + 3 palettes chacun ; les 5 autres seulement après la validation artistique du trio. Sinon on produit 8 avatars avant de savoir si le pipeline tient l'identité. |
| 4 | Canevas | Master 2048 × 3072 archivé, **sources servies en 1024 et 512** ; cuisson en 512 jusqu'à 160 px d'affichage. Le 1024 seul dépasse le budget (237 ms mesurés sur bureau). |
| 5 | Animation | Poses + mouvements du moteur ; Rive/Spine reporté, champ `rig` réservé (comme le kit). |
| 6 | Économie | Il n'y a pas de monnaie : **pas de boutique**. Déblocage par niveau, succès, défis et saisons ; une palette « limitée » revient par un défi ou une saison rétro. Pas de monnaie inventée. |
| 7 | Cohabitation avec le personnage SVG | ~~`look.chibi` à côté de `look.character`, drapeau serveur, personnage SVG jusqu'à la phase 3~~ : à la demande de l'utilisateur, le personnage SVG et le drapeau `IOZYTEST_AVATARS_V4` sont retirés le 2026-12-07, avant la phase 3. Le chibi est la seule image d'un joueur ; un compte sans choix a celui tiré de son id. |
| 8 | Invités | La règle du 2026-12-05 ne change pas (pas d'avatar personnel sans compte). Depuis le 2026-12-07, l'« Invité » est Orbit-7 en palette grise `invite` (une palette de l'asset, hors catalogue), le même pour tous. |
| 9 | Nom du champ | `look.chibi` (« avatar » désigne déjà l'emoji du compte). |
| 10 | Lab | Route admin dans l'app plutôt qu'une page autonome à reconstruire. |
| 11 | Maquettes SVG non commitées (`personnage-chibi.html`, `chibi.js`, rendus `pzc-*.png`) | Les garder comme maquettes de direction, jamais comme code de production ; ou les supprimer si la direction raster les remplace. À toi de dire. |
| 12 | Mesure mobile | Sur ton téléphone, via la page du Lab, dès la fin de la phase 1. |

## 5. Risques

- **Identité entre poses** : c'est le premier risque du pipeline (déjà visible dans les assets de test). La phase 2 doit se juger sur la différence hors visage et bras, avant toute palette.
- **Budget mobile** non prouvé : seule la cuisson sur bureau est mesurée, et elle dépasse le budget en 1024.
- **Masques** : ceux des assets de test fuient ; la qualité des masques des vraies illustrations décidera du rendu des palettes extrêmes.
- **Charge de production** : 7 poses × 3 masques × tenues × avatars. Le trio seul représente déjà 21 illustrations validées.
