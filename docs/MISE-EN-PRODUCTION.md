# Mise en production

Bilan du 2026-12-31 : sécurité, charge, ressources. Mesures faites en local (PC de développement), jamais contre Render.

## Ce que le serveur encaisse

| Mesure | Avant | Après |
| --- | --- | --- |
| Salon de 400 bots : trafic émis | 3 652 Mo | 13 Mo |
| Une connexion qui ouvre 20 000 salons | tous créés, 394 Mo de mémoire | connexion coupée, 0 salon |
| 200 mots de passe essayés ensemble | 200 vérifiés | 10 vérifiés |
| 150 inscriptions d'affilée | 150 comptes | 30 au plus par heure |
| 30 000 messages d'un joueur : reçu par un invité | 25,9 Mo | 0,2 Mo |
| Suggestions de réponses, par demande | 35 ms de CPU | 2,8 ms |
| Partie de 8 joueurs et 10 extraits, par joueur | 668 ko | 403 ko |
| 20 déconnexions avec un faux jeton | 20 lectures et 20 écritures Redis | 20 lectures |

Charge normale : 100 salons de 8 joueurs (800 connexions) finissent leur partie sans erreur, 288 Mo de mémoire, réponse en 11 ms au 99e centile.
Le CPU d'une partie n'a pas baissé : 40 salons prennent environ 15 % d'un cœur du PC.

## Limites de l'hébergement gratuit

- **CPU** (0,1 cœur) : le premier plafond, estimé entre 10 et 20 salons pleins en même temps. À confirmer en ligne.
- **Trafic** (5 Go par mois pour un espace Hobby, le service s'arrête au-delà) : compter moins de 3 Mo pour une première visite et 0,4 Mo par joueur et par partie. Un script qui télécharge les images en boucle peut l'épuiser : le code n'y peut rien, surveiller la consommation dans Render.
- **Sommeil** après 15 min sans trafic, environ une minute pour revenir.

## Avant d'ouvrir

- [ ] Sauvegarder Upstash : créer `~/IozyTest-sauvegardes/upstash.env`, puis lancer `node tools/backup.mjs` (mode d'emploi : [REVIEW.md](REVIEW.md#sauvegarde)). Rien n'est automatique : relancer avant chaque mise en ligne.
- [ ] Dans Render : `IOZYTEST_ADMINS` réglé, et le compte de ce pseudo **déjà créé** (sinon le premier inconnu qui le prend devient admin).
- [ ] Contrôles verts sur `main` (GitHub Actions).
- [ ] Mettre en ligne hors d'une soirée : un déploiement coupe les parties en cours.

## Juste après

- [ ] `/api/health` : `storage` vaut `redis` et `version` est la nouvelle.
- [ ] Une partie à deux, sur deux réseaux, avec un rechargement en pleine manche.
- [ ] L'éditeur ouvre une playlist (la route YouTube demande maintenant un compte éditeur).
- [ ] Journal Render : ni `Stockage Redis`, ni `Promesse rejetée`.

Retour arrière : « Rollback » dans Render, les données restent dans Upstash.
