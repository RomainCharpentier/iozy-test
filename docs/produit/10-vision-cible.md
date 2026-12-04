# 10 - Vision cible

Le produit visé, ses piliers, et une soirée type racontée de bout en bout. Écrit après l'audit et revu après les maquettes ([conception/08](conception/08-evaluation-vision.md)). Tout ce qui suit est **proposé** : rien n'est décidé tant que tu ne l'as pas validé (Q-16).

---

## 1. La phrase

> **IozyTest : la soirée blindtest de ton cercle, clé en main, avec vos propres extraits — tendue pendant, mémorable après.**

Version de l'audit : « la soirée blindtest clé en main, avec tes propres extraits ». Deux changements, nés des maquettes :

- **« de ton cercle »** : IozyTest est fait pour la famille et les amis du propriétaire, sur son NAS (Q-01). Le dire écarte d'emblée les salons publics, la modération et les classements mondiaux.
  *Révisé le 2026-12-04 à la demande du propriétaire* : un salon peut désormais être rendu **public** par son hôte (privé par défaut), listé sur l'accueil de l'installation, plafonné à 12 joueurs, avec « Retirer » comme seule modération. Ni classement mondial ni salon public entre installations.
- **« vos »** au lieu de « tes » : les extraits viennent aussi des invités (D-03), et l'hôte peut animer plutôt que jouer sur une banque qu'il connaît (DR-10).

## 2. Pour qui

| Joueur | Ce qu'il vit avec IozyTest | Écrans clés |
|---|---|---|
| **L'hôte-curateur** (le propriétaire) | Prépare une soirée en dix minutes ; la lance en deux gestes ; joue ou anime | `packs-*`, `lancement-accueil`, `salon-hote`, `ecran-m-animateur` |
| **L'invité ponctuel** | Scanne un QR, tape son nom, joue ; rien à installer, rien à comprendre | `lancement-m-invitation`, `manche-m-*` |
| **L'habitué avec un compte Iozy** | Retrouve ses soirées, ses chiffres, ses face-à-face | `soirees-*` |
| **La famille** (enfants, grands-parents) | Joue en équipes, avec l'indice, sur la télé | `ecran-*`, équipes (N-04) |
| **Le spectateur** | Suit la télé sans jouer | `ecran-manche`, `ecran-revelation` |

## 3. Les cinq piliers

| Pilier | La promesse | Mesure de réussite | Propositions |
|---|---|---|---|
| **1. Lancer** | Une partie en 30 secondes, depuis un pack ou au hasard ; un invité entre sans rien installer | 2 gestes de l'accueil à la partie ; moins de 30 s du lien au salon | DR-14, A-06, A-07, A-13, A-14 |
| **2. Jouer juste et tendu** | La vitesse compte, les bonnes réponses sont reconnues, personne ne triche ; **la tension se règle selon le groupe** | Écart de score lisible ; zéro fuite de réponse | F-02, A-01, A-02, A-03, A-05, A-11, N-04 |
| **3. Ensemble, en vrai ou à distance** | Chacun son son à distance ; la télé joue et les téléphones répondent en présentiel | Une télé rejoint en un code ; même départ pour tous | N-03, DR-10, F-03 |
| **4. Nourrir la banque** | Des packs, une création assistée, une banque qui se surveille, des invités qui apportent | Une playlist devient un pack en 5 minutes ; moins de 5 % d'extraits à vérifier | N-01, A-08, A-09, A-10, A-12, D-03 |
| **5. Se souvenir** | Récap, réécouter, soirées, chiffres ; ils nourrissent la difficulté des extraits | « Qui a gagné Noël ? » en deux gestes | A-04, N-02, N-07, D-02 |

Et un socle, sans lequel aucun pilier n'atteint les joueurs : **F-01** (livrer ce qui est testé), **F-04** (une vraie base), **F-05** (une manche décrite une fois), **F-06** (retirer ce qui ne sert plus).

## 4. Les principes

1. **La soirée d'abord.** Chaque fonction se juge à ce qu'elle apporte à une soirée réelle, pas à un usage solitaire.
2. **Deux gestes pour jouer.** Aucun réglage obligatoire, aucune page de passage.
3. **Le jeu ne ment pas.** Les règles affichées sont celles qui s'appliquent ; aucune promesse que l'écran suivant ne tient.
4. **Rien ne se perd.** Ni une partie après un rechargement, ni le travail de l'éditeur, ni les souvenirs de la soirée.
5. **Le cercle, pas le public.** Pas de salons publics, de monnaie virtuelle, de trophées ni de classement mondial ([07](07-nouvelles-fonctions.md), idées écartées).

## 5. Une soirée type

*Samedi 24 décembre, chez Romain. Six joueurs : Romain, Léa et Hugo (amis de toujours), Paul, Mamie Jo et Tim (10 ans). Les noms sont inventés.*

**Mardi, 21 h — préparer.** Romain ouvre Packs. Il colle le lien d'une playlist « Disney 90 » : 18 vidéos, 14 réponses sûres, 3 à confirmer, une vidéo refusée par YouTube qu'il remplace. Il ajoute 7 génériques de dessins animés déjà dans sa banque. Le pack « Noël 2026 » est prêt : 25 extraits, environ 12 minutes. « À vérifier » signale un lien mort dans « Années 80 » ; il le répare au passage. *(S4 ; `packs-import`, `packs-a-verifier`, `packs-page`)*

**Samedi, 21 h 05 — lancer.** Son portable est branché à la télé. Sur l'accueil, « Noël 2026 » est dans les packs ; il choisit « Express » et lance. Le salon s'ouvre ; « Ouvrir l'écran de salon » passe l'onglet en plein écran sur la télé, avec un grand QR. Il coche « Je ne joue pas, j'anime » : il connaît le pack par cœur. *(S1, S3 ; `lancement-accueil`, `salon-hote`, `salon-reglages`, `ecran-attente`)*

**21 h 08 — entrer.** Chacun scanne le QR. Mamie Jo voit « Romain t'invite à un blindtest », tape son nom, entre. Son téléphone lui dit que le son est sur la télé : rien à régler. *(S2 ; `lancement-m-invitation`, `ecran-m-manette`)*

**21 h 10 — jouer.** Le générique du Roi Lion démarre sur la télé ; « Léa a trouvé · 1,9 s » glisse en haut de l'écran. Tim se trompe une fois (« Pas “Tarzan” · Encore 2 essais »), trouve à 11 secondes. La révélation dure 8 secondes ; on rit, on enchaîne. Léa gagne. *(`ecran-manche`, `ecran-m-manette`, `ecran-revelation`)*

**21 h 24 — chacun apporte.** Pour la deuxième partie, Romain coche « Chacun apporte ses extraits » : pendant cinq minutes, chacun colle deux liens depuis son téléphone. Il règle la partie sur les seuls apports : personne ne marque sur ses propres extraits, et Romain joue enfin à armes égales. Il gagne de 6 points. *(S5 ; `salon-contributif`, `salon-m-apport`)*

**22 h 05 — régler la tension.** Mamie Jo n'a encore rien trouvé. Romain relance en équipes : Hugo avec Tim, Léa avec Mamie Jo. La partie se joue serrée ; Hugo et Tim l'emportent. *(N-04 ; `soirees-fiche`, partie 3)*

**22 h 40 — finir.** Quatrième partie. Le podium monte marche par marche ; la soirée s'affiche dessous : Léa ×2, Romain, Hugo et Tim ×1. Les moments : « Éclair : Léa en 1,9 s sur le Roi Lion », « Personne n'a trouvé Kuzco ». Paul conteste : il avait écrit « Kuzco, l'empereur mégalo » ; Romain accepte, l'alias est ajouté. En partant, il garde huit des apports de la soirée dans sa banque. *(`ecran-podium`, `fin-m-extrait`, `fin-apports`)*

**Dimanche, 10 h — se souvenir.** Léa envoie au groupe la carte de fin et un lien de défi. Romain ouvre Soirées : la fiche « Noël 2026 », quatre parties, le classement ; Kuzco est marqué « le plus dur du pack ». Mamie Jo, sans compte, ne garde que la soirée sur son téléphone. *(S7 ; `fin-m-partage`, `soirees-fiche`, `soirees-m-sans-compte`)*

## 6. Ce qui change par rapport à aujourd'hui

| Moment | Aujourd'hui | Demain |
|---|---|---|
| Préparer | Un éditeur pour tous ; un nommage vidéo par vidéo ; un seul axe, le genre | Des packs ; un import en lot ; une banque qui se surveille ; l'éditeur réservé |
| Lancer | Une porte de nom, puis un salon à régler | Deux gestes ; un salon qui accueille ; un QR |
| Jouer | +1 par bonne réponse ; aucun verdict avant la fin ; 20 s de révélation | Trois essais jugés ; la vitesse compte ; 8 s de révélation |
| En présentiel | Cinq téléphones décalés | Une télé qui joue, des manettes |
| Finir | Un podium | Podium, moments, soirée, récap, réécouter, contester |
| Après | Rien | Les soirées, les chiffres, la revanche |

## 7. Les horizons

| Horizon | Ce que l'app devient | Phases ([12](12-feuille-de-route.md)) |
|---|---|---|
| **Court terme** | Un blindtest tendu et juste, livré sur le NAS, sans triche facile | 1 à 3 |
| **Moyen terme** | La bibliothèque de packs de la maison, jouable sur la télé comme à distance | 4 à 6 |
| **Long terme** | La mémoire musicale du cercle : soirées, chiffres, extraits qui connaissent leur difficulté, invités qui apportent, lien avec la collection IozyCore | 7 et 8 |

## 8. Avec le reste de l'écosystème Iozy

| Lien | Aujourd'hui (vérifié) | Demain (proposé) |
|---|---|---|
| **Compte Iozy** | Le pseudo d'IozyCore est adopté au démarrage (`lib/account`) ; le droit d'éditer suit `writeGuard` | Les soirées et les chiffres suivent le compte (N-02) ; les réglages aussi (DR-13) |
| **Collection IozyCore** | Aucun lien | Un pack « Ma collection » (D-01), si Q-11 le confirme |
| **NAS** | Même domaine, préfixe `/test`, pile Docker d'IozyCore ; l'image ne suit plus le code (F-01) | Image publiée à chaque `main` vert ; mise à jour la nuit (Q-12) |
| **Charte** | IozyTest a sa propre charte, « Néon maîtrisé » ; `iozykit` fournit les classes de composants | Les composants de jeu restent propres à IozyTest ; ceux qui servent aux deux apps (feuille, toast « Annuler », grammaire des états) pourraient remonter dans `iozykit` |
