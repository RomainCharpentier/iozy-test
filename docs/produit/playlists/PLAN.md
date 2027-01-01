# Playlists et éditeur : le plan

Écrit le 2027-01-01, à partir du code au commit `c152ba3`. Maquette cliquable : [maquette.html](maquette.html) (double-clic, sans serveur). Prompt de développement : [PROMPT.md](PROMPT.md).

## Le but

Demande de Romain : « ajouter des musiques en favori, faire des playlists, et faire des parties personnalisées ou ces playlists (les musiques en favori sont dans une playlist spéciale). Il est aussi possible d'importer depuis Anilist ou Myanimelist, ce qui fera une playlist. » Puis, en voyant la maquette : « revois aussi l'éditeur ».

Deux chantiers, livrables l'un sans l'autre :

- **E, l'éditeur** : une seule fenêtre pour ajouter, proposer et modifier un son, une complétion contre les fautes de frappe, une seule liste à trier.
- **P, les playlists** : un cœur, des playlists, un import AniList, des parties sur les playlists des joueurs.

**Ordre validé : E, puis P.** Les deux touchent les mêmes fichiers (`LibraryPage.tsx`, `SoundTable.tsx`, `Rail.tsx`), donc jamais en même temps. E d'abord, parce qu'il retire du code de cette page avant que P en ajoute.

## Décisions

Prises par Romain :

| Sujet | Décision |
|---|---|
| Qui apporte une playlist au salon | « Chaque joueur » |
| Import | « AniList seul d'abord » |
| Ton général | La première maquette était « trop chargé et complexe » : rester simple |
| Modifier un son | Une fenêtre, pas un panneau à côté de la liste |
| Champs | « avec de l'autocomplétion afin d'éviter les fautes de frappe » |
| Forme de la fenêtre | Trois onglets : Réponse, Extrait, Détails |
| Code | « réutiliser au maximum les composants présents, mutualiser, par exemple pour entre ajouter et modifier un extrait » |

Proposées dans la maquette, puis validées par Romain avec ce plan le 2027-01-01 :

- Un compte est obligatoire pour avoir des favoris et des playlists (elles vivent sur le serveur). Écouter et jouer restent libres sans compte.
- Les playlists sont privées. Les autres ne voient que le nom de celle qu'on apporte au salon, et son nombre de sons.
- Au salon : thèmes **ou** playlists, pas les deux mélangés. Une playlist par joueur.
- Une partie sur playlists rapporte l'expérience et les succès habituels, mais ne compte pas dans la difficulté mesurée des extraits (on connaît sa propre playlist).
- « Jouer » demande au moins 5 sons.
- L'import AniList prend les animes vus et en cours, sans case à cocher.

## Ce qu'on ne fait pas

- **MyAnimeList.** Son API demande une clé, refuse l'appel depuis le navigateur, et sa licence interdit de garder les données côté serveur. Plus tard, par le fichier d'export (format à vérifier).
- Le profil AniList privé (il faudrait une connexion OAuth).
- Partager, copier ou publier une playlist ; l'écrire à plusieurs ; réordonner ses sons à la main.
- Mélanger thèmes et playlists dans une même partie.
- Un nouveau lecteur, un nouveau tableau ou une nouvelle page de bibliothèque : la playlist s'affiche dans la page actuelle.
- Ajouter une dépendance : rien ici n'en demande.

## Ce qu'on réutilise, ce qu'on met en commun, ce qu'on supprime

### La fenêtre d'un son

Aujourd'hui trois chemins dessinent les mêmes champs :

| Geste | Aujourd'hui | Problème |
|---|---|---|
| Modifier | `SoundSheet` (panneau) + `ExtractForm` | se tasse sous 1 240 px |
| Ajouter (éditeur) | champ de lien dans la barre d'outils (`linkBox`), liste « Importer », puis `SoundSheet` | deux écrans pour un son |
| Proposer (joueur) | `ProposeDialog` : sa propre fenêtre, ses propres champs | champs recopiés, aucune complétion, « Titre » au lieu de « Réponse » |

Demain, une coquille et un formulaire :

| Brique | D'où elle vient | Qui s'en sert |
|---|---|---|
| `SoundWindow` (nouveau, la coquille : décor du thème, titre, vidéo à gauche, champs à droite, pied) | le Radix Dialog de `ProposeDialog`, les styles `.overlay` et `.dialog`, le décor de `themeLookOf` | modifier, ajouter, proposer |
| `ExtractForm` | existe ; ses champs se rangent en trois onglets, et `part="proposal"` ne montre que Réponse, Artiste, Thème | les trois |
| `VideoLinkField` (nouveau, extrait de `ProposeDialog` et du champ « Vidéo » d'`ExtractForm`) : lien invalide, « Déjà dans la bibliothèque » avec le bouton qui fait écouter | les deux copies actuelles | les trois |
| `ExtractDraft` et ses fonctions (`emptyDraft`, `draftOf`, `questionOf`, `blanksOf`, `withVideo`) | `extractDraft.ts`, inchangé | les trois ; `ProposeDialog` abandonne ses `useState` par champ |
| `twinsOf` | `lib/bank/rows.ts`, inchangé | les trois |
| `FieldInput`, `ArtistInput`, `AliasInput` | existent ; `FieldInput` est étendu | Réponse, Chanson, Artiste, studio |
| `SoundSheet` | garde son rôle (saisie, enregistrement au champ quitté, doublons, « Suggérer », volume, découpe) et passe dans `SoundWindow` | modifier et ajouter |

« Ajouter » n'a donc pas de formulaire à lui : coller un lien appelle `lib.loadVideos`, qui crée une ligne « import », et la même fenêtre s'ouvre dessus. Une playlist YouTube en crée plusieurs, qui vont dans « À trier ».

### Le reste

| Besoin | On prend |
|---|---|
| Afficher une playlist | `SoundTable`, `Banner`, `useSoundPlayer`, avec une portée `playlist:<id>` dans `View` |
| Reconnaître un son d'une playlist | `isSameSound` (vidéo + début) |
| Lire et garder les playlists côté client | le modèle de `usePrefs` (un seul état pour l'app) et de `prefsService` |
| Fichier de données, file d'écritures | `readJsonFile`, `writeJsonFile`, `createWriteLock`, `dataFilePath` |
| Tirage à parts égales, sans redite | `drawQuestions` et `balanceThemes`, une ligne changée dans `themeOf` |
| Ouvrir un salon depuis une playlist | `useCreateRoom` et `RoomPreset` |
| Pastilles au salon et sur l'invitation | `GameFacts` |
| Confirmer, page vide, inviter à se connecter | `ConfirmDialog`, `EmptyState`, `useProfileLink` |
| Annuler un retrait | le toast « Annuler » et le départ différé de `lib.refuse` |

### À supprimer

`ThemeChips` (seul `ProposeDialog` s'en sert ; la liste déroulante d'`ExtractForm` le remplace), `linkBox` et `addAll` de `LibraryPage`, la barre ↑ ↓ « 3 / 40 » de la fiche, les quatre entrées de `LISTS`, les styles `.sheet`, `.sheetBar`, `.sheetPlayer`, `.propose`, `.proposed`, la prop `narrow` de `SoundTable`, celle d'`ExtractForm` (plus personne ne la donne), `onAddTheme` de `Rail`.

## Chantier E : l'éditeur

### E1. Une seule fenêtre

**Ce qu'on voit.** Le crayon ouvre une fenêtre au centre : le décor du thème derrière, la vidéo et sa barre à gauche, trois onglets à droite, hauteur constante d'un onglet à l'autre.

- **Réponse** : Réponse (en grand), Chanson, Artiste, Thème (avec son icône), Année.
- **Extrait** : découpe, volume, « Image fixe », lien.
- **Détails** : Aussi accepté, Indice, Numéro et type, Style, Époque (si l'année manque).
- Pied : corbeille à gauche ; « Suggérer » s'il manque quelque chose ; « C'est bon » en rose.
- La fenêtre s'ouvre sur l'onglet où il manque quelque chose, sinon sur Réponse. Un lien mort se montre tout de suite, sous la vidéo.
- Entrée = « C'est bon » : enregistre et ferme. Dans une liste à trier, passe au son suivant.
- **Ajouter** et **Proposer un son** : la même fenêtre, le lien à gauche sous l'emplacement de la vidéo. Proposer n'a pas d'onglets, et montre « Mes propositions » sous les champs.
- « Nouveau thème » est au bout de la liste des thèmes de la fiche (éditeur seulement). Il ouvre `ThemeDialog`.

**À garder de la fiche actuelle**, même si la maquette ne le montre pas : plusieurs thèmes et plusieurs styles par extrait, volume mesuré (`measureLoudness`), `ExtractRangePicker`, écoute des doublons, recherche YouTube d'un lien mort, enregistrement au champ quitté, garde d'une saisie non enregistrée (`useUnsavedGuard`), conflit 409, choix de plusieurs sons, glisser vers un thème.

**Fichiers.** `SoundSheet.tsx`, `ProposeDialog.tsx`, `ExtractForm.tsx`, `LibraryPage.tsx`, `useLibrary.ts` (`loadVideos` rend les identifiants créés au lieu de vrai ou faux), `LibraryPage.module.scss`, nouveaux `SoundWindow.tsx` et `VideoLinkField.tsx`.

**Pièges.**

1. **Le lecteur ne doit jamais changer de place dans le DOM**, sinon le son se coupe. `SoundVideo` reste hors de la fenêtre et se pose dessus en CSS, comme aujourd'hui au téléphone. Mais un Radix Dialog modal coupe les clics hors de lui et les masque aux lecteurs d'écran : remettre `pointer-events: auto` sur la vidéo, et vérifier par un vrai clic dans l'iframe que la fenêtre ne se ferme pas.
2. **Échap.** Radix écoute la touche avant le champ (phase de capture) : arrêter l'événement dans `FieldInput` arrive trop tard. Passer par `onEscapeKeyDown` de `Dialog.Content`, et l'ignorer quand une liste de complétion est ouverte.
3. `onKey` de `LibraryPage` s'arrête dès qu'un `role="dialog"` existe : les raccourcis de la fiche doivent vivre dans la fenêtre.
4. La découpe (`.picker`) s'ouvre par-dessus la fenêtre : vérifier le focus et Échap.

**Tests.** Adapter `SoundSheet.test.tsx` et `LibraryPage.test.tsx`. Ajouter : ouverture sur le bon onglet ; Entrée enregistre et ferme ; « C'est bon » refusé avec le champ manquant signalé ; un lien de vidéo ouvre la fiche ; une vidéo déjà connue le dit ; proposer envoie les mêmes données qu'avant à `libraryApi.propose`.

### E2. La complétion

**Ce qu'on voit.** Sur Réponse, Chanson et Artiste : cinq lignes au plus, image, nom, nombre de sons. Une coche dans le champ quand la valeur est déjà dans la banque (le son ouvert ne compte pas). Une faute probable donne un bouton sous le champ, avec la bonne écriture.

**Comment.** Étendre `FieldInput`, sans composant nouveau :

- `known` se calcule depuis les lignes de la Bibliothèque (`Row[]`) et non plus depuis la banque, réservée aux éditeurs : la complétion marche alors aussi en proposant. Une fonction pure `knownOf(rows)` dans `src/lib/bank/known.ts`, à la place de `knownValuesOf`.
- Ordre : début du nom, début d'un mot, faute de frappe, milieu.
- Entrée et Tab prennent la première ligne pour un artiste seulement. Pour Réponse et Chanson, il faut une flèche : sinon un nouveau titre serait remplacé par un ancien.
- Champ quitté : reprendre l'écriture de la banque (« RIHANNA » devient « Rihanna »).
- Faute probable : une lettre d'écart ou deux lettres échangées, plus de 5 lettres, mêmes numéros (chiffres et romains), jamais sur Chanson. Mesuré sur les 1 963 extraits : 8 alertes, contre 58 presque toutes fausses avec deux lettres d'écart.

**Tests.** `src/lib/bank/__tests__/known.test.ts` : l'ordre, « rihan », « Rhianna » → « Rihanna », « Saison 1 / Saison 2 » et « II / III » ne sont pas des fautes, duo « A × B » compté pour chacun. Un test de champ : Entrée ne remplace pas un titre neuf.

**À signaler à Romain, pas à corriger dans ce chantier.** La mesure a montré deux vrais doubles dans la banque : « Kanako Ito / Kanako Itou » et « Card Captor Sakura / Cardcaptor Sakura ».

### E3. À trier

**Ce qu'on voit.** Une seule ligne en haut de la colonne, « À trier ». Sa pastille compte ce qui attend vraiment : signalés, proposés, importés. La liste est en groupes : Signalés, Proposés, Importés (avec « Ajouter N sons » pour ceux qui sont prêts), Incomplets. Sous chaque son, la raison.

**Comment.** `ListId` devient `'triage'` ; les quatre listes de `sources` deviennent les sections des `Block` (le champ `section` existe). Les anciennes adresses et `location.state.list` mènent à « À trier ». La pastille du menu (`useNavBadges`, `proposalCount`) ne change pas.

Supprimer, sur un son proposé ou importé, le refuse ou le retire. « Annuler » marche comme aujourd'hui.

**Tests.** `rows.test.ts` : groupes et ordre. `LibraryPage.test.tsx` : la pastille ne compte pas les incomplets, « C'est bon » ouvre le suivant, « Ajouter N sons » laisse les incomplets, les redirections.

## Chantier P : les playlists

### Données

Un fichier par compte, `data/playlists/<accountId>.json` (`accounts.json` est relu à chaque requête : ne pas l'alourdir). Avec Upstash, cela fait une clé par compte, et `tools/backup.mjs` la sauvegarde déjà. Ajouter `data/playlists/` à `.gitignore` et à `.dockerignore`, à côté de `data/accounts.json` : ce sont des données de comptes.

```json
{
  "lists": [
    { "id": "favoris", "name": "Favoris", "keys": ["…"] },
    { "id": "<uuid>", "name": "Soirée 2000", "keys": ["…"] },
    { "id": "<uuid>", "name": "AniList", "keys": ["…"], "anilist": "pseudo", "excluded": ["…"] }
  ]
}
```

- `keys` : les clés d'extraits de `questionKey`, du plus récent au plus ancien. Le client ne les connaît pas : il envoie `{ video, start }`, unique pour les 1 963 extraits d'aujourd'hui, et le serveur traduit.
- Un extrait supprimé ou au lien mort disparaît de l'affichage et du tirage, mais sa clé reste : restauré, il revient.
- `excluded` : ce que le joueur a retiré d'une playlist AniList. « Actualiser » ne le remet pas.
- De la liste AniList, on ne garde que le pseudo et les sons trouvés, jamais les titres ni les notes.
- Bornes : 30 playlists, 2 000 sons chacune, nom de 30 caractères.

### Routes

Toutes demandent une session (401 sinon), comme `/api/account/prefs`.

| Route | Effet |
|---|---|
| `GET /api/playlists` | mes playlists, `[{ id, name, anilist?, sounds: [{ video, start }] }]`, Favoris toujours là |
| `POST /api/playlists` `{ name }` | crée |
| `PATCH /api/playlists/:id` `{ name }` | renomme |
| `DELETE /api/playlists/:id` | supprime (jamais Favoris) |
| `POST /api/playlists/:id/sounds` `{ add, remove }` | ajoute et retire : des opérations, pas la liste entière, sinon deux onglets s'effacent l'un l'autre |
| `POST /api/playlists/anilist/count` `{ works }` | `{ works, sounds }` reconnus, sans rien écrire |
| `POST /api/playlists/anilist` `{ user, works }` | crée la playlist de ce pseudo, ou l'actualise |

`works` est une liste de listes de titres. L'analyseur général s'arrête à 100 Ko : ces deux routes ont besoin de leur propre limite (2 Mo), posée **avant** `express.json()` et après la garde, comme `/api/skins`.

`deleteAccount` (`accountRepository.js`) retire aussi le fichier : ses deux appelants, le joueur et l'admin, en profitent.

### P1. Favoris et playlists dans la Bibliothèque

**Ce qu'on voit.**

- Un cœur par ligne, au survol ; plein si le son est dans une playlist. Un clic met dans Favoris. Un clic sur un cœur plein ouvre un petit menu : Favoris, ses playlists, « Nouvelle ». Sur une œuvre ou un artiste, le cœur vaut pour tous ses sons. Aussi dans le bandeau.
- Une ligne « Playlists » en haut de la colonne. Elle ouvre une page de pochettes, avec « + Nouvelle ».
- Une playlist : son bandeau (nom, crayon, écouter, nombre), ses sons, une croix pour retirer, avec « Annuler ». Vide : « Ajouter des sons ».
- Sans compte, le cœur mène à la connexion et ramène ici.

**Comment.** Serveur : `domain/playlists.js` (pur), `infrastructure/playlistRepository.js`, `handlers/playlistHandlers.js`. Client : `api/playlists.ts`, `services/playlistService.ts`, `lib/account/usePlaylists.ts`, puis `PlaylistHeart`, `Playlists` (les pochettes) et la portée `playlist:<id>`.

**Piège.** L'identifiant d'une ligne n'est pas le même pour un joueur (`vidéo|début`) et pour un éditeur (clé de la banque) : toujours comparer par vidéo et début.

**Tests.** `playlists.test.mjs` (domaine : bornes, doublons, extrait disparu puis revenu) et `handlers/playlists.test.mjs` (401, playlist d'un autre compte introuvable, Favoris indestructible, son inconnu ignoré, deux écritures en même temps, compte supprimé). Front : le cœur ajoute puis ouvre le menu, le retrait s'annule, le cœur marche pour un éditeur.

### P2. Import AniList

**Ce qu'on voit.** « Depuis AniList » : un pseudo, puis « 48 animes, 126 sons » et « Créer la playlist ». « Pseudo introuvable », « Liste privée », « AniList ne répond pas ». Sur la playlist, « Actualiser » dans le menu du crayon.

**Comment.** Le navigateur lit AniList (une requête `MediaListCollection`, statuts `CURRENT`, `COMPLETED` et `REPEATING`), puis envoie les titres au serveur. Chaque joueur use ainsi sa propre limite d'appels, pas celle de Render. Le serveur rapproche les titres, parce que lui seul connaît les autres réponses acceptées (`domain/animeMatch.js`, pur) :

1. réponse ou alias égal, une fois normalisé, à un des titres ;
2. sinon, nom de la banque au début du titre, suivi d'une ponctuation, d'un numéro ou d'un mot de saison.

Seuls les thèmes dont l'identifiant commence par `animes` comptent. Un nom qui désigne la série et le film garde les deux.

**Mesuré.** Sur deux vraies listes : 126 animes vus donnent 220 sons, 82 en donnent 159. Sur les 100 animes les plus suivis, 99 sont reconnus.

**Pièges.** Utiliser `fetch` directement et **pas** `apiRequest` : il envoie les cookies, ce que le CORS `*` d'AniList refuse. Sur un 429, respecter `Retry-After`.

**Tests.** `animeMatch.test.mjs` : suite, synonyme, et les deux faux positifs vus (« Blood-C » ne donne pas « Blood+ », « Wise Man's Grandchild » ne donne pas « Magi »). Routes : corps de 150 Ko accepté, actualiser garde les retraits. Aucun test n'appelle AniList.

### P3. Jouer sur des playlists

**Ce qu'on voit.** Dans le salon, « Thèmes | Playlists ». Côté playlists, une pastille par joueur qui en apporte une : son avatar, le nom, le nombre de sons. L'hôte peut en décocher. Un invité a « + Ma playlist » pour apporter, changer ou retirer la sienne. Sans compte, « Se connecter ». « Jouer » sur une playlist ouvre un salon déjà réglé.

**Comment.**

- `room.source` vaut `'themes'` (par défaut : rien ne change pour un ancien client) ou `'playlists'`. L'hôte le règle par `room:settings`, et le renvoie dans `game:start`. Les playlists décochées passent aussi par `room:settings`.
- Nouvel événement `room:playlist { roomCode, playlistId }` (`null` retire), ouvert à tout joueur ayant un compte, hors partie, sur le modèle de `room:team`. Le serveur vérifie que la playlist est celle de `player.accountId`.
- `toPublicPlayer` gagne `playlist: { name, count } | null`. Jamais les clés, ni l'identifiant du compte.
- Au lancement, le serveur relit les playlists, garde les extraits jouables et marque chacun de la playlist d'où il vient (`share`). `themeOf` rend `question.share ?? …` : le tirage prend alors autant chez chacun, et une playlist épuisée laisse sa place. Un son présent dans deux playlists va à la plus petite et ne sort qu'une fois.
- `evening.js` : pas de `stats.push` quand la source est « playlists » (là où « Quatre choix » est déjà écarté), et `source: { playlists: true }` dans la fiche de la soirée.
- Les autres endroits où un salon dit ses thèmes : `getRoomPreview`, la liste publique, `GameFacts`, `describeSource`. « Rejouer » (`rememberGame`) et « Enregistrer cette partie » ne retiennent que les parties sur thèmes.

**Pièges.**

1. `toPublicQuestion` recopie tout ce qu'il ne retire pas : **y retirer `share`**, sinon chaque joueur saurait de quelle playlist vient l'extrait avant de répondre.
2. `startThemePick` lit `room.categories` : en source « playlists », prendre les thèmes des extraits du tirage (le repli existe déjà dans la fonction).
3. Après chaque lecture en attente (`await`), revérifier le salon et l'hôte, comme `game:start` le fait déjà.
4. Un joueur qui part emporte sa playlist. Plus aucune playlist : `NO_QUESTIONS`, avec un message juste.

**Tests.** `questionDraw.test.mjs` : parts égales entre une playlist de 200 sons et une de 10, doublon tiré une fois. `handlers/playlistGame.test.mjs` : un invité apporte la sienne, pas celle d'un autre, un joueur sans compte est refusé, l'hôte décoche, `share` et les clés n'apparaissent dans aucun message, la difficulté ne bouge pas, un client sans `source` joue comme avant. Une vraie partie à deux dans Chromium sans écran, son coupé.

### P4. Téléphone

Rien n'est dessiné pour le téléphone. Avant de coder : maquette en 375 × 812 de la fenêtre, de la page des playlists et du salon, à montrer à Romain. Jusque-là, E1 à P3 doivent rester utilisables à cette largeur (fenêtre en plein écran, cœur toujours visible faute de survol), sans plus.

## Étapes

Une étape = un commit sur sa branche, contrôles au vert. Cocher ici une fois livrée.

- [x] E1. Une seule fenêtre
- [ ] E2. La complétion
- [ ] E3. À trier
- [ ] P1. Favoris et playlists
- [ ] P2. Import AniList
- [ ] P3. Jouer sur des playlists
- [ ] P4. Téléphone (maquette d'abord)

E2 et E3 demandent E1. P2 et P3 demandent P1, mais pas l'une l'autre.

## Risques

| Risque | Parade |
|---|---|
| Le son se coupe ou les clics passent mal quand la vidéo est posée sur la fenêtre | pièges 1 et 2 d'E1, vérifiés par un vrai clic avant de continuer l'étape |
| Une fonction de l'éditeur se perd en route | la liste « À garder » d'E1, à cocher une par une |
| Le tirage souffle la provenance d'un extrait | `share` retiré de `toPublicQuestion`, test sur tous les messages |
| AniList change ou ferme son accès | seul l'import s'arrête, les playlists créées restent. Gratuit sous 150 $ de revenus par mois, sans sauvegarde de ses données |
| Une partie sur sa propre playlist rapporte de l'expérience facile | accepté ; si des abus se voient, ne plus donner d'expérience au propriétaire sur ses sons |
| Une autre session travaille dans le même dossier | prendre une branche et un worktree, partir de `origin/main` (le `main` local est en retard) |

## Ce qui n'a pas été vérifié

- L'affichage au téléphone.
- La pose de la vidéo sur un Radix Dialog : lue dans le code de Radix, pas essayée.
- Une trentaine d'œuvres sur 345 dans le rapprochement AniList (limite d'appels).
- Le format actuel du fichier d'export MyAnimeList.
