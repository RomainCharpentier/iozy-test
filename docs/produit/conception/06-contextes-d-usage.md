# 06 - Contextes d'usage

Où et comment IozyTest se joue, et ce que chaque contexte impose aux écrans. Les profils de joueurs et les contextes viennent de [02](../02-vision-actuelle.md) de l'audit ; ce sont des **hypothèses**, l'app ne mesurant aucun usage.

---

## 1. Les situations de jeu

| Situation | Appareils | Son | Ce qui compte | Écrans clés |
|---|---|---|---|---|
| **À distance** (appel vidéo, Discord) | un ordinateur ou un téléphone par joueur | chacun le sien | que tous partent en même temps ; savoir qui a trouvé sans le voir | `manche-devinette`, fil « a trouvé » |
| **En présentiel, sans télé** | un téléphone par joueur, souvent l'ordinateur de l'hôte | sur l'appareil de l'hôte, ou chacun le sien (cacophonie) | inviter vite (QR) ; vérifier qui entend | `salon-hote`, `salon-m-son` |
| **En présentiel, avec télé** | la télé (ou un portable en HDMI) + un téléphone par joueur | sur la télé seulement | lisible à 3 mètres ; le téléphone réduit à une manette | `ecran-*` |
| **En famille** | idem, avec des enfants et des personnes âgées | idem | un rythme qui n'écrase pas les plus lents ; des mots simples | équipes (N-04), indice (A-11) |
| **Seul, pour préparer** | l'ordinateur de l'hôte | casque | aller vite dans la banque, ne rien perdre | `packs-*` |

## 2. Les tailles d'écran

Conçu au bureau d'abord (1 280 × 800), puis décliné. Les maquettes couvrent bureau, téléphone et télé ; la tablette est décrite ici, pas dessinée.

| Largeur | Navigation | Mise en page | Dessiné |
|---|---|---|---|
| < 768 px (téléphone) | Barre d'onglets en bas : Jouer · Packs · Soirées | Une colonne ; feuilles plutôt que fenêtres ; champ et « Valider » dans la moitié basse | oui, 375 × 780 |
| 768 à 1 199 px (tablette) | Capsule en haut | Salon en deux colonnes (inviter et joueurs, puis la partie dessous) ; manche sans colonne de classement (bandeau en haut) ; bibliothèque de packs en trois colonnes | non |
| ≥ 1 200 px (bureau) | Capsule en haut | Celle des maquettes ; contenu limité à 1 200 px | oui, 1 280 × 800 |
| Télé (rôle écran) | Aucune | 1 920 × 1 080, marges de 64 px, texte ≥ 22 px, principal ≥ 48 px | oui |

### Écran par écran

| Écran | Bureau | Tablette | Téléphone | Télé |
|---|---|---|---|---|
| Accueil | deux portes côte à côte, packs en rangée | idem, packs en deux rangées | portes empilées, packs en carrousel | — |
| Salon | trois colonnes | deux colonnes | une colonne ; l'invitation se replie en bouton « Inviter » pour l'invité | attente : code, QR, joueurs |
| Manche | cadran au centre, classement à droite | classement en bandeau | cadran réduit, fil en haut, clavier en bas | cadran, fil, classement |
| Manette | — | — | champ, essais, « Valider » | — |
| Révélation | vidéo et qui a trouvé | idem | réponse et ses points | réponse en grand, bande de classement |
| Fin | podium, moments, soirée | idem | ta place d'abord, puis le podium | podium et soirée |
| Packs | grille et panneau latéral | grille, panneau en feuille | liste ; lecture seule pour les invités | — |
| Soirées | liste et fiche | idem | liste, fiche en page | — |

### Le clavier du téléphone pendant la manche

Le clavier occupe environ la moitié de l'écran (hypothèse : à mesurer sur un vrai téléphone). D'où, sur la manche au téléphone :

- en haut : progression, chrono, score, puis le fil « a trouvé » ;
- au milieu : rien d'indispensable (le cadran se réduit) ;
- en bas, collés au clavier : les suggestions, le champ, les essais ;
- les champs structurés (artiste, année) arrivent **un à la fois**, après le titre (R-07).

## 3. La télé

- **Distance de lecture** : 3 mètres environ. Texte principal ≥ 48 px, chiffres du cadran à 200 px, aucun texte sous 22 px. *Hypothèse issue des recommandations usuelles, non essayée sur une vraie télé.*
- **Zone sûre** : 64 px de marge, certains téléviseurs rognent les bords.
- **Thème** : toujours sombre. Une télé claire dans une pièce sombre éblouit, et la charte est née sombre.
- **Aucune saisie** sur la télé : elle affiche un code de jumelage et c'est l'hôte qui le tape.
- **Le son** sort de la télé seule ; les manettes disent « Le son est sur la télé ».
- **Perte de connexion** : la partie se met en pause pour tous (`ecran-coupure`).

## 4. Clair et sombre

- Le **sombre** est le mode par défaut (identité néon, soirées).
- Le **clair** est servi par le réglage du thème et par `prefers-color-scheme`. Les maquettes le montrent sur l'accueil (`lancement-accueil-clair`) et les composants (`ds-composants-clair`).
- Règles : toutes les couleurs passent par les jetons de `charte.css` ; les lueurs sont réduites en clair ; l'ombre rose de l'action reste.
- Contraste : tout passe en AA sauf `--tone-cyan` sur la surface 2 en clair ([05](05-design-system.md), Q-15).

## 5. Accessibilité

| Sujet | Règle |
|---|---|
| **Clavier** | Pendant la manche, la saisie a le focus dès le départ ; ↑ ↓ parcourent les suggestions, Entrée envoie un essai, Échap ferme la liste. « Passer » est atteignable au clavier mais jamais par Entrée seule (le prototype le respecte). |
| **Lecteur d'écran** | Le chrono s'annonce aux paliers (10 s, 5 s), pas chaque seconde ; « Léa a trouvé » en `aria-live="polite"` ; le résultat de son propre essai en `assertive`. |
| **Couleur** | Aucun état porté par la couleur seule : essais pleins ou vides avec un texte ; trouvé = coche et mot. |
| **Cibles** | 44 × 44 px au moins sur téléphone. |
| **Temps limité** | Le chrono est le principe du jeu (exception admise pour un évènement en temps réel), mais il se règle : le format « Sur mesure » garde la plage actuelle, de 10 à 60 s par extrait (vérifié : `src/services/gameService.ts:13-14`). Les écrans hors partie n'ont aucune limite de temps. |
| **Mouvement** | `prefers-reduced-motion` respecté ([05](05-design-system.md), section 7). |
| **Langage** | Des phrases courtes et concrètes (« Encore 2 essais », « Ta place est gardée 20 s »). Une famille avec des enfants doit comprendre sans explication. |
| **Son** | Le jeu est sonore par nature. Une personne sourde ou malentendante peut suivre la télé et jouer sur les extraits visuels (images, X-02). **Non résolu**, à explorer. |

## 6. Le réseau

- **Wi-fi de la maison** : le cas courant ; le NAS est sur le même réseau.
- **Données mobiles d'un invité** : latence plus forte. Avec la rapidité, le temps doit partir du début réel de la lecture sur l'appareil (R-08), sinon le joueur au réseau lent est pénalisé.
- **Coupure** : place et score gardés 20 s (comportement actuel du serveur), puis la manche reprend où elle en est (`manche-m-coupure`).
- **Serveur injoignable** (NAS en veille) : bandeau, tentative toutes les 5 s, actions grisées avec leur raison (`lancement-injoignable`). Comportement actuel non observé.

## 7. Ce qui n'a pas été essayé

Un vrai téléphone (iPhone et Android), une vraie télé, une soirée réelle, un lecteur d'écran sur le prototype. Les règles ci-dessus sont des décisions de conception à vérifier, pas des constats.
