/**
 * Phase 5 : identifiant propre des extraits (A-09.2) et corbeille (A-09.3), côté dépôts.
 * Fichiers temporaires : jamais le vrai data/.
 */
import { test, describe, beforeEach, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import {
  addQuestion,
  DuplicateQuestionError,
  replaceQuestion,
  deleteQuestion,
  takeQuestion,
  restoreQuestion,
  saveQuestions,
  QuestionExistsError
} from './questionRepository.js';
import { addToTrash, loadTrash, removeFromTrash, findTrashEntry, TRASH_RETENTION_MS } from './trashRepository.js';
import { CorruptedDataFileError } from './jsonFile.js';

const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-ids-'));
const saved = { QUESTIONS_FILE: process.env.QUESTIONS_FILE, TRASH_FILE: process.env.TRASH_FILE };
let counter = 0;

const URL = 'https://youtu.be/vid00000001';
const legacy = (extra = {}) => ({ type: 'video', mediaUrl: URL, answer: 'Naruto', ...extra });

async function readBank() {
  return JSON.parse(await fs.readFile(process.env.QUESTIONS_FILE, 'utf-8'));
}
async function writeBank(data) {
  await fs.writeFile(process.env.QUESTIONS_FILE, JSON.stringify(data), 'utf-8');
}
const UUID = /^[0-9a-f-]{36}$/;

beforeEach(() => {
  counter++;
  process.env.QUESTIONS_FILE = path.join(tmpDir, `questions-${counter}.json`);
  process.env.TRASH_FILE = path.join(tmpDir, `trash-${counter}.json`);
});

after(async () => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Identifiant des extraits (A-09.2)', () => {
  test('une question sans id en reçoit un', async () => {
    const q = await addQuestion(legacy({ category: 'animes' }));
    assert.match(q.id, UUID);
    assert.strictEqual((await readBank()).animes[0].id, q.id);
  });

  test('deux plages d’une même vidéo sont deux questions', async () => {
    const a = await addQuestion(legacy({ category: 'animes', startTime: 0, endTime: 30 }));
    const b = await addQuestion(legacy({ category: 'animes', startTime: 60, endTime: 90, answer: 'Naruto Shippuden' }));
    assert.notStrictEqual(a.id, b.id);
    assert.deepStrictEqual((await readBank()).animes.map(q => q.id), [a.id, b.id]);
  });

  test('sans id, même vidéo sur une plage qui chevauche : refusé, rien n’est écrasé', async () => {
    const a = await addQuestion(legacy({ category: 'animes', startTime: 10 }));
    const id = 'vid00000001';
    for (const mediaUrl of [a.mediaUrl, `https://youtu.be/${id}`, `https://www.youtube.com/watch?v=${id}&t=42s`]) {
      await assert.rejects(
        addQuestion({ category: 'films', mediaUrl, answer: 'Boruto', startTime: 0 }),
        error => error instanceof DuplicateQuestionError && /Déjà dans la banque : « .+ » \(animes\)/.test(error.message)
      );
    }
    const bank = await readBank();
    assert.strictEqual(bank.animes.length, 1);
    assert.strictEqual(bank.animes[0].answer, a.answer);
    assert.strictEqual(bank.films, undefined);
  });

  test('avec id : remplace seulement la question de même id', async () => {
    const a = await addQuestion(legacy({ category: 'animes', startTime: 0, endTime: 30 }));
    await addQuestion(legacy({ category: 'animes', startTime: 60 }));
    await addQuestion({ ...a, answer: 'Changée' });
    const bank = await readBank();
    assert.strictEqual(bank.animes.length, 2);
    assert.strictEqual(bank.animes.find(q => q.id === a.id).answer, 'Changée');
  });

  test('à l’écriture, une ancienne question reçoit le même id dans tous ses thèmes', async () => {
    await writeBank({ animes: [legacy({ category: ['animes', 'perso'] })], perso: [legacy({ category: ['animes', 'perso'] })] });
    await addQuestion({ category: 'films', mediaUrl: 'https://youtu.be/autre000001', answer: 'Autre' });
    const bank = await readBank();
    assert.match(bank.animes[0].id, UUID);
    assert.strictEqual(bank.animes[0].id, bank.perso[0].id);
    assert.match(bank.films[0].id, UUID);
  });

  test('saveQuestions donne aussi un id', async () => {
    await saveQuestions({ animes: [legacy({ category: 'animes' })] });
    assert.match((await readBank()).animes[0].id, UUID);
  });

  test('le mediaUrl reste un alias pour une ancienne question, jamais devant un id', async () => {
    await writeBank({ animes: [legacy({ category: 'animes' })] });
    const updated = await replaceQuestion(URL, legacy({ category: 'animes', answer: 'Nouvelle' }));
    assert.match(updated.id, UUID);
    assert.strictEqual((await readBank()).animes[0].answer, 'Nouvelle');

    // Un id qui vaut le mediaUrl d'une autre question : on ne matche que par id
    await writeBank({ animes: [{ id: URL, mediaUrl: 'https://youtu.be/x0000000001', answer: 'Par id' }, legacy({ id: 'l1' })] });
    assert.strictEqual(await deleteQuestion(URL), true);
    assert.deepStrictEqual((await readBank()).animes.map(q => q.id), ['l1']);
  });

  test('alias mediaUrl : seule la première plage est visée', async () => {
    await writeBank({ animes: [legacy({ startTime: 0 }), legacy({ startTime: 60 })] });
    assert.strictEqual(await deleteQuestion(URL), true);
    const bank = await readBank();
    assert.strictEqual(bank.animes.length, 1);
    assert.strictEqual(bank.animes[0].startTime, 60);
  });
});

describe('Corbeille (A-09.3)', () => {
  test('takeQuestion retire de tous les thèmes et rend l’union des thèmes', async () => {
    const q = await addQuestion(legacy({ category: ['animes', 'perso'] }));
    const taken = await takeQuestion(q.id, { beforeWrite: question => addToTrash(question.id, question) });
    assert.deepStrictEqual(taken.category.sort(), ['animes', 'perso']);
    const bank = await readBank();
    assert.deepStrictEqual([bank.animes.length, bank.perso.length], [0, 0]);
    const trash = await loadTrash();
    assert.strictEqual(trash.length, 1);
    assert.strictEqual(trash[0].id, q.id);
  });

  test('corbeille illisible : rien n’est retiré de la banque', async () => {
    const q = await addQuestion(legacy({ category: 'animes' }));
    await fs.writeFile(process.env.TRASH_FILE, '{pas du json', 'utf-8');
    await assert.rejects(
      takeQuestion(q.id, { beforeWrite: question => addToTrash(question.id, question) }),
      CorruptedDataFileError
    );
    assert.strictEqual((await readBank()).animes.length, 1);
  });

  test('restoreQuestion remet la question avec son id ; 409 si elle existe déjà', async () => {
    const q = await addQuestion(legacy({ category: ['animes', 'perso'] }));
    const taken = await takeQuestion(q.id);
    const restored = await restoreQuestion(taken);
    assert.strictEqual(restored.id, q.id);
    const bank = await readBank();
    assert.strictEqual(bank.animes[0].id, q.id);
    assert.strictEqual(bank.perso[0].id, q.id);
    await assert.rejects(restoreQuestion(taken), QuestionExistsError);
  });

  test('purge des entrées de plus de 30 jours, à la lecture et à l’écriture', async () => {
    const now = Date.now();
    await addToTrash('vieux', { id: 'vieux' }, now - TRASH_RETENTION_MS - 1000);
    await addToTrash('recent', { id: 'recent' }, now - 1000);
    assert.deepStrictEqual((await loadTrash(now)).map(e => e.id), ['recent']);
    await addToTrash('neuf', { id: 'neuf' }, now);
    const raw = JSON.parse(await fs.readFile(process.env.TRASH_FILE, 'utf-8'));
    assert.deepStrictEqual(raw.map(e => e.id).sort(), ['neuf', 'recent']);
    // la plus récente d'abord
    assert.deepStrictEqual((await loadTrash()).map(e => e.id), ['neuf', 'recent']);
  });

  test('removeFromTrash : true puis false', async () => {
    await addToTrash('a', { id: 'a' });
    assert.ok(await findTrashEntry('a'));
    assert.strictEqual(await removeFromTrash('a'), true);
    assert.strictEqual(await removeFromTrash('a'), false);
  });
});
