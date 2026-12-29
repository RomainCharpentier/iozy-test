import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHIBI_AVATARS, checkChibi, normalizeChibi, seededChibi } from './chibi.js';
import { rarityOf } from './packs.js';
import { checkLook, emptyProgress, toPublicLook, toPublicProgress } from './progress.js';

const avatarsDir = fileURLToPath(new URL('../../public/avatars/', import.meta.url));

test('la table du serveur suit les manifestes publics (avatars et palettes)', () => {
  const catalogue = JSON.parse(readFileSync(`${avatarsDir}catalogue.json`, 'utf8'));
  assert.deepEqual(CHIBI_AVATARS.map(a => a.id), catalogue.avatars.map(a => a.id));
  for (const avatar of CHIBI_AVATARS) {
    const manifest = JSON.parse(readFileSync(`${avatarsDir}${avatar.id}/manifest.json`, 'utf8'));
    // la palette « Invité » (grise, celle des joueurs sans compte) n'est pas au catalogue
    const offered = manifest.outfits[0].palettes.filter(p => p.unlock.type !== 'guest');
    assert.deepEqual(avatar.palettes.map(([id]) => id), offered.map(p => p.id), avatar.id);
  }
});

test('les six chromas : mêmes noms, mêmes couleurs, mêmes raretés et même ordre pour chaque personnage', () => {
  const chromasOf = ({ id, palettes }) => {
    const { zones, outfits } = JSON.parse(readFileSync(`${avatarsDir}${id}/manifest.json`, 'utf8'));
    return {
      zones,
      list: outfits[0].palettes
        .filter(p => Object.keys(p.values).length && !p.accessory && p.unlock.type !== 'guest')
        .map(p => ({ name: palettes.find(([pid]) => pid === p.id)[1], shown: p.name.fr, values: p.values, finish: p.finish, rarity: rarityOf(`palette:${id}:${p.id}`) })),
    };
  };
  const model = chromasOf(CHIBI_AVATARS[0]).list;
  assert.deepEqual(model.map(c => c.name), ['Corail', 'Cerise', 'Menthe', 'Minuit', 'Or', 'Platine']);
  for (const avatar of CHIBI_AVATARS) {
    const { zones, list } = chromasOf(avatar);
    // Miso n'a pas de zone claire : ses chromas n'ont pas cette couleur
    const expected = model.map(c => ({ ...c, values: Object.fromEntries(Object.entries(c.values).filter(([zone]) => zone in zones)) }));
    assert.deepEqual(list, expected, avatar.id);
    for (const c of list) assert.equal(c.name, c.shown);
  }
});

test('un chroma se porte sur un skin, si les deux sont à soi', () => {
  const chibi = { avatar: 'pulsar', palette: 'ninja', chroma: 'minuit' };
  const owned = keys => ({ ...emptyProgress(), owned: keys });
  assert.match(checkLook({ chibi }, null, owned(['palette:pulsar:ninja'])).error, /paquets/);
  assert.match(checkLook({ chibi }, null, owned(['palette:pulsar:minuit'])).error, /paquets/);
  const { look } = checkLook({ chibi }, null, owned(['palette:pulsar:ninja', 'palette:pulsar:minuit']));
  assert.deepEqual(toPublicLook(look).chibi, chibi);
  assert.ok(checkChibi({ ...chibi, chroma: 'inconnu' }).error);
  // la couleur dessinée n'est pas un chroma ; un chroma retiré du catalogue tombe sans emporter le skin
  assert.deepEqual(checkChibi({ ...chibi, chroma: 'origin' }).chibi, { avatar: 'pulsar', palette: 'ninja' });
  assert.deepEqual(normalizeChibi({ ...chibi, chroma: 'retire' }), { avatar: 'pulsar', palette: 'ninja' });
});

test('l’invité : Orbit-7 en palette grise « invite », hors catalogue', () => {
  const manifest = JSON.parse(readFileSync(`${avatarsDir}orbit-7/manifest.json`, 'utf8'));
  assert.ok(manifest.outfits[0].palettes.some(p => p.id === 'invite' && p.unlock.type === 'guest'));
  assert.deepEqual(checkChibi({ avatar: 'orbit-7', palette: 'invite' }), { error: 'Palette invalide.' });
});

test('compte sans choix : un chibi du catalogue tiré de son id, toujours le même', () => {
  const a = seededChibi('compte-a');
  assert.deepEqual(a, seededChibi('compte-a'));
  assert.deepEqual(normalizeChibi(a), a);
  const seen = new Set(['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map(s => JSON.stringify(seededChibi(s))));
  assert.ok(seen.size > 2, 'des comptes différents ne se ressemblent pas tous');
  for (const s of seen) assert.ok(['pulsar', 'groove', 'orbit-7'].includes(JSON.parse(s).avatar), 'tiré dans le trio d’origine : les nouveaux avatars ne changent pas un compte existant');
  assert.deepEqual(toPublicLook(null, { seed: 'compte-a' }).chibi, a);
  assert.equal(toPublicLook(null), null, 'sans graine (invité) : rien, le client dessine l’invité');
});

test('checkChibi : avatar connu, palette connue ou la première, null pour revenir à celui tiré de l’id', () => {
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
  // une palette autre que la dessinée sort des paquets : refusée tant qu'elle n'est pas à soi
  assert.match(checkLook({ chibi: { avatar: 'orbit-7', palette: 'soleil' } }, null, emptyProgress()).error, /paquets/);
  const progress = { ...emptyProgress(), owned: ['palette:orbit-7:soleil'] };
  const { look } = checkLook({ chibi: { avatar: 'orbit-7', palette: 'soleil' } }, null, progress);
  assert.deepEqual(look.chibi, { avatar: 'orbit-7', palette: 'soleil' });
  assert.deepEqual(toPublicLook(look).chibi, { avatar: 'orbit-7', palette: 'soleil' });
  assert.deepEqual(toPublicProgress(progress, look).look.chibi, { avatar: 'orbit-7', palette: 'soleil' });
  assert.equal(toPublicProgress(progress, look).chibi.length, CHIBI_AVATARS.length);
  const cleared = checkLook({ chibi: null }, look, progress).look;
  assert.equal('chibi' in cleared, false);
  // l'ancien personnage 2D enregistré disparaît au premier changement
  assert.equal('character' in checkLook({ bg: 'rose' }, { character: { hair: 'long' } }, progress).look, false);
  assert.ok(checkLook({ chibi: { avatar: 'nebula' } }, look, progress).error);
});
