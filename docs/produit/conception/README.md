# Conception : de l'audit aux écrans

Deuxième étape du dossier produit, écrite le 2026-12-03 juste après l'audit (fichiers 01 à 15 du [dossier](../README.md)). L'audit disait **quoi** faire et **pourquoi**. Cette étape dessine **comment** : les écrans, les parcours, les règles d'interface. Elle relit aussi l'audit d'un œil critique, parce que dessiner un écran oblige à trancher des points qu'un texte laisse flous.

Rien ici ne modifie l'application. Les maquettes sont des pages HTML autonomes dans [../maquettes/](../maquettes/index.html), avec des données inventées.

## Par où lire

| Si tu veux | Lis |
|---|---|
| Voir les écrans | [La galerie](../maquettes/index.html) (double-clic, pas de serveur), puis le [prototype jouable](../maquettes/prototype.html) |
| Savoir ce que la conception a changé dans l'audit | [01 - Relecture de l'audit](01-revision-de-l-audit.md) |
| Valider la navigation | [02 - Architecture de l'information](02-architecture-information.md), puis [14](../14-questions-ouvertes.md), Q-13 |
| Choisir entre plusieurs idées d'écran | [03 - Concepts](03-concepts.md) |
| Suivre une soirée de bout en bout | [04 - Parcours en maquettes](04-parcours-en-maquettes.md) |
| Construire un écran | [05 - Design system](05-design-system.md) et [07 - Fiches de conception](07-fiches-de-conception.md) |

## Les fichiers

| N° | Fichier | Contenu |
|---|---|---|
| 01 | [Relecture de l'audit](01-revision-de-l-audit.md) | Ce qui tient, ce qui était faux ou flou, ce que les maquettes et le prototype ont révélé, ce qui change dans les priorités |
| 02 | [Architecture de l'information](02-architecture-information.md) | Navigation, inventaire des écrans, fusions et suppressions, rôles, schémas de navigation et d'états |
| 03 | [Concepts](03-concepts.md) | Pour chaque domaine : prudent, optimisé, ambitieux, et la recommandation |
| 04 | [Parcours en maquettes](04-parcours-en-maquettes.md) | Sept scénarios (S1 à S7) racontés écran par écran |
| 05 | [Design system](05-design-system.md) | Principes, couleurs et contrastes mesurés, typographie, composants, états, mouvement |
| 06 | [Contextes d'usage](06-contextes-d-usage.md) | Bureau, tablette, téléphone, télé ; clair et sombre ; accessibilité |
| 07 | [Fiches de conception](07-fiches-de-conception.md) | UX-01 à UX-07 : un écran ou un groupe d'écrans prêt à construire |
| 08 | [Évaluation de la vision](08-evaluation-vision.md) | La vision cible tient-elle, une fois dessinée ? |

## Les identifiants de cette étape

| Préfixe | Famille | Où |
|---|---|---|
| `R-` | Révélation : un point que la maquette ou le prototype a fait apparaître | [01](01-revision-de-l-audit.md) |
| `S1` à `S7` | Scénarios en maquettes | [04](04-parcours-en-maquettes.md) |
| `UX-` | Fiche de conception | [07](07-fiches-de-conception.md) |
| `lancement-accueil`, `salon-hote`… | Écran dessiné ; sert d'ancre dans sa page (`salon.html#salon-hote`) | [galerie](../maquettes/index.html), inventaire |

Les identifiants de l'audit (`F-`, `A-`, `N-`, `D-`, `X-`, `DR-`, `Q-`, `B-`) restent ceux de référence. Les idées nées pendant la conception y ont été ajoutées avec la mention *(conception)* : A-14, N-07, D-03, DR-10, Q-13, Q-14 et Q-15.

## Comment lire un constat

Comme dans l'audit : **vérifié** (lu dans le code, vu en jouant ou calculé), **déduit** (tiré de ce qui a été lu), **hypothèse** (à confirmer). S'y ajoute **mesuré en simulation** pour les chiffres du prototype, qui joue contre des robots et non contre des personnes.

## Ce qui a été vérifié pendant cette étape

- **Dans le code** : l'entrée d'un nouveau joueur en pleine partie (`server/handlers/roomHandlers.js:183`) ; le passage de l'hôte au premier joueur connecté (`transferHost`, `server/domain/room.js:261`) ; l'absence de moyen pour l'hôte de retirer un joueur (`removePlayer`, `server/domain/room.js:128`, ne sert qu'au départ volontaire et à la fin du délai de grâce de 20 s) ; l'autocomplétion (dès 2 caractères, 5 suggestions au plus, `src/pages/GamePage/question/AnswerInput.tsx:157` et `:180`) ; l'import de playlist (réponse = titre brut de la vidéo, aide au nommage à cliquer vidéo par vidéo) ; l'enregistrement automatique de l'éditeur, qui réécrit tout `questions.json`.
- **Par le calcul** : les contrastes de toutes les couleurs de `src/styles/charte.css` sur les trois fonds, en mode clair et sombre (voir [05](05-design-system.md)).
- **En simulation** : des parties complètes dans le prototype, à la règle actuelle et à la règle proposée, rejouées par un script (`maquettes/outils/prototype-test.mjs`, code de sortie 0).
- **Le rendu** : chaque écran a été rendu dans un Chromium sans écran à l'échelle 1 (`maquettes/rendus/`), sans erreur de console.

## Ce qui n'a pas été vérifié

- **Un vrai téléphone** : la place du clavier, la lecture automatique sur iPhone, la vibration. Les écrans téléphone sont dessinés à 375 × 780.
- **Une vraie télé à trois mètres** : l'échelle de texte télé vient des recommandations usuelles (texte principal ≥ 48 px), pas d'un essai.
- **De vrais joueurs** : aucune maquette n'a été montrée à quelqu'un d'autre que toi. Le prototype mesure des durées et des écarts de score entre robots, pas le plaisir.
- **Le comportement quand le serveur est injoignable** : dessiné, pas observé.
