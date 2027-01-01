# Prompt de développement

À coller dans une nouvelle session, dans le dossier d'IozyTest. Une session fait **une** étape ; relancer le même prompt fait la suivante.

---

Développe la prochaine étape du chantier « éditeur et playlists » d'IozyTest : la première case non cochée de la section « Étapes » de `docs/produit/playlists/PLAN.md`. Une seule étape, entière, puis arrête-toi.

## Lis d'abord

1. `docs/produit/playlists/PLAN.md` en entier. Les décisions sont prises : ne les rediscute pas.
2. `docs/produit/playlists/maquette.html`, dans un navigateur, en 1 280 × 900 (interrupteur « Joueur / Éditeur » en haut). Elle fait foi pour l'apparence et les gestes, sauf ce que le plan dit de garder en plus. Ne copie pas son code : c'est un dessin, avec des données inventées.
3. `CLAUDE.md`, `src/CLAUDE.md`, `server/CLAUDE.md` et `docs/CHARTE.md`.
4. Les fichiers de l'étape :
   - **E1** : dans `src/pages/LibraryPage/`, `SoundSheet.tsx`, `ProposeDialog.tsx`, `LibraryPage.tsx`, `useLibrary.ts`, `player.tsx`, `ThemeDialog.tsx`, `LibraryPage.module.scss` ; dans `src/components/editor/`, `ExtractForm.tsx`, `extractDraft.ts`.
   - **E2** : `FieldInput.tsx`, `ArtistInput.tsx`, `QuestionFieldsEditor.tsx`, `ExtractForm.tsx`, `src/lib/bank/rows.ts`.
   - **E3** : `src/lib/bank/rows.ts`, `Rail.tsx`, `SoundTable.tsx`, `LibraryPage.tsx`, `src/App.tsx` (redirections).
   - **P1** : `server/handlers/accountHandlers.js` et `server/domain/prefs.js` (le modèle), `server/infrastructure/accountRepository.js`, `jsonFile.js`, `dataFile.js`, `server/domain/bank.js`, `library.js`, `server/config/server.js` ; `src/lib/account/usePrefs.ts`, `SoundTable.tsx`, `Banner.tsx`, `Rail.tsx`.
   - **P2** : les fichiers créés en P1, `server/domain/answerUtils.js`, la limite de `/api/skins` dans `server/config/server.js`.
   - **P3** : `server/handlers/gameHandlers.js` (`resolveQuestionPool`, `game:start`), `roomHandlers.js` (`room:settings`, `room:team`), `server/domain/questionDraw.js`, `room.js`, `themePick.js`, `evening.js` ; `RoomConfigPanel.tsx`, `RoomCreator.tsx`, `RoomJoiner.tsx`, `GameFacts.tsx`, `src/lib/game/GameContext.tsx`, `useCreateRoom.ts`.
   - **P4** : fais seulement la maquette en 375 × 812, montre-la, et attends l'accord de Romain.

## Règles

- **Réutilise avant d'écrire.** Le plan dit quoi reprendre, quoi mettre en commun et quoi supprimer. Ajouter, proposer et modifier un son passent par la même fenêtre et le même formulaire. Si tu recopies un champ, un bouton ou une règle qui existe, arrête-toi et partage-le. Supprime l'ancien code dans la même étape, styles et tests compris.
- Aucune nouvelle dépendance.
- Travaille dans une branche et un worktree à toi, à partir de `origin/main` (après `git fetch`) : d'autres sessions utilisent ce dossier. Si `docs/produit/playlists/` n'est pas dans ta branche, c'est qu'il n'a pas encore été commité : copie-le depuis le dossier principal du dépôt. N'annule et ne range rien qui ne vienne pas de toi.
- Si le code a changé depuis le plan (écrit au commit `c152ba3`), le code fait foi. Dis ce qui diffère.
- Interface : français ; aucune phrase qui explique comment s'en servir ; icônes `lucide-react`, jamais d'emoji ; le rose pour l'action, un choix sélectionné reste neutre ; aucune couleur en dur ; l'éditeur garde la page du joueur, avec des outils en plus.
- Une réponse ne sort jamais du serveur avant la révélation ; la provenance d'un extrait non plus.
- N'écris jamais dans le vrai `data/` pour un essai : variables de chemin des dépôts, ou dossier temporaire. Ne montre aucun jeton ni mot de passe.
- Son coupé pendant les essais (`--mute-audio`).
- Les pièges de l'étape, dans le plan, se vérifient en premier : s'ils ne tiennent pas, dis-le avant de bâtir dessus.

## Fini veut dire

1. Tout ce que le plan décrit pour l'étape marche, et rien de la liste « À garder » n'est perdu.
2. Les tests de l'étape existent, et `npm run typecheck && npm run lint && npm test && npm run test:unit && npm run build` sort avec le code 0. Lis le code de sortie.
3. Essayé dans un vrai navigateur, par des clics et au clavier, en 1 280 × 900, 1 040 de large et 1 960 × 1 372, thèmes sombre et clair. Rien de cassé en 375 × 812. Pour P3, une vraie partie à deux joueurs.
4. `src/CLAUDE.md`, `server/CLAUDE.md` et, au besoin, `CLAUDE.md` décrivent le nouvel état, sans garder l'ancien. La case de l'étape est cochée dans le plan.
5. Un commit sur ta branche (Conventional Commits, en français). Ni fusion ni envoi sur `main` : un envoi met en ligne. Demande à Romain.

Termine par un message court, en français : ce qui change pour un joueur et pour un éditeur, ce que tu as supprimé, ce que tu n'as pas vérifié. Joins une capture en 1 280 × 900.
