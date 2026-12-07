# Fiche avatar — modèle à remplir

Une fiche par avatar, remplie **avant** de générer quoi que ce soit. Copier ce fichier dans `avatars/{id}/FICHE.md`.

## Identité

| Champ | Valeur | Exemple (Pulsar) |
|---|---|---|
| Identifiant technique (stable pour toujours) | | `pulsar` |
| Nom affiché | | Pulsar |
| Concept en une phrase | | Productrice électro-pop qui vit casque sur les oreilles |
| Univers musical | | Électro-pop, synthwave |
| Morphologie, expression de genre, âge apparent | | Féminine, mince, 20-25 ans |
| Silhouette signature (ce qui se voit en noir à 40 px) | | Chignon décoiffé + gros casque rond |
| Accent néon (contre-jour) | rose / cyan / violet / ambre | Cyan `#4FD8E8` |
| Personnalité dans la posture | | Confiance joueuse, tête penchée |
| Réaction signature | | Hoche la tête en rythme |

## Tenues

| Tenue (`id`) | Rareté | Comment l'obtenir | Description vestimentaire | Fond de carte |
|---|---|---|---|---|
| `studio` | standard | Départ | Bomber court, tee ample, short cargo, baskets | Studio de nuit, synthés flous |
| | | | | |

## Zones recolorables (pour l'outil de masques)

| Zone (`id`) | Ce qu'elle couvre | Recolorée par | Exemple (Pulsar) |
|---|---|---|---|
| `skin` | Peau visible | Joueur (libre) | Visage, cou, bras, jambes |
| `hair` | Cheveux | Palette + retouche joueur | Chignon et mèches |
| `eyes` | Iris | Palette + retouche joueur | Iris |
| `outfitMain` | Vêtement principal | Palette | Bomber, short |
| `outfitAccent` | Accents | Palette | Doublure, lacets, gants |
| `gear` | Accessoire principal | Palette | Coque du casque |
| `led` | Parties lumineuses | Palette + variante | Coussinets lumineux |

Maximum 9 zones (3 images de masques × 3 canaux RGB).

## Palettes de chaque tenue (à composer dans le Lab)

| Palette (`id`) | Ambiance | Rareté | Déblocage |
|---|---|---|---|
| `origin` | Couleurs de l'illustration | standard | Avec la tenue |
| `glacier` | Froide, blanc et violet | standard | Niveau 5 |
| `aurora` | Chaude, ambre et vert profond | standard | Défi : 10 manches gagnées avec Pulsar |
| `midnight-sakura` | Sombre, rose | limitée | Saison 1, palier 12 |

## Variantes dessinées ou effets

| Variante (`id`) | Valeurs | Déblocage |
|---|---|---|
| `ledMotif` | `equalizer`, `wave`, `heart`, `off` | `heart` : succès « série de 10 » |

## Poses : attitude propre à l'avatar

| Pose | Ce que fait cet avatar |
|---|---|
| `neutral` | |
| `thinking` | |
| `correct` | |
| `wrong` | |
| `victory` | |
| `defeat` | |

## Contrôles avant import

- [ ] Silhouette noire distincte de tous les avatars existants à 40 px.
- [ ] Aucune ressemblance avec un personnage existant (recherche d'image inversée faite).
- [ ] Crédit artiste ou mention « IA + retouche » renseigné.
- [ ] Prompts, modèle et graine archivés dans `source/PROMPTS.txt`.
