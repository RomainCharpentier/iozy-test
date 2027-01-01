# IozyTest

Jeu de blindtest multijoueur (deviner séries, animes, chansons, films, jeux à partir d'un média audio/vidéo/image/YouTube). Une des apps Iozy (IozyCore = le catalogue de collection, IozyTest = le jeu). IozyTest a **sa propre charte**, « Néon maîtrisé » ([docs/CHARTE.md](docs/CHARTE.md), valeurs dans `src/styles/charte.css`) ; le paquet `iozykit` (épinglé sur un tag par l'archive HTTPS dans `package.json`) ne fournit plus que des classes de composants (boutons, champs, barres de verre), habillées par cette charte.
Front React 19 + Vite 7 + TypeScript (`src/`) ; back Node ≥22 Express + Socket.IO en JS ESM (`server/`).
Détails par zone : [src/CLAUDE.md](src/CLAUDE.md) et [server/CLAUDE.md](server/CLAUDE.md). Dette connue : [docs/REVIEW.md](docs/REVIEW.md). Dossier produit (audit, conception, maquettes, feuille de route) : [docs/produit/](docs/produit/README.md).

## Commandes

```bash
npm run dev:all        # front :5173 + back :3001 (à utiliser par défaut)
npm test               # tests back (node:test, server/*/*.test.mjs)
npm run test:unit      # tests front (vitest + jsdom, src/**/*.test.ts[x])
npm run typecheck      # tsc --noEmit — le seul check TS fiable
npm run lint           # eslint src (un avertissement bloque : --max-warnings 0)
npm run format         # prettier sur src/
```

Avant de considérer une tâche finie : `npm run typecheck && npm run lint && npm test && npm run test:unit`.
`npm run build` enchaîne `typecheck` puis `vite build` : une erreur TS le fait échouer, sous Linux comme sous Windows (l'ancien `|| true` n'existait pas pour cmd.exe, qui sautait alors `vite build` sans rien dire). La CI (`.github/workflows/controles.yml`) échoue si le build ou un test casse.

## Architecture en bref

- Le serveur est la **source de vérité** du déroulement d'une partie online (timers, validation des réponses, scores). Le client réagit aux événements `game:*`.
- Thèmes de la banque : chansons, séries, « Animes openings » (`animes-openings`), « Animes endings » (`animes-endings`), films, jeux, Disney (`disney`, chansons Disney en VF : on devine le film), Dessins animés (`dessins-animes`, génériques en VF, comptent comme séries), Films animés (`films-animes`, hors Disney, comptent comme films), YouTubeurs (`youtubeurs`, on devine le titre, comptent comme chansons) ; « Animes OST » (`animes`, renommé par `withDefaultCategories` s'il porte encore l'ancien nom « Animes ») reste pour le reste, masqué au salon s'il est vide. Les trois comptent ensemble comme `animes` dans la progression (succès Otaku), Disney compte comme `films`. **Sous-thèmes** (2026-12-21) : chaque extrait porte des `tags` (époque « Années 80 », et pour les chansons un style « Rock »), et le salon peut restreindre un thème à l'un d'eux (`chansons:Rock`, voir `server/CLAUDE.md`).
- Les questions d'une partie sont **tirées par le serveur** dans `data/questions.json` : l'hôte n'envoie dans `game:start` que les thèmes, le nombre d'extraits et le chrono. Une partie n'envoie jamais les réponses avant le reveal (la bibliothèque, elle, est publique) ; il lit le résumé public `/api/bank/summary`, et l'éditeur (réponses comprises) est réservé.
- Rooms en mémoire (perdues au redémarrage) ; questions et catégories dans `data/*.json` via l'API REST `/api/*`.
- Identité joueur = `playerId` UUID stocké en localStorage (partagé entre onglets → tester le multi avec des profils navigateur différents). Le `socketId` change à chaque reconnexion.
- Comptes : **un compte par app**, propre à IozyTest (pas de compte Iozy commun pour l'instant). Pseudo + mot de passe + avatar, session dans un cookie HttpOnly `iozytest_session` (`/api/account/*`, `data/accounts.json`). Connecté, le pseudo et l'avatar du compte sont ceux du joueur (adoptés au démarrage par `lib/account/GameAccount`) ; sinon le nom et l'avatar de l'appareil. Le compte est facultatif. Rôles emboîtés : **joueur** ; **éditeur** (`role: 'editeur'`) qui gère la banque de sons (sur place dans la Bibliothèque ; plus de packs) ; **admin** (`role: 'admin'`, ou pseudo de `IOZYTEST_ADMINS` ; « admin » par défaut hors production, personne en production) qui est aussi éditeur, gère les comptes et leur rôle (onglet « Utilisateurs », `/utilisateurs`) et a toutes les pièces de décor. L'éditeur s'ouvre aussi au jeton d'admin ou à IozyCore (`writeGuard`).
- Le parcours actuel est toujours « online » : « On joue ? » (`/`) → « Créer un salon » (toute la banque, 10 extraits, `services/quickGameService`) → salon et partie sous `/salon/:code` → podium (`lib/game/podium`, rang de compétition sur les égalités). Les thèmes se choisissent dans le salon : ils sont tous cochés, l’hôte en décoche avant de lancer (`RoomConfigPanel`, envoyés au serveur dans `game:start`), puis « Changer les thèmes » sur l’écran de fin. Règle de score : « Classique » par défaut (une réponse modifiable jusqu'à la fin, « Passer » au vote, 1 point), « Rapidité » en option dans le salon (essais jugés tout de suite, points selon le temps). Dans les deux règles, des **manches spéciales** (par paliers, à l'image, éclair, vitesse folle) s'activent dans « Plus de réglages » (« Jamais » par défaut depuis le 2026-12-20 : elles passaient pour des bugs, 8 s ou pas de son), tirées par le serveur ; aussi en option depuis le 2026-12-28 : « Quatre choix », « Survie » (trois vies) et « Le dernier choisit » (le thème, tous les trois extraits) ; jeu « Artistes » depuis le 2026-12-30 (`rules.artists` : que des chansons, titre et artiste à trouver, un point chacun, pour toutes, sans rien cocher par extrait) ; sans règle reçue, le serveur joue « Classique » (`server/domain/round.js`). **Solo** (2026-12-21) : « En solo » sur l’accueil ouvre un salon privé fermé aux arrivées et lance la partie aussitôt, sans montrer le salon (`RoomPreset.solo`) ; en partie, seul et salon fermé = ni « Inviter » ni chat.
- **Bibliothèque** (`/bibliotheque`, 2026-12-31) : tout le monde parcourt et écoute les sons du jeu ; un joueur connecté en propose (`/bibliotheque/proposer`), un éditeur les ajoute à la banque ou les refuse (`/editeur/propositions`). L'éditeur n'a ni entrée au menu ni page à lui : la Bibliothèque montre ses outils à qui y a droit (« Thèmes », « Propositions », « Importer », les filtres « À compléter » et « Liens à réparer », un crayon par son qui ouvre sa fiche sur place). **Amis** (`/amis`) : demandes, inviter ou rejoindre, soirées passées. Le Profil s'ouvre par l'avatar.
- Avec un compte, chaque partie rapporte de l'expérience et des succès qui débloquent des pièces de décor (fond, cadre, titre) ; l'image d'un joueur est un avatar chibi (choisi dans le Profil, l'« Invité » gris sans compte) ; un salon peut être rendu public (listé sur l'accueil, 12 joueurs). Détails : `server/CLAUDE.md` (« Progression des comptes », « Salons publics »).

## Tester dans le navigateur

- Couper le son pendant les tests (médias en sourdine / Chromium `--mute-audio`) : l'utilisateur entend les lectures sinon.
- Le panneau navigateur de l'app desktop, quand il est masqué, met les vidéos YouTube en pause : pour vérifier la lecture, utiliser un Chromium headless (Playwright) avec `--autoplay-policy=no-user-gesture-required --mute-audio`.
- Multijoueur : un second joueur peut être simulé par un client `socket.io-client` (le `playerId` est partagé entre onglets du même navigateur).

## Conventions

- Langue : commentaires, messages d'erreur et textes UI en **français** ; identifiants en anglais.
- Commits : Conventional Commits (`feat(scope): …`, `fix(room): …`, `refactor(game): …`).
- Front : Prettier (sans `;`, single quotes, largeur 100, trailingComma es5), imports via l'alias `@/`.
- Back : ESM avec extension `.js` explicite dans les imports, points-virgules.

## Déploiement

- **Numéro de version** (2026-12-22) : chaque commit de `main` a le sien, `1.0.N` avec N = `git rev-list --count <commit>` ; rien à incrémenter à la main. Le pied de page affiche celui de la page chargée (« v1.0.303 · abc1234 »), `/api/health` celui en ligne ; s'ils diffèrent, `UpdateNotification` propose de recharger. Retrouver un commit : `git log --oneline --reverse | sed -n Np`.
- **Production : Render** (`render.yaml`, https://iozy-test.onrender.com, déployé à chaque push sur `main`), décrite ci-dessous. L'ancienne adresse https://blindtest-webapp.vercel.app (Vercel, `vercel.json`) redirige toutes ses pages vers Render (redirection temporaire, 2026-12-14) : son serveur Railway n'existe plus. `railway.json` et `netlify.toml` sont des reliquats. `VITE_SOCKET_URL` (et `VITE_API_URL`) désignent un serveur hébergé ailleurs ; sans elles, le front parle à **sa propre origine**, sous son préfixe.
- Env du serveur : `PORT` (3001), `NODE_ENV`, `FRONTEND_URL` (CORS ; sans elle, même origine seulement en production), `IOZYTEST_ADMIN_TOKEN` et `IOZYCORE_API_URL` (qui peut modifier les questions : voir `server/CLAUDE.md`, « Pièges »). `YOUTUBE_API_KEY` (facultative, API YouTube Data v3) : durée et année des vidéos dans l'éditeur en ligne. Sans IozyCore ni jeton, l'éditeur est en lecture seule en production : régler `IOZYTEST_ADMIN_TOKEN` hors du dépôt (jamais dans un fichier suivi) et l'envoyer dans l'en-tête `X-Iozytest-Admin-Token`. Système de fichiers éphémère → sans Upstash, les écritures dans `data/` (skins de l'atelier compris) sont perdues au redéploiement.
- **Render gratuit + Upstash Redis gratuit** (sans carte bancaire, `render.yaml`) : un seul service Docker (front, API et Socket.IO), `IOZYTEST_BASE_PATH=/` (la racine ; Render passe ses variables au build Docker), et `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` réglées dans Render (jamais dans le dépôt) : toutes les données de `data/` vivent alors dans Redis (`server/infrastructure/storage.js`). Les extraits poussés dans `data/questions.json` rejoignent au démarrage la banque modifiée en ligne, sans écraser ces modifications. Le service s'endort après 15 min sans trafic (environ une minute pour revenir) ; un redémarrage coupe une partie en cours (salons en mémoire), jamais les données.
- **À côté d'IozyCore, sous `/test`** : le `Dockerfile` construit un seul conteneur où le serveur Node sert le front, l'API et Socket.IO sous `IOZYTEST_BASE_PATH` (`/test` par défaut ; vide = racine). Le front est compilé avec le même préfixe (`base` dans `vite.config.ts`), le service worker et le manifeste sont relatifs. La pile Docker d'IozyCore (dépôt `iozycore`) construit cette image depuis un clone voisin de ce dépôt (`../iozytest` à côté du dossier d'IozyCore) et son nginx route `/test/` vers elle, WebSocket compris. Le paquet `iozykit` est épinglé sur un tag du dépôt IozyKit (archive HTTPS dans `package.json`, empreinte dans `package-lock.json`). Les données vivent dans le volume monté sur `/app/data`.

## Fichiers à ignorer

`dist/` (build, gitignoré). Les reliquats d'un ancien setup Windows/Git Bash (`~/.bash_profile`, `start.sh`, `setup-path.sh`, `configure-path.ps1`) ont été retirés à l'entrée dans le monorepo iozy (2026-10-17). IozyTest en est ressorti le 2026-11-13 avec son historique : c'est une app voisine d'IozyCore, plus un dossier de son dépôt.
