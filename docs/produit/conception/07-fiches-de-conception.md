# 07 - Fiches de conception

Une fiche par groupe d'écrans, prête à être découpée en lots. Elle complète les fiches de l'audit ([06](../06-ameliorations.md), [07](../07-nouvelles-fonctions.md)), qui disent **quoi** et **pourquoi** ; celle-ci dit **à quoi ça ressemble et comment ça se comporte**. Les écrans cités sont dans la [galerie](../maquettes/index.html) ; l'identifiant sert d'ancre dans sa page.

Format de chaque fiche : écrans, propositions couvertes, avant et après, règles d'interface, cas limites, critères d'acceptation, hors périmètre, questions, effort, dépendances, confiance.

---

## UX-01 - Lancer et rejoindre

- **Écrans** : [`lancement-accueil`](../maquettes/lancement.html#lancement-accueil), `lancement-accueil-clair`, `lancement-m-accueil`, `lancement-m-invitation`, `lancement-m-prenom`, `lancement-m-code-faux`, `lancement-m-en-cours`, `lancement-m-reprise`, `lancement-banque-vide`, `lancement-injoignable`.
- **Propositions** : DR-14 (formats), A-06 (promesses), A-07 (invitation), A-13 (reprise), N-01 et N-02 (packs et soirée sur l'accueil).
- **Avant** : « On joue ? » avec « Partie rapide » et un champ de code ; la porte `/username` à la première visite ; l'invité arrive sur l'accueil avec le code prérempli ([05](../05-parcours-et-experience.md), P1 et P2).
- **Après** : deux portes. Créer, avec le format choisi sur le bouton (Express, Soirée, Marathon) ; rejoindre, par code ou QR. Dessous, les packs récents ; un bandeau de reprise s'il y a une partie interrompue. L'invité arrive sur une page qui dit qui l'invite, à quoi, avec qui, et lui demande son nom au même endroit.
- **Règles d'interface** :
  - Le format choisi est retenu sur l'appareil ; par défaut « Soirée ».
  - Le nom se demande au premier geste qui en a besoin, dans une feuille ; jamais avant.
  - L'invitation affiche au plus trois avatars puis « et 2 autres ».
  - Le code se tape sans souci de casse ; l'erreur s'affiche sous le champ, qui garde la saisie, et propose de demander le QR à l'hôte. L'alphabet des codes exclut 0, O, 1 et I (à décider côté serveur).
  - Sans compte, la rangée « Dernière soirée » montre la dernière soirée de l'appareil (R-03), ou disparaît.
- **Cas limites** :
  - Salon plein, salon fermé, code inconnu : même écran d'erreur, message différent.
  - Partie commencée : « Entrer dans la partie » (0 point pour les manches manquées) ou « Regarder sans jouer » ; si une manche est en cours, l'entrée se fait à la suivante.
  - Banque vide (propriétaire) : écran de première utilisation, trois manières de remplir (une playlist, un extrait à la fois, un salon contributif) ; un visiteur sans droit d'édition ne voit que « Rejoindre ». *Ce que fait aujourd'hui « Partie rapide » sur une banque vide n'a pas été essayé.*
  - Serveur injoignable : bandeau, nouvelle tentative toutes les 5 s, « Partie rapide » grisée avec sa raison.
- **Critères d'acceptation** : une partie démarre en deux gestes depuis l'accueil (format, puis « Partie rapide ») ; un invité entre dans un salon en moins de 30 s depuis le lien, nom compris ; aucune page ne s'intercale avant l'accueil ; recharger une page de partie ramène dans la partie.
- **Hors périmètre** : la carte « Première soirée ? » (concept C), seulement si des essais montrent que les modes ne sont pas trouvés.
- **Questions** : Q-13 (navigation).
- **Effort** : M. **Dépendances** : aucune pour les portes et l'invitation ; N-01 pour les packs, N-02 pour la soirée. **Confiance** : haute.

## UX-02 - Le salon d'accueil

- **Écrans** : [`salon-hote`](../maquettes/salon.html#salon-hote), `salon-seul`, `salon-reglages`, `salon-contributif`, `salon-m-invite`, `salon-m-son`, `salon-m-son-aide`, `salon-m-apport`, `salon-m-retire`, `salon-m-nouvel-hote`.
- **Propositions** : A-07, A-14, A-06, DR-14, D-03, DR-10.
- **Avant** : deux colonnes, joueurs et configuration ; thèmes, nombre de questions et durée en curseurs ; un lien à copier.
- **Après** : trois colonnes dans l'ordre du temps. **Inviter** : code en grand, QR, « Copier le lien », « Ouvrir l'écran de salon ». **Joueurs** : avatars, pastille de son, « hôte ». **La partie** : pack, format, durée estimée, trois lignes de règles, « Lancer la partie ». « Modifier » ouvre le détail.
- **Règles d'interface** :
  - « Lancer » est toujours actif dès qu'il y a un joueur ; si quelqu'un n'a pas testé son son, une ligne le dit sous le bouton, sans bloquer.
  - Le test du son joue 3 s de musique et attend un geste (« Oui, j'entends ») : ce geste débloque la lecture automatique du navigateur.
  - Les règles affichées sont celles qui s'appliqueront (A-06) : générées depuis la configuration, pas écrites à la main.
  - Retirer un joueur : menu du joueur, confirmation ; le joueur retiré voit un message neutre et ne peut pas revenir avec le même jeton.
  - Option « Chacun apporte ses extraits » : chaque invité ajoute 1 à 5 extraits ; titres cachés même pour l'hôte ; un joueur ne marque pas sur ses propres extraits.
- **Cas limites** : l'hôte seul (le salon dit comment inviter, « Lancer » reste possible) ; l'hôte part (le premier joueur connecté devient hôte, comportement actuel, et le voit écrit) ; pas de son (`salon-m-son-aide` : volume, mode silencieux, autre navigateur) ; un invité arrive pendant le réglage (il voit le résumé, pas le détail).
- **Critères d'acceptation** : un téléphone qui scanne le QR arrive sur la page d'invitation ; l'hôte sait avant de lancer qui entend ; aucun réglage n'est obligatoire ; un joueur retiré ne peut pas revenir avec le même jeton.
- **Hors périmètre** : équipes (N-04), à ajouter comme option dans « Modifier ».
- **Questions** : Q-14 (salon contributif), Q-07 (coût de l'aide au nommage pour les invités).
- **Effort** : M ; plus M pour l'option contributive. **Dépendances** : F-02 pour l'option contributive et un changement d'hôte fiable (R-06). **Confiance** : haute ; moyenne pour l'option contributive.

## UX-03 - La manche

- **Écrans** : [`manche-devinette`](../maquettes/manche.html#manche-devinette), `manche-revelation`, `manche-m-suggestions`, `manche-m-rate`, `manche-m-trouve`, `manche-m-indice`, `manche-m-epuise`, `manche-m-retard`, `manche-m-coupure`, `manche-m-illisible`. Jouable : [prototype](../maquettes/prototype.html).
- **Propositions** : A-01, A-02, A-03, A-05, A-11, F-02.
- **Avant** : une réponse modifiable jusqu'au bout, sans verdict ; +1 point à la révélation ; suggestions dès 2 caractères, prises dans la banque ; révélation aussi longue que le chrono ; « Suivant » à l'unanimité.
- **Après** : trois essais jugés tout de suite ; points selon la vitesse (100 à 40, +20 au premier) ; le fil dit qui a trouvé, jamais quoi ; l'indice se débloque à mi-chrono et plafonne les points à 60 ; révélation de 8 s ; « Suivant » à la majorité des joueurs.
- **Règles d'interface** :
  - Le champ a le focus dès le départ. Entrée envoie un essai ; ↑ ↓ parcourent les suggestions ; Échap les ferme.
  - Suggestions à partir de 3 caractères (espaces de début et de fin non comptés), cinq au plus, prises dans un dictionnaire plus large que la banque (A-03).
  - Essai faux : le champ vire au rouge 160 ms, un point s'éteint, le texte dit « Pas “X” · Encore 2 essais » ; le champ se vide.
  - Trouvé : vert, « Trouvé ! en 9,4 s · 3e à trouver · +72 », puis le champ suivant (« L'artiste aussi ? ») s'il y en a un, un seul à la fois (R-07).
  - « Passer » vote pour la suite ; il n'apparaît qu'une fois la réponse trouvée ou les essais épuisés (R-09).
  - Le chrono part du début réel de la lecture sur l'appareil (R-08).
- **Cas limites** : retardataire (entre à la manche suivante, `manche-m-retard`) ; coupure (place gardée 20 s) ; extrait illisible (passé, signalé à l'éditeur) ; personne ne trouve (révélation normale, le moment « Personne n'a trouvé » en fin) ; deux joueurs à la même milliseconde (le serveur tranche à l'ordre d'arrivée).
- **Critères d'acceptation** : ceux de A-01 dans [06](../06-ameliorations.md) ; une partie Express dure moins de 1 min 40 s en simulation (le prototype mesure 1 min 24 s à 1 min 33 s) ; aucune réponse n'atteint un autre client avant la révélation.
- **Hors périmètre** : variantes de manche (X-02), réponse à voix haute (X-01).
- **Questions** : Q-03 (barème).
- **Effort** : M. **Dépendances** : F-02 ; F-05 accompagne. **Confiance** : haute sur le principe, moyenne sur les nombres.

## UX-04 - La fin de partie

- **Écrans** : [`fin-podium`](../maquettes/fin.html#fin-podium), `fin-recap`, `fin-m-podium`, `fin-m-extrait`, `fin-m-partage`, `fin-apports`.
- **Propositions** : A-04, N-07, A-02 (contestation), D-03 (apports), N-05 (lien de défi).
- **Avant** : le podium et les scores.
- **Après** : le podium ; « Rejouer », « Changer de pack », « Partager » ; le classement de la soirée (N-07) ; les moments ; dessous, le récapitulatif de chaque extrait avec « Réécouter » au même départ.
- **Règles d'interface** :
  - Sur téléphone, la place du joueur passe avant le podium (« Tu finis 2e »).
  - Trois moments au plus, choisis dans l'ordre : éclair (le plus rapide), personne n'a trouvé, remontée, puis un moment personnel sur téléphone.
  - « Rejouer » tire de nouveaux extraits du même pack, mêmes joueurs ; la soirée continue.
  - Contester : depuis un extrait raté, « J'avais mis “Furuba” » ; la contestation va à l'hôte (pendant la soirée) et dans « À vérifier » (après).
  - Seul l'hôte choisit la suite ; les invités voient « Romain choisit la suite… ».
- **Cas limites** : égalité (rang de compétition, comportement actuel de `lib/game/podium`) ; un seul joueur (pas de podium, seulement le récap) ; partie abandonnée (le récap montre les extraits joués) ; joueur parti avant la fin (gardé dans le classement, grisé).
- **Critères d'acceptation** : « C'était quoi, le 3e ? » trouve sa réponse en un geste ; « Réécouter » relit l'extrait au même départ ; une contestation acceptée ajoute un alias à l'extrait.
- **Hors périmètre** : la course rejouée animée (concept C), plus tard sur l'écran de salon.
- **Questions** : Q-09 (ce qui est gardé).
- **Effort** : M. **Dépendances** : A-01 (temps de chaque réponse, R-14). **Confiance** : haute.

## UX-05 - L'écran de salon et la manette

- **Écrans** : [`ecran-jumelage`](../maquettes/ecran-salon.html#ecran-jumelage), `ecran-attente`, `ecran-manche`, `ecran-revelation`, `ecran-podium`, `ecran-coupure`, `ecran-m-manette`, `ecran-m-manette-trouve`, `ecran-m-animateur`.
- **Propositions** : N-03, DR-10, N-07.
- **Avant** : chaque appareil joue l'extrait ; aucun rôle d'écran.
- **Après** : un appareil prend le rôle « écran » (l'onglet de l'hôte en plein écran, ou une télé jumelée par un code à 4 chiffres). Il joue le son et affiche la manche ; les téléphones deviennent des manettes. L'hôte peut choisir d'animer au lieu de jouer.
- **Règles d'interface** :
  - Le rôle « écran » ne compte ni comme joueur ni comme votant (R-25).
  - Le code de jumelage change toutes les 10 minutes ; rien n'est stocké sur la télé.
  - Manette : pas de lecteur, pas de cadran ; « Le son est sur la télé » ; le champ et « Valider » dans la moitié basse.
  - Animateur : la réponse (lui seul), « Pause », « Révéler », « Extrait suivant », volume de la télé, réponses refusées à trancher ; il ne marque pas.
  - Télé : thème sombre, texte principal ≥ 48 px, marges de 64 px ([06](06-contextes-d-usage.md), section 3).
- **Cas limites** : écran perdu (pause pour tous, `ecran-coupure` ; l'hôte peut reprendre sans écran) ; deux écrans (le second remplace le premier) ; l'hôte anime puis veut jouer (possible entre deux parties seulement).
- **Critères d'acceptation** : une télé rejoint le salon sans clavier ; tous les joueurs ont le même départ de chrono ; perdre l'écran met la partie en pause en moins de 3 s.
- **Hors périmètre** : diffusion native Cast ou AirPlay (concept C, écarté).
- **Questions** : Q-02 (présentiel ou à distance).
- **Effort** : L. **Dépendances** : F-05 ; A-01 conseillé. **Confiance** : moyenne (la lisibilité et le jumelage n'ont pas été essayés).

## UX-06 - Les packs et la banque

- **Écrans** : [`packs-bibliotheque`](../maquettes/packs.html#packs-bibliotheque), `packs-page`, `packs-extrait`, `packs-import`, `packs-a-verifier`, `packs-conflit`, `packs-corbeille`, `packs-m-pack`, `packs-m-lecture-seule`.
- **Propositions** : N-01, A-08, A-09, A-10, A-12, A-02, F-02.
- **Avant** : l'éditeur, une liste paginée de toute la banque avec ses vignettes, visible de tous ; l'import de playlist avec le titre brut comme réponse ; l'enregistrement automatique réécrit tout `questions.json`.
- **Après** : une bibliothèque de packs (mosaïques), la banque, « À vérifier » et la corbeille dans la colonne de gauche ; une page par pack ; un panneau par extrait (plage, réponse, alias, champs, packs) ; un import en lot avec les réponses proposées et leur niveau de confiance.
- **Règles d'interface** :
  - Un extrait vit dans la banque et peut être dans plusieurs packs ; supprimer un pack ne supprime aucun extrait.
  - Enregistrement automatique par extrait (« Enregistré il y a 2 s »), jamais de toute la banque ; conflit = fenêtre champ par champ.
  - Supprimer = corbeille et « Annuler » ; vidage après 30 jours.
  - Invité : couverture en emojis, nombre et durée, ni titres ni vignettes (R-17) ; « Seul Romain modifie ce pack ».
  - Import : chaque ligne dit sa source (AniList, Wikidata, Deezer, IA) et sa confiance ; les sûres sont cochées, les douteuses demandent un choix.
- **Cas limites** : vidéo retirée ou intégration refusée (`packs-a-verifier`, avec « Remplacer le lien ») ; même vidéo deux fois (avertissement, permis pour deux plages différentes, DR-07) ; pack vide (première utilisation) ; deux éditeurs sur le même extrait (409, fenêtre de conflit).
- **Critères d'acceptation** : ceux de N-01 ; une playlist de 20 vidéos devient un pack jouable en moins de 5 minutes ; aucune action ne peut écraser le travail d'un autre onglet.
- **Hors périmètre** : packs intelligents (concept C) ; partage entre installations (X-04).
- **Questions** : Q-04 (qui édite), Q-05 (le mot « pack »), Q-07 (coût de l'IA).
- **Effort** : L. **Dépendances** : F-04, F-02. **Confiance** : haute sur le besoin, moyenne sur l'import en lot (taux de réussite des référentiels non mesuré).

## UX-07 - Les soirées

- **Écrans** : [`soirees-liste`](../maquettes/soirees.html#soirees-liste), `soirees-fiche`, `soirees-joueur`, `soirees-vide`, `soirees-m-liste`, `soirees-m-sans-compte`.
- **Propositions** : N-02, N-07, D-02.
- **Avant** : rien n'est gardé.
- **Après** : une soirée = un salon et ses parties ; une fiche par soirée (classement, parties, moments, « Revanche avec eux ») ; les chiffres d'un joueur avec compte (réussite par genre, temps moyen, face-à-face).
- **Règles d'interface** :
  - Les chiffres se lisent en barres ou en tableau (bascule) ; une seule couleur pour une seule série.
  - Sans compte : les soirées de l'appareil seulement, et « Effacer mon nom » (remplacé par « Joueur invité » dans les soirées des autres).
  - La revanche invite les comptes ; pour les autres, le lien du salon suffit (R-21).
- **Cas limites** : soirée d'une seule partie (une fiche quand même) ; joueur sans compte qui en crée un ensuite (ses soirées de l'appareil se rattachent à son compte s'il l'accepte) ; soirée en équipes (le classement montre les équipes).
- **Critères d'acceptation** : « Qui a gagné Noël ? » trouve sa réponse en deux gestes ; un invité peut effacer son nom ; aucune réponse fausse tapée n'est gardée en clair (Q-09).
- **Hors périmètre** : trophées et niveaux (concept C, écarté).
- **Questions** : Q-09 (conservation).
- **Effort** : L. **Dépendances** : F-04, A-04. **Confiance** : moyenne (suppose un groupe d'habitués).
