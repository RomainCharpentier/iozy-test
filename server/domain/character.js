/**
 * Domaine métier pur - Le personnage 2D d'un compte : une poupée en calques (peau,
 * coiffure, couleurs, yeux, tenue, couvre-chef, lunettes). Le serveur ne garde que des
 * ids de ce catalogue ; le dessin est fait par le client (`src/components/character`).
 *
 * Character = { skin, hair, hairColor, eyes, iris, outfit, cloth, headwear, glasses }
 *
 * `unlock` : `{ level }` ou `{ achievement }` (mêmes règles que les pièces de l'avatar,
 * voir `progress.js`) ; sans `unlock`, libre. Toute pièce ajoutée ici doit aussi exister
 * dans le dessin côté client (`src/components/character/parts.ts`).
 */

const free = (ids, labels) => ids.map((id, i) => ({ id, label: labels[i] }));

export const CHARACTER = {
  skin: free(
    ['porcelaine', 'peche', 'miel', 'cannelle', 'cacao', 'ebene'],
    ['Porcelaine', 'Pêche', 'Miel', 'Cannelle', 'Cacao', 'Ébène'],
  ),
  hair: [
    ...free(['court', 'carre', 'long', 'couettes'], ['Courts', 'Carré', 'Longs', 'Couettes']),
    { id: 'queue', label: 'Queue de cheval', unlock: { level: 4 } },
    { id: 'pique', label: 'En pétard', unlock: { achievement: 'eclair' } },
  ],
  hairColor: [
    ...free(['nuit', 'chatain', 'blond', 'rouge'], ['Nuit', 'Châtain', 'Blond', 'Roux']),
    { id: 'rose', label: 'Rose', unlock: { level: 2 } },
    { id: 'bleu', label: 'Bleu', unlock: { level: 3 } },
    { id: 'neige', label: 'Neige', unlock: { level: 6 } },
    { id: 'menthe', label: 'Menthe', unlock: { level: 8 } },
    { id: 'violet', label: 'Violet', unlock: { achievement: 'otaku' } },
  ],
  eyes: [
    ...free(['grands', 'ronds'], ['Grands', 'Ronds']),
    { id: 'amandes', label: 'En amande', unlock: { level: 5 } },
  ],
  iris: [
    ...free(['noisette', 'azur', 'jade'], ['Noisette', 'Azur', 'Jade']),
    { id: 'ambre', label: 'Ambre', unlock: { level: 2 } },
    { id: 'framboise', label: 'Framboise', unlock: { level: 4 } },
    { id: 'amethyste', label: 'Améthyste', unlock: { achievement: 'premiere-victoire' } },
  ],
  outfit: [
    ...free(['sweat', 'tshirt'], ['Sweat à capuche', 'T-shirt']),
    { id: 'raye', label: 'Marinière', unlock: { level: 2 } },
    { id: 'veste', label: 'Veste', unlock: { level: 5 } },
    { id: 'marin', label: 'Col marin', unlock: { achievement: 'habitue' } },
  ],
  cloth: [
    ...free(['rose', 'cyan', 'encre', 'blanc'], ['Rose', 'Cyan', 'Encre', 'Blanc']),
    { id: 'violet', label: 'Violet', unlock: { level: 2 } },
    { id: 'ambre', label: 'Ambre', unlock: { level: 3 } },
    { id: 'vert', label: 'Vert', unlock: { level: 4 } },
    { id: 'rouge', label: 'Rouge', unlock: { level: 7 } },
  ],
  headwear: [
    ...free(['aucun', 'meche'], ['Aucun', 'Mèche rebelle']),
    { id: 'etoile', label: 'Barrette étoile', unlock: { achievement: 'dans-le-mille' } },
    { id: 'casque', label: 'Casque audio', unlock: { level: 3 } },
    { id: 'chat', label: 'Oreilles de chat', unlock: { level: 6 } },
    { id: 'casquette', label: 'Casquette', unlock: { level: 9 } },
    { id: 'couronne', label: 'Couronne', unlock: { achievement: 'champion' } },
    { id: 'aureole', label: 'Auréole', unlock: { achievement: 'sans-faute' } },
  ],
  glasses: free(['aucun', 'lunettes'], ['Aucune', 'Lunettes rondes']),
};

export const CHARACTER_SLOTS = Object.keys(CHARACTER);

/** Le personnage qu'on propose avant tout choix : uniquement des pièces libres */
export const DEFAULT_CHARACTER = {
  skin: 'peche', hair: 'court', hairColor: 'chatain', eyes: 'grands', iris: 'noisette',
  outfit: 'sweat', cloth: 'rose', headwear: 'aucun', glasses: 'aucun',
};

export function findCharacterItem(slot, id) {
  return CHARACTER[slot]?.find(item => item.id === id) ?? null;
}

/** Un personnage lu sur disque ou reçu : chaque case connue, sinon celle par défaut ; null si absent */
export function normalizeCharacter(character) {
  if (!character || typeof character !== 'object' || Array.isArray(character)) return null;
  const out = {};
  for (const slot of CHARACTER_SLOTS) {
    out[slot] = findCharacterItem(slot, character[slot]) ? character[slot] : DEFAULT_CHARACTER[slot];
  }
  return out;
}
