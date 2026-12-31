/**
 * Sauvegarde des données en ligne (Upstash), et leur restauration :
 *   node tools/backup.mjs
 *   node tools/backup.mjs restore <fichier>
 *
 * Tout vit dans `~/IozyTest-sauvegardes`, hors du dépôt : les copies portent des empreintes de
 * mots de passe et de sessions. `upstash.env`, dans ce dossier, donne UPSTASH_REDIS_REST_URL et
 * UPSTASH_REDIS_REST_TOKEN. Mode d'emploi : docs/REVIEW.md, « Sauvegarde ».
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { createRedisStore, diskStore } from '../server/infrastructure/storage.js';

const DIR = path.join(os.homedir(), 'IozyTest-sauvegardes');
const CONFIRM_WORD = 'RESTAURER';

let store;

/** { clé: valeur brute, en base64 } */
async function readOnline() {
  const entries = {};
  // SCAN peut rendre deux fois la même clé
  for (const key of new Set(await store.keys())) {
    const value = await store.command('GET', key);
    if (value !== null) entries[key] = value;
  }
  return entries;
}

async function save(entries) {
  const file = path.join(DIR, `iozytest-sauvegarde-${new Date().toISOString().replaceAll(':', '-')}.json`);
  await diskStore.write(file, JSON.stringify(entries));
  console.log(`${Object.keys(entries).length} clés sauvegardées : ${file}`);
}

async function readBackup(file) {
  const entries = JSON.parse(await fs.readFile(file, 'utf-8'));
  const pairs = Object.entries(entries ?? {});
  const isValid = ([key, value]) =>
    key.startsWith('iozytest:') && typeof value === 'string' && Buffer.from(value, 'base64').toString('base64') === value;
  if (!pairs.length || !pairs.every(isValid)) throw new Error("Ce fichier n'est pas une sauvegarde d'IozyTest.");
  return entries;
}

/** Ce qui sépare la base de la sauvegarde : clés à écrire, clés à effacer */
const compare = (wanted, online) => ({
  changed: Object.keys(wanted).filter(key => wanted[key] !== online[key]),
  extra: Object.keys(online).filter(key => !(key in wanted)),
});

async function restore(file) {
  const wanted = await readBackup(file);
  const { changed, extra } = compare(wanted, await readOnline());
  if (!changed.length && !extra.length) return console.log('Rien à restaurer : la base est déjà identique.');

  console.log(`À écrire : ${changed.join(', ') || 'rien'}\nÀ effacer : ${extra.join(', ') || 'rien'}`);
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  const closed = new Promise(resolve => prompt.once('close', () => resolve('')));
  const answer = await Promise.race([prompt.question(`Tape ${CONFIRM_WORD} pour écraser les données en ligne : `), closed]);
  prompt.close();
  if (answer.trim() !== CONFIRM_WORD) throw new Error("Abandon, rien n'a été modifié.");

  // Relu après la réponse : le jeu a pu écrire entre-temps, et ce qui est écrasé doit pouvoir revenir
  const latest = await readOnline();
  if (Object.keys(latest).length) await save(latest);
  const last = compare(wanted, latest);
  for (const key of last.changed) await store.command('SET', key, wanted[key]);
  if (last.extra.length) await store.command('DEL', ...last.extra);
  console.log('Restauration terminée. Redémarre le service dans Render.');
}

async function main() {
  const [action, file] = process.argv.slice(2);
  if (action && (action !== 'restore' || !file)) throw new Error('Usage : node tools/backup.mjs [restore <fichier>]');
  try {
    process.loadEnvFile(path.join(DIR, 'upstash.env'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env;
  if (!url || !token) throw new Error(`Variables Upstash absentes : les mettre dans ${path.join(DIR, 'upstash.env')}`);
  store = createRedisStore({ url, token });

  if (action) return restore(file);
  const online = await readOnline();
  // Une base vidée ne doit pas passer pour une sauvegarde réussie
  if (!Object.keys(online).length) throw new Error('Aucune clé iozytest:* en ligne, rien à sauvegarder.');
  return save(online);
}

main().catch(error => {
  // Une adresse ou un jeton mal formé est cité par l'erreur de fetch
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env;
  const message = [url, token].filter(Boolean).reduce((text, secret) => text.replaceAll(secret, '***'), String(error.message));
  console.error(`Échec : ${message}`);
  process.exitCode = 1;
});
