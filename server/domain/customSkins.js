/**
 * Domaine métier pur - Les skins faits dans l'atelier de l'app (`/atelier-skins`, 2026-12-08) :
 * un éditeur colle la planche que ChatGPT a dessinée, le navigateur la découpe (poses, masques
 * de couleur, `src/lib/avatar/sheet.ts`) et envoie les images au serveur, qui les garde dans
 * `data/skins/` (infrastructure/skinRepository.js) et les sert sous `/api/skins/files`.
 *
 * Trois sortes :
 * - `new` : une tenue de plus, avec sa palette (id, nom, rareté), ajoutée
 *   au personnage (`CHIBI_AVATARS`, avant Platine) et aux paquets (`RARITY`) au chargement ;
 * - `redo` : une planche refaite pour un skin qui existe déjà (même id, même nom, même rareté),
 *   qui remplace ses images (le manifeste public reste, le client prend celles de l'atelier) ;
 * - `chroma` (2026-12-29) : une palette de plus, sans image : les couleurs d'une tenue changées.
 *
 * Par-dessus, un réglage par palette (`overrides`) change le nom et la rareté ou la masque, même
 * pour un skin du jeu.
 *
 * Retirer un skin `new` retire sa palette : un joueur qui l'avait la perd (`normalizeOwned`
 * ignore une clé inconnue) et un look qui la portait revient à la palette dessinée.
 */
import { CHIBI_AVATARS } from './chibi.js';
import { HIDDEN, RARITIES, RARITY } from './packs.js';

export const SKIN_ID_RE = /^[a-z][a-z0-9-]{1,23}$/;
export const SKIN_NAME_MAX = 24;
export const SKIN_POSES = ['neutral', 'happy', 'sad'];
/** Taille maximale d'une image envoyée (octets, une fois décodée) */
export const SKIN_FILE_MAX = 3 * 1024 * 1024;
const ZONE_ID_RE = /^[a-z][a-zA-Z0-9]{0,23}$/;
const MAP_RE = /^[01]\.[rgb]$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;

const NAME_ERROR = `Nom : 1 à ${SKIN_NAME_MAX} caractères.`;
const RARITY_ERROR = 'Rareté : commune, rare, légendaire ou mythique.';

const checkName = name => {
  const clean = typeof name === 'string' ? name.trim() : '';
  return clean.length <= SKIN_NAME_MAX ? clean : '';
};

const findAvatar = id => CHIBI_AVATARS.find(a => a.id === id);

function isWebp(buf) {
  return buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP';
}
function isPng(buf) {
  return buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
}

/** Une image envoyée en `data:image/webp;base64,…` ou `data:image/png;base64,…` → `{ ext, buffer }`, ou null */
export function decodeImage(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const m = /^data:image\/(webp|png);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  const buffer = Buffer.from(m[2], 'base64');
  if (!buffer.length || buffer.length > SKIN_FILE_MAX) return null;
  if (m[1] === 'webp' ? !isWebp(buffer) : !isPng(buffer)) return null;
  return { ext: m[1], buffer };
}

function checkZones(zones) {
  if (!zones || typeof zones !== 'object' || Array.isArray(zones)) return null;
  const entries = Object.entries(zones);
  if (!entries.length || entries.length > 6) return null;
  const out = {};
  for (const [id, z] of entries) {
    if (!ZONE_ID_RE.test(id) || !z || typeof z !== 'object') return null;
    if (!MAP_RE.test(z.map) || !HEX_RE.test(z.source)) return null;
    if (typeof z.keepValue !== 'number' || z.keepValue < 0 || z.keepValue > 1) return null;
    out[id] = { map: z.map, source: z.source.toLowerCase(), keepValue: z.keepValue };
  }
  return out;
}

function checkHead(head) {
  if (!Array.isArray(head) || head.length !== 4) return null;
  if (!head.every(v => typeof v === 'number' && Number.isFinite(v) && v >= -512 && v <= 1024)) return null;
  return head.map(v => Math.round(v));
}

/**
 * Une demande de l'atelier `{ avatar, outfit, name?, rarity?, zones, head, files }`, `files` :
 * `{ neutral, happy, sad, 'neutral-zones-a', …-zones-b }` en data URL. Renvoie
 * `{ skin: { avatar, outfit, kind, name, rarity, zones, head }, files: [{ name, ext, buffer }] }`
 * ou `{ error }` (message pour l'éditeur).
 */
export function checkSkinRequest(body) {
  if (!body || typeof body !== 'object') return { error: 'Demande invalide.' };
  const avatar = findAvatar(body.avatar);
  if (!avatar) return { error: 'Personnage inconnu.' };
  if (typeof body.outfit !== 'string' || !SKIN_ID_RE.test(body.outfit)) {
    return { error: 'Identifiant invalide : 2 à 24 lettres minuscules, chiffres ou tirets, en commençant par une lettre.' };
  }
  const index = avatar.palettes.findIndex(([id]) => id === body.outfit);
  let kind, name, rarity;
  if (index === 0) return { error: 'La tenue dessinée ne se remplace pas : choisis un skin.' };
  if (index > 0) {
    // une planche refaite : le skin garde son nom et sa rareté
    kind = 'redo';
    name = avatar.palettes[index][1];
    rarity = RARITY[`palette:${avatar.id}:${body.outfit}`] ?? null;
  } else {
    kind = 'new';
    name = checkName(body.name);
    if (!name) return { error: NAME_ERROR };
    if (!RARITIES.includes(body.rarity)) return { error: RARITY_ERROR };
    rarity = body.rarity;
  }
  const zones = checkZones(body.zones);
  if (!zones) return { error: 'Zones de couleur invalides.' };
  const head = checkHead(body.head);
  if (!head) return { error: 'Cadrage de la tête invalide.' };

  const masks = Object.values(zones).some(z => z.map.startsWith('1.')) ? ['a', 'b'] : ['a'];
  const wanted = SKIN_POSES.flatMap(pose => [pose, ...masks.map(part => `${pose}-zones-${part}`)]);
  const given = body.files && typeof body.files === 'object' ? body.files : {};
  if (Object.keys(given).some(key => !wanted.includes(key))) return { error: 'Image inattendue.' };
  const files = [];
  for (const key of wanted) {
    const image = decodeImage(given[key]);
    if (!image) return { error: `Image manquante ou illisible : ${key}.` };
    if (key.includes('-zones-') && image.ext !== 'png') return { error: 'Les masques doivent être en PNG (sans perte).' };
    files.push({ name: `${key}.${image.ext}`, ...image });
  }
  return { skin: { avatar: avatar.id, outfit: body.outfit, kind, name, rarity, zones, head }, files };
}

/** Ce que voit le client : de quoi compléter le manifeste du personnage */
export function toPublicSkin(entry) {
  return {
    avatar: entry.avatar,
    outfit: entry.outfit,
    kind: entry.kind,
    name: entry.name,
    rarity: entry.rarity,
    rev: entry.rev,
    zones: entry.zones,
    head: entry.head,
    files: entry.files,
    createdAt: entry.createdAt,
    ...(entry.kind === 'chroma' ? { base: entry.base, values: entry.values } : {}),
  };
}

/**
 * Un chroma demandé `{ avatar, id, base, name, rarity, values }` : les couleurs d'une tenue
 * (`base` : la palette qui la porte, null = la tenue dessinée) changées zone par zone, sans image.
 * Renvoie `{ chroma }` (une entrée du registre, `kind: 'chroma'`) ou `{ error }`. Jamais la peau.
 */
export function checkChromaRequest(body) {
  if (!body || typeof body !== 'object') return { error: 'Demande invalide.' };
  const avatar = findAvatar(body.avatar);
  if (!avatar) return { error: 'Personnage inconnu.' };
  if (typeof body.id !== 'string' || !SKIN_ID_RE.test(body.id)) return { error: 'Nom invalide : il doit commencer par une lettre.' };
  if (avatar.palettes.some(([id]) => id === body.id)) return { error: 'Ce nom est déjà pris pour ce personnage.' };
  const base = body.base ?? null;
  if (base !== null && !avatar.palettes.some(([id]) => id === base)) return { error: 'Tenue inconnue.' };
  const name = checkName(body.name);
  if (!name) return { error: NAME_ERROR };
  if (!RARITIES.includes(body.rarity)) return { error: RARITY_ERROR };
  const values = body.values && typeof body.values === 'object' ? Object.entries(body.values) : [];
  if (!values.length || values.length > 6 || !values.every(([id, hex]) => ZONE_ID_RE.test(id) && id !== 'skin' && HEX_RE.test(hex))) {
    return { error: 'Change au moins une couleur.' };
  }
  return {
    chroma: {
      avatar: avatar.id, outfit: body.id, kind: 'chroma', base, name, rarity: body.rarity,
      values: Object.fromEntries(values.map(([id, hex]) => [id, hex.toLowerCase()])), zones: {}, head: null,
    },
  };
}

/**
 * Un réglage par-dessus une palette, du jeu ou de l'atelier : `{ name?, rarity?, hidden? }`. Son
 * id ne change jamais : qui l'a la garde, masquée comprise. Renvoie `{ change }` ou `{ error }`.
 */
export function checkPaletteChange(avatarId, paletteId, body) {
  // La tenue dessinée est le personnage lui-même, pas un skin
  if (!RARITY[`palette:${avatarId}:${paletteId}`] || findAvatar(avatarId)?.palettes[0][0] === paletteId) return { error: 'Ce skin ne se modifie pas.' };
  const change = {};
  if (body?.name !== undefined) {
    change.name = checkName(body.name);
    if (!change.name) return { error: NAME_ERROR };
  }
  if (body?.rarity !== undefined) {
    if (!RARITIES.includes(body.rarity)) return { error: RARITY_ERROR };
    change.rarity = body.rarity;
  }
  if (body?.hidden !== undefined) {
    if (typeof body.hidden !== 'boolean') return { error: 'Demande invalide.' };
    change.hidden = body.hidden;
  }
  return Object.keys(change).length ? { change } : { error: 'Rien à changer.' };
}

// Ce que le dernier `applyCustomSkins` a changé, à défaire avant le suivant
const undo = [];

/**
 * Pose les skins `new` et les chromas dans la table des personnages et dans les paquets, puis les
 * réglages (`overrides` : `avatar:palette` → `{ name?, rarity?, hidden? }`) par-dessus. Idempotent : l'appel
 * précédent est d'abord défait. Une palette nouvelle se range avant Platine.
 */
export function applyCustomSkins(entries, overrides = {}) {
  while (undo.length) undo.pop()();
  for (const entry of entries) {
    if (entry.kind === 'redo') continue;
    const a = findAvatar(entry.avatar);
    if (!a || a.palettes.some(([id]) => id === entry.outfit) || !RARITIES.includes(entry.rarity)) continue;
    const platine = a.palettes.findIndex(([id]) => id === 'platine');
    const item = [entry.outfit, entry.name];
    const key = `palette:${entry.avatar}:${entry.outfit}`;
    a.palettes.splice(platine >= 0 ? platine : a.palettes.length, 0, item);
    RARITY[key] = entry.rarity;
    undo.push(() => {
      a.palettes.splice(a.palettes.indexOf(item), 1);
      delete RARITY[key];
    });
  }
  for (const [id, { name, rarity, hidden }] of Object.entries(overrides)) {
    const [avatarId, paletteId] = id.split(':');
    const item = findAvatar(avatarId)?.palettes.find(([p]) => p === paletteId);
    const key = `palette:${id}`;
    if (!item || !RARITY[key]) continue;
    const before = [item[1], RARITY[key]];
    undo.push(() => {
      [item[1], RARITY[key]] = before;
      HIDDEN.delete(key);
    });
    if (name) item[1] = name;
    if (RARITIES.includes(rarity)) RARITY[key] = rarity;
    if (hidden) HIDDEN.add(key);
  }
}
