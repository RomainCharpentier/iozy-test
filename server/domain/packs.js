/**
 * Domaine métier pur - Les paquets (décision du 2026-12-07) : fonds, cadres et palettes des
 * chibis ne se débloquent plus par paliers, ils sortent au hasard de paquets de trois pièces.
 *
 * - Un paquet par niveau gagné et un par succès : `earned = (niveau - 1) + succès`.
 * - Chaque pièce d'un paquet : une rareté tirée (`ODDS`), puis une pièce de cette rareté.
 * - Une pièce déjà à soi devient des éclats (`SHARDS`) ; des éclats achètent la pièce de son
 *   choix (`PRICES`) : le hasard ne bloque jamais.
 * - Les titres restent liés à leur succès, les avatars sont libres. Jamais d'argent réel.
 *
 * Dans la progression : `owned` (clés `bg:cyan`, `frame:or`, `palette:pulsar:aurore`),
 * `shards`, `packsOpened`. Les pièces de départ (`STARTERS`) ne sont pas enregistrées.
 * Une progression d'avant les paquets (sans `owned`) garde ce que ses paliers lui donnaient.
 */
import { CHIBI_AVATARS } from './chibi.js';

export const RARITIES = ['commune', 'rare', 'legendaire'];
/** Chances d'une rareté, en % (affichées dans le Profil) */
export const ODDS = { commune: 70, rare: 25, legendaire: 5 };
/** Éclats rendus par un doublon */
export const SHARDS = { commune: 15, rare: 40, legendaire: 120 };
/** Éclats pour avoir une pièce au choix */
export const PRICES = { commune: 60, rare: 120, legendaire: 400 };
export const PACK_SIZE = 3;

/** Les pièces qu'un paquet peut donner, avec leur rareté (les libellés viennent des catalogues) */
export const RARITY = {
  'bg:violet': 'commune',
  'bg:ambre': 'commune',
  'bg:cyan': 'rare',
  'bg:vert': 'rare',
  'bg:aurore': 'legendaire',
  'frame:neon': 'commune',
  'frame:pointille': 'commune',
  'frame:double': 'rare',
  'frame:or': 'rare',
  'frame:arc-en-ciel': 'legendaire',
  'palette:pulsar:aurore': 'commune',
  'palette:pulsar:neon': 'rare',
  'palette:groove:lagon': 'commune',
  'palette:groove:menthe': 'rare',
  'palette:orbit-7:soleil': 'commune',
  'palette:orbit-7:bonbon': 'rare',
};
export const PACK_SLOTS = ['bg', 'frame', 'palette'];

/** À tout le monde dès le départ : « aucun », le Club et la palette dessinée de chaque avatar */
export const STARTERS = new Set([
  'bg:aucun', 'bg:rose', 'frame:aucun',
  ...CHIBI_AVATARS.map(a => `palette:${a.id}:${a.palettes[0][0]}`),
]);

/** Les paliers d'avant les paquets : ce qu'une ancienne progression avait déjà */
const LEGACY = {
  'bg:violet': { level: 2 }, 'bg:cyan': { level: 3 }, 'bg:ambre': { level: 4 }, 'bg:vert': { level: 6 },
  'bg:aurore': { level: 10 }, 'frame:neon': { level: 2 }, 'frame:double': { level: 5 },
  'frame:pointille': { achievement: 'habitue' }, 'frame:or': { achievement: 'premiere-victoire' },
  'frame:arc-en-ciel': { achievement: 'sans-faute' },
};

export const pieceKey = (slot, id) => `${slot}:${id}`;
export const rarityOf = key => RARITY[key] ?? null;

/**
 * Les pièces enregistrées d'une progression lue sur disque. `level` : son niveau (pour
 * une progression d'avant les paquets).
 */
export function normalizeOwned(raw, { level, achievements }) {
  if (Array.isArray(raw)) return [...new Set(raw.filter(key => typeof key === 'string' && RARITY[key]))];
  return Object.entries(LEGACY)
    .filter(([, rule]) => (rule.level ? level >= rule.level : Boolean(achievements?.[rule.achievement])))
    .map(([key]) => key);
}

/** Vrai si la pièce est à ce joueur (un admin, `allUnlocked`, a tout) */
export function owns(progress, key) {
  if (STARTERS.has(key)) return true;
  if (!RARITY[key]) return false;
  return Boolean(progress?.allUnlocked) || (progress?.owned ?? []).includes(key);
}

/** Paquets gagnés, ouverts, à ouvrir */
export function packsOf(progress, level) {
  const earned = Math.max(0, level - 1) + Object.keys(progress?.achievements ?? {}).length;
  const opened = progress?.packsOpened ?? 0;
  return { earned, opened, available: Math.max(0, earned - opened) };
}

/** Le libellé d'une pièce et, pour une palette, son avatar */
export function describePiece(key, labelOf) {
  const [slot, ...rest] = key.split(':');
  if (slot === 'palette') {
    const [avatarId, paletteId] = rest;
    const avatar = CHIBI_AVATARS.find(a => a.id === avatarId);
    const palette = avatar?.palettes.find(([id]) => id === paletteId);
    return { slot, id: `${avatarId}:${paletteId}`, label: palette?.[1] ?? paletteId, avatar: avatarId, avatarName: avatar?.name ?? avatarId };
  }
  const id = rest.join(':');
  return { slot, id, label: labelOf(slot, id) ?? id };
}

/**
 * Ouvre un paquet : trois pièces différentes, la plus rare en dernier. `rng` : `() => [0, 1)`.
 * Renvoie `{ progress, pieces: [{ key, rarity, isNew, shards }] }` ou `{ error }` sans paquet.
 */
export function openPack(progress, level, rng = Math.random) {
  if (packsOf(progress, level).available < 1) return { error: 'Pas de paquet à ouvrir.' };
  const next = { ...progress, owned: [...(progress.owned ?? [])], shards: progress.shards ?? 0, packsOpened: (progress.packsOpened ?? 0) + 1 };
  const drawn = [];
  for (let i = 0; i < PACK_SIZE; i += 1) {
    const rarity = rollRarity(rng);
    const left = key => !drawn.includes(key);
    // une rareté épuisée dans ce paquet (deux légendaires) : n'importe quelle autre pièce
    const pool = Object.keys(RARITY).filter(key => RARITY[key] === rarity && left(key));
    const fallback = Object.keys(RARITY).filter(left);
    const from = pool.length ? pool : fallback;
    drawn.push(from[Math.min(from.length - 1, Math.floor(rng() * from.length))]);
  }
  const pieces = drawn
    .map(key => {
      const rarity = RARITY[key];
      if (owns(next, key)) {
        next.shards += SHARDS[rarity];
        return { key, rarity, isNew: false, shards: SHARDS[rarity] };
      }
      next.owned.push(key);
      return { key, rarity, isNew: true, shards: 0 };
    })
    .sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity));
  return { progress: next, pieces };
}

function rollRarity(rng) {
  let roll = rng() * 100;
  for (const rarity of [...RARITIES].reverse()) {
    if (roll < ODDS[rarity]) return rarity;
    roll -= ODDS[rarity];
  }
  return 'commune';
}

/** Achète une pièce avec des éclats : `{ progress }` ou `{ error }` */
export function buyPiece(progress, key) {
  const rarity = RARITY[key];
  if (!rarity) return { error: 'Pièce inconnue.' };
  if (owns(progress, key)) return { error: 'Cette pièce est déjà à toi.' };
  const shards = progress.shards ?? 0;
  if (shards < PRICES[rarity]) return { error: `Il te manque ${PRICES[rarity] - shards} éclats.` };
  return { progress: { ...progress, owned: [...(progress.owned ?? []), key], shards: shards - PRICES[rarity] } };
}
