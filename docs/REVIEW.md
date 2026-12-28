# Dette connue

Refaite le 2026-12-22 : la revue d'octobre 2026 était presque entièrement corrigée ou périmée. Chaque point a été vérifié dans le code ; supprimer la ligne quand il est réglé.

## Fragile

- **`Game.tsx`** (~1 670 lignes) porte tout le déroulement côté client, et son effet socket lit des états figés (passer par des refs).
- **Pas de contrat d'événements** partagé entre client et serveur : `server/events.test.mjs` vérifie que chaque nom émis est écouté en face, mais un champ changé d'un seul côté ne casse aucun check.
- **Pas d'identifiant de partie** dans les événements : un joueur coupé qui manque la fin d'une partie très courte et le « Rejouer » (en moins de 60 s) peut renvoyer sa réponse à l'extrait de même rang de la partie suivante.
- **Salons en mémoire** : un redémarrage coupe les parties, et une seule instance est possible.

## Outillage

- `eslint-plugin-react-hooks` n'est pas installé : dépendances d'effets à relire à la main.
- Les tests ne passent pas au typecheck (`exclude` de `tsconfig.json`).
- `npm audit` : rien en production ; il reste des alertes sur jsdom et vitest (développement seulement), à lever par une version majeure.

## Doublons et restes

- `data/profiles.json` n'est plus lu par rien (routes `/api/profile*` retirées le 2026-12-22).
