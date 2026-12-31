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

/**
 * Les six chromas (Corail, Cerise, Menthe, Minuit, Or, Platine) sont les mêmes pour tous (2026-12-29) et se
 * portent sur chaque skin (`chroma` d'un look). Leurs ids datent d'avant (`pulsar:aurore` = Cerise) : ce sont
 * les pièces déjà gagnées par les joueurs, ne pas les renommer.
 */
/** Les avatars, chacun avec ses palettes (la première est celle dessinée ; un skin = une palette qui pose aussi des lunettes ou une autre tenue, voir les manifestes) */
export const CHIBI_AVATARS = [
  { id: 'pulsar', name: 'Pulsar', palettes: [['origin', 'Origine'], ['corail', 'Corail'], ['aurore', 'Cerise'], ['neon', 'Menthe'], ['minuit', 'Minuit'], ['lecture', 'Lecture'], ['electro', 'Électro'], ['hiver', 'Hiver'], ['rock', 'Rock'], ['or', 'Or'], ['samourai', 'Samouraï'], ['ninja', 'Ninja'], ['astronaute', 'Astronaute'], ['platine', 'Platine']] },
  { id: 'groove', name: 'Groove', palettes: [['origin', 'Origine'], ['lagon', 'Corail'], ['cerise', 'Cerise'], ['menthe', 'Menthe'], ['ocean', 'Minuit'], ['capuche', 'Capuche'], ['plage', 'Plage'], ['or', 'Or'], ['smoking', 'Smoking'], ['pirate', 'Pirate'], ['chevalier', 'Chevalier'], ['platine', 'Platine']] },
  { id: 'orbit-7', name: 'Orbit-7', palettes: [['origin', 'Origine'], ['soleil', 'Corail'], ['sauge', 'Cerise'], ['bonbon', 'Menthe'], ['lavande', 'Minuit'], ['hiver', 'Hiver'], ['pilote', 'Pilote'], ['or', 'Or'], ['comete', 'Comète'], ['mecha', 'Mécha'], ['noeud', 'Nœud papillon'], ['roi', 'Roi'], ['platine', 'Platine']] },
  { id: 'bobine', name: 'Bobine', palettes: [['origin', 'Origine'], ['corail', 'Corail'], ['lilas', 'Cerise'], ['menthe', 'Menthe'], ['minuit', 'Minuit'], ['realisatrice', 'Réalisatrice'], ['pluie', 'Pluie'], ['or', 'Or'], ['tapis-rouge', 'Tapis rouge'], ['magique', 'Magique'], ['lunettes', 'Lunettes'], ['vampire', 'Vampire'], ['platine', 'Platine']] },
  { id: 'kazoo', name: 'Kazoo', palettes: [['origin', 'Origine'], ['lilas', 'Corail'], ['cerise', 'Cerise'], ['bonbon', 'Menthe'], ['lagon', 'Minuit'], ['jazz', 'Jazz'], ['kiosque', 'Kiosque'], ['or', 'Or'], ['tambour-major', 'Tambour-major'], ['combat', 'Combat'], ['bonnet', 'Bonnet'], ['mousquetaire', 'Mousquetaire'], ['platine', 'Platine']] },
  { id: 'miso', name: 'Miso', palettes: [['origin', 'Origine'], ['peche', 'Corail'], ['soleil', 'Cerise'], ['bonbon', 'Menthe'], ['lavande', 'Minuit'], ['pyjama', 'Pyjama'], ['tournoi', 'Tournoi'], ['or', 'Or'], ['mage', 'Mage'], ['detective', 'Détective'], ['echarpe', 'Écharpe'], ['pharaon', 'Pharaon'], ['platine', 'Platine']] },
  { id: 'riff', name: 'Riff', palettes: [['origin', 'Origine'], ['soleil', 'Corail'], ['glacier', 'Cerise'], ['neon', 'Menthe'], ['minuit', 'Minuit'], ['cuir', 'Cuir'], ['garage', 'Garage'], ['or', 'Or'], ['glam', 'Glam'], ['gakuran', 'Gakuran'], ['bandana', 'Bandana'], ['squelette', 'Squelette'], ['platine', 'Platine']] },
  { id: 'maestra', name: 'Maestra', palettes: [['origin', 'Origine'], ['soleil', 'Corail'], ['cerise', 'Cerise'], ['menthe', 'Menthe'], ['lagon', 'Minuit'], ['repetition', 'Répétition'], ['plein-air', 'Plein air'], ['or', 'Or'], ['opera', 'Opéra'], ['sensei', 'Sensei'], ['ruban', 'Ruban'], ['alchimiste', 'Alchimiste'], ['platine', 'Platine']] },
  { id: 'diva', name: 'Diva', palettes: [['origin', 'Origine'], ['corail', 'Corail'], ['cerise', 'Cerise'], ['menthe', 'Menthe'], ['minuit', 'Minuit'], ['loge', 'Loge'], ['voyage', 'Voyage'], ['or', 'Or'], ['super-heroine', 'Super-héroïne'], ['phenix', 'Phénix'], ['platine', 'Platine']] },
  { id: 'aura', name: 'Aura', palettes: [['origin', 'Origine'], ['corail', 'Corail'], ['cerise', 'Cerise'], ['menthe', 'Menthe'], ['minuit', 'Minuit'], ['pyjama', 'Pyjama'], ['ville', 'Ville'], ['or', 'Or'], ['gothique', 'Gothique'], ['abysses', 'Abysses'], ['platine', 'Platine']] },
  { id: 'roc', name: 'Roc', palettes: [['origin', 'Origine'], ['corail', 'Corail'], ['cerise', 'Cerise'], ['menthe', 'Menthe'], ['minuit', 'Minuit'], ['jardin', 'Jardin'], ['hiver', 'Hiver'], ['or', 'Or'], ['gladiateur', 'Gladiateur'], ['geode', 'Géode'], ['platine', 'Platine']] },
];

/** Les personnages de départ, à tout le monde : le trio d'origine. Un compte sans choix en a un, tiré de son id ; les autres sortent des paquets (`packs.js`) */
export const STARTER_AVATARS = CHIBI_AVATARS.slice(0, 3);

const find = id => CHIBI_AVATARS.find(a => a.id === id);

/** Le chroma d'un look, à étaler dedans : rien pour la palette dessinée ou celle déjà portée */
const chromaOf = (avatar, palette, chroma) =>
  avatar.palettes.some(([id], i) => i > 0 && id === chroma && id !== palette) ? { chroma } : {};

/** Un chibi valide `{ avatar, palette, chroma? }`, ou null (avatar inconnu) ; une palette inconnue revient à la première, un chroma inconnu tombe */
export function normalizeChibi(chibi) {
  if (!chibi || typeof chibi !== 'object') return null;
  const avatar = find(chibi.avatar);
  if (!avatar) return null;
  const palette = avatar.palettes.some(([id]) => id === chibi.palette) ? chibi.palette : avatar.palettes[0][0];
  return { avatar: avatar.id, palette, ...chromaOf(avatar, palette, chibi.chroma) };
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
  if (requested.chroma !== undefined && !avatar.palettes.some(([id]) => id === requested.chroma)) {
    return { error: 'Palette invalide.' };
  }
  const palette = requested.palette ?? avatar.palettes[0][0];
  return { chibi: { avatar: avatar.id, palette, ...chromaOf(avatar, palette, requested.chroma) } };
}

/** Le chibi d'un compte qui n'en a pas choisi : tiré de son id, toujours le même, en palette dessinée (les autres sortent des paquets) */
export function seededChibi(seed) {
  let h = 2166136261;
  for (const ch of String(seed || 'compte')) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  const avatar = STARTER_AVATARS[h % STARTER_AVATARS.length];
  return { avatar: avatar.id, palette: avatar.palettes[0][0] };
}

/** Le catalogue montré dans le Profil */
export function chibiCatalogue() {
  return CHIBI_AVATARS.map(a => ({ id: a.id, name: a.name, palettes: a.palettes.map(([id, name]) => ({ id, name })) }));
}
