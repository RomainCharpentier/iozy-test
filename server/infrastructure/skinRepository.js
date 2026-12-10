/**
 * Les skins de l'atelier (domain/customSkins.js) : `IOZYTEST_SKINS_DIR` ou `data/skins/`.
 *   skins.json                              { skins: [{ avatar, outfit, kind, name, rarity, rev, zones, head, files, createdAt }] }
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

  const read = () => readJsonFile(file, { empty, isValid, label: LABEL });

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
      await writeJsonFile(file, { skins });
      if (previous?.rev && previous.rev !== rev) await store.remove(revDir(avatar, outfit, previous.rev));
      return { entry, skins };
    });
  }

  function remove(avatar, outfit) {
    return withLock(async () => {
      const data = await read();
      const skins = data.skins.filter(s => !(s.avatar === avatar && s.outfit === outfit));
      if (skins.length === data.skins.length) return null;
      await writeJsonFile(file, { skins });
      await store.remove(path.join(dir, avatar, outfit));
      return { skins };
    });
  }

  /** Une image d'une révision, ou null (les segments sont vérifiés par l'appelant) */
  const readImage = (avatar, outfit, rev, name) => store.read(path.join(revDir(avatar, outfit, rev), name));

  return { read, save, remove, readImage };
}
