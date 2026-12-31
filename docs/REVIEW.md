# Dette connue

Refaite le 2026-12-22 : la revue d'octobre 2026 était presque entièrement corrigée ou périmée. Chaque point a été vérifié dans le code ; supprimer la ligne quand il est réglé.

## Fragile

- **`Game.tsx`** (~1670 lignes) porte tout le déroulement côté client, et son effet socket lit des états figés (passer par des refs).
- **Pas de contrat d'événements** partagé entre client et serveur : `server/events.test.mjs` vérifie que chaque nom émis est écouté en face, mais un champ changé d'un seul côté ne casse aucun check.
- **Salons en mémoire** : un redémarrage coupe les parties, et une seule instance est possible.
- **Pas de sauvegarde** des données en ligne (Upstash) : voir [MISE-EN-PRODUCTION.md](MISE-EN-PRODUCTION.md).

## Outillage

- `eslint-plugin-react-hooks` n'est pas installé : dépendances d'effets à relire à la main.
- Les tests ne passent pas au typecheck (`exclude` de `tsconfig.json`).
- `npm audit` : rien en production ; il reste des alertes sur jsdom et vitest (développement seulement), à lever par une version majeure.

## Doublons et restes

- `data/profiles.json` n'est plus lu par rien (routes `/api/profile*` retirées le 2026-12-22).
