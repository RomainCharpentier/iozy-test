/**
 * Domaine métier pur - Le personnage 2D d'un compte : une poupée en calques (peau,
 * coiffure, couleurs, yeux, tenue, couvre-chef, lunettes). Le serveur ne garde que des
 * ids de ce catalogue ; le dessin est fait par le client (`src/components/character`).
 *
 * Character = { skin, hair, hairColor, eyes, brows, iris, mouth, marks, outfit, cloth, headwear,
 *               glasses, neck, companion, stance, personality, catchphrase, idle,
 *               cheer, aura }
 *
 * Les trois dernières cases sont des animations : `idle` (au repos), `cheer` (quand il
 * trouve) et `aura` (un effet animé autour de lui).
 *
 * Les clins d'œil aux séries et animés (chapeau de paille, bandeau de ninja, haori à
 * damier…) restent des pièces génériques : un motif, jamais un logo ni un nom de licence.
 *
 * `unlock` : `{ level }` ou `{ achievement }` (mêmes règles que les pièces de l'avatar,
 * voir `progress.js`) ; sans `unlock`, libre. Toute pièce ajoutée ici doit aussi exister
 * dans le dessin côté client (`src/components/character/parts.ts`).
 */

const free = (ids, labels) => ids.map((id, i) => ({ id, label: labels[i] }));

export const CHARACTER = {
  skin: free(
    ['porcelaine', 'peche', 'miel', 'olive', 'cannelle', 'bronze', 'cacao', 'ebene'],
    ['Porcelaine', 'Pêche', 'Miel', 'Olive', 'Cannelle', 'Bronze', 'Cacao', 'Ébène'],
  ),
  hair: [
    ...free(
      ['court', 'carre', 'long', 'couettes', 'odango', 'hime', 'afro'],
      ['Courts', 'Carré', 'Longs', 'Couettes', 'Chignons de magical girl', 'Coupe princesse', 'Afro'],
    ),
    { id: 'tresse', label: 'Tresse', unlock: { level: 3 } },
    { id: 'chignon', label: 'Chignon haut', unlock: { level: 3 } },
    { id: 'boucles', label: 'Boucles', unlock: { level: 5 } },
    { id: 'vague', label: 'Longs ondulés', unlock: { level: 6 } },
    { id: 'queue', label: 'Queue de cheval', unlock: { level: 4 } },
    { id: 'meche', label: 'Mèche sur l’œil', unlock: { level: 7 } },
    { id: 'pique', label: 'En pétard', unlock: { achievement: 'eclair' } },
  ],
  hairColor: [
    ...free(['nuit', 'chatain', 'blond', 'rouge'], ['Nuit', 'Châtain', 'Blond', 'Roux']),
    { id: 'rose', label: 'Rose', unlock: { level: 2 } },
    { id: 'bleu', label: 'Bleu', unlock: { level: 3 } },
    { id: 'orange', label: 'Orange', unlock: { level: 5 } },
    { id: 'neige', label: 'Neige', unlock: { level: 6 } },
    { id: 'menthe', label: 'Menthe', unlock: { level: 8 } },
    { id: 'argent', label: 'Argent', unlock: { level: 9 } },
    { id: 'corail', label: 'Corail', unlock: { level: 10 } },
    { id: 'violet', label: 'Violet', unlock: { achievement: 'otaku' } },
  ],
  // Le style du regard : c'est lui qui donne le « coup de crayon » du personnage
  eyes: [
    ...free(
      ['grands', 'ronds', 'percants', 'blases', 'chibi'],
      ['Anime', 'Cartoon', 'Shōnen', 'Blasés', 'Chibi'],
    ),
    { id: 'idole', label: 'Idole (étoiles)', unlock: { level: 4 } },
    { id: 'amandes', label: 'Élégants', unlock: { level: 5 } },
  ],
  // Les sourcils : la moitié d'une expression
  brows: [
    ...free(['normaux', 'epais', 'fins'], ['Naturels', 'Épais', 'Fins']),
    { id: 'arques', label: 'Arqués', unlock: { level: 2 } },
    { id: 'points', label: 'Points (mayu)', unlock: { level: 7 } },
  ],
  iris: [
    ...free(['noisette', 'azur', 'jade'], ['Noisette', 'Azur', 'Jade']),
    { id: 'ambre', label: 'Ambre', unlock: { level: 2 } },
    { id: 'framboise', label: 'Framboise', unlock: { level: 4 } },
    { id: 'rubis', label: 'Rubis', unlock: { level: 6 } },
    { id: 'or', label: 'Or', unlock: { level: 8 } },
    { id: 'glace', label: 'Glace', unlock: { level: 10 } },
    { id: 'amethyste', label: 'Améthyste', unlock: { achievement: 'premiere-victoire' } },
  ],
  // La bouche au repos, et ce qui dépasse quand il sourit
  mouth: [
    ...free(['sourire', 'chat'], ['Sourire', 'Bouche de chat']),
    { id: 'croc', label: 'Petit croc', unlock: { level: 3 } },
    { id: 'langue', label: 'Langue tirée', unlock: { level: 5 } },
    { id: 'rouge', label: 'Rouge à lèvres', unlock: { level: 6 } },
  ],
  // Ce qui se lit sur la figure : un détail suffit à raconter quelqu'un
  marks: [
    ...free(
      ['aucun', 'joues', 'rousseur', 'grain', 'pansement'],
      ['Aucun', 'Joues roses', 'Taches de rousseur', 'Grain de beauté', 'Pansement sur le nez'],
    ),
    { id: 'cicatrice', label: 'Cicatrice de pirate', unlock: { level: 3 } },
    { id: 'moustaches', label: 'Moustaches de renard', unlock: { level: 4 } },
    { id: 'paillettes', label: 'Paillettes', unlock: { level: 5 } },
    { id: 'peinture', label: 'Peinture de guerre', unlock: { level: 9 } },
    { id: 'etoile', label: 'Étoile d’idole', unlock: { achievement: 'juke-box' } },
  ],
  outfit: [
    ...free(
      ['sweat', 'tshirt', 'uniforme', 'maillot'],
      ['Sweat à capuche', 'T-shirt', 'Uniforme scolaire', 'Maillot n°10'],
    ),
    { id: 'raye', label: 'Marinière', unlock: { level: 2 } },
    { id: 'pyjama', label: 'Pyjama étoilé', unlock: { level: 3 } },
    { id: 'magicien', label: 'Robe de magicien', unlock: { level: 6 } },
    { id: 'chevalier', label: 'Armure de chevalier', unlock: { level: 10 } },
    { id: 'damier', label: 'Haori à damier', unlock: { level: 3 } },
    { id: 'ninja', label: 'Survêtement de ninja', unlock: { level: 4 } },
    { id: 'veste', label: 'Veste', unlock: { level: 5 } },
    { id: 'pirate', label: 'Gilet de pirate', unlock: { level: 6 } },
    { id: 'labo', label: 'Blouse de savant fou', unlock: { level: 8 } },
    { id: 'kimono', label: 'Kimono', unlock: { level: 7 } },
    { id: 'rock', label: 'Blouson de rockeur', unlock: { level: 9 } },
    { id: 'cape', label: 'Cape d’éclaireur', unlock: { level: 10 } },
    { id: 'idole', label: 'Robe d’idole', unlock: { level: 8 } },
    { id: 'pilote', label: 'Combinaison de pilote', unlock: { level: 11 } },
    { id: 'gala', label: 'Tenue de gala', unlock: { level: 12 } },
    { id: 'marin', label: 'Col marin', unlock: { achievement: 'habitue' } },
    { id: 'detective', label: 'Costume de détective', unlock: { achievement: 'cinephile' } },
  ],
  cloth: [
    ...free(['rose', 'cyan', 'encre', 'blanc'], ['Rose', 'Cyan', 'Encre', 'Blanc']),
    { id: 'violet', label: 'Violet', unlock: { level: 2 } },
    { id: 'ambre', label: 'Ambre', unlock: { level: 3 } },
    { id: 'vert', label: 'Vert', unlock: { level: 4 } },
    { id: 'nuit', label: 'Nuit', unlock: { level: 5 } },
    { id: 'menthe', label: 'Menthe', unlock: { level: 6 } },
    { id: 'rouge', label: 'Rouge', unlock: { level: 7 } },
    { id: 'corail', label: 'Corail', unlock: { level: 9 } },
  ],
  headwear: [
    ...free(['aucun', 'meche', 'noeud', 'fleur'], ['Aucun', 'Mèche rebelle', 'Gros nœud', 'Fleur']),
    { id: 'bonnet', label: 'Bonnet à pompon', unlock: { level: 2 } },
    { id: 'casque', label: 'Casque audio', unlock: { level: 3 } },
    { id: 'toque', label: 'Toque de chef', unlock: { level: 4 } },
    { id: 'loup', label: 'Oreilles de loup', unlock: { level: 5 } },
    { id: 'tricorne', label: 'Tricorne', unlock: { level: 7 } },
    { id: 'diademe', label: 'Diadème', unlock: { level: 6 } },
    { id: 'antennes', label: 'Antennes', unlock: { level: 9 } },
    { id: 'bandeau', label: 'Bandeau de ninja', unlock: { level: 4 } },
    { id: 'paille', label: 'Chapeau de paille', unlock: { level: 5 } },
    { id: 'chat', label: 'Oreilles de chat', unlock: { level: 6 } },
    { id: 'aviateur', label: 'Lunettes d’aviateur', unlock: { level: 7 } },
    { id: 'renard', label: 'Masque de renard', unlock: { level: 8 } },
    { id: 'casquette', label: 'Casquette', unlock: { level: 9 } },
    { id: 'lapin', label: 'Oreilles de lapin', unlock: { level: 10 } },
    { id: 'cornes', label: 'Petites cornes', unlock: { level: 11 } },
    { id: 'bandana', label: 'Bandana', unlock: { level: 12 } },
    { id: 'etoile', label: 'Barrette étoile', unlock: { achievement: 'dans-le-mille' } },
    { id: 'sorcier', label: 'Chapeau de sorcier', unlock: { achievement: 'seriephile' } },
    { id: 'couronne', label: 'Couronne', unlock: { achievement: 'champion' } },
    { id: 'aureole', label: 'Auréole', unlock: { achievement: 'sans-faute' } },
  ],
  glasses: [
    ...free(['aucun', 'lunettes', 'soleil'], ['Aucune', 'Lunettes rondes', 'Lunettes de soleil']),
    { id: 'coeur', label: 'Lunettes cœur', unlock: { level: 5 } },
    { id: 'monocle', label: 'Monocle', unlock: { level: 6 } },
    { id: 'cache', label: 'Cache-œil', unlock: { level: 8 } },
    { id: 'stratege', label: 'Lunettes de stratège', unlock: { level: 9 } },
    { id: 'pixel', label: 'Lunettes pixel', unlock: { level: 10 } },
    { id: 'visiere', label: 'Visière néon', unlock: { level: 11 } },
    { id: 'scouter', label: 'Détecteur de puissance', unlock: { achievement: 'reflexes' } },
  ],
  // Autour du cou
  neck: [
    ...free(['aucun', 'echarpe', 'foulard'], ['Rien', 'Écharpe', 'Foulard']),
    { id: 'collier', label: 'Collier de perles', unlock: { level: 4 } },
    { id: 'cloche', label: 'Clochette', unlock: { level: 6 } },
    { id: 'casque', label: 'Casque autour du cou', unlock: { level: 8 } },
    { id: 'medaille', label: 'Médaille', unlock: { achievement: 'premiere-victoire' } },
  ],
  // Le compagnon se tient aux pieds du personnage
  companion: [
    ...free(['aucun', 'chat', 'slime'], ['Aucun', 'Chat noir', 'Slime']),
    { id: 'suie', label: 'Boule de suie', unlock: { level: 2 } },
    { id: 'fantome', label: 'Petit fantôme', unlock: { level: 3 } },
    { id: 'poussin', label: 'Poussin', unlock: { level: 3 } },
    { id: 'grenouille', label: 'Grenouille', unlock: { level: 4 } },
    { id: 'lapin', label: 'Lapin', unlock: { level: 6 } },
    { id: 'axolotl', label: 'Axolotl', unlock: { level: 9 } },
    { id: 'note', label: 'Note de musique', unlock: { level: 4 } },
    { id: 'renardeau', label: 'Renardeau', unlock: { level: 5 } },
    { id: 'hibou', label: 'Hibou', unlock: { level: 6 } },
    { id: 'pingouin', label: 'Pingouin', unlock: { level: 7 } },
    { id: 'vinyle', label: 'Petit vinyle', unlock: { level: 12 } },
    { id: 'robot', label: 'Mini-robot', unlock: { achievement: 'manette-d-or' } },
    { id: 'dragon', label: 'Bébé dragon', unlock: { achievement: 'champion' } },
  ],
  // La posture des bras au repos
  stance: [
    ...free(['ballants', 'hanches', 'poches'], ['Bras le long du corps', 'Poings sur les hanches', 'Mains dans les poches']),
    { id: 'croises', label: 'Bras croisés', unlock: { level: 2 } },
    { id: 'v', label: 'Signe V', unlock: { level: 4 } },
  ],
  // Le caractère : son visage au repos et sa façon de bouger
  personality: free(
    ['enjoue', 'tenebreux', 'timide', 'frimeur', 'endormi'],
    ['Enjoué', 'Ténébreux', 'Timide', 'Frimeur', 'Endormi'],
  ),
  // Ce qu'il crie quand il trouve (textes fixes : rien de tapé par un joueur)
  catchphrase: [
    ...free(
      ['trouve', 'facile', 'savais', 'yatta', 'bingo', 'ouf'],
      ['Trouvé !', 'Trop facile !', 'Je le savais !', 'Yatta !', 'Bingo !', 'Ouf !'],
    ),
    { id: 'fort', label: 'Trop fort !', unlock: { level: 3 } },
    { id: 'parfait', label: 'Parfait !', unlock: { level: 5 } },
    { id: 'moi', label: 'C’est moi !', unlock: { level: 7 } },
    { id: 'eureka', label: 'Eurêka !', unlock: { level: 2 } },
    { id: 'banzai', label: 'Banzaï !', unlock: { level: 3 } },
    { id: 'sugoi', label: 'Sugoi !', unlock: { level: 4 } },
    { id: 'ez', label: 'EZ.', unlock: { level: 6 } },
    { id: 'gg', label: 'GG !', unlock: { level: 8 } },
    { id: 'maestro', label: 'Maestro !', unlock: { level: 10 } },
    { id: 'suivant', label: 'Au suivant !', unlock: { level: 12 } },
    { id: 'oreille', label: 'Quelle oreille !', unlock: { achievement: 'oreille-affutee' } },
    { id: 'prevu', label: 'Tout se passe comme prévu.', unlock: { achievement: 'champion' } },
  ],
  // Animations. Au repos : « Selon son caractère » reprend le mouvement du caractère
  idle: [
    ...free(
      ['auto', 'rebond', 'balance', 'respire', 'immobile'],
      ['Selon son caractère', 'Rebondit', 'Se balance', 'Respire', 'Immobile'],
    ),
    { id: 'danse', label: 'Danse', unlock: { level: 3 } },
    { id: 'tempo', label: 'Bat la mesure', unlock: { level: 5 } },
    { id: 'regard', label: 'Regarde autour', unlock: { level: 2 } },
    { id: 'sautille', label: 'Sautille', unlock: { level: 4 } },
    { id: 'clin', label: 'Clin d’œil', unlock: { level: 6 } },
    { id: 'flotte', label: 'Lévite', unlock: { level: 8 } },
  ],
  // Quand il trouve
  cheer: [
    ...free(['saut', 'secousse', 'double'], ['Un saut', 'Trépigne', 'Double saut']),
    { id: 'pirouette', label: 'Pirouette', unlock: { level: 2 } },
    { id: 'grandit', label: 'Grandit d’un coup', unlock: { level: 4 } },
    { id: 'salto', label: 'Salto', unlock: { level: 7 } },
    { id: 'boing', label: 'Boing !', unlock: { level: 3 } },
    { id: 'confettis', label: 'Confettis', unlock: { level: 5 } },
    { id: 'tourbillon', label: 'Tourbillon', unlock: { level: 9 } },
    { id: 'fusee', label: 'Décolle', unlock: { level: 10 } },
  ],
  // Un effet animé autour de lui
  aura: [
    ...free(['aucun', 'etincelles'], ['Aucun', 'Étincelles']),
    { id: 'notes', label: 'Notes de musique', unlock: { level: 2 } },
    { id: 'coeurs', label: 'Cœurs', unlock: { level: 4 } },
    { id: 'petales', label: 'Pétales de cerisier', unlock: { level: 3 } },
    { id: 'neige', label: 'Flocons', unlock: { level: 5 } },
    { id: 'bulles', label: 'Bulles', unlock: { level: 6 } },
    { id: 'pixels', label: 'Pixels', unlock: { level: 8 } },
    { id: 'halo', label: 'Halo', unlock: { level: 12 } },
    { id: 'flammes', label: 'Flammes', unlock: { level: 9 } },
    { id: 'eclairs', label: 'Éclairs', unlock: { level: 11 } },
    { id: 'etoiles', label: 'Pluie d’étoiles', unlock: { achievement: 'champion' } },
  ],
};

export const CHARACTER_SLOTS = Object.keys(CHARACTER);

/** Le personnage qu'on propose avant tout choix : uniquement des pièces libres */
export const DEFAULT_CHARACTER = {
  skin: 'peche', hair: 'court', hairColor: 'chatain', eyes: 'grands', brows: 'normaux',
  iris: 'noisette', mouth: 'sourire', marks: 'aucun', outfit: 'sweat', cloth: 'rose',
  headwear: 'aucun', glasses: 'aucun', neck: 'aucun', companion: 'aucun', stance: 'ballants',
  personality: 'enjoue',
  catchphrase: 'trouve', idle: 'auto', cheer: 'saut', aura: 'aucun',
};

export function findCharacterItem(slot, id) {
  return CHARACTER[slot]?.find(item => item.id === id) ?? null;
}

/**
 * Le personnage d'un compte qui n'en a pas encore composé : des pièces libres tirées de
 * son id, toujours les mêmes. Un invité n'en a pas : il porte l'avatar « Invité » du client.
 */
export function seededCharacter(seed) {
  let h = 2166136261;
  for (const ch of String(seed || 'compte')) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  const out = {};
  for (const slot of CHARACTER_SLOTS) {
    const choices = CHARACTER[slot].filter(item => !item.unlock);
    out[slot] = choices[h % choices.length].id;
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
  }
  return out;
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
