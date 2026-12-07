// Zone recolouring that keeps the artist's shading: each pixel keeps its place in the value ramp of its zone.
// Works on raw RGBA arrays (browser ImageData or decoded PNG in Node); no DOM here.
(function (root) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  // sRGB 0..255 → OKLab, through an 8-bit lookup for speed
  const LIN = new Float32Array(256).map((_, i) => lin(i / 255));
  function rgbToLab(r, g, b, out) {
    const R = LIN[r], G = LIN[g], B = LIN[b];
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    out[0] = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    out[1] = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    out[2] = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return out;
  }
  function labToRgb(L, a, b, out) {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    const s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    const R = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const G = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const B = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    out[0] = Math.round(255 * gam(Math.min(1, Math.max(0, R))));
    out[1] = Math.round(255 * gam(Math.min(1, Math.max(0, G))));
    out[2] = Math.round(255 * gam(Math.min(1, Math.max(0, B))));
    return out;
  }
  function hexToLch(hex) {
    const n = parseInt(hex.slice(1), 16), o = rgbToLab((n >> 16) & 255, (n >> 8) & 255, n & 255, [0, 0, 0]);
    return { L: o[0], C: Math.hypot(o[1], o[2]), h: Math.atan2(o[2], o[1]) };
  }

  /**
   * Builds the per-zone transform from the colour the artist painted (source) to the colour the player chose (target).
   * Lightness: piecewise map that keeps black at black and white at white and moves the zone's mid-tone,
   * so ink, shadows and highlights keep their order and contrast. Chroma: scaled. Hue: rotated.
   */
  function zoneTransform(sourceHex, targetHex, opts = {}) {
    const s = hexToLch(sourceHex), t = hexToLch(targetHex);
    const keep = opts.keepValue ?? 0; // 0 = follow target value fully, 1 = keep the artist's values
    const Lt = t.L * (1 - keep) + s.L * keep;
    const cRatio = s.C > 0.025 ? t.C / s.C : 0;
    return {
      Ls: s.L, Lt, dh: t.h - s.h, cRatio, tC: t.C, th: t.h, neutralSource: s.C <= 0.025,
      inkProtect: opts.inkProtect ?? 0.16,
    };
  }

  /**
   * recolor(pixels, width, height, zones, out)
   *  pixels: RGBA Uint8 array of the artwork; out: same size, written.
   *  zones: [{ weights: Uint8Array|Float32Array (0..255 or 0..1) per pixel, t: zoneTransform(...) }]
   * Zones are applied in order; weights are soft so painted edges stay soft.
   */
  function recolor(pixels, width, height, zones, out) {
    const lab = [0, 0, 0], rgb = [0, 0, 0];
    const n = width * height;
    out.set(pixels);
    for (let i = 0; i < n; i++) {
      const p = i * 4;
      if (pixels[p + 3] === 0) continue;
      const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
      let sumW = 0, dr = 0, dg = 0, db = 0, labDone = false, L = 0, C = 0, h = 0;
      for (const z of zones) {
        let w = z.weights[i];
        if (w === 0) continue;
        if (z.scale255) w /= 255;
        w *= z.strength ?? 1;
        if (!labDone) { rgbToLab(r, g, b, lab); L = lab[0]; C = Math.hypot(lab[1], lab[2]); h = Math.atan2(lab[2], lab[1]); labDone = true; }
        const t = z.t;
        // ink protection: near-black linework keeps its value whatever the target
        const ink = t.inkProtect > 0 ? Math.min(1, Math.max(0, (L - t.inkProtect * 0.5) / (t.inkProtect * 0.5))) : 1;
        let L2 = L <= t.Ls ? L * t.Lt / t.Ls : 1 - (1 - L) * (1 - t.Lt) / (1 - t.Ls);
        L2 = L + (L2 - L) * ink;
        let C2, h2;
        if (t.neutralSource) { C2 = t.tC * Math.min(1.4, L2 / Math.max(0.05, t.Lt)); h2 = t.th; }
        else { C2 = Math.min(0.37, C * t.cRatio); h2 = h + t.dh; }
        labToRgb(L2, C2 * Math.cos(h2), C2 * Math.sin(h2), rgb);
        // every zone is computed from the original pixel, then blended by weight (overlapping soft edges stay correct)
        dr += (rgb[0] - r) * w; dg += (rgb[1] - g) * w; db += (rgb[2] - b) * w; sumW += w;
      }
      if (sumW === 0) continue;
      const k = sumW > 1 ? 1 / sumW : 1;
      out[p] = r + dr * k; out[p + 1] = g + dg * k; out[p + 2] = b + db * k;
    }
    return out;
  }

  const api = { rgbToLab, labToRgb, hexToLch, zoneTransform, recolor };
  if (typeof module !== 'undefined') module.exports = api; else (root.IozyAvatar = root.IozyAvatar || {}).recolor = api;
})(typeof window !== 'undefined' ? window : globalThis);
