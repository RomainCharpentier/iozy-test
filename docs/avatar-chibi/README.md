# Kit « avatars chibi » pour IozyTest

Ce dossier se dépose tel quel dans le dépôt IozyTest, sous `docs/avatar-chibi/`.

## Mode d'emploi

1. **Copie** le dossier `avatar-chibi/` dans `docs/` du dépôt et commite-le.
2. **Ouvre Claude Code** à la racine du dépôt et envoie :

   ```text
   Lis docs/avatar-chibi/PROMPT-CLAUDE.md en entier, ainsi que les images et les
   exemples qu'il référence. Commence par la phase 0 : audit du dépôt, lancement du
   prototype, plan d'intégration et liste des décisions à valider. N'écris aucun code
   de production avant ma validation.
   ```

3. **Valide** les décisions de la section 11.2 du prompt (niveau de kawaii, politique de couleurs, taille de la collection…).
4. **Pendant que Claude intègre le moteur** (phase 1), produis le trio Pulsar, Groove et Orbit-7 avec `prompts-ia/PROMPTS-GENERATION.md` et remplis une `FICHE-AVATAR.md` par avatar.
5. **Dépose les images** dans `avatars/{id}/source/` et demande l'import : Claude les passe dans l'outil, tu composes les palettes dans le Lab.

## Contenu

| Élément | Pour qui | Rôle |
|---|---|---|
| `PROMPT-CLAUDE.md` | Claude dans le dépôt | Cahier des charges complet (16 sections) |
| `images/` | Les deux | Schéma, inspiration AMQ annotée, proportions, références Pulsar, captures du prototype |
| `specification/` | Claude | Manifeste v4, configuration joueur et API, catalogue et raretés (exemples JSON valides) |
| `prompts-ia/` | Romain | Prompts de génération d'images, formats de livraison, fiche avatar |
| `prototype/` | Claude | Moteur v3 fonctionnel : `npm test` (8 tests), `npm run lab` |

## Statut des images

| Image | Nature |
|---|---|
| 01, 04 | Schémas réalisés pour ce kit |
| 02, 03 | Captures d'AnimeMusicQuiz annotées : **inspiration de structure uniquement**, rien à reprendre graphiquement |
| 05, 06 | Illustrations de référence (direction artistique, pas des assets) |
| 07, 08, 09 | Rendus moteur du prototype, sur des **assets de test** dérivés des références |
| 10 | Maquettes v3 (buste) à adapter au format chibi |
