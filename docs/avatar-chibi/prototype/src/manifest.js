// Manifest contract (schema iozytest.avatar/3): validation, player configuration resolution, compact network encoding.
// Pure data, no DOM: shared by the client, the Lab, the server and the tests.
(function (root) {
  const SCHEMA = 'iozytest.avatar/3';
  const HEX = /^#[0-9a-f]{6}$/i;
  const CHANNELS = { r: 0, g: 1, b: 2, a: 3 };
  const REQUIRED_EXPRESSIONS = ['neutral', 'joy', 'laugh', 'surprise', 'disappointment'];
  const SIZES = [32, 40, 128, 300];

  /** validate(manifest, files?) → { errors, warnings, missing } ; files = Set of available file names (optional) */
  function validate(m, files) {
    const errors = [], warnings = [], missing = [];
    const err = (s) => errors.push(s), warn = (s) => warnings.push(s);
    if (m.schema !== SCHEMA) err(`schema must be ${SCHEMA}`);
    if (!/^[a-z0-9-]+$/.test(m.id || '')) err('id must be kebab-case');
    if (!/^\d+\.\d+\.\d+$/.test(m.version || '')) err('version must be semver');
    if (!m.canvas || !(m.canvas.width > 0 && m.canvas.height > 0)) err('canvas width/height required');
    const tex = m.textures || {};
    if (files) for (const [k, f] of Object.entries(tex)) if (!files.has(f)) missing.push(`texture ${k}: ${f}`);
    for (const [fid, f] of Object.entries(m.frames || {})) {
      if (!tex[f.base]) err(`frame ${fid}: unknown base texture ${f.base}`);
      for (const z of f.zones || []) if (!tex[z]) err(`frame ${fid}: unknown zone texture ${z}`);
    }
    const frameZoneCount = Math.min(...Object.values(m.frames || {}).map(f => (f.zones || []).length));
    for (const [zid, z] of Object.entries(m.zones || {})) {
      const [i, ch] = String(z.map || '').split('.');
      if (!(+i >= 0 && +i < frameZoneCount) || !(ch in CHANNELS)) err(`zone ${zid}: map "${z.map}" must be <zone texture index>.<r|g|b>`);
      if (ch === 'a') err(`zone ${zid}: masks cannot use the alpha channel (browsers premultiply it into RGB)`);
      if (!HEX.test(z.source || '')) err(`zone ${zid}: source colour must be #rrggbb`);
    }
    const ids = new Set();
    for (const o of m.options || []) {
      if (ids.has(o.id)) err(`option ${o.id} declared twice`); ids.add(o.id);
      if (o.type === 'color') {
        for (const z of o.zones || []) if (!m.zones || !m.zones[z]) err(`option ${o.id}: unknown zone ${z}`);
        if (!HEX.test(o.default || '')) err(`option ${o.id}: default must be #rrggbb`);
        if (o.free === false && /skin/.test(o.id)) warn(`option ${o.id}: skin colour should never be locked`);
      } else if (o.type === 'variant') {
        const vals = (o.values || []).map(v => v.id);
        if (!vals.includes(o.default)) err(`option ${o.id}: default "${o.default}" is not a value`);
        for (const v of o.values || []) {
          if (v.patch && !tex[v.patch]) err(`option ${o.id}.${v.id}: unknown patch texture ${v.patch}`);
          if (v.effect && !(m.effects && Object.values(m.effects).some(e => e.type === v.effect.type))) err(`option ${o.id}.${v.id}: effect ${v.effect.type} has no placement in effects`);
        }
      } else err(`option ${o.id}: unknown type ${o.type}`);
    }
    for (const p of m.palettes || []) for (const k of Object.keys(p.values || {})) if (!ids.has(k)) err(`palette ${p.id}: unknown option ${k}`);
    const ex = m.expressions || {};
    for (const [e, v] of Object.entries(ex)) if (!m.frames || !m.frames[v.frame]) err(`expression ${e}: unknown frame ${v.frame}`);
    for (const e of REQUIRED_EXPRESSIONS) if (!ex[e]) {
      const fb = (m.expressionFallback || {})[e];
      missing.push(`expression ${e}${fb ? ` (fallback: ${fb})` : ''}`);
      if (!fb) warn(`expression ${e} has neither a drawing nor a fallback`);
    }
    const anim = m.animations || {};
    if (anim.blink && anim.blink.frame && !(m.frames || {})[anim.blink.frame]) missing.push(`blink frame "${anim.blink.frame}" (blink disabled)`);
    for (const [k, r] of Object.entries(m.framing || {})) if (!(Array.isArray(r) && r.length === 4)) err(`framing ${k} must be [x, y, w, h]`);
    for (const l of m.lod || []) if (!(m.framing || {})[l.framing]) err(`lod: unknown framing ${l.framing}`);
    const maxSrc = m.canvas ? Math.max(m.canvas.width, m.canvas.height) : 0;
    for (const s of SIZES) if (s > maxSrc * 1.25) warn(`source ${maxSrc}px is too small for a ${s}px display (upscaling)`);
    return { errors, warnings, missing };
  }

  /**
   * resolveConfig(manifest, cfg, ctx) → { config, warnings }
   * Unknown options are dropped, invalid values reset to defaults, locked values replaced (ctx.unlocked: Set of "option.value").
   * A config saved against an older manifest version stays valid: only what still exists is kept.
   */
  function resolveConfig(m, cfg = {}, ctx = {}) {
    const warnings = [], out = { avatar: m.id, version: m.version, options: {}, expression: 'joy' };
    const given = Object.assign({}, cfg.options || {});
    if (cfg.palette) {
      const p = (m.palettes || []).find(x => x.id === cfg.palette);
      if (!p) warnings.push(`palette ${cfg.palette} unknown`);
      else for (const [k, v] of Object.entries(p.values)) if (!(k in given)) given[k] = v;
    }
    for (const o of m.options || []) {
      let v = given[o.id];
      if (o.type === 'color') {
        if (v !== undefined && !HEX.test(v)) { warnings.push(`${o.id}: "${v}" is not a colour`); v = undefined; }
        if (v === undefined && o.linkable && given[o.linkable] && cfg.link && cfg.link[o.id]) v = given[o.linkable];
        out.options[o.id] = (v || o.default).toLowerCase();
      } else {
        const val = (o.values || []).find(x => x.id === v);
        if (v !== undefined && !val) warnings.push(`${o.id}: "${v}" no longer exists, using ${o.default}`);
        const locked = val && val.unlock && !(ctx.unlocked && ctx.unlocked.has(`${o.id}.${val.id}`)) && !ctx.allUnlocked;
        if (locked) warnings.push(`${o.id}: "${v}" is locked`);
        out.options[o.id] = val && !locked ? val.id : o.default;
      }
      delete given[o.id];
    }
    for (const k of Object.keys(given)) warnings.push(`option ${k} does not exist on ${m.id}`);
    const e = cfg.expression || 'joy';
    out.expression = resolveExpression(m, e);
    if (out.expression !== e) warnings.push(`expression ${e} drawn as ${out.expression}`);
    return { config: out, warnings };
  }
  function resolveExpression(m, e) {
    const ex = m.expressions || {}, fb = m.expressionFallback || {};
    const seen = new Set();
    while (e && !ex[e] && !seen.has(e)) { seen.add(e); e = fb[e]; }
    return ex[e] ? e : Object.keys(ex)[0];
  }

  /** Compact wire format for multiplayer: "id@version|opt=value,..." (colours without '#'). ~80-120 bytes. */
  function encode(config) {
    return `${config.avatar}@${config.version}|` + Object.entries(config.options).map(([k, v]) => `${k}=${String(v).replace('#', '')}`).join(',');
  }
  function decode(s) {
    const [head, body = ''] = s.split('|');
    const [avatar, version] = head.split('@');
    const options = {};
    for (const kv of body.split(',').filter(Boolean)) { const [k, v] = kv.split('='); options[k] = /^[0-9a-f]{6}$/i.test(v) ? '#' + v : v; }
    return { avatar, version, options };
  }

  const api = { SCHEMA, CHANNELS, REQUIRED_EXPRESSIONS, validate, resolveConfig, resolveExpression, encode, decode };
  if (typeof module !== 'undefined') module.exports = api; else (root.IozyAvatar = root.IozyAvatar || {}).manifest = api;
})(typeof window !== 'undefined' ? window : globalThis);
