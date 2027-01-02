---
name: banque-youtube
description: Ajouter des extraits à la banque d'IozyTest (data/questions.json) en trouvant les vidéos sur YouTube — chansons, openings, endings, génériques de dessins animés, Disney, films, jeux. À utiliser dès qu'on demande d'ajouter des sons, des titres, des openings ou un thème à la banque, de remplacer un extrait qui n'est pas le bon, de vérifier ou de nettoyer la banque, ou de régler le volume des extraits.
---

# Ajouter des extraits trouvés sur YouTube

Pour **vérifier toute la banque** (liens, bon contenu, données, volume), suivre `docs/banque/VERIFIER-LA-BANQUE.md` : rapport d'abord, rien de supprimé ni remplacé sans l'accord du propriétaire.

Suivre `docs/banque/RECHERCHE-YOUTUBE.md` à la lettre : c'est le prompt du propriétaire, ses règles passent avant tout le reste.

1. Lire la procédure en entier avant de chercher.
2. Dresser la liste (œuvre, numéro, morceau, artiste, année) et la faire valider si elle est longue ou si le thème est nouveau.
3. Chercher et vérifier avec `tools/banque/yt.mjs` (`search`, `check`, `BANNED`), deux recherches à la fois au plus.
4. Relire **chaque** choix à la main (titre et chaîne) : aucune reprise, aucun karaoké, aucune version étrangère. Dans le doute, pas d'extrait.
5. Ajouter avec `answer`, `aliases` et `hint` (pour une œuvre déjà là, recopier ceux de ses autres sons ; l'indice d'un film dit la chanson), `fields`, `tags` (époque, style), `still`, `duration` ; puis `node tools/banque/loudness.mjs` pour le volume.
6. `npm test`, commit `feat(banque): …`, et dire au propriétaire ce qui n'a pas été trouvé d'une source fiable.
