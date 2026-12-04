# 02 - Architecture de l'information

Comment l'app s'organise une fois les propositions de l'audit construites : les espaces, les écrans, les adresses, qui voit quoi, et comment on passe d'un écran à l'autre. Les écrans cités sont dans la [galerie](../maquettes/index.html) (identifiant = ancre dans sa page).

---

## 1. Principes

1. **Trois espaces, trois verbes.** *Jouer* (lancer, rejoindre, jouer, finir), *Packs* (préparer le contenu), *Soirées* (se souvenir). Tout écran appartient à un seul espace.
2. **Une partie a une adresse.** Le salon, la manche et la fin vivent sous la même adresse, `/salon/K7QF2M`. Recharger la page, rouvrir un téléphone endormi ou partager le lien ramène au bon endroit (A-13).
3. **Les droits changent le contenu, pas la carte.** Tout le monde voit les trois espaces. Un invité voit les packs sans leurs extraits, et ses soirées sans compte. Une action interdite est grisée avec sa raison, jamais cachée sans un mot ([05](05-design-system.md), grammaire des états).
4. **Aucun écran de passage obligatoire.** Le nom se demande au premier geste qui en a besoin, dans une feuille ; il n'y a plus de porte d'entrée.
5. **Le rôle se choisit dans le salon**, pas dans la navigation : joueur, écran, animateur.

## 2. La navigation

| Taille | Forme | Contenu |
|---|---|---|
| Téléphone (< 768 px) | Barre d'onglets en bas | Jouer · Packs · Soirées ; l'avatar en haut ouvre le menu du compte |
| Tablette et bureau | Capsule en haut (celle de la charte) | Jouer · Packs · Soirées, avatar à droite |
| Télé (rôle écran) | Aucune | Pilotée par les téléphones |
| Pendant une partie | Masquée | Le salon et la manche occupent l'écran ; « Quitter » est dans le menu de la partie |

**Menu du compte** (avatar) : nom et avatar, son, thème clair ou sombre, se connecter à Iozy, version servie (F-01). Il remplace la page `/settings`.

```mermaid
flowchart LR
  subgraph Jouer
    A["Accueil /"] --> R["Rejoindre /rejoindre/:code"]
    A --> S["Salon /salon/:code"]
    R --> S
    S --> M["Manche (même adresse)"]
    M --> F["Fin (même adresse)"]
    F -->|Rejouer| S
    F -->|Changer de pack| P
    E["Jumelage /ecran"] --> S
  end
  subgraph Packs
    P["Bibliothèque /packs"] --> PK["Pack /packs/:id"]
    PK --> X["Extrait (panneau)"]
    P --> I["Importer /packs/importer"]
    P --> V["À vérifier /packs/a-verifier"]
    P --> C["Corbeille /packs/corbeille"]
  end
  subgraph Soirées
    L["Liste /soirees"] --> SF["Soirée /soirees/:id"]
    SF --> J["Joueur /soirees/joueurs/:id"]
  end
  A -->|Packs récents| PK
  A -->|Dernière soirée| SF
  PK -->|Jouer ce pack| S
  F -->|Voir la soirée| SF
  SF -->|Revanche| S
```

## 3. Inventaire des écrans

### Aujourd'hui (vérifié : `src/App.tsx:74-83`)

| Adresse | Page | Devient |
|---|---|---|
| `/` | `HomePage` | Accueil revu (E1). L'invitation `/?room=CODE` redirige aujourd'hui vers `/room/join?room=CODE` (vérifié : `HomePage.tsx:14-23`) ; elle reste acceptée |
| `/username` | `UsernamePage` | **Supprimée** : le nom se demande au premier geste (E3) |
| `/categories` | `CategorySelectorPage` | **Supprimée** : déjà plus liée depuis « On joue ? » ; les thèmes se choisissent dans le salon puis dans les packs |
| `/room/create` | `RoomCreatorPage` | **Fusionnée** dans le salon `/salon/:code` |
| `/room/join` | `RoomJoinerPage` | **Remplacée** par `/rejoindre/:code` (E2) ; l'ancienne adresse redirige |
| `/game` | `GamePage` | **Fusionnée** dans `/salon/:code` (phases manche et fin) |
| `/editor` | `EditorPage` | **Remplacée** par l'espace Packs ; redirige vers `/packs` |
| `/editor/import-video` | `VideoImportPage` | **Remplacée** par `/packs/importer` |
| `/settings` | `SettingsPage` | **Devient** le menu du compte (`/reglages` sur téléphone) |
| *(mode solo)* | dans `GamePage` | **Supprimé** (F-06, Q-08) |

### Cible

| N° | Écran | Adresse | Espace | Maquettes | Qui |
|---|---|---|---|---|---|
| E1 | Accueil | `/` | Jouer | `lancement-accueil`, `lancement-accueil-clair`, `lancement-m-accueil`, `lancement-banque-vide`, `lancement-injoignable` | tous |
| E2 | Invitation | `/rejoindre/:code` | Jouer | `lancement-m-invitation`, `lancement-m-code-faux`, `lancement-m-en-cours` | invité |
| E3 | Nom (feuille) | — | Jouer | `lancement-m-prenom` | première visite |
| E4 | Salon | `/salon/:code` | Jouer | `salon-hote`, `salon-seul`, `salon-reglages`, `salon-contributif`, `salon-m-invite`, `salon-m-son`, `salon-m-son-aide`, `salon-m-apport`, `salon-m-retire`, `salon-m-nouvel-hote` | tous |
| E5 | Manche | `/salon/:code` | Jouer | `manche-devinette`, `manche-revelation`, `manche-m-*` (8 états) | joueurs |
| E6 | Fin | `/salon/:code` | Jouer | `fin-podium`, `fin-recap`, `fin-m-podium`, `fin-m-extrait`, `fin-m-partage`, `fin-apports` | joueurs |
| E7 | Reprise (feuille) | `/salon/:code` | Jouer | `lancement-m-reprise` | joueur revenu |
| E8 | Écran de salon | `/ecran` puis `/salon/:code?role=ecran` | Jouer | `ecran-jumelage`, `ecran-attente`, `ecran-manche`, `ecran-revelation`, `ecran-podium`, `ecran-coupure` | télé |
| E9 | Manette | `/salon/:code` | Jouer | `ecran-m-manette`, `ecran-m-manette-trouve` | joueurs, quand un écran est là |
| E10 | Animateur | `/salon/:code` | Jouer | `ecran-m-animateur` | hôte qui ne joue pas |
| E11 | Bibliothèque | `/packs` | Packs | `packs-bibliotheque` | tous (invité : sans extraits) |
| E12 | Pack | `/packs/:id` | Packs | `packs-page`, `packs-m-pack`, `packs-m-lecture-seule` | tous (invité : couverture et nombre seulement) |
| E13 | Extrait (panneau) | `/packs/:id/extraits/:eid` | Packs | `packs-extrait`, `packs-conflit` | éditeurs |
| E14 | Importer | `/packs/importer` | Packs | `packs-import` | éditeurs |
| E15 | À vérifier | `/packs/a-verifier` | Packs | `packs-a-verifier` | éditeurs |
| E16 | Corbeille | `/packs/corbeille` | Packs | `packs-corbeille` | éditeurs |
| E17 | Soirées | `/soirees` | Soirées | `soirees-liste`, `soirees-vide`, `soirees-m-liste`, `soirees-m-sans-compte` | tous (sans compte : celles de l'appareil) |
| E18 | Soirée | `/soirees/:id` | Soirées | `soirees-fiche` | participants |
| E19 | Joueur | `/soirees/joueurs/:id` | Soirées | `soirees-joueur` | comptes |
| E20 | Menu du compte | `/reglages` (téléphone) | — | non redessiné : reprend `SettingsPage` | tous |

Bilan : **9 adresses aujourd'hui, 14 demain**. Le parcours d'une partie, lui, passe de trois adresses (accueil, salon, jeu) à deux (accueil ou invitation, puis salon), plus le jumelage de l'écran quand on s'en sert. Les ajouts sont tous dans Packs et Soirées, qui n'existent pas encore.

## 4. Fusions et suppressions, et pourquoi

| Changement | Raison | Risque |
|---|---|---|
| `/username` supprimée | Une étape avant tout le reste, au moment où l'on n'a rien vu du jeu ([05](../05-parcours-et-experience.md), P1) | Un joueur sans nom : impossible, la feuille le demande au premier geste (créer, rejoindre) |
| `/room/create`, `/room/join`, `/game` fusionnées en `/salon/:code` | Une partie = une adresse ; la reprise après rechargement devient gratuite (A-13) | Les anciens liens : redirections conservées un an |
| `/categories` supprimée | Déjà orpheline ; les thèmes vivent dans le salon et les packs | Aucun |
| Éditeur → Packs | Préparer une soirée se pense en packs (N-01) ; l'éditeur ne doit plus être dans la navigation de tous (A-12) | Habitude de l'hôte : redirection de `/editor` |
| Réglages → menu du compte | Trois réglages ne méritent pas un onglet | Aucun |
| Solo supprimé | Inaccessible depuis l'interface ; sert un besoin couvert par un salon à un joueur (F-06) | Aucun |

## 5. Les rôles et ce qu'ils voient

| | Accueil | Salon | Manche | Fin | Packs | Soirées |
|---|---|---|---|---|---|---|
| **Invité sans compte** | partie rapide, rejoindre | joue, teste son son, apporte (si D-03) | joue | podium, récap, conteste, partage | couvertures et nombres, sans extraits | celles de l'appareil ; « Effacer mon nom » |
| **Joueur avec compte Iozy** | + dernière soirée | idem | idem | idem | idem | toutes ses soirées, ses chiffres |
| **Éditeur** (Q-04) | + packs récents | + règle la partie | idem | + accepte les contestations, garde les apports | tout : créer, importer, corriger, supprimer | idem |
| **Hôte** | — | lance, retire un joueur, ouvre l'écran, choisit d'animer | joue, ou anime | rejouer, changer de pack | selon ses droits d'éditeur | idem |
| **Écran** (N-03) | — | code, QR, joueurs | extrait, cadran, « a trouvé » | podium, soirée | — | — |
| **Animateur** (DR-10) | — | comme l'hôte | voit la réponse, passe, met en pause ; ne marque pas | comme l'hôte | — | — |

Règle de vote (R-25) : « Suivant » à la majorité **des joueurs** ; l'écran et l'animateur ne votent pas, l'animateur peut passer seul.

## 6. Les parcours

### L'hôte (scénario S1)

```mermaid
flowchart TD
  A["Accueil : format sur Partie rapide"] -->|1 clic| S["Salon : code, QR, joueurs, pastilles de son"]
  S -->|Modifier, facultatif| R["Fenêtre Sur mesure"]
  R --> S
  S -->|Lancer| M["Manche"]
  M --> V["Révélation 8 s"]
  V -->|extrait suivant| M
  V -->|dernier| F["Fin : podium, moments, récap"]
  F -->|Rejouer| S
  F -->|Changer de pack| P["Packs"]
```

### L'invité (scénario S2)

```mermaid
flowchart TD
  L["Lien ou QR"] --> I{"Salon ?"}
  I -->|inconnu| K["Code inconnu : réessayer"]
  I -->|en attente| N{"Nom connu ?"}
  I -->|partie commencée| C["La partie a commencé : entrer ou regarder"]
  N -->|non| P["Feuille : ton nom"]
  N -->|oui| S["Salon invité"]
  P --> S
  C --> M
  S --> T["Tu entends ? (A-14)"]
  T --> M["Manche"]
  M --> F["Fin : podium, partager"]
```

### La télé (scénario S3)

```mermaid
flowchart LR
  H["Hôte : Ouvrir l'écran de salon"] --> Q{"Quel appareil ?"}
  Q -->|cet ordinateur| O["Onglet plein écran (concept A)"]
  Q -->|une télé| J["/ecran affiche 4821"]
  J -->|l'hôte tape 4821| O
  O --> W["Attente : code et QR"]
  W --> X["Manche sur la télé, manettes sur les téléphones"]
  X -->|écran perdu| Z["Pause pour tous"]
  Z -->|retour| X
```

### Préparer un pack (scénario S4)

```mermaid
flowchart LR
  B["Bibliothèque"] --> I["Importer une playlist"]
  I --> N["Nommer en lot : référentiels, puis vérifier"]
  N --> V["À vérifier : liens morts, sans fin, contestés"]
  V --> E["Corriger un extrait : plage, réponse, alias"]
  E --> P["Page du pack"]
  P -->|Jouer ce pack| S["Salon"]
```

## 7. Les états d'une partie

Ce que la machine à états du serveur (F-05) doit savoir représenter. Les états nouveaux par rapport au code actuel sont marqués.

```mermaid
stateDiagram-v2
  [*] --> Salon
  Salon --> Transition: Lancer
  Transition --> Devinette: 3 s
  Devinette --> Revelation: chrono fini, ou tous ont trouvé ou épuisé leurs essais
  Revelation --> Transition: 8 s ou vote Suivant
  Revelation --> Fin: dernier extrait
  Devinette --> Pause: écran de salon perdu (nouveau)
  Pause --> Devinette: écran revenu ou l'hôte reprend sans écran
  Fin --> Salon: Rejouer
  Fin --> [*]
```

Événements que les maquettes supposent et qui n'existent pas encore (à décrire dans le contrat de F-05) : un essai jugé (`game:guess` et `game:guess-result`), « untel a trouvé » (`game:player-found`), l'indice débloqué, la pause, le rôle d'un appareil (joueur, écran, animateur), le retrait d'un joueur, la contestation d'une réponse.

## 8. Les adresses en détail

- **`/salon/:code`** porte la partie entière. Le client lit l'état courant du salon au chargement (le serveur l'envoie déjà à la reconnexion, `room:joined`) et affiche la bonne phase. Le jeton de session reste en mémoire de l'onglet.
- **`/rejoindre/:code`** est l'adresse du QR et du lien d'invitation. Elle affiche qui invite et combien ils sont avant de demander quoi que ce soit (`lancement-m-invitation`).
- **`/ecran`** ne demande rien : elle affiche un code à 4 chiffres et attend qu'un hôte le tape. Rien n'est stocké sur la télé.
- **Packs et Soirées** ont des adresses partageables entre éditeurs (un lien vers un extrait à corriger).

*Déduit, non vérifié* : que le serveur puisse renvoyer l'état complet d'une partie en cours à un client qui arrive par `/salon/:code` sans jeton. Aujourd'hui, l'entrée en cours de partie passe par `room:join` (`server/handlers/roomHandlers.js:183`), qui le fait pour un nouveau joueur ; il faudra le même chemin pour un rechargement.
