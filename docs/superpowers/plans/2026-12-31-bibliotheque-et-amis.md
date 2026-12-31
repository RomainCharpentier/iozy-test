# Bibliothèque, propositions et page Amis : plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Les étapes se cochent.

**But :** un menu utile à tous (Jouer · Bibliothèque · Amis), une bibliothèque publique des sons, des propositions de joueurs validées par un éditeur.

**Architecture :** le serveur calcule la bibliothèque une fois par version de la banque et garde les propositions dans un fichier à part ; accepter passe par `validateQuestion` + `addQuestion`, comme un ajout d'éditeur. Côté page, la lecture des amis monte de l'accueil à la coquille (`FriendsProvider`), et la création d'un salon devient un hook partagé par l'accueil et les amis.

**Technique :** React 19, Vite, SCSS modules ; Express ESM ; node:test et vitest. Aucune dépendance nouvelle.

**Spec :** `docs/superpowers/specs/2026-12-31-bibliotheque-et-amis-design.md`

## Contraintes globales

- Textes en français, pas de phrase qui explique comment se servir de l'app, une seule action rose par écran, aucune couleur en dur, pas d'emoji.
- Une partie n'envoie toujours aucune réponse avant la révélation.
- Dix propositions en attente par compte au plus ; une proposition traitée s'efface après 30 jours.
- Pas de commit sans demande.

## Points à surveiller

1. Même vidéo proposée deux fois au même instant, ou acceptée par deux éditeurs : une seule passe, l'autre reçoit 409.
2. Compte supprimé alors que sa proposition attend : elle reste traitable, sans pseudo.
3. Thème supprimé entre la proposition et l'acceptation : l'éditeur choisit un thème avec « Modifier », rien ne casse.
4. Lien collé sous une autre forme (`youtu.be`, `&t=30`, `shorts`) : reconnu comme la même vidéo.
5. Serveur muet ou banque vide : la bibliothèque et les amis le disent, sans page blanche.

## Tâche 1 : menu et page Amis

**Serveur** : `domain/account.js` (`toPublicAccount` rend `levelPercent`, 0 à 100), `infrastructure/accountRepository.js` (`friends` accepte une fonction, comme `look`), `handlers/accountHandlers.js` (`DELETE /account/friends/:pseudo` coupe le lien dans les deux sens : retirer un ami et refuser une demande sont le même geste).
**Page** : `lib/account/Friends.tsx` (`FriendsProvider`, `useFriends(): { view, busy, run }`), `lib/game/useCreateRoom.ts` (sorti de `HomePage`), `pages/FriendsPage/FriendsPage.tsx`, `layout/navItems.ts`, `Header`, `AccountLink`, `TabBar`, `App.tsx` (`/amis`, `/soirees` liste entière, `/profil?onglet=parties` y mène), `HomeStage` (le bouton ouvre `/amis`), `ProfilePage/ui/Overview` sans « Dernières soirées ».
- [ ] Test serveur : refuser une demande la retire des deux côtés ; retirer un ami ne le fait pas revenir en demande.
- [ ] Tests page : menu par rôle, `/soirees/abc` allume Amis, Amis avec et sans compte, intervalle de lecture.
- [ ] Code, puis `npm test`, `npm run test:unit`.

## Tâche 2 : bibliothèque

**Serveur** : `domain/library.js` `libraryOf(questions, dead) -> Work[]` ; `GET /api/library` dans `bankHandlers` (via `once`).
`Work { id, title, artist?, year?, categories, sounds: Sound[] }`, `Sound { video, start, end?, song?, artist?, type?, number?, loudness?, volume? }`. Une œuvre = même genre et même titre normalisé ; une chanson = même titre et même artiste.
**Page** : `services/libraryService.ts` (`loadLibrary`, `searchWorks(works, query, categories)`), `pages/LibraryPage/{LibraryPage,WorkSheet}.tsx` ; le lecteur est `ExtractPreview`.
- [ ] Tests serveur : regroupement, liens morts et indices absents, réponse calculée une fois.
- [ ] Tests page : recherche sans accent, par artiste, par univers ; un seul lecteur à la fois.

## Tâche 3 : propositions

**Serveur** : `domain/proposals.js` (`cleanProposal(body, categories)`, `isExpired`), `infrastructure/proposalRepository.js` (`PROPOSALS_FILE`), `handlers/proposalHandlers.js` ; routes `GET/POST /proposals/mine`, `DELETE /proposals/mine/:id` (compte), `GET /proposals`, `POST /proposals/:id/accept` `{ question }`, `POST /proposals/:id/refuse` (éditeur, `writeGuard`).
**Page** : `services/proposalService.ts`, `pages/LibraryPage/ProposePage.tsx`, `pages/EditorPage/ProposalsPage.tsx` (`/editeur/propositions`), `useProposalCount` pour la pastille.
- [ ] Tests serveur : 401 sans compte, doublon de la banque et en attente, plafond de 10, double acceptation, banque intacte après un refus, thème inconnu, effacement après 30 jours.
- [ ] Tests page : formulaire (artiste demandé pour une chanson seulement), « Mes propositions », acceptation telle quelle.

## Tâche 4 : contrôles et documentation

- [ ] `npm run typecheck && npm run lint && npm test && npm run test:unit && npm run build`.
- [ ] À l'œil : 1280×900, 1960×1372, téléphone, thème clair, sans compte, nouveau joueur, admin.
- [ ] `CLAUDE.md`, `src/CLAUDE.md`, `server/CLAUDE.md`.
