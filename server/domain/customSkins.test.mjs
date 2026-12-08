import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCustomSkins, checkSkinRequest, decodeImage } from './customSkins.js';
import { CHIBI_AVATARS, checkChibi } from './chibi.js';
import { RARITY } from './packs.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('fake-png')]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 fake')]);
const png = `data:image/png;base64,${PNG.toString('base64')}`;
const webp = `data:image/webp;base64,${WEBP.toString('base64')}`;
const zones = {
  dominant: { map: '0.r', source: '#63DEE1', keepValue: 0.35 },
  skin: { map: '0.g', source: '#fbd6c7', keepValue: 0.15 },
  outfitMain: { map: '0.b', source: '#404569', keepValue: 0.4 },
  accent: { map: '1.r', source: '#ed6b9e', keepValue: 0.4 },
};
const files = Object.fromEntries(['neutral', 'happy', 'sad'].flatMap(p => [[p, webp], [`${p}-zones-a`, png], [`${p}-zones-b`, png]]));
const request = over => ({ avatar: 'pulsar', outfit: 'pompier', name: 'Pompière', rarity: 'legendaire', zones, head: [100, 20, 300, 300], files, ...over });

test('decodeImage : data URL webp ou png, contenu vérifié', () => {
  assert.equal(decodeImage(webp).ext, 'webp');
  assert.equal(decodeImage(png).ext, 'png');
  assert.equal(decodeImage(`data:image/webp;base64,${PNG.toString('base64')}`), null, 'un PNG annoncé en WebP');
  assert.equal(decodeImage('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(decodeImage(42), null);
});

test('checkSkinRequest : un nouveau skin, ses images et ses zones', () => {
  const { skin, files: out } = checkSkinRequest(request());
  assert.deepEqual([skin.kind, skin.name, skin.rarity, skin.zones.dominant.source], ['new', 'Pompière', 'legendaire', '#63dee1']);
  assert.deepEqual(out.map(f => f.name), ['neutral.webp', 'neutral-zones-a.png', 'neutral-zones-b.png', 'happy.webp', 'happy-zones-a.png', 'happy-zones-b.png', 'sad.webp', 'sad-zones-a.png', 'sad-zones-b.png']);
});

test('checkSkinRequest : refaire un skin existant garde son nom et sa rareté', () => {
  const { skin } = checkSkinRequest(request({ outfit: 'ninja', name: 'Autre', rarity: 'legendaire' }));
  assert.deepEqual([skin.kind, skin.name, skin.rarity], ['redo', 'Ninja', 'mythique']);
});

test('checkSkinRequest : refus', () => {
  const error = over => checkSkinRequest(request(over)).error;
  assert.match(error({ avatar: 'personne' }), /Personnage inconnu/);
  assert.match(error({ outfit: 'Pompier !' }), /Identifiant invalide/);
  assert.match(error({ outfit: 'origin' }), /tenue dessinée/);
  assert.match(error({ name: '' }), /Nom du skin/);
  assert.match(error({ rarity: 'commune' }), /Rareté/);
  assert.match(error({ zones: { dominant: { map: '2.r', source: '#000000', keepValue: 0.3 } } }), /Zones/);
  assert.match(error({ head: [1, 2, 3] }), /tête/);
  assert.match(error({ files: { ...files, sad: undefined } }), /manquante.*sad/);
  assert.match(error({ files: { ...files, 'sad-zones-a': webp } }), /PNG/);
  assert.match(error({ files: { ...files, autre: png } }), /inattendue/);
});

test('applyCustomSkins : la palette nouvelle entre avant Platine et dans les paquets, puis repart', () => {
  const pulsar = CHIBI_AVATARS.find(a => a.id === 'pulsar');
  const before = pulsar.palettes.map(([id]) => id);
  const pompier = checkSkinRequest(request()).skin;
  applyCustomSkins([pompier, checkSkinRequest(request({ outfit: 'ninja' })).skin]);
  applyCustomSkins([pompier]); // idempotent
  const ids = pulsar.palettes.map(([id]) => id);
  assert.deepEqual(ids.slice(-3), ['ninja', 'pompier', 'platine']);
  assert.equal(ids.length, before.length + 1);
  assert.equal(RARITY['palette:pulsar:pompier'], 'legendaire');
  assert.deepEqual(checkChibi({ avatar: 'pulsar', palette: 'pompier' }), { chibi: { avatar: 'pulsar', palette: 'pompier' } });
  applyCustomSkins([]);
  assert.deepEqual(pulsar.palettes.map(([id]) => id), before);
  assert.equal(RARITY['palette:pulsar:pompier'], undefined);
});
