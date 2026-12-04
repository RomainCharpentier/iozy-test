# 09 - Technique

Les fondations, jugées sur une seule question : **permettent-elles au produit de devenir ce que propose ce dossier ?** Chaque recommandation est reliée à une fonction, à une nécessité d'architecture ou à un risque.

## 1. L'état mesuré (2026-12-03)

| Contrôle | Résultat |
|---|---|
| `npm run typecheck` | 0 erreur (les tests sont exclus du `tsconfig`) |
| `npm test` (serveur, `node:test`) | 202 tests, 37 suites, 0 échec |
| `npm run test:unit` (front, Vitest) | 310 tests, 38 fichiers, 0 échec |
| `npm run lint` | 0 erreur, 57 avertissements (39 `no-explicit-any`, 13 `no-unused-vars`) ; ne bloque jamais (`--max-warnings 999`) |
| CI (`.github/workflows/controles.yml`) | lint, build, tests ; **aucune publication** |
| Volume | ~41 000 lignes dans `src/`, `server/`, `data/` (dont 3 839 de `styles/index.scss` inutilisé) |

`docs/REVIEW.md` décrit un état antérieur (9 tests front) et se contredit sur deux lignes : à rafraîchir (F-06).

## 2. L'architecture en une image

```mermaid
flowchart LR
  subgraph Client["Navigateur (React 19, Vite 7)"]
    Pages["pages/* (Home, Room, Game, Editor)"]
    Game["Game.tsx (1 839 lignes)"]
    Services["services/* → api/*"]
    Sock["utils/socket.ts (singleton)"]
  end
  subgraph Serveur["Node 22+ (Express, Socket.IO)"]
    REST["handlers REST (questions, catégories, YouTube, suggest, profils)"]
    WS["handlers socket (room, game)"]
    Domain["domain/* (room, game, draw, fields, answer)"]
    Repo["infrastructure/* (rooms en mémoire, JSON)"]
  end
  Data[("data/*.json")]
  YT["YouTube (iframe, oEmbed)"]
  Ref["AniList, Wikidata, Deezer, Claude (option)"]
  Core["IozyCore /api/auth/me"]
  Pages --> Services --> REST
  Game --> Sock --> WS --> Domain --> Repo --> Data
  REST --> Repo
  REST --> Ref
  Game --> YT
  REST --> Core
```

## 3. Les points forts (à préserver)

- **Domaine serveur pur** (`server/domain/`) : fonctions testables sans socket ; c'est là que doivent naître la machine à états (F-05) et le barème (A-01).
- **Validation systématique** des payloads (`handlers/validation.js`, `withPayload`) et minuteurs protégés (`safeTimerCallback`).
- **Anti-triche du socket** (`toPublicQuestion`, `toPublicPlayer`, jeton de session secret).
- **Écritures sûres** : atomiques, sérialisées, refus d'écraser un JSON corrompu ; garde d'écriture (`writeGuard.js`) relayée au compte Iozy.
- **Sources externes facultatives et injectables** (`fetchImpl`, `aiNamer`), cache d'une heure, cadence respectée pour Wikidata.
- **Tests nombreux et réalistes** : synchronisation, reconnexion, transfert d'hôte, sécurité, timecodes.

## 4. Ce qui limite l'évolution

| Problème (vérifié) | Ce qu'il bloque | Réponse |
|---|---|---|
| Pas de publication de l'image depuis le 2026-11-13 | Toute livraison | F-01 |
| `GET /api/questions` ouvert ; le client fournit les questions | Équité, packs, tirage intelligent | F-02 (DR-06) |
| Phase de manche implicite (`_validated`), minuteurs posés en trois endroits, logique révélation → suivante dupliquée ×3 | Rapidité, écran de salon, équipes, variantes de manche | F-05 |
| `Game.tsx` : 1 839 lignes, ~30 états, effet socket à dépendances réduites (handlers figés, `src/CLAUDE.md`) | Toute évolution de l'écran de jeu | F-05 |
| Pas de types partagés client / serveur pour les événements | Chaque changement d'événement se fait à la main des deux côtés | F-05 (contrat zod partagé) |
| Données en JSON réécrit en entier ; rien de gardé après une partie | Packs, soirées, statistiques, santé, difficulté | F-04 |
| `eslint-plugin-react-hooks` absent (dépendances d'effets non vérifiées) | Fiabilité du front | Installer, traiter au fil de F-05 |
| Tests front non typecheckés | Confiance dans les tests | Inclure `src/**/__tests__` dans un `tsconfig.test.json` |
| Code mort (solo, `/categories`, profils, `index.scss`) | Lisibilité, surface de F-05 | F-06 |
| Journaux `console.log` verbeux (chaque réponse fausse est journalisée avec la réponse, `game.js`) | Exploitation ; données de jeu dans les journaux | Niveau de journal par variable d'environnement |

## 5. Sécurité et vie privée

| Point | État | Recommandation |
|---|---|---|
| Réponses par REST | **Ouvert** (vérifié en jouant) | F-02 |
| Profils REST (`/api/profile`) | Lecture et suppression sans garde ; aucun appelant | Supprimer (F-06) |
| CORS | `FRONTEND_URL` ou même origine en production (lu) | Bon |
| Code de salon | 6 caractères aléatoires, sans contrôle de collision (`room.js`, `REVIEW.md`) | Vérifier l'unicité à la création (S) |
| Écritures | Jeton ou compte Iozy non invité (lu, testé) | Bon ; étendre à la lecture de la banque |
| IA | Appel payant gardé par `writeGuard` (lu) | Afficher un coût estimé avant un lot (A-10) |
| Noms d'invités | Non gardés aujourd'hui | Avec N-02 : conservation limitée et effacement possible |

## 6. Recommandations, dans l'ordre

1. **Livrer** (F-01) : workflow de publication, version et commit dans `/api/health` et le pied de page.
2. **Tirage côté serveur et lecture réservée** (F-02) : `game:start { packId | categories, questionCount }`, `GET /api/bank/summary`, dictionnaire d'autocomplétion livré par le socket.
3. **Machine à états de la manche** (F-05), introduite avec A-01 et A-05 : `domain/round.js` (états `loading → countdown → guessing → reveal → next | end`), un seul propriétaire des minuteurs, plafond d'attente (F-03).
4. **Contrat d'événements partagé** : un dossier `shared/` avec des schémas zod (zod est déjà une dépendance) importés par le serveur (ESM) et le client ; remplace à terme `handlers/validation.js` champ par champ.
5. **SQLite** (F-04) avant les packs et les soirées : `node:sqlite` si son statut le permet dans l'image Node utilisée, sinon `better-sqlite3`. Migration depuis les JSON au démarrage, export JSON conservé.
6. **Rôles dans le salon** (N-03) : `role: 'screen' | 'player' | 'host'` sur le joueur ; la machine à états n'attend que l'écran quand il existe.
7. **Observabilité minimale** : journaux structurés (une ligne JSON par événement de partie : salon créé, partie lancée, terminée, erreur de média), niveau réglable ; compteur des parties dans `/api/health`. Pas d'outil externe : le NAS suffit.

## 7. Ce que l'architecture permet déjà

- **Plusieurs parties en parallèle** sur une instance (salons en mémoire) : suffisant pour un NAS.
- **Rejoindre en cours, reconnecter, transférer l'hôte** : les cas durs du temps réel sont traités.
- **Enrichir les questions** sans casser les clients (champs facultatifs, nettoyés au `game:start`).

## 8. Ce qu'elle ne permettra pas sans changement

- **Plusieurs instances** derrière un répartiteur (salons et minuteurs en mémoire) : inutile pour l'usage visé ; ne pas investir.
- **Survivre à un redémarrage en pleine partie** : à accepter, avec un message clair côté client (« La partie a été interrompue ») plutôt qu'une persistance des salons.
