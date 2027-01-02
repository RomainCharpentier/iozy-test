# Trouver les bons extraits sur YouTube

Pour revoir ce qui est déjà dans la banque : [VERIFIER-LA-BANQUE.md](VERIFIER-LA-BANQUE.md).

Procédure suivie pour agrandir la banque (décembre 2026, 482 → 1 149 extraits). Elle sert à toute nouvelle vague : un thème, des openings, des chansons, des génériques. Claude Code la suit d’office par la skill du projet `banque-youtube` (`.claude/skills/banque-youtube/SKILL.md`).

## Le prompt

À donner tel quel à Claude Code, en remplaçant la liste :

> Ajoute à la banque d'IozyTest (`data/questions.json`) les extraits suivants : `<liste : œuvre | opening ou ending et numéro | titre du morceau | artiste>`.
>
> Règles, dans l'ordre de priorité :
>
> 1. **Source officielle seulement.** Pour un générique d'animé : d'abord le générique sans crédits publié par le diffuseur ou l'éditeur (Crunchyroll, VIZ, TOHO animation, Aniplex, Netflix Anime, KADOKAWA, ONE PIECE Official, Toei, la chaîne officielle de la série), sinon le clip officiel sur la chaîne de l'artiste ou de son label (avex, Sony Music, KING RECORDS…), sinon sa piste « - Topic ». Pour une chanson : le clip sur la chaîne de l'artiste ou VEVO. Pour Disney : la chaîne Disney France (disneymusicfrVEVO, Disney FR) ou la piste « - Topic » de la bande originale française.
> 2. **Jamais** : reprise, karaoké, paroles à l'écran, version d'un fan (« Creditless » remis en ligne, « 4K 60FPS », « Remastered »), nightcore, accéléré ou ralenti, remix, version piano, orchestre, 8-bit, a cappella, concert, version chantée par le personnage au lieu de l'artiste, réenregistrement, doublage étranger (latino, italien, portugais, anglais), version québécoise pour Disney.
> **Exception (2027-01-02)** : pour un opening ou un ending sans version officielle courte, le générique TV d'origine remis en ligne par un fan (« Creditless », « 60FPS »…) est accepté. Le reste de la liste ci-dessus reste interdit.
> 3. **Le bon morceau** : le titre de la vidéo doit contenir le titre du morceau, ou le nom de l'œuvre avec « Opening/Ending » et le bon numéro. Une saison, une « Final Season » ou une « Part 2 » change la numérotation : dans ce cas, ne pas garder le numéro.
> 4. **Vérifier chaque vidéo** : oEmbed répond, `playabilityStatus` OK, `playableInEmbed` vrai, lisible en France (`availableCountries`), absente de la banque, durée relevée.
> 5. **Relire à la main** chaque choix avant de l'ajouter : une chaîne inconnue est suspecte jusqu'à preuve du contraire. Mieux vaut un extrait de moins qu'une reprise.
> 6. **Format** : un feat ou un duo s'écrit « Artiste principal × Invité » (jamais « feat. » ni une virgule ; « & » seulement dans un nom de groupe) ; `answer` = le nom le plus connu en France ; les autres noms (romaji, anglais, VF, sigle) dans `aliases` (10 au plus) ; `hint` = un indice qui aide sans donner la réponse (jamais le nom de l'artiste : pour une chanson, le genre et la décennie ; pour un animé, ce dont parle la série) ; `fields` = `type` (Opening/Ending), `number`, `song`, `artist` ; `still: true` pour une piste audio (« - Topic », visualiseur) ; `loudness` = le `loudnessDb` de la page YouTube.
> 7. **Le bon thème** : un générique en **VF** (chanté en français : Club Dorothée, Pokémon, Digimon…) va dans « Dessins animés » ; l’opening **VO** japonais dans « Animes openings ». Jamais la même vidéo dans les deux. Un générique de dessin animé d’avant 2010 n’a souvent aucune source officielle : on prend alors une copie du **générique TV d’origine** (pas un remake, pas une version longue chantée par un autre, pas un fandub), et on vérifie l’année de la version dans le titre (Lucky Luke 1984 ou 2001, Albator 78 ou 84).
> 8. **Époque** : `tags` reçoit la décennie de l’œuvre (« Avant 1980 », « Années 80 »… « Années 2020 ») ; pour une chanson, aussi son style. La décennie suit l’œuvre, pas la vidéo : une même réponse a la même époque dans tous les thèmes.
> 9. Valider la banque avec `saveQuestions` sur une copie (`QUESTIONS_FILE` vers un fichier temporaire), lancer les checks, un commit par thème.

## Les outils

Dans `tools/banque/` :

- `yt.mjs` : `search(requête)` lit les résultats d'une recherche YouTube sans clé d'API (`ytInitialData`) ; `check(id)` fait les vérifications de la règle 4 ; `BANNED` écarte les titres interdits de la règle 2.
- `loudness.mjs` : relève le `loudnessDb` de chaque vidéo de la banque et l'écrit dans `loudness` (`node tools/banque/loudness.mjs`).

Les recherches passent deux à la fois au plus : au-delà, YouTube coupe les connexions.

## Le son des extraits

`loudness` est le niveau mesuré par YouTube, en dB par rapport à sa référence (0). YouTube ramène déjà à 0 dB une vidéo plus forte ; le jeu baisse ensuite tout extrait qui joue au-dessus du niveau visé (`LOUDNESS_TARGET_DB`, -4 dB, `loudnessGain` dans `src/hooks/useMediaVolume.ts`) et laisse les plus faibles tels quels (on ne peut pas monter un lecteur YouTube au-delà de 100). Un extrait sans mesure (que YouTube a refusé de lire, comme toujours depuis Render) est traité comme un extrait courant (0 dB) jusqu'au prochain relevé. YouTube bloque l'adresse après quelques centaines de pages lues d'affilée (page de 431 octets) : relancer `loudness.mjs` plus tard, il reprend où il en était. Un `volume` (%) réglé dans l'éditeur passe devant la mesure.
