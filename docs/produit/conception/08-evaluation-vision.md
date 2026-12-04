# 08 - Évaluation de la vision

L'audit proposait une vision ([01](../01-synthese.md), détaillée dans [10](../10-vision-cible.md)) :

> **IozyTest : la soirée blindtest clé en main, avec tes propres extraits — tendue pendant, mémorable après.**

Cinq piliers la portent : lancer, jouer juste et tendu, ensemble, nourrir la banque, se souvenir. Une vision écrite avant les écrans peut promettre ce qu'aucun écran ne tient. Cette évaluation la confronte aux 63 écrans dessinés et au prototype.

**Verdict : elle tient, avec trois amendements.** Les cinq piliers ont trouvé leurs écrans ; deux tensions que la vision ne voyait pas sont apparues (l'hôte qui connaît les réponses, la famille où la vitesse écrase les plus lents), et le mot « tes » est trop étroit.

---

## 1. Pilier par pilier

| Pilier | Ce qu'il promet | Ce que les écrans montrent | Tient ? |
|---|---|---|---|
| **Lancer** | Une partie en 30 secondes | Deux gestes depuis l'accueil ; l'invité entre par une page qui le connaît ; plus de porte d'entrée ; reprise par l'adresse (UX-01) | **Oui.** Mesurable dès la construction |
| **Jouer juste et tendu** | Rapidité, réponses alternatives, pas de triche | Essais jugés, fil « a trouvé », indice qui se mérite (UX-03). Prototype : la partie raccourcit d'environ 35 %, l'écart des scores passe de 2 à 122-364 points | **Oui, sous condition** : F-02 d'abord, sinon la rapidité récompense le tricheur ; et le barème est à éprouver avec de vrais joueurs (Q-03) |
| **Ensemble, en vrai ou à distance** | Un mode écran partagé à côté du mode actuel | Rôle « écran », manettes, animateur (UX-05). La même manche sert les deux modes | **Oui**, mais c'est le pilier le plus cher (L) et le moins vérifié (aucune télé essayée). Sa priorité dépend de Q-02 |
| **Nourrir la banque** | Packs, création assistée, banque qui se surveille | Bibliothèque, import en lot, « À vérifier », corbeille, conflit (UX-06) ; salon contributif (UX-02) | **Oui.** Le salon contributif ajoute une source que la vision n'avait pas : les invités |
| **Se souvenir** | Récap, réécouter, historique, statistiques | Moments, récap, soirées, chiffres d'un joueur (UX-04, UX-07) | **Oui, sous condition** : décider ce qu'on garde des invités sans compte (Q-09) avant de le construire |

## 2. Les tensions que la vision ne voyait pas

| Tension | D'où elle vient | Ce qui la résout | Reste ouvert |
|---|---|---|---|
| **« Avec tes propres extraits »** fait de l'hôte un joueur qui connaît les réponses | R-11, DR-10 | L'animateur (il ne joue pas, il tient la soirée) ; le salon contributif (les invités apportent, personne ne marque sur ses extraits) | Le contributif est à essayer « à la main » (Q-14) |
| **« Tendue »** écrase les plus lents dans une soirée familiale | R-20 | Équipes (N-04), indice, niveau « Facile » (D-02) | N-04 est en P3 : à remonter si les soirées familiales sont fréquentes |
| **« Mémorable après »** suppose de garder des traces d'invités | R-22 | « Effacer mon nom », soirées de l'appareil seulement sans compte | Q-09 |
| **« Clé en main »** et une banque vide au premier jour | `lancement-banque-vide` | Trois manières de remplir sur l'accueil, dont la playlist en 3 minutes | Le taux de réussite des référentiels sur une vraie playlist n'est pas mesuré (A-10) |
| **Deux modes** (chacun son son, ou la télé) à maintenir | UX-05 | La même manche, la même machine à états ; la télé n'ajoute qu'un rôle (F-05) | Le coût réel dépend de F-05 |

## 3. Trois amendements proposés

1. **« Tes » devient « vos ».** Le salon contributif et le rôle d'animateur montrent que les extraits ne sont pas seulement ceux de l'hôte. Proposition :

   > **IozyTest : la soirée blindtest de ton cercle, clé en main, avec vos propres extraits — tendue pendant, mémorable après.**

2. **« De ton cercle » entre dans la phrase.** L'audit recommande de rester un jeu pour le cercle du propriétaire (Q-01) ; chaque écran dessiné le suppose (pas de salon public, pas de modération, packs partagés entre éditeurs connus). Le dire évite les fonctions qui iraient contre.

3. **« Tendue » se règle.** Le pilier « jouer juste et tendu » gagne une ligne : *la tension se règle selon le groupe* (rapidité pour les amis, équipes et indice pour la famille). Sans cette ligne, la rapidité devient un dogme qui exclut une partie des joueurs.

Ces amendements sont repris dans [10 - Vision cible](../10-vision-cible.md), marqués comme proposés.

## 4. Ce que la vision ne doit pas devenir

Le dessin a aussi montré les pentes à éviter :

- **Un éditeur de base de données.** Les packs intelligents (concept C de Packs) et les étiquettes libres sont puissants, mais transforment l'hôte en administrateur. Écartés tant que la banque tient en dessous de 1 000 extraits.
- **Un jeu solitaire.** Les trophées et niveaux (concept C de Soirées) pousseraient à jouer seul pour progresser. Écartés.
- **Un assistant qui ralentit.** L'assistant « Ce soir » (concept C de Lancer) ajoute deux écrans pour 9 parties sur 10. Gardé seulement pour la toute première visite, si les essais montrent un besoin.

## 5. Comment savoir si la vision est atteinte

L'app ne mesure rien aujourd'hui. Une fois N-02 construit, les soirées enregistrées suffisent à suivre quelques signaux, sans outil d'analyse ni traceur :

| Pilier | Signal | Cible proposée (hypothèse) |
|---|---|---|
| Lancer | Temps entre l'ouverture du salon et la première manche | moins de 2 minutes en médiane |
| Jouer juste et tendu | Écart de score entre le 1er et le dernier ; part des manches où au moins un joueur trouve | écart visible (plus de 100 points) ; 70 % des manches trouvées |
| Ensemble | Part des soirées jouées avec un écran de salon | à observer, sert à trancher Q-02 |
| Nourrir | Extraits ajoutés par mois ; part des extraits « à vérifier » | la banque grandit ; moins de 5 % à vérifier |
| Se souvenir | Soirées de plus d'une partie ; revanches lancées depuis une fiche | plus d'une partie par soirée en moyenne |

Ces cibles sont des points de départ ; elles valent surtout par leur évolution d'une soirée à l'autre.
