/**
 * Domaine métier pur - Les avatars chibi (illustrations recolorées par zones, voir
 * docs/avatar-chibi) : l'image d'un joueur partout où il s'affiche. Un look porte
 * `chibi: { avatar, palette }` ; un compte sans choix a celui tiré de son id (`seededChibi`),
 * un invité le chibi gris « Invité » du client (palette `invite`, hors de cette table).
 *
 * Le serveur ne connaît que les ids (avatars et palettes) : les images et les couleurs sont
 * dans `public/avatars/<id>/manifest.json`, que `chibi.test.mjs` compare à cette table.
 * Pas de teint : chaque avatar garde la peau dessinée (décision du 2026-12-07).
 */

/** Les avatars de départ, chacun avec ses palettes (la première est celle dessinée) */
export const CHIBI_AVATARS = [
  { id: 'pulsar', name: 'Pulsar', palettes: [['origin', 'Origine'], ['aurore', 'Aurore'], ['neon', 'Néon']] },
  { id: 'groove', name: 'Groove', palettes: [['origin', 'Origine'], ['lagon', 'Lagon'], ['menthe', 'Menthe']] },
  { id: 'orbit-7', name: 'Orbit-7', palettes: [['origin', 'Origine'], ['soleil', 'Soleil'], ['bonbon', 'Bonbon']] },
];

const find = id => CHIBI_AVATARS.find(a => a.id === id);

/** Un chibi valide `{ avatar, palette }`, ou null (avatar inconnu) ; une palette inconnue revient à la première */
export function normalizeChibi(chibi) {
  if (!chibi || typeof chibi !== 'object') return null;
  const avatar = find(chibi.avatar);
  if (!avatar) return null;
  const palette = avatar.palettes.some(([id]) => id === chibi.palette) ? chibi.palette : avatar.palettes[0][0];
  return { avatar: avatar.id, palette };
}

/** Le chibi demandé (`null` = revenir à celui tiré de l'id) ou `{ error }` ; la palette doit être à soi (`checkLook`, paquets) */
export function checkChibi(requested) {
  if (requested === null) return { chibi: null };
  if (!requested || typeof requested !== 'object' || Array.isArray(requested)) return { error: 'Avatar invalide.' };
  const avatar = find(requested.avatar);
  if (!avatar) return { error: 'Avatar invalide.' };
  if (requested.palette !== undefined && !avatar.palettes.some(([id]) => id === requested.palette)) {
    return { error: 'Palette invalide.' };
  }
  return { chibi: { avatar: avatar.id, palette: requested.palette ?? avatar.palettes[0][0] } };
}

/** Le chibi d'un compte qui n'en a pas choisi : tiré de son id, toujours le même, en palette dessinée (les autres sortent des paquets) */
export function seededChibi(seed) {
  let h = 2166136261;
  for (const ch of String(seed || 'compte')) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  const avatar = CHIBI_AVATARS[h % CHIBI_AVATARS.length];
  return { avatar: avatar.id, palette: avatar.palettes[0][0] };
}

/** Le catalogue montré dans le Profil */
export function chibiCatalogue() {
  return CHIBI_AVATARS.map(a => ({ id: a.id, name: a.name, palettes: a.palettes.map(([id, name]) => ({ id, name })) }));
}
