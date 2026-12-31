# Dette connue

Refaite le 2026-12-22 : la revue d'octobre 2026 était presque entièrement corrigée ou périmée. Chaque point a été vérifié dans le code ; supprimer la ligne quand il est réglé.

## Fragile

- **`Game.tsx`** (~1670 lignes) porte tout le déroulement côté client, et son effet socket lit des états figés (passer par des refs).
- **Pas de contrat d'événements** partagé entre client et serveur : `server/events.test.mjs` vérifie que chaque nom émis est écouté en face, mais un champ changé d'un seul côté ne casse aucun check.
- **Salons en mémoire** : un redémarrage coupe les parties, et une seule instance est possible.
- **Sauvegarde manuelle** des données en ligne (Upstash) : aucune copie tant que `tools/backup.mjs` n'est pas lancé (voir [Sauvegarde](#sauvegarde)).

## Outillage

- `eslint-plugin-react-hooks` n'est pas installé : dépendances d'effets à relire à la main.
- Les tests ne passent pas au typecheck (`exclude` de `tsconfig.json`).
- `npm audit` : rien en production ; il reste des alertes sur jsdom et vitest (développement seulement), à lever par une version majeure.

## Doublons et restes

- `data/profiles.json` n'est plus lu par rien (routes `/api/profile*` retirées le 2026-12-22).

## Sauvegarde

Les données en ligne (comptes, soirées, statistiques, skins, banque modifiée) ne vivent que dans Upstash. `tools/backup.mjs` en fait une copie datée dans `~/IozyTest-sauvegardes`, hors du dépôt : elle porte des empreintes de mots de passe et de sessions, ne jamais la partager ni la mettre dans git.

**Une fois** : créer `~/IozyTest-sauvegardes/upstash.env` avec les deux variables de Render, `UPSTASH_REDIS_REST_URL=…` et `UPSTASH_REDIS_REST_TOKEN=…`. Ni dans le `.env` du dépôt, ni dans les variables de Windows : le serveur de développement écrirait dans la vraie base.

**Sauvegarder**, depuis la racine du dépôt (une lecture par clé, sans aucune écriture en ligne) :

```powershell
node tools/backup.mjs
```

**Restaurer** : suspendre d'abord le service dans Render, sinon il peut réécrire par-dessus, puis le relancer après.

```powershell
node tools/backup.mjs restore "$HOME\IozyTest-sauvegardes\iozytest-sauvegarde-….json"
```

La commande liste les clés à écrire et à effacer, attend le mot `RESTAURER`, sauvegarde l'état qu'elle écrase, puis remet exactement les clés de la copie. Si elle s'arrête en route, la relancer.

**Tous les jours à midi** (tâche planifiée Windows, rattrapée si le PC était éteint), à lancer une fois depuis la racine du dépôt :

```powershell
Register-ScheduledTask -TaskName 'IozyTest sauvegarde' `
  -Trigger (New-ScheduledTaskTrigger -Daily -At 12:00) `
  -Action (New-ScheduledTaskAction -Execute 'cmd.exe' -Argument '/c node tools\backup.mjs || pause' -WorkingDirectory (Get-Location).Path) `
  -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries)
```

Une fenêtre passe un instant ; si la sauvegarde échoue, elle reste ouverte avec l'erreur. Les vieilles copies ne s'effacent pas seules.
