# 03 - Fonctions existantes

Cartographie des fonctions présentes dans le code au commit `e199ab9`. Le verdict juge **la réponse au besoin**, pas seulement la présence du code.

Verdicts : **Complète**, **Incomplète**, **Dysfonctionnelle**, **Mal conçue**, **Mal intégrée**, **Trop complexe**, **Sous-exploitée**, **Redondante**, **Inutile**.

## 1. Entrer dans l'app

| Fonction | Où | État (niveau) | Verdict | Limites |
|---|---|---|---|---|
| Porte d'entrée « Choisis ton nom » | `pages/UsernamePage` | Vu à l'écran | Complète | 2 à 20 caractères ; nom gardé sur l'appareil seulement |
| Nom venu du compte Iozy | `lib/account/IozyAccount.tsx` | Lu | Complète | Seulement sous `/test` à côté d'IozyCore ; seul à la racine, pas de compte |
| Son réglé sur le compte Iozy | `IozyAccount.tsx` (`AccountSound`) | Lu | Sous-exploitée | Le compte ne porte que le son ; ni avatar, ni historique |
| Avatar (12 emojis) | `pages/SettingsPage`, `utils/playerAvatar.ts` | Vu | Complète | Pris en compte « à la prochaine partie » seulement |
| Thème clair / sombre | en-tête, réglages | Vu | Complète | — |
| App installable (PWA, service worker) | `public/sw.js`, `manifest.json` | Lu | Incomplète | Pas d'icône PNG pour iOS (`docs/CHARTE.md`) ; hors ligne = page d'excuse, normal pour un jeu en ligne |

## 2. Lancer une partie

| Fonction | Où | État | Verdict | Limites |
|---|---|---|---|---|
| Accueil « On joue ? » avec phrase calculée | `HomeMenu.tsx` | Vu | Complète | — |
| « Partie rapide » (toute la banque, 10 extraits) | `services/quickGameService.ts` | Vu | Mal conçue (libellé) | Promet « On lance tout de suite » (`HomeMenu.tsx:99`) mais ouvre un salon où il faut encore cliquer « Démarrer » |
| Salon : code, lien, joueurs, hôte | `pages/RoomCreatorPage` | Vu | Complète | Pas de QR code, pas de partage natif (`navigator.share` absent du code), pas d'expulsion |
| Thèmes cochés au salon, avec compte par thème | `RoomConfigPanel.tsx` | Vu | Complète | Le thème est le seul axe : pas de pack, pas de difficulté, pas d'époque |
| Chrono (10 à 60 s) et nombre d'extraits (1 à 50) | `RoomConfigPanel.tsx` | Vu | Complète | Deux curseurs ; pas de préréglage nommé (« Soirée », « Express ») |
| Démarrer seul (hôte sans invité) | `RoomCreator.tsx:454` (`players.length > 0` compte l'hôte) | Lu | Sous-exploitée | Fonctionne mais rien ne le dit ; tient lieu de mode solo |
| Rejoindre par code ou par lien `?room=` | `HomeMenu.tsx`, `pages/RoomJoinerPage` | Vu | Complète | Le salon inconnu n'est signalé qu'après le clic « Rejoindre » |
| Rejoindre une partie en cours | `server/handlers/roomHandlers.js` (`!isWaiting`) | Lu | Complète | L'arrivant part à 0 point sans le savoir |
| Choix des thèmes en page séparée (`/categories`) | `pages/CategorySelectorPage` | Lu | Inutile | Routée, plus liée depuis « On joue ? » (`CLAUDE.md`) |
| Mode solo | `lib/game/strategies/SoloGameStrategy.ts` | Lu | Inutile | Inatteignable (`CLAUDE.md`) ; code vivant dans `Game.tsx`, `AnswerInput`, `QuestionCard`… |

## 3. Jouer

| Fonction | Où | État | Verdict | Limites |
|---|---|---|---|---|
| Synchronisation : tous « prêts » puis « go » commun | `gameHandlers.js`, `maybeStartQuestion` | Vu | Dysfonctionnelle (cas limite) | Attente sans limite : un téléphone qui charge mal bloque tout le salon (« Pas de timeout de sécurité », `gameHandlers.js:192` et `:320`) |
| Départ aléatoire dans l'extrait | `domain/questionMedia.js`, `utils/timecode.ts` | Lu | Complète | Bonne idée : rejouer un extrait ne donne pas le même passage |
| Saisie de la réponse, envoi automatique | `question/useAnswerAutoSend.ts` | Vu | Complète | — |
| Autocomplétion des réponses | `question/useAnswerSuggestions.ts` | Vu | Mal conçue | Propose **toutes** les réponses des thèmes de la partie : « Bohemian Rhapsody » proposé pour un extrait de film. Avec 39 extraits, la partie devient un QCM (voir A-03) |
| Indice affiché pendant la devinette | `QuestionCard.tsx:541` | Lu | Sous-exploitée | Tout de suite et sans coût ; 15 extraits sur 39 en ont un |
| Champs à deviner (artiste, studio…) | `lib/questionFields.ts`, `domain/questionFields.js` | Lu | Sous-exploitée | Livrés le 2026-12-03, mais 0 extrait sur 39 en a (`data/questions.json`) ; en ligne seulement |
| Validation tolérante (accents, casse, 1 faute ou 10 %) | `domain/answerUtils.js` | Lu | Incomplète | Aucune réponse alternative : « Pirates of the Caribbean » ≠ « Pirates des Caraïbes » ; un titre long tolère peu (voir A-02) |
| Score | `domain/game.js:235` | Lu | Mal conçue | +1 par bonne réponse, sans rapport avec la vitesse ; réponse modifiable jusqu'au reveal (voir A-01) |
| Vote « Passer » / « Suivant » (unanime) | `domain/game.js`, `voteSkip` | Vu | Complète | Unanimité des connectés : un joueur distrait fait attendre |
| Révélation : vidéo, verdict, réponses de chacun | `Game.tsx`, `RoundScreen.tsx` | Vu | Complète | Dure autant que le chrono (`gameHandlers.js:208`) : 20 s par défaut, long |
| Classement en direct | `ui/PlayersPanel.tsx` | Vu | Complète | — |
| Couper le son de l'extrait, inviter en cours de partie | `ui/GameTopBar.tsx` | Vu | Complète | — |
| Reconnexion (20 s de grâce, `room:rejoin`) | `utils/socket.ts`, `roomRepository.js` | Lu, testé | Complète | Un **rechargement** de `/game` renvoie à l'accueil (`GameContext` non persisté, `src/CLAUDE.md`) |
| Annonces pour lecteur d'écran | `ui/GameAnnouncer.tsx` | Lu | Complète | — |
| Extrait illisible signalé à l'écran | `YouTubePlayer.tsx` (`MediaUnavailable`) | Lu | Incomplète | Le joueur le voit ; l'hôte et l'éditeur n'en savent rien |

## 4. Finir une partie

| Fonction | Où | État | Verdict | Limites |
|---|---|---|---|---|
| Podium (égalités partagées, « toi ») | `ui/Podium.tsx`, `lib/game/podium.ts` | Vu | Complète | Beau, mais c'est tout : aucun retour sur les extraits joués |
| « Rejouer » avec un nouveau tirage | `domain/game.js`, `restartGame` | Lu, testé | Complète | Évite les extraits de la partie précédente : bon |
| « Changer les thèmes » | `Game.tsx:1555` | Lu | Complète | — |
| Invités en attente de l'hôte | `Podium.tsx` | Vu | Complète | Si l'hôte part, le transfert d'hôte existe (`transferHost`) |

## 5. Nourrir la banque (éditeur)

| Fonction | Où | État | Verdict | Limites |
|---|---|---|---|---|
| Liste des questions, filtres par thème, recherche, pagination | `pages/EditorPage/QuestionEditor.tsx` | Vu | Complète | Pas de tri, pas de filtre « sans indice », « sans fin d'extrait », « jamais joué » |
| Import d'une vidéo ou d'une playlist YouTube | `VideoImportPage.tsx` | Vu | Complète | YouTube seulement |
| Début et fin de l'extrait au lecteur | `components/editor/ExtractRangePicker.tsx` | Lu | Complète | Une vidéo = une question (`id` = lien, voir [08](08-decisions-a-revoir.md)) |
| Aide au nommage (référentiels + Claude en option) | `components/editor/AnswerSuggestions.tsx`, `server/handlers/suggestHandlers.js` | Lu, testé | Complète | Une vidéo à la fois dans l'éditeur ; pas d'enrichissement en lot de la banque existante |
| Champs structurés dans l'éditeur | `components/editor/QuestionFieldsEditor.tsx` | Lu | Sous-exploitée | Voir § 3 |
| Catégories : créer, renommer, emoji, supprimer | `CategoryManager.tsx` | Lu | Complète | Mise en page ancienne, emojis dans le chrome (`docs/CHARTE.md`, « Ce qui reste à faire ») |
| Médias audio, vidéo, image (hors YouTube) | `components/media/players/*` | Lu | Mal intégrée | Les lecteurs existent, mais l'éditeur ne sait créer que des questions YouTube ; le README parle de `public/media` à remplir à la main |
| Sauvegarde automatique de la liste | `EditorPage.tsx`, `PUT /api/questions` | Lu | Mal conçue | Le PUT **remplace tout** `questions.json` ; fragile à deux onglets (`src/CLAUDE.md`) |
| Écritures protégées (jeton ou compte Iozy) | `server/config/writeGuard.js` | Lu, testé | Complète | Les **lectures** restent ouvertes, réponses comprises (voir F-02) |
| Éditeur dans la navigation de tous | `components/layout/navItems.ts` | Vu | Mal intégrée | Un invité voit toute la banque, titres YouTube compris |

## 6. Mécanismes transverses

| Fonction | Où | État | Verdict | Limites |
|---|---|---|---|---|
| Profils REST (`/api/profile`) | `server/handlers/profileHandlers.js` | Lu | Inutile | Aucun appel depuis le front ; lecture et suppression sans garde |
| Sons d'interface | `utils/sounds.ts` | Lu | Complète | — |
| Mise à jour du service worker sans couper une partie | `utils/serviceWorker.ts` | Lu | Complète | — |
| Statistiques, historique, journal d'usage | — | Absent | — | Rien n'est gardé après une partie |

## Résumé

| Verdict | Nombre | Exemples |
|---|---|---|
| Complète | 30 | Salon, reconnexion, podium, import YouTube, aide au nommage |
| Incomplète | 3 | Validation sans alias, PWA iOS, extrait illisible non remonté |
| Mal conçue | 4 | Score, autocomplétion, libellé de la partie rapide, PUT global |
| Sous-exploitée | 5 | Champs structurés, indice, compte Iozy, partie à un seul joueur |
| Mal intégrée | 2 | Médias hors YouTube, éditeur visible de tous |
| Dysfonctionnelle | 1 | Attente sans limite des « prêts » |
| Inutile | 3 | Mode solo, `/categories`, profils REST |

**Lecture** : presque tout ce qui existe fonctionne. Le problème n'est pas la qualité de l'exécution, c'est **la conception du jeu lui-même** (score, autocomplétion, rythme) et **ce qui manque autour** (contenu, mémoire, présentiel).
