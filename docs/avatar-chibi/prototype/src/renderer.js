// Browser renderer: loads a manifest's textures, bakes one recoloured bitmap per (avatar, config, frame),
// then draws views from that cache. Recolouring happens only when a config changes; animation is just transforms.
(function (root) {
  const NS = (root.IozyAvatar = root.IozyAvatar || {});
  const R = NS.recolor, M = NS.manifest;
  const CH = { r: 0, g: 1, b: 2, a: 3 };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const loadImage = (url) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(`texture failed to load: ${url}`)); i.src = url; });

  /** files: { fileName: url } (data URI, blob URL or path). Returns an Avatar with decoded pixel data. */
  async function loadAvatar(manifest, files) {
    const v = M.validate(manifest, new Set(Object.keys(files)));
    if (v.errors.length) throw new Error(`${manifest.id}: ${v.errors.join('; ')}`);
    const tex = {};
    await Promise.all(Object.entries(manifest.textures).map(async ([k, f]) => {
      const img = await loadImage(files[f]);
      const c = canvas(img.naturalWidth, img.naturalHeight); const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0);
      tex[k] = { img, data: x.getImageData(0, 0, c.width, c.height), w: c.width, h: c.height };
    }));
    return { manifest, tex, validation: v, cache: new Map(), channelCache: new Map() };
  }

  function channel(av, texKey, ch) {
    const key = texKey + '.' + ch;
    if (!av.channelCache.has(key)) {
      const d = av.tex[texKey].data.data, n = d.length / 4, out = new Uint8Array(n), o = CH[ch];
      for (let i = 0; i < n; i++) out[i] = d[i * 4 + o];
      av.channelCache.set(key, out);
    }
    return av.channelCache.get(key);
  }

  /** bake(avatar, resolvedConfig, frameId) → canvas at source resolution (cached) */
  function bake(av, config, frameId) {
    const m = av.manifest;
    const key = frameId + '|' + JSON.stringify(config.options);
    if (av.cache.has(key)) return av.cache.get(key);
    const t0 = performance.now();
    const fr = m.frames[frameId], base = av.tex[fr.base];
    const W = base.w, H = base.h;
    let px = new Uint8ClampedArray(base.data.data);
    // variant patches are painted before recolouring, and handed to the zone they belong to
    const override = [];
    for (const o of m.options) if (o.type === 'variant') {
      const val = o.values.find(x => x.id === config.options[o.id]);
      if (val && val.patch) {
        const p = av.tex[val.patch].data.data;
        for (let i = 0; i < W * H; i++) {
          const a = p[i * 4 + 3] / 255; if (!a) continue;
          for (let c = 0; c < 3; c++) px[i * 4 + c] = px[i * 4 + c] * (1 - a) + p[i * 4 + c] * a;
        }
        override.push({ tex: val.patch, zone: val.patchZone });
      }
    }
    const targetOf = {};
    for (const o of m.options) if (o.type === 'color') for (const z of o.zones) targetOf[z] = config.options[o.id];
    const zones = [];
    for (const [zid, z] of Object.entries(m.zones)) {
      const target = targetOf[zid];
      const [i, ch] = z.map.split('.');
      let w = channel(av, fr.zones[+i], ch);
      if (override.length) {
        w = new Uint8Array(w);
        for (const ov of override) {
          const a = channel(av, ov.tex, 'a');
          for (let k = 0; k < w.length; k++) if (a[k]) w[k] = ov.zone === zid ? Math.max(w[k], a[k]) : Math.round(w[k] * (1 - a[k] / 255));
        }
      }
      if (!target || target.toLowerCase() === z.source.toLowerCase()) continue;
      zones.push({ weights: w, scale255: true, t: R.zoneTransform(z.source, target, { keepValue: z.keepValue || 0 }) });
    }
    const out = new Uint8ClampedArray(px.length);
    R.recolor(px, W, H, zones, out);
    const c = canvas(W, H);
    c.getContext('2d').putImageData(new ImageData(out, W, H), 0, 0);
    c.bakeMs = performance.now() - t0;
    c.mips = [c];
    av.cache.set(key, c);
    if (av.cache.size > 48) av.cache.delete(av.cache.keys().next().value); // small LRU: 12 players × a few expressions
    return c;
  }
  // successive halving keeps detail when going from 300 px art to a 32 px chip
  function mipFor(c, scale) {
    let m = c.mips[0], i = 0;
    while (scale < 0.5 * (m.width / c.width)) {
      if (!c.mips[i + 1]) {
        const n = canvas(Math.max(1, Math.round(m.width / 2)), Math.max(1, Math.round(m.height / 2)));
        const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, n.width, n.height);
        c.mips[i + 1] = n;
      }
      m = c.mips[++i];
    }
    return m;
  }

  // ——— effects: a small library the manifests can reference (no per-avatar code) ———
  const EFFECTS = {
    led(ctx, e, color, t, motif) {
      const { cx, cy, rx, ry, rot } = e.ellipse;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = color; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = rx * 0.35;
      if (motif === 'bars') {
        const n = 5, bw = rx * 0.24, gap = rx * 0.1, x0 = -(n * bw + (n - 1) * gap) / 2;
        for (let i = 0; i < n; i++) {
          const h = ry * (0.35 + 0.5 * Math.abs(Math.sin(t * (2.1 + i * 0.37) + i * 1.3)));
          const seg = ry * 0.16, k = Math.max(1, Math.floor(h / seg));
          for (let j = 0; j < k; j++) ctx.fillRect(x0 + i * (bw + gap), ry * 0.55 - (j + 1) * seg, bw, seg * 0.72);
        }
      } else if (motif === 'wave') {
        ctx.lineWidth = rx * 0.12; ctx.lineCap = 'round'; ctx.beginPath();
        for (let x = -rx * 0.8; x <= rx * 0.8; x += 1) { const y = Math.sin(x / rx * 6 + t * 5) * ry * 0.28 * Math.cos(x / rx * 1.6); x === -rx * 0.8 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      } else if (motif === 'heart') {
        const s = rx * 0.045 * (1 + 0.08 * Math.max(0, Math.sin(t * 6)));
        ctx.beginPath(); ctx.moveTo(0, 6 * s);
        ctx.bezierCurveTo(-14 * s, -4 * s, -6 * s, -14 * s, 0, -6 * s); ctx.bezierCurveTo(6 * s, -14 * s, 14 * s, -4 * s, 0, 6 * s); ctx.fill();
      }
      ctx.restore();
    },
  };

  /** One avatar on screen. size in CSS px; framing 'auto' follows the manifest LOD rules. */
  class AvatarView {
    constructor(el, avatar, cfg = {}, opts = {}) {
      this.el = el; this.av = avatar; this.opts = Object.assign({ size: 128, framing: 'auto', anim: 'idle', ctx: {} }, opts);
      this.ctx = el.getContext('2d'); this.react = null; this.phase = Math.random() * 10;
      this.setConfig(cfg);
    }
    setConfig(cfg) {
      const r = M.resolveConfig(this.av.manifest, cfg, this.opts.ctx);
      this.config = r.config; this.warnings = r.warnings;
      this.frame = this.av.manifest.expressions[this.config.expression].frame;
      this.baked = bake(this.av, this.config, this.frame);
      this.resize(this.opts.size);
    }
    resize(size) {
      this.opts.size = size;
      const dpr = Math.min(2, root.devicePixelRatio || 1);
      this.el.width = Math.round(size * dpr); this.el.height = Math.round(size * dpr);
      this.el.style.width = this.el.style.height = size + 'px';
      this.dpr = dpr;
    }
    framingRect() {
      const m = this.av.manifest;
      let f = this.opts.framing;
      if (f === 'auto') f = (m.lod || []).find(l => this.opts.size <= l.maxSize)?.framing || Object.keys(m.framing)[0];
      return { name: f, rect: m.framing[f] };
    }
    play(name) { const a = this.av.manifest.animations || {}; if (a[name]) this.react = { name, spec: a[name], t0: performance.now() / 1000 }; }
    draw(now) {
      const t = now / 1000 + this.phase, m = this.av.manifest, ctx = this.ctx;
      const S = this.el.width;
      const { rect: [x, y, w, h] } = this.framingRect();
      const side = Math.max(w, h), scale = S / side;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, S, S);
      let ty = 0, tx = 0, sx = 1, sy = 1, rot = 0;
      const idle = this.opts.anim && (m.animations || {}).idle;
      if (idle && idle.breath) { const b = Math.sin(t * 2 * Math.PI / idle.breath.period); sy = 1 + idle.breath.amp * b; ty = -idle.breath.amp * b * side * 0.4; }
      if (idle && idle.sway) rot = idle.sway.deg * Math.PI / 180 * Math.sin(t * 2 * Math.PI / idle.sway.period);
      if (this.react) {
        const k = (now / 1000 - this.react.t0) / this.react.spec.duration;
        if (k >= 1) this.react = null;
        else if (this.react.spec.type === 'hop') { const s = Math.sin(Math.PI * k); ty -= this.react.spec.height * side * s; sy *= 1 + 0.06 * s; sx *= 1 - 0.04 * s; }
        else if (this.react.spec.type === 'shake') tx += this.react.spec.amp * side * Math.sin(k * 40) * (1 - k);
      }
      // fit the framing rect in the square, pivot at its bottom centre: the avatar breathes from the shoulders
      const px = x + w / 2, py = y + h;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.translate((side - w) / 2 - x + px + tx, (side - h) / 2 - y + py + ty);
      ctx.rotate(rot); ctx.scale(sx, sy); ctx.translate(-px, -py);
      const src = mipFor(this.baked, scale);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, this.baked.width, this.baked.height);
      // effects live in source coordinates, on top of the bake
      for (const o of m.options) if (o.type === 'variant') {
        const val = o.values.find(v => v.id === this.config.options[o.id]);
        if (val && val.effect) {
          const place = Object.values(m.effects).find(e => e.type === val.effect.type);
          const colorOpt = m.options.find(q => q.type === 'color' && q.zones.includes(place.colorZone));
          EFFECTS[val.effect.type](ctx, place, colorOpt ? this.config.options[colorOpt.id] : '#ff5c9a', this.opts.anim ? t : 0, val.effect.motif);
        }
      }
    }
  }

  /** One requestAnimationFrame loop for every view on the page; reports draw cost. */
  class Ticker {
    constructor() { this.views = new Set(); this.stats = { frameMs: 0, views: 0 }; this.loop = this.loop.bind(this); this.running = false; }
    add(v) { this.views.add(v); if (!this.running) { this.running = true; requestAnimationFrame(this.loop); } return v; }
    remove(v) { this.views.delete(v); }
    loop(now) {
      const t0 = performance.now();
      for (const v of this.views) if (v.el.isConnected) v.draw(now); else this.views.delete(v);
      const dt = performance.now() - t0;
      this.stats.frameMs = this.stats.frameMs * 0.9 + dt * 0.1; this.stats.views = this.views.size;
      if (this.views.size) requestAnimationFrame(this.loop); else this.running = false;
    }
  }

  NS.renderer = { loadAvatar, bake, AvatarView, Ticker, EFFECTS };
})(typeof window !== 'undefined' ? window : globalThis);
