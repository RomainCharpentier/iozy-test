/**
 * Domaine métier pur - Les paquets (décision du 2026-12-07) : fonds, cadres, effets et palettes
 * des chibis ne se débloquent plus par paliers, ils sortent au hasard de paquets de trois pièces.
 *
 * - Un paquet par niveau gagné, un par succès, et ceux qu'un admin offre (`gifts`) :
 *   `earned = (niveau - 1) + succès + gifts`.
 * - Chaque pièce d'un paquet : une rareté tirée (`ODDS`), puis une pièce de cette rareté.
 * - Une pièce déjà à soi devient des éclats (`SHARDS`) ; des éclats achètent la pièce de son
 *   choix (`PRICES`) : le hasard ne bloque jamais.
 * - Les titres restent liés à leur succès, les avatars sont libres. Jamais d'argent réel.
 *
 * Dans la progression : `owned` (clés `bg:cyan`, `frame:or`, `effect:halo`, `palette:pulsar:aurore`),
 * `shards`, `packsOpened`, `gifts`. Les pièces de départ (`STARTERS`) ne sont pas enregistrées.
 * Une progression d'avant les paquets (sans `owned`) garde ce que ses paliers lui donnaient.
 */
import { CHIBI_AVATARS } from './chibi.js';

export const RARITIES = ['commune', 'rare', 'legendaire', 'mythique'];
/** Chances d'une rareté, en % (affichées dans le Profil) */
export const ODDS = { commune: 70, rare: 24, legendaire: 5, mythique: 1 };
/** Éclats rendus par un doublon */
export const SHARDS = { commune: 15, rare: 40, legendaire: 120, mythique: 300 };
/** Éclats pour avoir une pièce au choix */
export const PRICES = { commune: 60, rare: 120, legendaire: 400, mythique: 1000 };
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
  'effect:ondes': 'commune',
  'effect:halo': 'commune',
  'effect:eclats': 'rare',
  'effect:egaliseur': 'rare',
  'effect:projecteur': 'legendaire',
  'effect:prisme': 'mythique',
  // palettes, même échelle pour chaque personnage : commune = recoloration ; rare = recoloration avec
  // lueur, ou lunettes (Pulsar) ; légendaire = Or et les tenues repeintes du quotidien ; mythique =
  // Platine, la tenue la plus spectaculaire (coiffe ou silhouette changée) et une tenue clin d'œil
  // à un genre d'anime (ninja, pirate, mécha…, accessoires compris). Voir prompts-ia/SKINS.md.
  'palette:pulsar:aurore': 'commune',
  'palette:pulsar:corail': 'commune',
  'palette:pulsar:neon': 'rare',
  'palette:pulsar:minuit': 'rare',
  'palette:pulsar:lecture': 'rare',
  'palette:pulsar:electro': 'rare',
  'palette:pulsar:hiver': 'legendaire',
  'palette:pulsar:rock': 'legendaire',
  'palette:pulsar:or': 'legendaire',
  'palette:pulsar:samourai': 'mythique',
  'palette:pulsar:ninja': 'mythique',
  'palette:pulsar:platine': 'mythique',
  'palette:groove:lagon': 'commune',
  'palette:groove:cerise': 'commune',
  'palette:groove:menthe': 'rare',
  'palette:groove:ocean': 'rare',
  'palette:groove:capuche': 'legendaire',
  'palette:groove:plage': 'legendaire',
  'palette:groove:or': 'legendaire',
  'palette:groove:smoking': 'mythique',
  'palette:groove:pirate': 'mythique',
  'palette:groove:platine': 'mythique',
  'palette:orbit-7:soleil': 'commune',
  'palette:orbit-7:sauge': 'commune',
  'palette:orbit-7:bonbon': 'rare',
  'palette:orbit-7:lavande': 'rare',
  'palette:orbit-7:hiver': 'legendaire',
  'palette:orbit-7:pilote': 'legendaire',
  'palette:orbit-7:or': 'legendaire',
  'palette:orbit-7:comete': 'mythique',
  'palette:orbit-7:mecha': 'mythique',
  'palette:orbit-7:platine': 'mythique',
  // Bobine, Kazoo, Miso (2026-12-08) : deux tenues repeintes légendaires et une mythique chacun
  'palette:bobine:lilas': 'commune',
  'palette:bobine:corail': 'commune',
  'palette:bobine:minuit': 'rare',
  'palette:bobine:menthe': 'rare',
  'palette:bobine:realisatrice': 'legendaire',
  'palette:bobine:pluie': 'legendaire',
  'palette:bobine:or': 'legendaire',
  'palette:bobine:tapis-rouge': 'mythique',
  'palette:bobine:magique': 'mythique',
  'palette:bobine:platine': 'mythique',
  'palette:kazoo:cerise': 'commune',
  'palette:kazoo:lilas': 'commune',
  'palette:kazoo:lagon': 'rare',
  'palette:kazoo:bonbon': 'rare',
  'palette:kazoo:jazz': 'legendaire',
  'palette:kazoo:kiosque': 'legendaire',
  'palette:kazoo:or': 'legendaire',
  'palette:kazoo:tambour-major': 'mythique',
  'palette:kazoo:combat': 'mythique',
  'palette:kazoo:platine': 'mythique',
  'palette:miso:peche': 'commune',
  'palette:miso:soleil': 'commune',
  'palette:miso:bonbon': 'rare',
  'palette:miso:lavande': 'rare',
  'palette:miso:pyjama': 'legendaire',
  'palette:miso:tournoi': 'legendaire',
  'palette:miso:or': 'legendaire',
  'palette:miso:mage': 'mythique',
  'palette:miso:detective': 'mythique',
  'palette:miso:platine': 'mythique',
  // Riff, Maestra (2026-12-08) : deux tenues légendaires et une mythique chacun
  'palette:riff:glacier': 'commune',
  'palette:riff:soleil': 'commune',
  'palette:riff:neon': 'rare',
  'palette:riff:minuit': 'rare',
  'palette:riff:cuir': 'legendaire',
  'palette:riff:garage': 'legendaire',
  'palette:riff:or': 'legendaire',
  'palette:riff:glam': 'mythique',
  'palette:riff:gakuran': 'mythique',
  'palette:riff:platine': 'mythique',
  'palette:maestra:cerise': 'commune',
  'palette:maestra:soleil': 'commune',
  'palette:maestra:lagon': 'rare',
  'palette:maestra:menthe': 'rare',
  'palette:maestra:repetition': 'legendaire',
  'palette:maestra:plein-air': 'legendaire',
  'palette:maestra:or': 'legendaire',
  'palette:maestra:opera': 'mythique',
  'palette:maestra:sensei': 'mythique',
  'palette:maestra:platine': 'mythique',
};
/** À tout le monde dès le départ : « aucun », le Club et la palette dessinée de chaque avatar */
export const STARTERS = new Set([
  'bg:aucun', 'bg:rose', 'frame:aucun', 'effect:aucun',
  ...CHIBI_AVATARS.map(a => `palette:${a.id}:${a.palettes[0][0]}`),
]);

/** Les paliers d'avant les paquets : ce qu'une ancienne progression avait déjà */
const LEGACY = {
  'bg:violet': { level: 2 }, 'bg:cyan': { level: 3 }, 'bg:ambre': { level: 4 }, 'bg:vert': { level: 6 },
  'bg:aurore': { level: 10 }, 'frame:neon': { level: 2 }, 'frame:double': { level: 5 },
  'frame:pointille': { achievement: 'habitue' }, 'frame:or': { achievement: 'premiere-victoire' },
  'frame:arc-en-ciel': { achievement: 'sans-faute' },
};

/** Les pièces masquées par un admin (`customSkins.js`) : ni tirées ni vendues ; qui en a une la garde */
export const HIDDEN = new Set();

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
  const earned = Math.max(0, level - 1) + Object.keys(progress?.achievements ?? {}).length + (progress?.gifts ?? 0);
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
    const left = key => !drawn.includes(key) && !HIDDEN.has(key);
    // une rareté épuisée dans ce paquet (deux mythiques) : n'importe quelle autre pièce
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
  if (HIDDEN.has(key)) return { error: 'Cette pièce n’est plus proposée.' };
  const shards = progress.shards ?? 0;
  if (shards < PRICES[rarity]) return { error: `Il te manque ${PRICES[rarity] - shards} éclats.` };
  return { progress: { ...progress, owned: [...(progress.owned ?? []), key], shards: shards - PRICES[rarity] } };
}
