/**
 * Le seul accès aux données de `data/` : sur le disque par défaut, dans Upstash Redis quand
 * `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN` sont réglées (hébergeur au disque
 * éphémère). Les dépôts parlent en chemins de fichier ; Redis en fait des clés
 * `iozytest:<chemin relatif à data/>`.
 *
 * Avec Redis, une clé absente se lit sur le disque : le jeu de données livré dans l'image
 * (questions, catégories) sert de point de départ, et la première écriture le reprend.
 * Une panne de Redis lève une erreur : l'écriture échoue, rien n'est perdu en silence.
 */
import fs from 'fs/promises';
import path from 'path';
import { DATA_DIR } from './dataFile.js';

const KEY_PREFIX = 'iozytest:';
/** Redis muet : la file des écritures n'attend pas indéfiniment */
const TIMEOUT_MS = 10_000;
/** `readRecent` : au-delà, relire Redis (un autre serveur peut écrire pendant un déploiement) */
const RECENT_MS = 60_000;

/**
 * Lire et remplacer un même fichier, chacun son tour : sous Windows, remplacer un fichier
 * ouvert en lecture est refusé (EPERM) et l'écriture était perdue.
 */
const turns = new Map();
function inTurn(file, task) {
  const run = (turns.get(file) ?? Promise.resolve()).then(task);
  const done = run.catch(() => {}).then(() => {
    if (turns.get(file) === done) turns.delete(file);
  });
  turns.set(file, done);
  return run;
}

async function readDisk(file) {
  try {
    return await inTurn(file, () => fs.readFile(file));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

/** Écriture atomique : fichier temporaire puis rename */
async function writeDisk(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmpFile = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    await fs.writeFile(tmpFile, data);
    await inTurn(file, () => fs.rename(tmpFile, file));
  } catch (error) {
    await fs.rm(tmpFile, { force: true }).catch(() => {});
    throw error;
  }
}

export const diskStore = {
  read: readDisk,
  readRecent: readDisk,
  write: writeDisk,
  /** Un fichier ou un dossier entier */
  remove: target => fs.rm(target, { recursive: true, force: true }),
};

/** La clé Redis d'un chemin : relative à `data/`, avec des `/` */
export function keyOf(file, dataDir = DATA_DIR) {
  const relative = path.relative(dataDir, path.resolve(file));
  const inside = relative && !relative.startsWith('..') && !path.isAbsolute(relative);
  return KEY_PREFIX + (inside ? relative : path.resolve(file)).split(path.sep).join('/');
}

/**
 * Upstash par son API REST (une commande = un POST), avec le fetch de Node.
 * Les valeurs sont stockées en base64 : texte et images passent de la même façon.
 */
export function createRedisStore({ url, token, fetchImpl = fetch, dataDir = DATA_DIR, now = Date.now }) {
  async function command(...args) {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.error) {
      throw new Error(`Stockage Redis : ${args[0]} refusé (${body.error || response.status}).`);
    }
    return body.result;
  }

  /** Les clés qui répondent à ce motif */
  async function scan(pattern) {
    const keys = [];
    let cursor = '0';
    do {
      const [next, found] = await command('SCAN', cursor, 'MATCH', pattern, 'COUNT', 200);
      keys.push(...found);
      cursor = String(next);
    } while (cursor !== '0');
    return keys;
  }

  /** Ce qui a été écrit dans Redis, sans repli sur le jeu de données livré */
  async function readSaved(file) {
    const value = await command('GET', keyOf(file, dataDir));
    return value === null ? null : Buffer.from(value, 'base64');
  }

  /** Dernière valeur lue ou écrite par `readRecent` et `write` : clé → { data, at } */
  const recent = new Map();

  async function read(file) {
    return (await readSaved(file)) ?? readDisk(file);
  }

  return {
    /** Pour la sauvegarde (tools/backup.mjs) : les valeurs brutes, telles que Redis les garde */
    command,
    keys: () => scan(`${KEY_PREFIX}*`),
    readSaved,
    readShipped: readDisk,
    read,
    /**
     * Pour afficher, jamais avant une modification : une lecture de moins d'une minute est
     * resservie (les amis se relisent toutes les 10 s, le quota gratuit est compté par mois).
     */
    async readRecent(file) {
      const key = keyOf(file, dataDir);
      const known = recent.get(key);
      if (known && now() - known.at < RECENT_MS) return known.data;
      const at = now();
      const data = await read(file);
      // Écrit entre-temps : cette lecture est peut-être l'ancienne valeur
      if (recent.get(key) === known) recent.set(key, { data, at });
      return data;
    },
    async write(file, data) {
      const key = keyOf(file, dataDir);
      const bytes = Buffer.from(data);
      try {
        await command('SET', key, bytes.toString('base64'));
        // Pas les images des skins
        if (file.endsWith('.json')) recent.set(key, { data: bytes, at: now() });
      } catch (error) {
        // Écrit ou pas, on ne sait pas : la prochaine lecture le dira, pas une déjà partie
        recent.set(key, { data: null, at: -Infinity });
        throw error;
      }
    },
    /** La clé du chemin et toutes celles qui sont dessous (un « dossier ») */
    async remove(target) {
      const key = keyOf(target, dataDir);
      recent.clear();
      const keys = await scan(`${key.replace(/[*?[\]\\]/g, '\\$&')}/*`);
      await command('DEL', key, ...keys);
    },
  };
}

export function storeFromEnv(env = process.env) {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = env;
  if (!url || !token) return diskStore;
  // Sous node --test, jamais la vraie base : les tests écrivent dans des dossiers temporaires
  if (env.NODE_TEST_CONTEXT) return diskStore;
  return createRedisStore({ url, token });
}

export const store = storeFromEnv();

/** 'redis' ou 'disk' (perdu au redéploiement chez un hébergeur au disque éphémère) */
export const storageKind = (target = store) => (target === diskStore ? 'disk' : 'redis');
