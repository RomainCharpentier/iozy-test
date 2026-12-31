/**
 * Les skins de l'atelier (domain/customSkins.js) : `IOZYTEST_SKINS_DIR` ou `data/skins/`.
 *   skins.json                              { skins: [{ avatar, outfit, kind, name, rarity, rev, zones, head, files, createdAt }],
 *                                             overrides?: { 'avatar:palette': { name?, rarity?, hidden? } } }
 *   <avatar>/<outfit>/<rev>/<pose>.webp     les images, une révision par envoi (jamais réécrite :
 *                                           servies avec un cache long)
 * Tout passe par storage.js (disque, ou Redis en production). Mêmes garanties que les autres
 * fichiers de `data/` (jsonFile.js) : registre écrit de façon atomique et sérialisée,
 * illisible = erreur, jamais écrasé.
 */
import path from 'path';
import { dataFilePath } from './dataFile.js';
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';
import { store } from './storage.js';

const LABEL = 'Registre des skins de l’atelier illisible';
const isValid = data => !!data && Array.isArray(data.skins);
const empty = () => ({ skins: [] });

export function createSkinRepository({ dir = dataFilePath('IOZYTEST_SKINS_DIR', 'skins') } = {}) {
  const file = path.join(dir, 'skins.json');
  const withLock = createWriteLock();
  const revDir = (avatar, outfit, rev) => path.join(dir, avatar, outfit, rev);

  /** `recent` : pour afficher, jamais avant de modifier (storage.js) */
  const read = ({ recent = false } = {}) => readJsonFile(file, { empty, isValid, label: LABEL, recent });

  /**
   * Enregistre un skin : ses images dans une nouvelle révision, puis le registre (le même
   * avatar et la même tenue remplacent l'entrée), puis la révision précédente s'efface.
   * `prepare(previous)` donne l'entrée à écrire à partir de la précédente (ou null).
   */
  function save(avatar, outfit, files, prepare) {
    return withLock(async () => {
      const data = await read();
      const previous = data.skins.find(s => s.avatar === avatar && s.outfit === outfit) ?? null;
      const rev = Date.now().toString(36);
      for (const f of files) await store.write(path.join(revDir(avatar, outfit, rev), f.name), f.buffer);
      const entry = { ...prepare(previous), rev, files: Object.fromEntries(files.map(f => [f.name.replace(/\.\w+$/, ''), f.name])), createdAt: new Date().toISOString() };
      const skins = [...data.skins.filter(s => s !== previous), entry];
      await writeJsonFile(file, { ...data, skins });
      if (previous?.rev && previous.rev !== rev) await store.remove(revDir(avatar, outfit, previous.rev));
      return { entry, skins, overrides: data.overrides };
    });
  }

  function remove(avatar, outfit) {
    return withLock(async () => {
      const data = await read();
      const found = data.skins.find(s => s.avatar === avatar && s.outfit === outfit);
      if (!found) return null;
      const overrides = { ...data.overrides };
      let skins = data.skins.filter(s => s !== found);
      // une palette qui disparaît emporte son réglage et les chromas de sa tenue ; un skin du jeu garde les siens
      if (found.kind !== 'redo') {
        const gone = [found, ...skins.filter(s => s.avatar === avatar && s.base === outfit)];
        skins = skins.filter(s => !gone.includes(s));
        for (const s of gone) delete overrides[`${s.avatar}:${s.outfit}`];
      }
      await writeJsonFile(file, { ...data, skins, overrides });
      await store.remove(path.join(dir, avatar, outfit));
      return { skins, overrides };
    });
  }

  /** Ajoute `change` au réglage d'une palette (`avatar:palette`) */
  function override(key, change) {
    return withLock(async () => {
      const data = await read();
      const overrides = { ...data.overrides, [key]: { ...data.overrides?.[key], ...change } };
      await writeJsonFile(file, { ...data, overrides });
      return { skins: data.skins, overrides };
    });
  }

  /** Une image d'une révision, ou null (les segments sont vérifiés par l'appelant) */
  const readImage = (avatar, outfit, rev, name) => store.read(path.join(revDir(avatar, outfit, rev), name));

  return { read, save, remove, override, readImage };
}
