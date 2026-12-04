# 04 - Parcours en maquettes

Sept scénarios, racontés écran par écran. Chacun suit une personne inventée dans une situation plausible, avec les écrans qu'elle traverse et ce que chaque écran doit faire pour elle. Les mêmes séquences sont dans la [galerie](../maquettes/index.html), section « Parcours en images ».

Personnages (inventés) : **Romain**, l'hôte qui remplit la banque ; **Léa**, amie et joueuse rapide ; **Hugo**, ami, joue sur ordinateur ; **Paul**, joueur moyen ; **Inès**, invitée qui ne connaît pas l'app ; **Tim**, enfant de la famille.

Chaque étape dit : ce que la personne fait, ce que l'écran doit lui dire, et la proposition qui le rend possible. Les parcours actuels sont dans [05](../05-parcours-et-experience.md) de l'audit ; les numéros P1 à P8 y renvoient.

---

<a id="s1"></a>
## S1 · Le vendredi de Romain

*Romain, hôte, au bureau. Quatre amis viennent jouer à distance. Remplace P2.*

**1. Accueil.** Romain choisit « Soirée » sur le bouton « Partie rapide » et clique. Un geste, pas de formulaire. Juste dessous, ses packs prêts à jouer ; un bandeau propose de revenir dans une partie interrompue, s'il y en a une.
<img src="../maquettes/rendus/lancement-accueil.png" width="560" alt="Accueil"> *DR-14, N-01, N-02 · UX-01*

**2. Salon.** Le code et le QR sont à gauche, lisibles de loin. Au milieu, les amis arrivent avec leur pastille de son : quatre entendent, Paul teste encore. À droite, la partie et ses règles en trois lignes. Romain n'a rien à régler.
<img src="../maquettes/rendus/salon-hote.png" width="560" alt="Salon"> *A-07, A-14, A-06 · UX-02*

**3. Sur mesure, s'il le veut.** « Modifier » ouvre le détail : nombre d'extraits, durée, où sort le son, apports des invités, animateur.
<img src="../maquettes/rendus/salon-reglages.png" width="560" alt="Réglages"> *DR-14, D-03, DR-10*

**4. Devinette.** Le chrono tourne, le fil annonce « Léa a trouvé · 2,8 s » sans dire quoi. Romain a déjà raté un essai, jugé tout de suite : il lui en reste deux.
<img src="../maquettes/rendus/manche-devinette.png" width="560" alt="Devinette"> *A-01, A-03, A-11 · UX-03*

**5. Révélation, 8 secondes.** La réponse, qui l'a trouvée et en combien de temps, les points gagnés. Assez pour réagir, pas assez pour s'ennuyer.
<img src="../maquettes/rendus/manche-revelation.png" width="560" alt="Révélation"> *A-05*

**6. Fin.** Le podium, puis les moments : le plus rapide, la remontée, l'extrait que personne n'a trouvé. « Rejouer » relance le même salon.
<img src="../maquettes/rendus/fin-podium.png" width="560" alt="Podium"> *A-04, N-07 · UX-04*

**7. Récapitulatif.** Chaque extrait, sa réponse, qui l'a trouvé et quand ; « Réécouter » au même départ.
<img src="../maquettes/rendus/fin-recap.png" width="560" alt="Récap"> *A-04*

**Ce que S1 change par rapport à aujourd'hui** : deux réglages de moins avant de jouer, une course visible, une partie d'environ 6 minutes au lieu de 7 à 8 pour 10 extraits, et une fin qui ne s'arrête pas au podium.

---

<a id="s2"></a>
## S2 · Inès, invitée sur son téléphone

*Inès reçoit un lien de Romain. Elle ne connaît pas l'app et n'a pas de compte. Remplace P1.*

<img src="../maquettes/rendus/lancement-m-invitation.png" width="170" alt=""> <img src="../maquettes/rendus/lancement-m-prenom.png" width="170" alt=""> <img src="../maquettes/rendus/salon-m-son.png" width="170" alt=""> <img src="../maquettes/rendus/salon-m-invite.png" width="170" alt=""> <img src="../maquettes/rendus/manche-m-suggestions.png" width="170" alt="">

<img src="../maquettes/rendus/manche-m-rate.png" width="170" alt=""> <img src="../maquettes/rendus/manche-m-trouve.png" width="170" alt=""> <img src="../maquettes/rendus/fin-m-podium.png" width="170" alt=""> <img src="../maquettes/rendus/fin-m-partage.png" width="170" alt="">

1. **Invitation** : avant de lui demander quoi que ce soit, l'écran dit qui l'invite (Romain), à quoi ils jouent (« Openings 2000 », format Soirée) et qui est déjà là. Son nom et son avatar se choisissent sur ce même écran, puis « Entrer dans le salon ». Pas de compte ; le nom reste sur le téléphone. *A-07*
2. **Par l'accueil** : si Inès avait ouvert l'app sans lien, la même question viendrait dans une feuille, au premier geste (créer ou rejoindre). Plus de porte d'entrée dans aucun cas. *[02](02-architecture-information.md), principe 4*
3. **Tu entends ?** : trois secondes de musique ; le geste « Oui, j'entends » vérifie le son et débloque la lecture automatique du navigateur pour toute la partie. *A-14*
4. **Salon invité** : « Ton son marche », les autres joueurs, la partie, les règles en trois lignes, « Romain va lancer la partie… ». Rien à régler. *A-06*
5. **Saisie** : à « Ful », les suggestions arrivent (Fullmetal Alchemist, Fullmetal Alchemist: Brotherhood, Full Metal Panic!…), prises dans un dictionnaire plus large que la banque. *A-03*
6. **Essai raté** : « Pas “Full Metal Panic!” · Encore 2 essais ». Elle sait où elle en est. *A-01*
7. **Trouvé** : « Trouvé ! en 9,4 s · 3e à trouver · +72, compté à la révélation », puis « L'artiste aussi ? » pour 30 points de plus. *A-01, champs structurés*
8. **Fin, côté invité** (l'écran montre celle de Hugo) : « Tu finis 2e », le podium, son meilleur moment ; l'hôte choisit la suite. *A-04*
9. **Partager** : une image de fin, ou un lien de défi sur les mêmes extraits. *A-04, N-05*

**Point de vigilance** : l'étape 5 suppose que le clavier laisse voir le chrono et le fil. À vérifier sur un vrai téléphone ([01](01-revision-de-l-audit.md), R-07).

---

<a id="s3"></a>
## S3 · La soirée sur la télé

*Six personnes dans le salon de Romain. Son portable est branché à la télé. Remplace P5.*

<img src="../maquettes/rendus/ecran-jumelage.png" width="330" alt=""> <img src="../maquettes/rendus/ecran-attente.png" width="330" alt="">

1. **Jumelage** : la télé (ou l'onglet plein écran du portable) affiche 4821 ; Romain le tape sur son téléphone. *N-03 · UX-05*
2. **Attente** : « Prenez vos téléphones », un grand QR, la liste des joueurs.

<img src="../maquettes/rendus/ecran-m-manette.png" width="150" alt=""> <img src="../maquettes/rendus/ecran-manche.png" width="330" alt=""> <img src="../maquettes/rendus/ecran-m-manette-trouve.png" width="150" alt="">

3. **Manette** : sur les téléphones, seulement le champ, les essais et « Valider ». Pas de lecteur, pas de cadran : la télé s'en charge (R-13).
4. **Manche sur la télé** : l'extrait, le cadran, le fil « Hugo a trouvé ». Un seul lecteur : le chrono part du même instant pour tous (R-10).
5. **Trouvé** sur la manette : vert, points, vibration.

<img src="../maquettes/rendus/ecran-revelation.png" width="330" alt=""> <img src="../maquettes/rendus/ecran-podium.png" width="330" alt=""> <img src="../maquettes/rendus/ecran-m-animateur.png" width="150" alt="">

6. **Révélation** : la réponse en grand, et la bande de classement en bas.
7. **Podium**, avec le classement de la soirée (N-07) : c'est la 2e partie, Léa en est à deux victoires.
8. **Animateur** : Romain a rempli la banque, il ne joue pas. Son téléphone montre la réponse (pour lui seul), « Pause », « Révéler », « Extrait suivant », le volume de la télé, et les réponses à trancher : Paul a écrit « Full metal alchimiste », refusé ; Romain peut l'accepter. *DR-10*

**Ce que S3 change** : plus de cacophonie de cinq téléphones décalés (B-10), un spectateur peut suivre (B-14), et l'hôte trouve une place qui a du sens.

---

<a id="s4"></a>
## S4 · Préparer la soirée de Noël

*Mardi soir, Romain prépare la soirée de samedi. Remplace P6.*

<img src="../maquettes/rendus/packs-bibliotheque.png" width="370" alt=""> <img src="../maquettes/rendus/packs-import.png" width="370" alt="">

1. **Bibliothèque** : les packs se reconnaissent à leur mosaïque ; la banque annonce 142 extraits et 3 liens à réparer ; « Créer un pack ». *N-01 · UX-06*
2. **Import d'une playlist** (« Disney 90 ») : 18 vidéos d'un coup ; les référentiels proposent une réponse pour chacune ; 14 sûres, 3 à confirmer, 1 vidéo refusée par YouTube. On vérifie en lot, plus une par une. *A-10*

<img src="../maquettes/rendus/packs-a-verifier.png" width="370" alt=""> <img src="../maquettes/rendus/packs-extrait.png" width="370" alt="">

3. **À vérifier** : une vidéo retirée de YouTube, une autre dont la chaîne refuse l'intégration, une réponse contestée en partie. Chaque ligne propose sa réparation. *A-08*
4. **Modifier un extrait** : la plage sur la forme d'onde, la réponse, les alias proposés par les joueurs. Enregistré sans bouton, sans écraser le reste de la banque. *A-02, A-09*

<img src="../maquettes/rendus/packs-page.png" width="370" alt=""> <img src="../maquettes/rendus/packs-m-lecture-seule.png" width="150" alt="">

5. **Page d'un pack** (ici « Années 80 ») : 31 extraits, environ 14 minutes, « facile · 68 % trouvés », deux extraits à vérifier signalés en haut, « Jouer ce pack ».
6. **Vu par un invité** : la couverture et le nombre d'extraits, ni titres ni vignettes (R-17). *F-02, A-12*

**Ce que S4 change** : préparer une soirée devient une tâche de dix minutes et le travail ne se perd plus.

---

<a id="s5"></a>
## S5 · Chacun apporte ses extraits

*Un samedi sans préparation. Romain coche « Chacun apporte ses extraits ».*

<img src="../maquettes/rendus/salon-contributif.png" width="370" alt=""> <img src="../maquettes/rendus/salon-m-apport.png" width="150" alt=""> <img src="../maquettes/rendus/manche-devinette.png" width="370" alt=""> <img src="../maquettes/rendus/fin-apports.png" width="370" alt="">

1. **Salon contributif, vu par l'hôte** : chacun ajoute 1 à 5 extraits ; le compteur vise 10 apports ; les titres restent cachés, même pour l'hôte. La partie complète avec la banque (10 apports + 5 extraits de Romain, environ 9 minutes). *D-03 · UX-02*
2. **L'invité apporte** : il colle un lien YouTube, l'aide au nommage propose la réponse, il confirme. Quota par salon, au nom de l'hôte (R-05).
3. **La manche** est la même ; un joueur ne marque pas sur ses propres extraits (la règle est annoncée dans le salon).
4. **Garder les apports** : en fin de partie, Romain choisit ceux qui entrent dans la banque et dans quel pack.

**Ce que S5 change** : l'hôte joue enfin à armes égales (DR-10) et la banque grandit sans effort. À essayer d'abord « à la main » (Q-14).

---

<a id="s6"></a>
## S6 · Quand ça casse

*Ce qui arrive vraiment pendant une soirée.*

| Situation | Écran | Ce qu'il dit | Proposition |
|---|---|---|---|
| Le téléphone d'Inès a dormi | <img src="../maquettes/rendus/lancement-m-reprise.png" width="130" alt=""> | « On te ramène dans la partie » : même salon, même score | A-13 |
| Tim ouvre le lien en pleine partie | <img src="../maquettes/rendus/lancement-m-en-cours.png" width="130" alt=""> | « La partie a commencé » : entrer à la manche suivante (0 point pour celles manquées) ou regarder sans jouer | A-07 |
| Le wifi de Paul coupe | <img src="../maquettes/rendus/manche-m-coupure.png" width="130" alt=""> | « On te reconnecte » : sa place et son score sont gardés 20 s, puis il reprend à la manche en cours | F-03 |
| L'extrait ne se lit pas | <img src="../maquettes/rendus/manche-m-illisible.png" width="130" alt=""> | « Extrait illisible » : signalé à l'éditeur de la banque, la partie passe à la suivante | A-08 |
| Romain quitte le salon | <img src="../maquettes/rendus/salon-m-nouvel-hote.png" width="130" alt=""> | Vu par Léa : « Romain est parti. C'est toi l'hôte » ; ses extraits restent, le tirage étant sur le serveur | F-02 (R-06) |
| La télé se déconnecte | <img src="../maquettes/rendus/ecran-coupure.png" width="260" alt=""> | Partie en pause pour tous | N-03, F-05 (R-12) |
| Deux onglets ont modifié le même extrait | <img src="../maquettes/rendus/packs-conflit.png" width="260" alt=""> | Choix champ par champ, rien d'écrasé | A-09 |
| Le serveur ne répond plus | <img src="../maquettes/rendus/lancement-injoignable.png" width="260" alt=""> | Ce qui marche encore, ce qui ne marche pas, nouvelle tentative automatique | F-03 |

Le comportement actuel quand le serveur est injoignable **n'a pas été observé** : l'écran est une proposition, pas une correction d'un défaut constaté.

---

<a id="s7"></a>
## S7 · Le lendemain

*Dimanche matin, Romain repense à la soirée.*

<img src="../maquettes/rendus/fin-m-partage.png" width="150" alt=""> <img src="../maquettes/rendus/soirees-m-liste.png" width="150" alt=""> <img src="../maquettes/rendus/soirees-fiche.png" width="370" alt=""> <img src="../maquettes/rendus/soirees-joueur.png" width="370" alt="">

1. **Le partage** : la carte de fin que Léa a envoyée au groupe la veille (« Léa gagne, encore ») porte un lien de défi sur les mêmes extraits. Il ramène à l'app.
2. **Soirées** : ses soirées, les plus récentes d'abord, et ses chiffres en tête (23 parties, 61 % trouvés, 5 victoires). *N-02 · UX-07*
3. **La fiche de Noël 2026** : les quatre parties, le classement de la soirée (Léa ×2, puis Romain, Hugo et Tim ×1), « Revanche avec eux ».
4. **Ses chiffres** : 6,2 s en moyenne, réussite par genre (en barres, ou en tableau), face-à-face avec Léa, Hugo et Paul.

Pour un invité sans compte, la même liste ne montre que les soirées de son appareil, avec « Effacer mon nom » (R-22, Q-09).

---

## Les scénarios combinés

Les scénarios se croisent ; ces combinaisons doivent marcher sans écran nouveau.

| Combinaison | Ce qu'elle vérifie |
|---|---|
| **S3 + S5** : soirée télé où chacun apporte | Les apports se font sur les manettes pendant l'attente ; la télé affiche « 12 extraits apportés » ; l'animateur peut jouer puisqu'il ne connaît pas les apports |
| **S2 + S6** : Inès perd la connexion, puis recharge | La reprise passe par l'adresse du salon ; elle retrouve son score et ses essais restants |
| **S1 + S4** : Romain joue le pack préparé mardi | Le pack se lance depuis l'accueil (packs récents) ou depuis sa page ; la soirée garde le nom du pack |
| **S3 + S7** : la soirée télé laisse une trace | La fiche de soirée sait qu'elle s'est jouée sur un écran ; les moments viennent des mêmes données que sur téléphone |
| **S5 + S4** : un apport contesté | La contestation arrive dans « À vérifier » ; l'alias proposé par Paul est accepté par Romain mardi suivant |
