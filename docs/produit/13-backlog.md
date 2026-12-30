# 13 - Backlog

Les propositions découpées en récits prêts à construire. Une **épopée** par phase de la [feuille de route](12-feuille-de-route.md) ; une **fonction** par proposition (son identifiant) ; des **récits** numérotés dans la fonction (`A-01.3`). Chaque récit dit qui en profite, ce qu'il permet, quand il est fait, et l'écran qui le montre.

Taille d'un récit : **S** moins d'une journée, **M** deux à quatre jours. Un récit plus gros se redécoupe. Le statut ne vit pas ici mais dans [11](11-priorites.md), au niveau de la proposition.

Les écrans cités sont dans la [galerie](maquettes/index.html) ; les fiches UX dans [conception/07](conception/07-fiches-de-conception.md).

---

## E1 · Livrer et protéger

### F-01 · Livrer ce qui est testé

- **F-01.1** En tant qu'hôte, je veux que le NAS serve la dernière version testée, afin que mes joueurs aient ce que j'ai construit. *Fait quand* : un commit sur `main` aux contrôles verts produit une image en moins de 10 minutes, étiquetée `latest`, `sha-<commit>` et la version. · S
- **F-01.2** En tant qu'hôte, je veux voir quelle version est servie, afin de savoir si une correction est en ligne. *Fait quand* : le pied de page et `/api/health` donnent la version et le commit. · S
- **F-01.3** En tant que joueur, je veux qu'une mise à jour ne coupe jamais ma partie, afin de finir la soirée. *Fait quand* : la mise à jour se fait la nuit (Q-12) ; aucune page de partie n'est rechargée de force. · S

### F-02 · Fermer les fuites de réponses

- **F-02.1** En tant que joueur, je veux que personne ne puisse lire les réponses dans l'API, afin que la victoire se gagne en écoutant. *Fait quand* : `GET /api/questions` est refusé sans droit d'édition ; le script de triche de l'audit ne trouve plus rien. · M
- **F-02.2** En tant qu'hôte, je veux que le serveur tire lui-même les extraits, afin qu'un changement d'hôte ne casse pas le salon. *Fait quand* : `game:start` reçoit un pack ou des genres et un nombre, le serveur tire ; un nouvel hôte relance sans avoir la banque. `salon-m-nouvel-hote` · M
- **F-02.3** En tant qu'invité, je veux voir les packs sans leurs titres ni leurs vignettes, afin de ne pas me gâcher la partie. *Fait quand* : la vue invité ne reçoit ni titre ni lien ni vignette (R-17). `packs-m-lecture-seule` · S

### F-03 · Ne jamais bloquer une salle

- **F-03.1** En tant que joueur, je veux que la partie parte même si un téléphone est lent, afin de ne pas attendre. *Fait quand* : la manche part 8 s après le premier joueur prêt ; le joueur lent rattrape le chrono en cours. `manche-m-retard` · S
- **F-03.2** En tant que joueur dont le wifi coupe, je veux retrouver ma place, afin de ne pas perdre mon score. *Fait quand* : place et score gardés 20 s ; l'écran dit « On te reconnecte » et ce qui est gardé. `manche-m-coupure` · S

### A-09 (1, 4) · Éditer sans risque, tout de suite

- **A-09.1** En tant qu'éditeur, je veux que modifier un extrait n'écrive que lui, afin de ne jamais écraser le reste de la banque. *Fait quand* : l'interface n'appelle plus `PUT /api/questions` ; deux onglets qui modifient deux extraits différents ne perdent rien. · M
- **A-09.2** En tant qu'éditeur, je veux être prévenu si quelqu'un a modifié le même extrait, afin de choisir ce qu'on garde. *Fait quand* : une écriture sur une version périmée reçoit 409 ; la fenêtre propose le choix champ par champ. `packs-conflit` · M

### A-12 · L'éditeur à ceux qui éditent

- **A-12.1** En tant qu'hôte, je veux que mes invités ne voient pas l'éditeur, afin qu'ils ne tombent pas sur les réponses. *Fait quand* : le lien n'apparaît pas sans droit d'édition (Q-04) ; l'adresse directe affiche la lecture seule. · S

### A-13 · Revenir dans sa partie après un rechargement

- **A-13.1** En tant que joueur, je veux revenir dans la partie après un rechargement ou un téléphone endormi, afin de ne pas perdre ma place. *Fait quand* : recharger la page de partie ramène à la manche en cours, avec le score. `lancement-m-reprise` · S
- **A-13.2** En tant que joueur, je veux que l'accueil me propose de revenir dans une partie interrompue, afin de la retrouver même si j'ai fermé l'onglet. *Fait quand* : bandeau « Tu étais dans le salon … · Revenir » tant que la partie dure. `lancement-accueil` · S

### Q-15 · Contraste du cyan

- **Q-15.1** En tant que joueur en mode clair, je veux lire les badges et compteurs cyan sans effort, afin de suivre le temps. *Fait quand* : `--tone-cyan` clair vaut #0A6F7B ; ratio ≥ 4,5:1 sur le fond, la surface et la surface 2. · S

---

## E2 · Une manche tendue

### A-01 · Le score à la rapidité

- **A-01.1** En tant que joueur, je veux savoir tout de suite si ma réponse est juste, afin de chercher encore si je me suis trompé. *Fait quand* : chaque essai reçoit `game:guess-result` ; l'écran dit « Pas “X” · Encore 2 essais » ou « Trouvé ! en 9,4 s ». `manche-m-rate`, `manche-m-trouve` · M
- **A-01.2** En tant que joueur, je veux gagner plus de points en trouvant plus vite, afin que la vitesse compte. *Fait quand* : points = arrondi de 100 − 60 × t / T, +20 au premier ; deux joueurs à 2 s et 12 s n'ont pas le même score. · S
- **A-01.3** En tant que joueur, je veux voir qui a trouvé sans savoir quoi, afin de sentir la course. *Fait quand* : `game:player-found` n'envoie que le nom et le temps ; le fil l'affiche 2,5 s. `manche-devinette` · S
- **A-01.4** En tant que joueur, je veux trois essais par extrait, afin qu'on ne puisse pas tester toutes les suggestions. *Fait quand* : le serveur refuse un 4e essai ; les points d'essai s'éteignent un à un. `manche-m-epuise` · S
- **A-01.5** En tant que joueur au téléphone lent, je veux que mon temps parte quand l'extrait démarre chez moi, afin de ne pas être pénalisé. *Fait quand* : le temps compté part du début réel de la lecture sur l'appareil (R-08) ; l'écart est borné côté serveur. · M
- **A-01.6** En tant que joueur, je veux que l'instant de chaque bonne réponse soit gardé, afin que la fin de partie puisse le raconter. *Fait quand* : l'état de la partie garde `atMs` par joueur et par extrait jusqu'à la fin (R-14). · S
- **A-01.7** En tant que joueur, je veux deviner l'artiste ou l'année après le titre, un champ à la fois, afin de garder le clavier et le chrono à l'écran. *Fait quand* : le champ suivant n'apparaît qu'après le titre trouvé (R-07) ; +30 par champ. `manche-m-trouve` · S
- **A-01.8** En tant qu'hôte, je veux garder l'ancienne règle en option le temps de deux soirées, afin de comparer. *Fait quand* : « Classique » est choisissable dans « Sur mesure » ; il disparaît après décision (Q-03). · S

### A-02 (normalisation) · Les autres façons de dire la bonne réponse

- **A-02.1** En tant que joueur, je veux que les accents, la casse, les articles et la ponctuation ne comptent pas, afin d'être compté juste. *Fait quand* : « le roi lion », « Roi Lion » et « LE ROI-LION » sont acceptés pour « Le Roi Lion ». · S

### A-03 · Une autocomplétion qui aide sans souffler

- **A-03.1** En tant que joueur, je veux des suggestions à partir de 3 caractères, cinq au plus, afin d'être aidé sans qu'on me souffle la réponse. *Fait quand* : rien sous 3 caractères (espaces de début et de fin non comptés) ; ↑ ↓ Entrée Échap marchent. `manche-m-suggestions` · S
- **A-03.2** En tant que joueur, je veux que les suggestions ne révèlent pas la banque, afin que la liste ne soit pas un indice. *Fait quand* : les suggestions viennent d'un dictionnaire plus large que les extraits en jeu (titres proches, leurres). · M

### A-05 · Un rythme de soirée

- **A-05.1** En tant que joueur, je veux une révélation courte, afin de ne pas attendre. *Fait quand* : la révélation dure 8 s ; « Suivant » à la majorité des joueurs l'abrège. `manche-revelation` · S
- **A-05.2** En tant que joueur, je veux que seuls les joueurs votent, afin que l'écran ou l'animateur ne faussent rien. *Fait quand* : la majorité exclut les rôles écran et animateur (R-25). · S
- **A-05.3** En tant que joueur, je veux « Passer » seulement quand j'ai fini, afin de ne pas l'appuyer par erreur. *Fait quand* : le bouton n'apparaît qu'une fois trouvé ou les essais épuisés (R-09). `manche-m-epuise` · S

### A-06 · Annoncer les règles et tenir les promesses

- **A-06.1** En tant qu'invité, je veux lire les règles avant de jouer, afin de ne pas être surpris. *Fait quand* : trois lignes de règles dans le salon, générées depuis la configuration. `salon-m-invite` · S
- **A-06.2** En tant qu'hôte, je veux que « Partie rapide » dise ce qu'elle fait, afin de ne pas promettre « tout de suite » quand un salon s'ouvre. *Fait quand* : le libellé et le sous-titre décrivent l'étape suivante. `lancement-accueil` · S

### A-11 · Un indice qui se mérite

- **A-11.1** En tant que joueur, je veux un indice quand personne ne trouve, afin de ne pas rester bloqué. *Fait quand* : l'indice se débloque à mi-chrono ; une bonne réponse après lui rapporte 60 points au plus ; l'heure de l'indice est annoncée. `manche-m-indice` · S

### A-14 · « Tu entends ? »

- **A-14.1** En tant qu'invité, je veux vérifier mon son avant la première manche, afin de ne pas rater le premier extrait. *Fait quand* : 3 s de musique et « Oui, j'entends » ; ce geste débloque la lecture automatique du navigateur. `salon-m-son` · S
- **A-14.2** En tant qu'hôte, je veux voir qui entend, afin de lancer au bon moment. *Fait quand* : pastille de son dans la liste des joueurs (vérifié, en test, sans son, sur l'écran). `salon-hote` · S
- **A-14.3** En tant qu'invité sans son, je veux savoir quoi faire, afin de jouer quand même. *Fait quand* : trois causes fréquentes, « Réessayer » et « Jouer sans le son ». `salon-m-son-aide` · S

### F-05 · Une manche décrite une fois (début)

- **F-05.1** En tant que développeur, je veux un contrat d'évènements typé partagé par le client et le serveur, afin que la manche ne diverge plus des deux côtés. *Fait quand* : les évènements de la manche (`game:*`) sont décrits une fois et vérifiés des deux côtés. · M
- **F-05.2** En tant que développeur, je veux une machine à états de la partie testée, afin d'ajouter la pause et les rôles sans casser le reste. *Fait quand* : les transitions de [conception/02](conception/02-architecture-information.md) (section 7) sont couvertes par des tests. · M

---

## E3 · Une fin qui raconte

### A-04 · Le récapitulatif de fin de partie

- **A-04.1** En tant que joueur, je veux revoir chaque extrait et sa réponse, afin de savoir « c'était quoi, le 3e ». *Fait quand* : le récap liste extrait, réponse, qui a trouvé, le plus rapide et mon temps. `fin-recap` · M
- **A-04.2** En tant que joueur, je veux réécouter un extrait au même départ, afin de retrouver un morceau découvert. *Fait quand* : « Réécouter » relit au départ tiré pour la partie (R-15). · S
- **A-04.3** En tant que joueur, je veux les moments forts de la partie, afin d'avoir quelque chose à raconter. *Fait quand* : trois moments au plus (éclair, personne n'a trouvé, remontée), calculés sans donnée nouvelle. `fin-podium` · S
- **A-04.4** En tant que joueur au téléphone, je veux ma place avant le podium, afin de savoir d'abord où j'en suis. *Fait quand* : « Tu finis 2e » en tête, puis le podium et mon meilleur moment. `fin-m-podium` · S
- **A-04.5** En tant que joueur, je veux partager une image de fin, afin de chambrer le groupe. *Fait quand* : une image avec le podium et un moment, via le partage natif du téléphone. `fin-m-partage` · S

### N-07 · La soirée

- **N-07.1** En tant que joueur, je veux le classement de la soirée sous le podium, afin de savoir qui gagne la soirée et pas seulement la partie. *Fait quand* : le salon cumule les victoires et les points de ses parties ; « Rejouer » continue la soirée. `fin-podium`, `ecran-podium` · S

### A-02 (alias) · Les autres façons de dire la bonne réponse

- **A-02.2** En tant qu'éditeur, je veux plusieurs réponses acceptées par extrait, afin que « FMA » et « Fullmetal Alchemist » comptent. *Fait quand* : champ « Aussi accepté » sur l'extrait ; le serveur les accepte. `packs-extrait` · S
- **A-02.3** En tant que joueur, je veux contester un refus, afin que mon surnom soit reconnu la prochaine fois. *Fait quand* : « J'avais mis “Furuba” » depuis le récap ; la contestation arrive à l'hôte. `fin-m-extrait` · M
- **A-02.4** En tant qu'hôte, je veux accepter une contestation d'un geste, afin d'ajouter l'alias sans ouvrir l'éditeur. *Fait quand* : « Accepter » ajoute l'alias à l'extrait ; une contestation non traitée part dans « À vérifier » (phase 5). · S

---

## E4 · Accueil et salon

### DR-14 et UX-01 · Lancer et rejoindre

- **UX-01.1** En tant qu'hôte, je veux choisir le format sur le bouton « Partie rapide », afin de lancer en deux gestes. *Fait quand* : Express, Soirée, Marathon sur le bouton ; le choix est retenu sur l'appareil. `lancement-accueil` · S
- **UX-01.2** En tant que nouveau venu, je veux qu'on me demande mon nom seulement quand il sert, afin de voir le jeu d'abord. *Fait quand* : `/username` est supprimée ; une feuille demande le nom au premier geste. `lancement-m-prenom` · S
- **UX-01.3** En tant qu'invité, je veux savoir qui m'invite et à quoi avant de donner mon nom, afin d'entrer en confiance. *Fait quand* : `/rejoindre/:code` affiche l'hôte, le pack, le format, les joueurs présents, et le nom sur le même écran. `lancement-m-invitation` · M
- **UX-01.4** En tant qu'invité, je veux un message utile si le code est faux, afin de savoir quoi faire. *Fait quand* : message sous le champ, saisie gardée, conseil « demande le QR ». `lancement-m-code-faux` · S
- **UX-01.5** En tant que retardataire, je veux entrer dans une partie commencée ou la regarder, afin de ne pas rester dehors. *Fait quand* : « Entrer dans la partie » (0 point pour les manches manquées, entrée à la manche suivante) ou « Regarder sans jouer ». `lancement-m-en-cours` · S
- **UX-01.6** En tant que propriétaire d'une banque vide, je veux savoir comment la remplir, afin de jouer le premier soir. *Fait quand* : trois manières de remplir ; un visiteur sans droit ne voit que « Rejoindre ». `lancement-banque-vide` · S
- **UX-01.7** En tant que joueur, je veux savoir quand le serveur ne répond pas, afin de ne pas cliquer dans le vide. *Fait quand* : bandeau, nouvelle tentative toutes les 5 s, actions grisées avec leur raison. `lancement-injoignable` · S

### A-07 et UX-02 · Le salon d'accueil

- **UX-02.1** En tant qu'hôte, je veux un salon rangé dans l'ordre du temps (inviter, voir arriver, lancer), afin de ne rien chercher. *Fait quand* : trois colonnes au bureau, deux sur tablette, une sur téléphone. `salon-hote` · M
- **A-07.1** En tant qu'hôte, je veux montrer un QR code, afin que mes invités entrent sans taper de code. *Fait quand* : un téléphone qui scanne arrive sur `/rejoindre/:code`. `salon-hote`, `salon-seul` · S
- **A-07.2** En tant qu'hôte sur téléphone, je veux partager le lien par le menu du téléphone, afin de l'envoyer dans le groupe. *Fait quand* : `navigator.share` quand il existe, copie sinon. · S
- **A-07.3** En tant qu'hôte, je veux retirer un joueur, afin d'écarter un intrus ou un doublon. *Fait quand* : menu du joueur, confirmation ; le joueur retiré voit un message neutre ; son jeton est refusé. `salon-m-retire` · S
- **UX-02.2** En tant qu'hôte, je veux modifier la partie sans quitter le salon, afin d'ajuster sans tout recommencer. *Fait quand* : « Modifier » ouvre pack, format, son, options ; les invités voient le résumé à jour. `salon-reglages` · M
- **UX-02.3** En tant que joueur devenu hôte, je veux le savoir, afin de lancer la partie. *Fait quand* : « Romain est parti. C'est toi l'hôte » ; le bouton « Lancer » apparaît. `salon-m-nouvel-hote` · S

### Navigation et adresses

- **NAV.1** En tant que joueur, je veux trois espaces, Jouer, Packs, Soirées, afin de savoir où aller. *Fait quand* : capsule en haut au bureau, barre en bas sur téléphone ; menu du compte pour les réglages ; « Packs » mène à l'éditeur actuel en attendant la phase 5. · M
- **NAV.2** En tant que joueur, je veux que la partie ait une adresse, afin de la rouvrir ou de la partager. *Fait quand* : `/salon/:code` porte salon, manche et fin ; les anciennes adresses redirigent. · M

### F-06 · Retirer ce qui ne sert plus

- **F-06.1** En tant que développeur, je veux supprimer le mode solo, `/categories` et `styles/index.scss`, afin d'alléger `Game.tsx` et le code mort. *Fait quand* : plus aucune référence ; contrôles verts (Q-08). · M

---

## E5 · La base et les packs

### F-04 · Une vraie base

- **F-04.1** En tant qu'hôte, je veux que la banque vive dans une base, afin qu'aucune écriture n'écrase le reste. *Fait quand* : SQLite (Q-06) ; migration de `data/questions.json` testée sur une copie du volume du NAS ; sauvegarde du fichier de base dans le volume. · M

### N-01 · Les packs

- **N-01.1** En tant qu'hôte, je veux créer un pack à partir d'extraits de la banque, afin de préparer une soirée à thème. *Fait quand* : 20 extraits choisis deviennent un pack en moins d'une minute. · M
- **N-01.2** En tant qu'hôte, je veux une bibliothèque de packs reconnaissables, afin de retrouver le bon. *Fait quand* : mosaïque, nombre, durée, usage, difficulté ; filtres par genre et santé. `packs-bibliotheque` · M
- **N-01.3** En tant qu'hôte, je veux une page par pack, afin de voir ce qu'il contient et le jouer. *Fait quand* : couverture, extraits, durée, santé, dernière partie, « Jouer ce pack ». `packs-page` · M
- **N-01.4** En tant qu'hôte, je veux lancer un pack depuis l'accueil, afin de jouer en deux gestes. *Fait quand* : packs récents sur l'accueil ; un clic ouvre le salon avec ce pack. `lancement-accueil` · S
- **N-01.5** En tant qu'hôte, je veux que les genres deviennent des filtres et des packs automatiques, afin de ne rien perdre de l'organisation actuelle. *Fait quand* : « Tous les animes » existe sans être créé ; supprimer un pack ne supprime aucun extrait. · S
- **N-01.6** En tant qu'hôte, je veux choisir ce qu'on devine dans un pack (le film ou la chanson), afin qu'un pack Disney ait du sens. *Fait quand* : à concevoir avec A-09.3 (R-19) ; maquette à faire. · M

### A-08 · Une banque qui se surveille

- **A-08.1** En tant qu'hôte, je veux savoir quels liens sont morts avant la soirée, afin de ne pas le découvrir en pleine partie. *Fait quand* : contrôle chaque nuit et à chaque partie ; « À vérifier » liste vidéo retirée, intégration refusée, sans fin, contestée, avec une réparation par ligne. `packs-a-verifier` · M
- **A-08.2** En tant que joueur, je veux qu'un extrait illisible soit passé sans bloquer la partie, afin de continuer. *Fait quand* : « Extrait illisible », signalé à l'éditeur, partie à la suivante. `manche-m-illisible` · S

### A-09 (2, 3) · Éditer sans risque, avec la base

- **A-09.3** En tant qu'hôte, je veux plusieurs extraits d'une même vidéo, afin de jouer trois moments d'une compilation. *Fait quand* : identifiant propre à chaque extrait, le lien devenant un champ ; dédoublonnage du tirage par identifiant. · M
- **A-09.4** En tant qu'éditeur, je veux annuler une suppression, afin de réparer une erreur. *Fait quand* : corbeille de 30 jours et toast « Annuler » ; pas de « Êtes-vous sûr ? ». `packs-corbeille` · S

### A-10 · Compléter la banque en lot

- **A-10.1** En tant qu'hôte, je veux importer une playlist avec les réponses proposées pour toutes les vidéos, afin de ne plus nommer une vidéo à la fois. *Fait quand* : chaque ligne dit sa source et sa confiance ; les sûres sont cochées ; une playlist de 20 vidéos devient un pack jouable en moins de 5 minutes. `packs-import` · M
- **A-10.2** En tant qu'hôte, je veux connaître le coût de l'IA avant un lot, afin de décider. *Fait quand* : estimation affichée avant d'appeler l'IA ; l'IA d'abord, puis les référentiels publics (Q-07, révisée le 2026-12-30). · S

---

## E6 · L'écran de salon

### N-03 · L'écran de salon

- **N-03.1** En tant qu'hôte, je veux transformer mon ordinateur en écran de salon, afin que la télé joue l'extrait. *Fait quand* : « Ouvrir l'écran de salon » ouvre un onglet plein écran au rôle « écran ». · M
- **N-03.2** En tant qu'hôte, je veux jumeler une télé par un code, afin de ne rien taper sur la télé. *Fait quand* : `/ecran` affiche 4 chiffres qui changent toutes les 10 minutes ; l'hôte les tape. `ecran-jumelage` · S
- **N-03.3** En tant que joueur, je veux une manette simple sur mon téléphone, afin de regarder la télé et répondre. *Fait quand* : champ, essais, « Valider », « Le son est sur la télé » ; pas de lecteur ni de cadran. `ecran-m-manette` · M
- **N-03.4** En tant que groupe, je veux voir la manche, la révélation et le podium en grand, afin de vivre la partie ensemble. *Fait quand* : texte principal ≥ 48 px, marges de 64 px, thème sombre. `ecran-manche`, `ecran-revelation`, `ecran-podium` · M
- **N-03.5** En tant que joueur, je veux que la partie se mette en pause si la télé se déconnecte, afin de ne pas jouer sans l'extrait. *Fait quand* : pause pour tous en moins de 3 s ; l'hôte peut reprendre sans écran. `ecran-coupure` · S
- **N-03.6** En tant que joueur, je veux que l'écran ne compte ni comme joueur ni comme votant, afin que le classement reste juste. *Fait quand* : le rôle « écran » est exclu du classement et des votes. · S

### DR-10 · L'animateur

- **DR-10.1** En tant qu'hôte qui connaît la banque, je veux animer au lieu de jouer, afin de ne pas fausser la partie. *Fait quand* : « Je ne joue pas, j'anime » ; l'animateur voit la réponse, peut mettre en pause, révéler, passer, régler le volume de la télé ; il ne marque pas. `ecran-m-animateur` · M
- **DR-10.2** En tant qu'animateur, je veux trancher une réponse refusée, afin de régler un litige sur le moment. *Fait quand* : les refus proches de la réponse remontent à l'animateur ; « Accepter » attribue les points et propose l'alias. · S

---

## E7 · La mémoire

### N-02 · La mémoire des soirées

- **N-02.1** En tant qu'hôte, je veux que chaque soirée soit gardée (salon, parties, résultats), afin de m'en souvenir. *Fait quand* : à la fin de chaque partie, la soirée est enregistrée selon la règle de conservation (Q-09). · M
- **N-02.2** En tant que joueur avec compte, je veux la liste de mes soirées, afin de les retrouver. *Fait quand* : liste par date, avec pack, nombre de parties, ma place. `soirees-liste`, `soirees-m-liste` · S
- **N-02.3** En tant que joueur, je veux la fiche d'une soirée, afin de savoir qui l'a gagnée. *Fait quand* : classement de la soirée, parties, moments, « Revanche avec eux ». `soirees-fiche` · M
- **N-02.4** En tant que joueur avec compte, je veux mes chiffres, afin de savoir en quoi je suis fort. *Fait quand* : parties, victoires, réussite, temps moyen, réussite par genre (barres ou tableau), face-à-face. `soirees-joueur` · M
- **N-02.5** En tant qu'invité sans compte, je veux retrouver la dernière soirée sur mon téléphone, afin de revoir le score. *Fait quand* : les soirées de l'appareil sont gardées sur l'appareil (R-03). `soirees-m-sans-compte` · S
- **N-02.6** En tant qu'invité sans compte, je veux effacer mon nom des soirées des autres, afin de garder la main sur mes traces. *Fait quand* : « Effacer mon nom » le remplace par « Joueur invité » (R-22). `soirees-m-sans-compte` · S

### D-02 · Des extraits qui connaissent leur difficulté

- **D-02.1** En tant qu'hôte, je veux la réussite de chaque extrait, afin de savoir lesquels sont trop faciles ou trop durs. *Fait quand* : « 9 / 10 · 3,1 s » sur la page du pack ; difficulté estimée du pack. `packs-page` · M

### DR-13 · Les réglages suivent le compte

- **DR-13.1** En tant que joueur avec compte, je veux retrouver mon avatar et mes réglages sur un autre appareil, afin de ne pas les refaire. *Fait quand* : nom, avatar, son et thème suivent le compte Iozy. · S

---

## E8 · Différencier

### D-03 · Chacun apporte ses extraits

- **D-03.1** En tant qu'hôte, je veux ouvrir un salon où chacun apporte ses extraits, afin de jouer sans préparation et à armes égales. *Fait quand* : option dans « Modifier » ; compteur d'apports ; titres cachés à tous sauf à leur auteur. `salon-contributif` · M
- **D-03.2** En tant qu'invité, je veux ajouter un extrait depuis mon téléphone avec la réponse proposée, afin de contribuer en une minute. *Fait quand* : coller un lien, réponse proposée par l'aide au nommage, 1 à 5 par personne, quota au nom de l'hôte (R-05). `salon-m-apport` · M
- **D-03.3** En tant que joueur, je veux ne pas marquer sur mes propres extraits, afin que la partie reste juste. *Fait quand* : sur son extrait, le joueur regarde ; la règle est annoncée dans le salon. · S
- **D-03.4** En tant qu'hôte, je veux garder les bons apports dans ma banque, afin que la soirée enrichisse la suivante. *Fait quand* : en fin de partie, choix des apports et du pack de destination ; les autres disparaissent à la fermeture du salon. `fin-apports` · S

### N-04 · Les équipes

- **N-04.1** En tant qu'hôte d'une soirée familiale, je veux faire des équipes, afin que les plus lents jouent avec les plus rapides. *Fait quand* : option « en équipes » dans « Modifier » ; le classement montre les équipes. `soirees-fiche` (partie 3) · M

### N-05 · Le défi

- **N-05.1** En tant que joueur, je veux défier le groupe sur les mêmes extraits, chacun à son tour, afin de jouer hors des soirées. *Fait quand* : le lien de défi rejoue les extraits d'une partie ; les scores s'ajoutent à sa fiche. `fin-m-partage` · M

### Les autres

N-06 (fichiers servis par IozyTest), D-01 (pack « Ma collection »), X-01 à X-04 : à découper le jour où la phase 8 les choisit. Leurs fiches sont dans [07](07-nouvelles-fonctions.md).
