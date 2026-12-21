# Vérifier toute la banque

Revue complète de `data/questions.json`, thème par thème, son compris. À faire après une grosse vague d'ajouts, ou quand des joueurs signalent de mauvais extraits. Les règles de choix d'une vidéo sont celles de [RECHERCHE-YOUTUBE.md](RECHERCHE-YOUTUBE.md) ; ce prompt les applique à ce qui est déjà dans la banque.

## Le prompt

À donner tel quel à Claude Code :

> Reparcours toute la banque d'IozyTest (`data/questions.json`), thème par thème, et vérifie chaque extrait. Applique les règles de `docs/banque/RECHERCHE-YOUTUBE.md` (skill `banque-youtube`). Ne supprime ni ne remplace rien sans me montrer la liste d'abord.
>
> **1. Le lien.** Pour chaque vidéo, `check(id)` de `tools/banque/yt.mjs` : oEmbed, lisible, intégrable, disponible en France. Relève aussi le titre et la chaîne de la vidéo. Une vidéo morte ou bloquée : cherche le même morceau d'une source officielle et propose-le en remplacement.
>
> **2. Le bon contenu.** D'après le titre et la chaîne relevés, classe chaque extrait en *sûr*, *douteux* ou *faux* :
> - faux : reprise, karaoké, paroles à l'écran, live, remix, version piano ou orchestre, nightcore, doublage étranger, épisode, bande-annonce, parodie, autre morceau que celui de la réponse, opening ou ending qui n'a pas le bon numéro ;
> - douteux : chaîne inconnue, titre qui ne nomme ni l'œuvre ni le morceau, version longue ou « remasterisée » ;
> - le thème : un générique chanté en français va dans « Dessins animés », l'opening japonais dans « Animes openings » ; la même vidéo n'est jamais dans deux thèmes.
>
> **3. Les données.** Pour chaque extrait :
> - `answer` est le nom le plus connu en France, les autres noms dans `aliases` (10 au plus, pas de doublon de la réponse) ;
> - `hint` ne donne ni la réponse, ni l'artiste, ni un mot de la réponse ;
> - `fields` (type, numéro, morceau, artiste) d'accord avec la vidéo ;
> - `tags` : une époque (« Avant 1980 » … « Années 2020 »), la même pour une même œuvre dans tous les thèmes, et un style pour chaque chanson ;
> - `still: true` si l'image ne bouge pas (pochette, paroles, visualiseur, piste « - Topic ») ;
> - `duration` égale à la durée réelle, `endTime` avant le logo ou l'écran noir de fin ;
> - aucun doublon : même vidéo deux fois, ou même morceau en deux exemplaires dans un thème.
>
> **4. Le son.** Chaque extrait doit avoir son `loudness` (niveau mesuré par YouTube, en dB). Lance `node tools/banque/loudness.mjs` jusqu'à ce qu'il n'en manque plus aucun : YouTube bloque après quelques centaines de pages, il faut relancer plus tard, il reprend où il en était. Puis :
> - donne la répartition des niveaux par thème (minimum, médiane, maximum) ;
> - le jeu baisse les extraits au-dessus de -4 dB (`LOUDNESS_TARGET_DB`, `loudnessGain` dans `src/hooks/useMediaVolume.ts`), mais il ne peut pas monter un extrait plus faible : liste ceux sous -10 dB, du plus faible au plus fort, et cherche pour chacun une autre source officielle du même morceau plus forte ;
> - si beaucoup d'extraits restent faibles, propose-moi un changement de la cible (par exemple -8 dB) avec son effet : combien seraient baissés, de combien, et si le jeu paraîtrait moins fort ;
> - ne change la règle du code qu’avec mon accord.
>
> **5. Le rapport.** Avant de modifier quoi que ce soit, donne-moi par thème : nombre d'extraits, sûrs, douteux, faux, liens morts, données corrigées, extraits trop faibles, et la liste des remplacements proposés (ancien → nouveau, titre et chaîne). Après mon accord : applique, un commit par thème (`fix(banque): …`), `npm test` et `npm run test:unit`, pousse, et vérifie le déploiement (`/api/health`, puis `/api/bank/summary`).
>
> Deux recherches YouTube à la fois au plus, une page à la fois pour le son (1,5 s entre deux) : plus vite, YouTube coupe.

## À savoir

- Une modification poussée dans `data/questions.json` rejoint la banque en ligne au démarrage, **sauf** pour un extrait déjà modifié en ligne dans l'éditeur : celui-là garde sa version en ligne (`server/domain/bankMerge.js`).
- `loudness` est la mesure de YouTube, rapportée à sa référence (0 dB) : YouTube baisse déjà à 0 dB ce qui est plus fort ; le jeu vise -4 dB.
- Un extrait sans mesure est joué comme un extrait à 0 dB, donc baissé comme les plus forts.
