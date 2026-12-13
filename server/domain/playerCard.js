/**
 * La carte d'un joueur (2026-12-13, maquette docs/produit/maquettes/profil-simple.html) :
 * ce qu'un autre joueur du salon voit en le touchant. Pur : le handler lit le compte et
 * les soirées. Jamais l'id du compte, jamais une clé.
 */
import { ACHIEVEMENTS, levelOf, normalizeProgress } from './progress.js';
import { accountKeyOf } from './identity.js';

/** Les `n` thèmes où il a trouvé le plus d'extraits : `[{ id, found }]` */
export function topThemes(foundByCategory, n = 2) {
  return Object.entries(foundByCategory || {})
    .map(([id, found]) => ({ id, found }))
    .sort((a, b) => b.found - a.found || a.id.localeCompare(b.id))
    .slice(0, n);
}

/**
 * Le score de leurs parties ensemble : `{ me, them }` (parties où l'un a fini devant
 * l'autre ; une égalité ne compte pour personne), null s'ils n'ont jamais joué ensemble.
 */
export function versusOf(evenings, viewerAccountId, playerAccountId) {
  const mine = accountKeyOf(viewerAccountId);
  const theirs = accountKeyOf(playerAccountId);
  if (!mine || !theirs || mine === theirs) return null;
  let me = 0, them = 0, games = 0;
  for (const evening of evenings || []) {
    const keyOf = k => (evening.participants || []).find(p => p.accountKey === k)?.key;
    const a = keyOf(mine), b = keyOf(theirs);
    if (!a || !b) continue;
    for (const game of evening.games || []) {
      const rankOf = key => (game.ranking || []).find(r => r.participant === key)?.rank;
      const ra = rankOf(a), rb = rankOf(b);
      if (!Number.isFinite(ra) || !Number.isFinite(rb)) continue;
      games += 1;
      if (ra < rb) me += 1;
      else if (rb < ra) them += 1;
    }
  }
  return games > 0 ? { me, them, games } : null;
}

/**
 * @param player   le joueur du salon (nom et look publics)
 * @param account  son compte (`progress`)
 * @param versus   le score face au joueur qui regarde, ou null
 */
export function toPlayerCard(player, account, versus = null) {
  const p = normalizeProgress(account.progress);
  const achievements = ACHIEVEMENTS
    .filter(a => p.achievements[a.id])
    .sort((a, b) => String(p.achievements[b.id]).localeCompare(String(p.achievements[a.id])))
    .slice(0, 3)
    .map(a => a.name);
  return {
    name: player.name,
    look: player.look ?? null,
    level: levelOf(p.xp),
    stats: { games: p.games, wins: p.wins, bestMs: p.bestMs },
    themes: topThemes(p.foundByCategory),
    achievements,
    versus,
  };
}
