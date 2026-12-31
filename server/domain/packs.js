/**
 * Domaine métier pur - Les paquets (décision du 2026-12-07) : fonds, cadres, effets et palettes
 * des chibis ne se débloquent plus par paliers, ils sortent au hasard de paquets de trois pièces.
 *
 * - Un paquet par niveau gagné, un par succès, et ceux qu'un admin offre (`gifts`) :
 *   `earned = (niveau - 1) + succès + gifts`.
 * - Chaque pièce d'un paquet : une rareté tirée (`ODDS`), puis une pièce de cette rareté.
 * - Une pièce déjà à soi devient des éclats (`SHARDS`) ; des éclats achètent la pièce de son
 *   choix (`PRICES`) : le hasard ne bloque jamais.
 * - Les titres restent liés à leur succès. Jamais d'argent réel.
 * - Trois personnages au départ (`STARTER_AVATARS`), les autres sont des pièces rares : leur
 *   palette dessinée (2026-12-31). Les palettes d'un personnage ne sortent qu'une fois qu'on l'a.
 *
 * Dans la progression : `owned` (clés `bg:cyan`, `frame:or`, `effect:halo`, `palette:pulsar:aurore`),
 * `shards`, `packsOpened`, `gifts`. Les pièces de départ (`STARTERS`) ne sont pas enregistrées.
 * Une progression d'avant les paquets (sans `owned`) garde ce que ses paliers lui donnaient.
 */
import { CHIBI_AVATARS, STARTER_AVATARS } from './chibi.js';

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
  // palettes, même échelle pour chaque personnage (revue le 2026-12-29). Chromas : commune = Corail, Cerise ;
  // rare = Menthe, Minuit (lueur) ; légendaire = Or, Platine. Skins : commune = un détail (lunettes, capuche) ;
  // rare = une tenue de tous les jours ; légendaire = un costume ; mythique = un seul par personnage, celui
  // qui change toute la silhouette. Voir prompts-ia/SKINS.md.
  'palette:pulsar:aurore': 'commune',
  'palette:pulsar:corail': 'commune',
  'palette:pulsar:neon': 'rare',
  'palette:pulsar:minuit': 'rare',
  'palette:pulsar:lecture': 'commune',
  'palette:pulsar:electro': 'rare',
  'palette:pulsar:hiver': 'rare',
  'palette:pulsar:rock': 'rare',
  'palette:pulsar:or': 'legendaire',
  'palette:pulsar:samourai': 'legendaire',
  'palette:pulsar:ninja': 'mythique',
  'palette:pulsar:astronaute': 'legendaire',
  'palette:pulsar:platine': 'legendaire',
  'palette:groove:lagon': 'commune',
  'palette:groove:cerise': 'commune',
  'palette:groove:menthe': 'rare',
  'palette:groove:ocean': 'rare',
  'palette:groove:capuche': 'commune',
  'palette:groove:plage': 'rare',
  'palette:groove:or': 'legendaire',
  'palette:groove:smoking': 'legendaire',
  'palette:groove:pirate': 'mythique',
  'palette:groove:chevalier': 'legendaire',
  'palette:groove:platine': 'legendaire',
  'palette:orbit-7:soleil': 'commune',
  'palette:orbit-7:sauge': 'commune',
  'palette:orbit-7:bonbon': 'rare',
  'palette:orbit-7:lavande': 'rare',
  'palette:orbit-7:hiver': 'rare',
  'palette:orbit-7:pilote': 'legendaire',
  'palette:orbit-7:or': 'legendaire',
  'palette:orbit-7:comete': 'rare',
  'palette:orbit-7:mecha': 'mythique',
  'palette:orbit-7:noeud': 'commune',
  'palette:orbit-7:roi': 'legendaire',
  'palette:orbit-7:platine': 'legendaire',
  'palette:bobine:lilas': 'commune',
  'palette:bobine:corail': 'commune',
  'palette:bobine:minuit': 'rare',
  'palette:bobine:menthe': 'rare',
  'palette:bobine:realisatrice': 'rare',
  'palette:bobine:pluie': 'rare',
  'palette:bobine:or': 'legendaire',
  'palette:bobine:tapis-rouge': 'legendaire',
  'palette:bobine:magique': 'mythique',
  'palette:bobine:lunettes': 'commune',
  'palette:bobine:vampire': 'legendaire',
  'palette:bobine:platine': 'legendaire',
  'palette:kazoo:cerise': 'commune',
  'palette:kazoo:lilas': 'commune',
  'palette:kazoo:lagon': 'rare',
  'palette:kazoo:bonbon': 'rare',
  'palette:kazoo:jazz': 'rare',
  'palette:kazoo:kiosque': 'rare',
  'palette:kazoo:or': 'legendaire',
  'palette:kazoo:tambour-major': 'legendaire',
  'palette:kazoo:combat': 'mythique',
  'palette:kazoo:bonnet': 'commune',
  'palette:kazoo:mousquetaire': 'legendaire',
  'palette:kazoo:platine': 'legendaire',
  'palette:miso:peche': 'commune',
  'palette:miso:soleil': 'commune',
  'palette:miso:bonbon': 'rare',
  'palette:miso:lavande': 'rare',
  'palette:miso:pyjama': 'rare',
  'palette:miso:tournoi': 'rare',
  'palette:miso:or': 'legendaire',
  'palette:miso:mage': 'mythique',
  'palette:miso:detective': 'legendaire',
  'palette:miso:echarpe': 'commune',
  'palette:miso:pharaon': 'legendaire',
  'palette:miso:platine': 'legendaire',
  'palette:riff:glacier': 'commune',
  'palette:riff:soleil': 'commune',
  'palette:riff:neon': 'rare',
  'palette:riff:minuit': 'rare',
  'palette:riff:cuir': 'rare',
  'palette:riff:garage': 'rare',
  'palette:riff:or': 'legendaire',
  'palette:riff:glam': 'mythique',
  'palette:riff:gakuran': 'legendaire',
  'palette:riff:bandana': 'commune',
  'palette:riff:squelette': 'legendaire',
  'palette:riff:platine': 'legendaire',
  'palette:maestra:cerise': 'commune',
  'palette:maestra:soleil': 'commune',
  'palette:maestra:lagon': 'rare',
  'palette:maestra:menthe': 'rare',
  'palette:maestra:repetition': 'rare',
  'palette:maestra:plein-air': 'rare',
  'palette:maestra:or': 'legendaire',
  'palette:maestra:opera': 'mythique',
  'palette:maestra:sensei': 'legendaire',
  'palette:maestra:ruban': 'commune',
  'palette:maestra:alchimiste': 'legendaire',
  'palette:maestra:platine': 'legendaire',
  'palette:diva:corail': 'commune',
  'palette:diva:cerise': 'commune',
  'palette:diva:menthe': 'rare',
  'palette:diva:minuit': 'rare',
  'palette:diva:loge': 'rare',
  'palette:diva:voyage': 'rare',
  'palette:diva:or': 'legendaire',
  'palette:diva:super-heroine': 'legendaire',
  'palette:diva:phenix': 'mythique',
  'palette:diva:platine': 'legendaire',
  'palette:aura:corail': 'commune',
  'palette:aura:cerise': 'commune',
  'palette:aura:menthe': 'rare',
  'palette:aura:minuit': 'rare',
  'palette:aura:pyjama': 'rare',
  'palette:aura:ville': 'rare',
  'palette:aura:or': 'legendaire',
  'palette:aura:gothique': 'legendaire',
  'palette:aura:abysses': 'mythique',
  'palette:aura:platine': 'legendaire',
  'palette:roc:corail': 'commune',
  'palette:roc:cerise': 'commune',
  'palette:roc:menthe': 'rare',
  'palette:roc:minuit': 'rare',
  'palette:roc:jardin': 'rare',
  'palette:roc:hiver': 'rare',
  'palette:roc:or': 'legendaire',
  'palette:roc:gladiateur': 'legendaire',
  'palette:roc:geode': 'mythique',
  'palette:roc:platine': 'legendaire',
};
/** La clé d'un personnage : sa palette dessinée */
const characterKey = avatar => `palette:${avatar.id}:${avatar.palettes[0][0]}`;
/** Les personnages à gagner */
export const CHARACTERS = CHIBI_AVATARS.filter(a => !STARTER_AVATARS.includes(a)).map(characterKey);
for (const key of CHARACTERS) RARITY[key] = 'rare';

/** À tout le monde dès le départ : « aucun », le Club et le trio de départ */
export const STARTERS = new Set([
  'bg:aucun', 'bg:rose', 'frame:aucun', 'effect:aucun',
  ...STARTER_AVATARS.map(characterKey),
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

/** Le personnage qu'il faut d'abord avoir pour cette pièce, ou null */
function missingCharacter(progress, key) {
  const [slot, avatarId] = key.split(':');
  const avatar = slot === 'palette' && CHIBI_AVATARS.find(a => a.id === avatarId);
  if (!avatar || key === characterKey(avatar) || owns(progress, characterKey(avatar))) return null;
  return avatar;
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
    const id = `${avatarId}:${paletteId}`;
    if (avatar && key === characterKey(avatar)) return { slot, id, label: avatar.name, avatar: avatarId, character: true };
    return { slot, id, label: palette?.[1] ?? paletteId, avatar: avatarId, avatarName: avatar?.name ?? avatarId };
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
    const left = key => !drawn.includes(key) && !HIDDEN.has(key) && !missingCharacter(progress, key);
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
  const missing = missingCharacter(progress, key);
  if (missing) return { error: `Il te faut d’abord ${missing.name}.` };
  const shards = progress.shards ?? 0;
  if (shards < PRICES[rarity]) return { error: `Il te manque ${PRICES[rarity] - shards} éclats.` };
  return { progress: { ...progress, owned: [...(progress.owned ?? []), key], shards: shards - PRICES[rarity] } };
}
