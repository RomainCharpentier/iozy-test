# 03 - Concepts

Pour chaque domaine, trois façons de faire : **prudent** (le moins de changement possible), **optimisé** (le meilleur rapport valeur et effort), **ambitieux** (le plus fort, le plus cher). Chacune est dessinée en fil de fer dans la page du domaine ; la recommandée l'est aussi en haute fidélité. Les concepts non retenus restent dans les pages : ils servent de mémoire du choix.

La recommandation est presque toujours l'optimisé. Ce n'est pas un réflexe : dans chaque domaine, l'ambitieux apporte une idée qui survit, en option de l'optimisé ou plus tard. Elle est notée à chaque fois.

---

## Navigation

| | Idée | Pour | Contre |
|---|---|---|---|
| A · Prudent | Garder l'accueil et l'éditeur dans la capsule ; masquer « Éditeur » aux invités | Effort S ; A-12 satisfait | L'éditeur reste un outil, pas un lieu de préparation ; rien pour la mémoire |
| **B · Optimisé** | **Jouer · Packs · Soirées** ; menu du compte pour les réglages | Chaque espace répond à un moment de l'usage (avant, pendant, après) ; même carte pour tous, contenu selon les droits | Deux espaces à construire (N-01, N-02) ; d'ici là, Packs = l'éditeur actuel renommé |
| C · Ambitieux | Une seule page « Ce soir » qui mélange accueil, packs et dernière soirée | Zéro navigation | Ne tient pas à 500 extraits ; l'éditeur n'a nulle part où vivre |

**Recommandé : B.** De C, on garde l'idée que l'accueil montre les packs récents et la dernière soirée. Détail dans [02](02-architecture-information.md). À valider : Q-13.

## Lancer · [lancement.html](../maquettes/lancement.html)

| | Idée | Pour | Contre | Effort |
|---|---|---|---|---|
| A · Prudent | L'accueil actuel, plus une rangée « Packs récents » | Rien à réapprendre | La promesse « On lance tout de suite » reste fausse ; l'invité arrive sur un écran qui ne lui est pas destiné | S |
| **B · Optimisé** : deux portes et la mémoire | Créer (avec le format choisi d'un geste) ou rejoindre ; packs juste dessous ; dernière soirée | Le format quitte le salon, qui n'a plus de réglage obligatoire (R-01) ; packs et soirée sont la face visible de N-01 et N-02 | Demande les packs pour être complet ; sans eux, la rangée montre les genres | M |
| C · Ambitieux : l'assistant « Ce soir » | Trois questions (combien, quelle ambiance, combien de temps), l'app compose la soirée | Guide un nouveau venu vers le bon mode | Deux écrans de plus avant le salon, pour 9 parties sur 10 qui n'en ont pas besoin | M |

**Recommandé : B.** De C, on garde une carte « Première soirée ? » dans B, seulement à la toute première visite et seulement si les essais montrent que les modes (écran de salon, défi) ne sont pas trouvés. Fiche : UX-01.

## Salon · [salon.html](../maquettes/salon.html)

| | Idée | Pour | Contre | Effort |
|---|---|---|---|---|
| A · Prudent | Même mise en page ; trois formats à la place des curseurs ; une ligne de règles | Rapide | L'hôte reste un opérateur de formulaire ; l'invitation reste un lien à recopier ; personne ne sait qui entend | S |
| **B · Optimisé** : le salon d'accueil | Trois colonnes dans l'ordre du temps : inviter (code, QR), voir arriver (joueurs et pastille de son), lancer (résumé de la partie et règles) | Chaque colonne répond à une question ; la pastille de son (A-14) supprime la première cause d'attente au lancement | Trois colonnes : repli en onglets sur tablette en portrait | M |
| C · Ambitieux : le salon où l'on apporte | Chacun colle ses liens YouTube depuis son téléphone ; on ne marque pas sur ses propres extraits (D-03) | Règle d'un coup le manque d'extraits, l'avantage de l'hôte (DR-10) et l'ennui de l'attente | Dépend du tirage par le serveur (F-02) et de l'aide au nommage ouverte aux invités (R-05) | M, après F-02 |

**Recommandé : B**, avec C comme **option** de B (« Chacun apporte ses extraits »), pas comme un autre salon. Fiche : UX-02.

## Manche · [manche.html](../maquettes/manche.html)

| | Idée | Pour | Contre | Effort |
|---|---|---|---|---|
| A · Prudent : rapidité silencieuse | Même écran ; seul le barème change (points selon l'instant de la dernière modification) | Aucun changement d'interface ; aucun moyen de sonder la réponse | La tension reste invisible ; les joueurs ne comprennent pas pourquoi ils ont moins de points | S |
| **B · Optimisé** : essais et fil des trouvailles | Trois essais jugés tout de suite ; la salle voit qui a trouvé, jamais quoi ; l'indice se débloque à mi-chrono | La course devient visible : « Léa a trouvé » est le moment fort ; trois essais empêchent de tester toutes les suggestions | Change une règle connue : à annoncer dans le salon (A-06) | M |
| C · Ambitieux : écran de salon | La télé joue et affiche, les téléphones sont des manettes | La meilleure soirée en présentiel ; un seul lecteur rend le départ juste (R-10) | Inutile à distance ; un second mode à maintenir | L |

**Recommandé : B.** C n'est pas une alternative mais un mode de plus (N-03), qui réutilise B sur les manettes. Le prototype jouable compare A (règle actuelle) et B ([01](01-revision-de-l-audit.md), section 5). Fiche : UX-03.

## Écran de salon · [ecran-salon.html](../maquettes/ecran-salon.html)

Ici les concepts portent sur **la façon dont la télé rejoint le salon** ; l'écran lui-même découle de la manche B.

| | Idée | Pour | Contre | Effort |
|---|---|---|---|---|
| A · L'ordinateur de l'hôte devient l'écran | Un bouton « Ouvrir l'écran de salon », un onglet plein écran ; l'hôte continue sur son téléphone en scannant le QR | Aucune saisie ; le cas le plus courant (portable en HDMI, ou recopie d'écran) | Suppose un ordinateur près de la télé | M |
| B · Un appareil à part se jumelle par code | La télé ouvre `/ecran`, affiche 4821 ; l'hôte tape le code | Télé connectée, tablette, vieux portable ; aucun compte sur la télé | Une page de plus | S, une fois A fait |
| C · Diffusion native (Cast, AirPlay) | Le bouton de diffusion du téléphone | Le geste le plus familier | Deux écosystèmes et un récepteur à maintenir | XL |

**Recommandé : A puis B.** Les deux reposent sur le même rôle « écran » côté serveur : B ne coûte qu'une page de jumelage. C écarté : la recopie d'écran des télés couvre déjà le besoin avec A. Fiche : UX-05.

## Fin de partie · [fin.html](../maquettes/fin.html)

| | Idée | Pour | Contre | Effort |
|---|---|---|---|---|
| A · Prudent | Le podium actuel, avec les nouveaux points | Rien à construire | « C'était quoi, le 4 ? » reste sans réponse ; la fin reste un cul-de-sac | S |
| **B · Optimisé** : podium, moments, récap | Le podium d'abord, puis ce qui se raconte (le plus rapide, la remontée, l'extrait que personne n'a trouvé), puis le récapitulatif avec « Réécouter » | Chaque partie produit une histoire et un objet à revoir (A-04) ; le cumul de la soirée (N-07) donne une raison de rejouer ; tout se calcule avec ce que le serveur sait déjà (R-14) | Un écran plus long : le podium doit rester visible sans défiler | M |
| C · Ambitieux : la course rejouée | Le classement manche par manche, animé : on voit les remontées | Spectaculaire sur une télé | Une animation à soigner, peu utile sur téléphone | M |

**Recommandé : B.** C s'ajoutera à B sur l'écran de salon, plus tard. Fiche : UX-04.

## Packs · [packs.html](../maquettes/packs.html)

| | Idée | Pour | Contre | Effort |
|---|---|---|---|---|
| A · Prudent : des catégories-ambiances | Créer « Noël 2026 » comme une catégorie (déjà possible) | Rien à développer | Un extrait n'a qu'une catégorie : choisir entre « Films » et « Noël » ; la liste des thèmes explose | — |
| **B · Optimisé** : packs + banque | Un extrait vit dans la banque et peut être dans plusieurs packs ; les genres deviennent des filtres et des packs automatiques | Le pack est l'unité qu'on prépare, qu'on joue, qu'on partage et dont on garde l'historique | Demande une table « pack » (F-04) et le tirage par le serveur (F-02) | L |
| C · Ambitieux : banque à facettes | Étiquettes libres, recherche combinée ; un pack est une requête enregistrée qui se remplit seule | Très puissant à 1 000 extraits | Demande à l'hôte de penser en requêtes | L |

**Recommandé : B.** De C, on garde les filtres de la bibliothèque (genre, santé, difficulté) ; les packs « intelligents » attendront un vrai besoin. Fiche : UX-06.

## Soirées · [soirees.html](../maquettes/soirees.html)

| | Idée | Pour | Contre | Effort |
|---|---|---|---|---|
| A · Prudent : un historique | La liste des parties, la plus récente en haut | Simple | Une soirée de quatre parties devient quatre lignes sans lien ; ne dit pas « qui a gagné Noël » | M |
| **B · Optimisé** : la soirée comme unité | Une soirée = un salon et ses parties ; une fiche par soirée ; les chiffres de chaque joueur qui a un compte | L'unité colle à l'usage (un groupe, un soir) ; les chiffres par extrait servent la banque (D-02) | Demande une base (F-04) et une règle de conservation des noms d'invités (Q-09) | L |
| C · Ambitieux : profils et trophées | Progression, niveaux, objectifs personnels | Engage les habitués | Pousse à jouer seul pour progresser, à l'opposé du jeu entre amis | L |

**Recommandé : B.** Trophées et niveaux écartés (voir aussi les idées écartées de [07](../07-nouvelles-fonctions.md)) ; les « moments » de fin de partie suffisent à faire des souvenirs. Fiche : UX-07.

---

## Récapitulatif

| Domaine | Recommandé | Ce qui survit des autres concepts | Fiche |
|---|---|---|---|
| Navigation | Jouer · Packs · Soirées | La mémoire sur l'accueil | [02](02-architecture-information.md) |
| Lancer | Deux portes et la mémoire | Carte « Première soirée ? » si besoin | UX-01 |
| Salon | Le salon d'accueil | Option « Chacun apporte ses extraits » | UX-02 |
| Manche | Essais et fil des trouvailles | L'écran de salon comme mode | UX-03 |
| Écran de salon | L'onglet de l'hôte, puis le code | — | UX-05 |
| Fin | Podium, moments, récap | La course rejouée sur la télé | UX-04 |
| Packs | Packs + banque | Les filtres | UX-06 |
| Soirées | La soirée comme unité | — | UX-07 |
