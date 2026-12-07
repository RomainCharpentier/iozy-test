const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const R = require('../src/recolor.js');
const M = require('../src/manifest.js');
const { decodePng } = require('./png.js');

const DIR = path.join(__dirname, '..', 'assets');
const load = (id) => JSON.parse(fs.readFileSync(path.join(DIR, id, 'manifest.json'), 'utf8'));
const png = (id, f) => decodePng(fs.readFileSync(path.join(DIR, id, f)));
const clone = (o) => JSON.parse(JSON.stringify(o));
const lum = (px, i) => R.rgbToLab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], [0, 0, 0])[0];
function weights(id, texFile, ch) {
  const t = png(id, texFile), out = new Uint8Array(t.width * t.height), o = { r: 0, g: 1, b: 2 }[ch];
  for (let i = 0; i < out.length; i++) out[i] = t.data[i * 4 + o];
  return out;
}

test('both test avatars validate and report what is still missing', () => {
  for (const id of ['pulsar-headphones', 'pulsar-headband']) {
    const v = M.validate(load(id), new Set(fs.readdirSync(path.join(DIR, id))));
    assert.deepEqual(v.errors, [], id);
  }
  const v = M.validate(load('pulsar-headphones'));
  assert.ok(v.missing.some(s => /expression surprise \(fallback: joy\)/.test(s)));
  assert.ok(v.missing.some(s => /blink/.test(s)));
});

test('validation refuses broken manifests with readable errors', () => {
  const m = clone(load('pulsar-headphones'));
  m.zones.hair.map = '0.a'; m.options[0].zones = ['nope']; m.options.find(o => o.id === 'ledMotif').default = 'x'; m.expressions.joy.frame = 'ghost';
  const e = M.validate(m).errors.join('\n');
  for (const re of [/alpha channel/, /unknown zone nope/, /default "x"/, /unknown frame ghost/]) assert.match(e, re);
  const files = M.validate(load('pulsar-headphones'), new Set(['portrait.png']));
  assert.ok(files.missing.some(s => /portrait-zones-a\.png/.test(s)));
});

test('player configs resolve against the manifest: defaults, palettes, locks, removed options, fallbacks', () => {
  const m = load('pulsar-headphones');
  const { config, warnings } = M.resolveConfig(m, { palette: 'glacier', options: { skin: '#4a281c', ledMotif: 'heart', gone: 'x' }, expression: 'surprise' });
  assert.equal(config.options.skin, '#4a281c'); // the player's choice beats the palette
  assert.equal(config.options.hair, '#f2eaf7'); // palette
  assert.equal(config.options.ledMotif, 'baked'); // locked → default
  assert.equal(config.expression, 'joy');
  assert.ok(warnings.some(w => /locked/.test(w)) && warnings.some(w => /gone/.test(w)));
  const unlocked = M.resolveConfig(m, { options: { ledMotif: 'heart' } }, { unlocked: new Set(['ledMotif.heart']) });
  assert.equal(unlocked.config.options.ledMotif, 'heart');
  const old = M.resolveConfig(m, { options: { ledMotif: 'retired-motif', hair: 'pink' } });
  assert.equal(old.config.options.ledMotif, 'baked');
  assert.equal(old.config.options.hair, m.options.find(o => o.id === 'hair').default);
});

test('the wire format round-trips and stays small enough to broadcast to 12 players', () => {
  const { config } = M.resolveConfig(load('pulsar-headphones'), { palette: 'ambre' });
  const s = M.encode(config);
  assert.ok(s.length < 160, s);
  const back = M.resolveConfig(load('pulsar-headphones'), M.decode(s)).config;
  assert.deepEqual(back.options, config.options);
});

test('OKLab conversions round-trip', () => {
  const lab = [0, 0, 0], rgb = [0, 0, 0];
  for (const c of [[0, 0, 0], [255, 255, 255], [255, 92, 154], [79, 216, 232], [30, 20, 40]]) {
    R.rgbToLab(...c, lab); R.labToRgb(...lab, rgb);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(rgb[k] - c[k]) <= 1, `${c} → ${rgb}`);
  }
});

test('recolouring the real artwork changes only its zone and keeps the shading order', () => {
  const id = 'pulsar-headphones', m = load(id), base = png(id, 'portrait.png');
  const hair = weights(id, 'portrait-zones-a.png', 'r');
  const out = new Uint8ClampedArray(base.data.length);
  R.recolor(base.data, base.width, base.height, [{ weights: hair, scale255: true, t: R.zoneTransform(m.zones.hair.source, '#3a2a2e') }], out);
  let untouched = 0, changed = 0;
  const pairs = [];
  for (let i = 0; i < hair.length; i++) {
    if (base.data[i * 4 + 3] < 200) continue;
    if (hair[i] === 0) { assert.equal(out[i * 4], base.data[i * 4]); untouched++; }
    else if (hair[i] === 255) { changed++; if (i % 7 === 0) pairs.push([lum(base.data, i), lum(out, i)]); }
  }
  assert.ok(untouched > 5000 && changed > 5000);
  // shading order: if a hair pixel was darker than another before, it stays darker after (Kendall-style check)
  let agree = 0, total = 0;
  for (let a = 0; a < pairs.length; a += 3) for (let b = a + 1; b < pairs.length; b += 5) {
    const d0 = pairs[a][0] - pairs[b][0], d1 = pairs[a][1] - pairs[b][1];
    if (Math.abs(d0) < 0.02) continue; total++; if (Math.sign(d0) === Math.sign(d1)) agree++;
  }
  assert.ok(agree / total > 0.97, `shading order kept for ${(100 * agree / total).toFixed(1)}%`);
});

test('identity target leaves the art intact; near-black ink keeps its value', () => {
  const id = 'pulsar-headphones', m = load(id), base = png(id, 'portrait.png');
  const skin = weights(id, 'portrait-zones-a.png', 'g');
  const out = new Uint8ClampedArray(base.data.length);
  R.recolor(base.data, base.width, base.height, [{ weights: skin, scale255: true, t: R.zoneTransform(m.zones.skin.source, m.zones.skin.source) }], out);
  let maxd = 0; for (let i = 0; i < out.length; i++) maxd = Math.max(maxd, Math.abs(out[i] - base.data[i]));
  assert.ok(maxd <= 2, `max diff ${maxd}`);
  R.recolor(base.data, base.width, base.height, [{ weights: skin, scale255: true, t: R.zoneTransform(m.zones.skin.source, '#f6d3bd') }], out);
  // (compared in 8-bit RGB: near black, OKLab L jumps on one-unit rounding)
  for (let i = 0; i < skin.length; i++) if (skin[i] > 200 && base.data[i * 4 + 3] > 200 && lum(base.data, i) < 0.08)
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(out[i * 4 + k] - base.data[i * 4 + k]) <= 8, `ink pixel ${i}`);
});

test('performance: a full 7-zone bake of the 300 px portrait stays under 60 ms', () => {
  const id = 'pulsar-headphones', m = load(id), base = png(id, 'portrait.png');
  const tex = { zonesA: png(id, 'portrait-zones-a.png'), zonesB: png(id, 'portrait-zones-b.png'), zonesC: png(id, 'portrait-zones-c.png') };
  const keys = ['zonesA', 'zonesB', 'zonesC'], targets = { hair: '#f2eaf7', tip: '#4fd8e8', skin: '#6e3d29', outfit: '#3b2e78', accessory: '#efeaf7', iris: '#c9822b', led: '#4fd8e8' };
  const zones = Object.entries(m.zones).map(([zid, z]) => {
    const [i, ch] = z.map.split('.'), t = tex[keys[+i]], w = new Uint8Array(t.width * t.height), o = { r: 0, g: 1, b: 2 }[ch];
    for (let k = 0; k < w.length; k++) w[k] = t.data[k * 4 + o];
    return { weights: w, scale255: true, t: R.zoneTransform(z.source, targets[zid], { keepValue: z.keepValue || 0 }) };
  });
  const out = new Uint8ClampedArray(base.data.length);
  R.recolor(base.data, base.width, base.height, zones, out); // warm-up
  const t0 = process.hrtime.bigint();
  R.recolor(base.data, base.width, base.height, zones, out);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(ms < 60, `${ms.toFixed(1)} ms`);
});
