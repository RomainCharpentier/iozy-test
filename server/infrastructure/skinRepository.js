/**
 * Les skins de l'atelier (domain/customSkins.js) : `IOZYTEST_SKINS_DIR` ou `data/skins/`.
 *   skins.json                              { skins: [{ avatar, outfit, kind, name, rarity, rev, zones, head, files, createdAt }] }
 *   <avatar>/<outfit>/<rev>/<pose>.webp     les images, une révision par envoi (jamais réécrite :
 *                                           servies avec un cache long)
 * Même garanties que les autres fichiers de `data/` (jsonFile.js) : registre écrit de façon
 * atomique et sérialisée, illisible = erreur, jamais écrasé.
 */
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { dataFilePath } from './dataFile.js';
import { CorruptedDataFileError, createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';

const LABEL = 'Registre des skins de l’atelier illisible';
const isValid = data => !!data && Array.isArray(data.skins);
const empty = () => ({ skins: [] });

export function createSkinRepository({ dir = dataFilePath('IOZYTEST_SKINS_DIR', 'skins') } = {}) {
  const file = path.join(dir, 'skins.json');
  const withLock = createWriteLock();
  const revDir = (avatar, outfit, rev) => path.join(dir, avatar, outfit, rev);

  /** Lecture synchrone, au démarrage (avant le premier compte lu : ses palettes doivent exister) */
  function readSync() {
    let raw;
    try {
      raw = fs.readFileSync(file, 'utf-8');
    } catch (error) {
      if (error.code === 'ENOENT') return empty();
      throw error;
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch (error) {
      throw new CorruptedDataFileError(`${LABEL} : JSON invalide.`, { cause: error });
    }
    if (!isValid(data)) throw new CorruptedDataFileError(`${LABEL} : contenu inattendu.`);
    return data;
  }

  const read = () => readJsonFile(file, { empty, isValid, label: LABEL });

  /**
   * Enregistre un skin : ses images dans une nouvelle révision, puis le registre (le même
   * avatar et la même tenue remplacent l'entrée), puis les anciennes révisions s'effacent.
   * `prepare(previous)` donne l'entrée à écrire à partir de la précédente (ou null).
   */
  function save(avatar, outfit, files, prepare) {
    return withLock(async () => {
      const data = await read();
      const previous = data.skins.find(s => s.avatar === avatar && s.outfit === outfit) ?? null;
      const rev = Date.now().toString(36);
      const target = revDir(avatar, outfit, rev);
      await fsp.mkdir(target, { recursive: true });
      for (const f of files) await fsp.writeFile(path.join(target, f.name), f.buffer);
      const entry = { ...prepare(previous), rev, files: Object.fromEntries(files.map(f => [f.name.replace(/\.\w+$/, ''), f.name])), createdAt: new Date().toISOString() };
      const skins = [...data.skins.filter(s => s !== previous), entry];
      await writeJsonFile(file, { skins });
      await removeOtherRevisions(avatar, outfit, rev);
      return { entry, skins };
    });
  }

  function remove(avatar, outfit) {
    return withLock(async () => {
      const data = await read();
      const skins = data.skins.filter(s => !(s.avatar === avatar && s.outfit === outfit));
      if (skins.length === data.skins.length) return null;
      await writeJsonFile(file, { skins });
      await fsp.rm(path.join(dir, avatar, outfit), { recursive: true, force: true });
      return { skins };
    });
  }

  async function removeOtherRevisions(avatar, outfit, keep) {
    const folder = path.join(dir, avatar, outfit);
    for (const rev of await fsp.readdir(folder).catch(() => [])) {
      if (rev !== keep) await fsp.rm(path.join(folder, rev), { recursive: true, force: true });
    }
  }

  return { dir, readSync, read, save, remove };
}
