# Backend (server/)

## Structure

- `index.js` : HTTP + Express + Socket.IO, branche `setupRoomHandlers` et `setupGameHandlers` à chaque connexion.
- `config/` : app Express (CORS, routes REST) et options Socket.IO (`connectionStateRecovery` 2 min).
- `domain/` : logique pure (`room.js`, `game.js`, `answerUtils.js`). Les fonctions **mutent l'objet room** en place.
- `handlers/` : adaptateurs socket (`roomHandlers`, `gameHandlers`) et REST (questions, categories, profiles, youtube).
- `infrastructure/` : `roomRepository` (singleton en mémoire : rooms, timers de grâce de 20 s par joueur, un timer de jeu par room) + repositories JSON sur `data/*.json`. `questionRepository` : écritures atomiques sérialisées, JSON corrompu → erreur (jamais d'écrasement) ; chemin surchargeable via `QUESTIONS_FILE` (tests). Modifier une question = `PUT /api/questions/:id` → `replaceQuestion` (retrait + rangement en une seule écriture, 404 si elle n'existe plus) : ne jamais revenir à « supprimer puis recréer » côté client.

## Événements Socket.IO

- Client → serveur : `room:create|join|rejoin|leave`, `update-player-name`, `game:start|restart|restart-with-categories|get-state|ready|answer|skip-vote|next`.
- Serveur → client : `room:state` (broadcast), `room:created|joined|rejoined`, `error` (`{ code, message }`, codes en MAJUSCULES comme `ROOM_NOT_FOUND`), `game:start|sync|go|answer-stored|skip-vote-updated|answers-validated|reveal|next|end`.
- Toute modification d'un nom ou d'un payload doit être répercutée côté client (`src/pages/GamePage/Game.tsx`, `src/hooks/useRoomSocket.ts`) : il n'y a pas de types partagés.

## Cycle d'une question

1. `game:start` / `game:next` → chaque client émet `game:ready` quand son média est chargé.
2. Tous les joueurs **connectés** prêts, ou `READY_WAIT_MS` (8 s, `IOZYTEST_READY_WAIT_MS`, 0 = attendre tout le monde) après le premier prêt (`armReadyWait`) → `goAt = max(now + 1000, transitionUntil)`, `game:go` émis 1 s avant `goAt` (différé pendant la transition de `QUESTION_TRANSITION_MS` = 3 s posée par `nextQuestion`, pas pour la 1re question), puis `startedAt = goAt` et timer de devinette. Les connectés pas encore prêts reçoivent `game:sync` avec l'échéance de la salle : ils rattrapent le chrono en cours.
3. Fin du timer (ou skip unanime) → `validateAnswers` → `game:answers-validated` + `game:reveal` → second timer → `game:next` ou `game:end`.

Il n'y a pas de champ « phase » : devinette vs reveal se déduit de `game.validatedAnswers._validated`. `setGameTimer` remplace le timer précédent de la room. La logique reveal → next est dupliquée à 3 endroits de `gameHandlers.js` : les modifier ensemble.

Départ des extraits : à chaque tirage (`setQuestionPool`, `restartGame`), chaque question reçoit une `startFraction` aléatoire (`domain/questionMedia.js`), convertie en secondes par les clients ; `duration` (secondes, facultatif) est validée comme `startTime`. `endTime` (fin de l'extrait, facultative) doit être un entier > `startTime` (`isValidEndTime`) : refusé à l'écriture, retiré de `game:start` s'il est invalide. `GET /api/youtube/duration/:videoId` lit la durée sur la page YouTube (pas de clé d'API).

Tirage : **le serveur lit la banque lui-même** (F-02). Le client n'envoie dans `game:start` / `game:restart-with-categories` que `questionCount`, `defaultTimeLimit` et `categories` (thèmes cochés, qui remplacent `room.categories`) ; `resolveQuestionPool` tire le pool (`domain/bank.js`, `buildPool`, 500 au plus) dans `loadQuestions()` (`BANK_UNAVAILABLE` si illisible). Un `questions` fourni reste accepté (ancien contrat, tests). Après l'`await`, le handler revérifie salon et hôte. Le serveur garde `room.questionPool` et tire la sélection (`domain/questionDraw.js`, Fisher-Yates). « Rejouer » refait un tirage en évitant la partie précédente. Timer : 10–60 s, 20 s par défaut (`TIME_LIMIT` dans `validation.js`, `TIMING` côté client).

Champs structurés (`domain/questionFields.js`) : `answer` reste le titre ; `fields` ({ clé: texte }, clés `/^[a-z][a-zA-Z0-9]{0,23}$/`, 8 max) porte artiste, année, studio… ; `guess` liste les clés que les joueurs doivent aussi trouver (+1 point chacune). `type` et `number` (opening/ending) sont publics : exposés en `publicFields`, jamais à deviner. Anti-triche : `toPublicQuestion` retire `answer` et `fields`, garde `guess`. Après validation, `room:state` rend aussi `playerAnswers` (déjà diffusées par `game:answers-validated`) pour qui recharge pendant le reveal. `game:answer` accepte `{ roomCode, answer?, fields? }` (fusion par clé, chaque champ part seul) ; `game:answers-validated` et `game:reveal` ajoutent `validatedFields`, `playerFields`, `correctFields`. Nettoyage au `game:start` et à l'écriture (`sanitizeQuestionsFields`, `questionRepository`).

Score : +1 par bonne réponse (titre) + 1 par champ à deviner juste, validation en lot à la fin du timer. `compareAnswers` normalise (accents, casse, ponctuation) puis tolère une distance de Levenshtein ≤1 (≤5 caractères) ou ≤10 %.

## Pièges

- La plupart des handlers retrouvent le joueur par **socketId** ; après `disconnect` il vaut `null` jusqu'au `room:rejoin` du client.
- `readyPlayers` et `skipVotes` sont des `Set` : convertir avant toute sérialisation (`getRoomState`).
- Payloads socket : tout handler est enveloppé par `withPayload` et valide ses champs via `handlers/validation.js` (erreur `INVALID_PAYLOAD`). Tout nouveau handler doit faire de même ; les callbacks de timers sont dans un try/catch.
- `broadcastRoomState`, `syncPlayerToGame`, `sendError` sont dupliqués dans les deux fichiers de handlers.
- Anti-triche : les questions envoyées aux clients n'ont **jamais** de champ `answer` ; la bonne réponse part seulement dans `game:reveal` / `game:answers-validated` (`correctAnswer`). Avant validation, `room:state` expose `answeredPlayers`, pas les réponses. Les joueurs sortent via `toPublicPlayer` (pas de `socketId`).
- Identité : `sessionToken` secret émis dans `room:created` / `room:joined` (stocké dans `room.sessionTokens`, jamais diffusé), exigé par `room:rejoin` / `room:join` pour un playerId existant (sinon `INVALID_SESSION`).
- Écritures REST de la banque (`POST|PUT|DELETE` sur `/api/questions` et `/api/categories`) gardées par `config/writeGuard.js` : passent avec l'en-tête `X-Iozytest-Admin-Token` égal à `IOZYTEST_ADMIN_TOKEN`, ou avec un cookie de compte Iozy non invité (relayé à `${IOZYCORE_API_URL}/api/auth/me`, `http://iozycore-api:8080` par défaut). Hors production et sans jeton : ouvertes, avec un avertissement dans le journal. Sinon 401 en français. Corps non JSON → 415 (pas de formulaire d'un autre site). En production, CORS = `FRONTEND_URL` ou même origine seulement. `GET /api/questions` (les réponses) est gardé aussi (message de lecture en 401) ; le jeu lit le résumé public `GET /api/bank/summary` (`{ total, categories, groups }`, sans réponse) et `GET /api/bank/suggestions?categories=a,b` (autocomplétion). `GET /api/editor/status` → `{ canEdit }` (`writeGuard.canEdit`). Les profils et YouTube restent ouverts. Versions : chaque question porte `updatedAt` (posé par `addQuestion`/`replaceQuestion`) ; un `PUT` dont `updatedAt` diffère de la version enregistrée est refusé en 409 avec `current` (`QuestionConflictError`), rien n'est écrasé. `GET /api/health` → `{ status, version, commit }` (`config/version.js` : `IOZYTEST_COMMIT`, sinon `git rev-parse`).
- Aide au nommage (`POST /api/suggest`, gardée par `writeGuard` car l'IA coûte ; `GET /api/suggest/status`) : `handlers/suggestHandlers.js` nettoie le titre de la vidéo (`domain/answerSuggest.js`), interroge les référentiels publics (`infrastructure/referenceSources.js` : AniList, Wikidata en français, Deezer ; une source en panne renvoie `[]`), puis l'IA si `ANTHROPIC_API_KEY` est réglée (`infrastructure/aiNamer.js`, `claude-opus-5-5`, effort `low`, sortie structurée zod, replis serveur `fallbacks: 'default'` ; `IOZYTEST_AI_SUGGEST=off` la coupe). Réponses en cache 1 h. Wikidata refuse les rafales (429) : ses appels passent un par un, espacés de 250 ms ; `IOZYTEST_USER_AGENT` règle le User-Agent (rien de personnel par défaut). Tests sans réseau : `fetchImpl` et `aiNamer` injectables.

## Tests

`node:test` + `node:assert`, fichiers `*.test.mjs` à côté du code. Les tests de handlers utilisent des mocks `socket`/`io` mais le **vrai singleton** `roomRepository` (nettoyer en `beforeEach`). Ne jamais écrire dans le vrai `data/` depuis un test.
