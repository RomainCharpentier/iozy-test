# Bibliothèque et Amis : le nouveau menu

Statut : **validé par Romain le 2026-12-31**. Maquettes : [menu.html](../../produit/maquettes/menu.html).

## Pourquoi

Le menu du haut paraît vide pour un joueur sans rôle : « Jouer » et « Profil », alors que l'avatar mène déjà au Profil. On lui donne deux vraies destinations : voir les sons du jeu et en proposer, retrouver ses amis.

## Le menu

- Tout le monde : **Jouer · Bibliothèque · Amis**. Puis Skins et Utilisateurs pour un admin. L'éditeur est rangé dans la Bibliothèque : « Gérer », « Propositions », « Importer » et un crayon par son.
- « Profil » sort du menu, en bureau comme sur téléphone. On y va par l'avatar (« Connexion » sans compte).
- En bureau, l'avatar est suivi du pseudo et du niveau avec sa barre. Sur téléphone, l'avatar seul.
- Pastilles : demandes d'amis reçues sur « Amis », propositions à traiter sur « Bibliothèque ».

## Bibliothèque (`/bibliotheque`)

- Une carte par œuvre (image de la vidéo, titre, « 21 sons » ou « Film · 2012 »). Pour une chanson : le titre et l'artiste, une carte chacune.
- Recherche (titre, artiste, sans accents ni casse) et filtre par univers.
- Toucher une carte ouvre l'œuvre : ses sons, chacun à écouter. Un seul lecteur à la fois, il s'arrête en quittant la page.
- Ouverte à tous, même sans compte. Les liens morts n'y sont pas.
- **Conséquence assumée** : la liste des réponses avec leurs vidéos devient publique. On peut réviser, ou chercher pendant une partie. En partie, rien ne change : la réponse n'est toujours pas envoyée avant la révélation.

## Proposer un son (`/bibliotheque/proposer`)

- Compte obligatoire ; sans compte, le bouton mène à la connexion.
- Trois champs : lien YouTube, titre à deviner, thème ; l'artiste en plus pour une chanson. La vidéo s'affiche dès que le lien est bon.
- Une vidéo déjà dans la banque, ou déjà proposée, est signalée et ne part pas.
- 10 propositions en attente au plus par compte.
- « Mes propositions » : En attente, Ajouté, Refusé. On peut retirer une proposition en attente. Une proposition traitée disparaît au bout de 30 jours.

## Côté éditeur

- Page « Propositions », ouverte depuis la Bibliothèque par un éditeur : vidéo à écouter, titre, thème, qui l'a proposée.
- **Ajouter** : entre dans la banque telle quelle. **Modifier** : ouvre le formulaire actuel déjà rempli (plage, indice, autres réponses), et enregistrer vaut « Ajouter ». **Refuser** : sans motif.
- Un son accepté suit le même chemin et les mêmes contrôles qu'un extrait créé par un éditeur.
- Deux éditeurs en même temps : le second apprend qu'elle est déjà traitée ; rien n'est ajouté deux fois.

## Amis (`/amis`)

- À gauche : demandes reçues (accepter, refuser), puis les amis, ceux qui jouent d'abord. « Rejoindre » ou « Inviter », et retirer un ami. En haut, ajouter par pseudo.
- À droite : « Nos soirées », les dernières, et la liste complète derrière.
- Ce qui bouge, pour éviter la redite : la fenêtre « Amis » de l'accueil disparaît (son bouton ouvre la page) et « Dernières soirées » quitte le Profil. Les personnages des amis restent sur la scène de l'accueil.
- Sans compte : « Connexion », et les soirées de l'appareil.
- Les invitations s'annoncent sur tout le site, plus seulement sur l'accueil, sauf pendant une partie.
- Nouveau côté serveur : refuser une demande.

## Hors sujet

Quiz du jour, classement, jouer depuis la Bibliothèque, votes sur les propositions, récompense pour un son accepté, fichiers audio (YouTube seulement).

## Approches envisagées

1. **Une file d'attente à part (retenue)** : les propositions vivent dans leur propre fichier (`proposals.json`, ou Redis en ligne) et n'entrent dans la banque qu'une fois acceptées. Aucun risque qu'un son non validé soit tiré.
2. Des extraits « en attente » dans la banque : moins de code, mais chaque lecture de la banque devrait penser à les exclure. Un oubli les ferait tomber en partie.
3. Ouvrir l'éditeur à tous avec des droits réduits : écrans trop chargés pour un joueur.

## Choix techniques

- `GET /api/library` : liste publique sans indice ni autres réponses, calculée une fois par version de la banque (comme le résumé actuel). La recherche se fait dans la page.
- Propositions : `POST`, `GET` et `DELETE` pour son auteur ; liste, ajout et refus derrière la garde de l'éditeur. Mêmes validations que la banque.
- La lecture des amis passe de l'accueil au cadre de l'app : 10 s sur l'accueil et sur Amis, 30 s ailleurs, jamais en partie ni onglet caché.
- Aucune dépendance ajoutée.

## Vérifier

- Tests serveur : droits, doublon, plafond de 10, double acceptation, banque inchangée après un refus, réponses toujours absentes d'une manche.
- Tests front : menu selon le rôle, recherche, formulaire, page Amis avec et sans compte.
- À l'œil : 1 280 × 900, 1 960 × 1 372, téléphone, thème clair, sans compte, nouveau joueur, admin (cinq entrées dans le menu).
- `src/CLAUDE.md`, `server/CLAUDE.md` et `CLAUDE.md` mis à jour (« éditeur réservé », menu, amis).

## Ordre

1. Menu et page Amis. 2. Bibliothèque. 3. Propositions et validation. Chaque étape est livrable seule.
