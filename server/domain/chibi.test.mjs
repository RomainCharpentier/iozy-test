import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHIBI_AVATARS, checkChibi, chibiEnabled, normalizeChibi } from './chibi.js';
import { checkLook, emptyProgress, toPublicLook, toPublicProgress } from './progress.js';

const avatarsDir = fileURLToPath(new URL('../../public/avatars/', import.meta.url));

test('la table du serveur suit les manifestes publics (avatars et palettes)', () => {
  const catalogue = JSON.parse(readFileSync(`${avatarsDir}catalogue.json`, 'utf8'));
  assert.deepEqual(CHIBI_AVATARS.map(a => a.id), catalogue.avatars.map(a => a.id));
  for (const avatar of CHIBI_AVATARS) {
    const manifest = JSON.parse(readFileSync(`${avatarsDir}${avatar.id}/manifest.json`, 'utf8'));
    assert.deepEqual(avatar.palettes.map(([id]) => id), manifest.outfits[0].palettes.map(p => p.id), avatar.id);
  }
});

test('drapeau : allumé hors production, éteint en production sauf IOZYTEST_AVATARS_V4=1', () => {
  assert.equal(chibiEnabled({}), true);
  assert.equal(chibiEnabled({ NODE_ENV: 'production' }), false);
  assert.equal(chibiEnabled({ NODE_ENV: 'production', IOZYTEST_AVATARS_V4: '1' }), true);
  assert.equal(chibiEnabled({ IOZYTEST_AVATARS_V4: '0' }), false);
});

test('checkChibi : avatar connu, palette connue ou la première, null pour revenir au personnage', () => {
  assert.deepEqual(checkChibi({ avatar: 'groove', palette: 'lagon' }), { chibi: { avatar: 'groove', palette: 'lagon' } });
  assert.deepEqual(checkChibi({ avatar: 'groove' }), { chibi: { avatar: 'groove', palette: 'origin' } });
  assert.deepEqual(checkChibi(null), { chibi: null });
  assert.ok(checkChibi({ avatar: 'nebula' }).error);
  assert.ok(checkChibi({ avatar: 'groove', palette: 'neon' }).error);
  assert.ok(checkChibi(['pulsar']).error);
  // une palette retirée du catalogue retombe sur la première, un avatar inconnu disparaît
  assert.deepEqual(normalizeChibi({ avatar: 'pulsar', palette: 'retiree' }), { avatar: 'pulsar', palette: 'origin' });
  assert.equal(normalizeChibi({ avatar: 'nebula', palette: 'origin' }), null);
});

test('le look porte le chibi : enregistré, diffusé, et retiré par null', () => {
  const progress = emptyProgress();
  const { look } = checkLook({ chibi: { avatar: 'orbit-7', palette: 'soleil' } }, null, progress);
  assert.deepEqual(look.chibi, { avatar: 'orbit-7', palette: 'soleil' });
  assert.deepEqual(toPublicLook(look).chibi, { avatar: 'orbit-7', palette: 'soleil' });
  assert.deepEqual(toPublicProgress(progress, look).look.chibi, { avatar: 'orbit-7', palette: 'soleil' });
  assert.equal(toPublicProgress(progress, look).chibi.length, CHIBI_AVATARS.length);
  const cleared = checkLook({ chibi: null }, look, progress).look;
  assert.equal('chibi' in cleared, false);
  assert.ok(checkLook({ chibi: { avatar: 'nebula' } }, look, progress).error);
});
