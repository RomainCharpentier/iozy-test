// Personnage 2D d'IozyTest (maquette) : une « poupée » SVG en calques, dessinée par code.
// Un seul squelette (tête, corps, bras) ; cheveux, yeux, bouche, tenue, accessoires et
// couleurs sont des calques interchangeables. Trois rendus du même personnage :
// « plat » (aplats néon), « anime » (contour et ombres en aplat), « pixel » (16 × 22).
// Rien ici n'est repris d'un autre jeu : formes et couleurs sont dessinées pour la maquette.
;(function () {
  // ---------- Palettes (contenu du personnage, pas la charte) ----------
  const SKIN = { porcelaine: '#ffe3d1', peche: '#f7c9a5', miel: '#e2a97f', cannelle: '#c4875c', cacao: '#8e5a3b', ebene: '#5c3825' }
  const HAIR = { nuit: '#2c2442', chatain: '#6e4229', blond: '#f0cd6a', rose: '#ff7ab8', bleu: '#5aa6ff', neige: '#ebe8f7', rouge: '#d8473c', menthe: '#5fd39a', violet: '#9d7bff' }
  const IRIS = { azur: '#3d8bff', jade: '#22b597', amethyste: '#9a5cff', ambre: '#d9822b', framboise: '#ff4f8b', noisette: '#6b4a2f' }
  const CLOTH = { rose: '#ff5c9a', cyan: '#35c9dc', violet: '#8f74ff', ambre: '#ffbf3c', vert: '#6fd67a', encre: '#2b2e57', blanc: '#f3f2fb', rouge: '#e5484d' }
  const INK = '#24163a'

  function mix(hex, other, t) {
    const a = parseInt(hex.slice(1), 16), b = parseInt(other.slice(1), 16)
    const ch = (v, s) => (v >> s) & 255
    const m = (s) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t)
    return '#' + ((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1)
  }
  const dark = (h, t = 0.22) => mix(h, '#1a1030', t)
  const light = (h, t = 0.35) => mix(h, '#ffffff', t)
  const pick = (table, key, fallback) => table[key] || (key && key.startsWith('#') ? key : table[fallback])

  let uid = 0

  // ---------- Calques ----------
  const backHair = {
    court: 'M58,112 C54,58 86,40 120,40 C154,40 186,58 182,112 C180,128 172,138 166,140 L74,140 C68,138 60,128 58,112 Z',
    carre: 'M54,110 C50,52 86,36 120,36 C154,36 190,52 186,110 L188,166 C172,176 152,174 142,168 L98,168 C88,174 68,176 52,166 Z',
    long: 'M54,108 C50,52 86,36 120,36 C154,36 190,52 186,108 L196,238 C178,252 152,250 140,242 L100,242 C88,250 62,252 44,238 Z',
    couettes: 'M58,112 C54,58 86,40 120,40 C154,40 186,58 182,112 C180,128 172,138 166,140 L74,140 C68,138 60,128 58,112 Z',
    queue: 'M58,112 C54,58 86,40 120,40 C154,40 186,58 182,112 C180,128 172,138 166,140 L74,140 C68,138 60,128 58,112 Z',
    pique: 'M60,104 L40,72 L70,74 L60,36 L94,56 L102,18 L124,48 L146,16 L152,54 L184,36 L174,74 L202,72 L180,104 C178,124 170,136 164,140 L76,140 C68,136 62,124 60,104 Z',
  }
  const extraBack = {
    couettes: [
      'M70,78 C34,86 20,150 32,210 C38,234 58,226 56,204 C50,164 56,124 82,96 Z',
      'M170,78 C206,86 220,150 208,210 C202,234 182,226 184,204 C190,164 184,124 158,96 Z',
    ],
    queue: ['M150,56 C206,52 220,128 198,198 C192,218 172,214 178,192 C190,148 184,102 146,84 Z'],
  }
  const fringe = {
    court: 'M60,114 C56,58 86,44 120,44 C154,44 184,58 180,114 L176,104 C172,84 152,76 132,84 L138,70 C116,80 92,80 78,92 L70,112 Z',
    carre: 'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L172,108 L168,84 L156,100 L148,78 L134,98 L124,74 L112,98 L100,76 L90,100 L78,82 L72,108 Z',
    long: 'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L174,110 C168,90 150,74 128,72 C134,82 134,90 130,96 C118,84 98,80 84,86 L68,110 Z',
    couettes: 'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L172,108 L168,84 L156,100 L148,78 L134,98 L124,74 L112,98 L100,76 L90,100 L78,82 L72,108 Z',
    queue: 'M60,114 C56,58 86,44 120,44 C154,44 184,58 180,114 L176,104 C172,84 152,76 132,84 L138,70 C116,80 92,80 78,92 L70,112 Z',
    pique: 'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L172,110 L170,80 L156,104 L150,70 L134,100 L124,62 L112,100 L98,66 L90,104 L74,78 L72,110 Z',
  }
  const sideLocks = {
    carre: ['M62,94 C56,122 58,152 66,170 L76,166 C70,142 70,118 76,100 Z', 'M178,94 C184,122 182,152 174,170 L164,166 C170,142 170,118 164,100 Z'],
    long: ['M62,94 C54,130 56,170 62,200 L74,194 C68,160 68,124 76,100 Z', 'M178,94 C186,130 184,170 178,200 L166,194 C172,160 172,124 164,100 Z'],
  }
  const HEAD = 'M62,106 C62,62 88,52 120,52 C152,52 178,62 178,106 C178,142 152,166 120,168 C88,166 62,142 62,106 Z'

  function eyes(o, ids) {
    const { style, iris, expr, stroke } = o
    const out = []
    const L = 97, R = 143, Y = 120
    const lashes = (x, flip) => {
      const s = flip ? -1 : 1
      return `<path d="M${x - 15 * s},${Y - 9} C${x - 8 * s},${Y - 19} ${x + 8 * s},${Y - 19} ${x + 16 * s},${Y - 10}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
        `<path d="M${x - 15 * s},${Y - 10} l${-5 * s},-5" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
    }
    const closed = (x) => `<path d="M${x - 12},${Y + 2} Q${x},${Y - 10} ${x + 12},${Y + 2}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`
    const sad = expr === 'triste'
    const one = (x, flip, i) => {
      if (expr === 'joie' || (expr === 'malice' && i === 1)) return closed(x)
      if (style === 'ronds') {
        return `<ellipse cx="${x}" cy="${Y}" rx="6.5" ry="8.5" fill="${INK}"/><circle cx="${x + 2.5}" cy="${Y - 3}" r="2.6" fill="#fff"/>`
      }
      const rx = style === 'amandes' ? 14 : 13, ry = style === 'amandes' ? 10 : 15
      const shape = style === 'amandes'
        ? `M${x - 14},${Y + 1} C${x - 8},${Y - 11} ${x + 8},${Y - 12} ${x + 14},${Y - 2} C${x + 8},${Y + 9} ${x - 8},${Y + 10} ${x - 14},${Y + 1} Z`
        : `M${x - rx},${Y} a${rx},${ry} 0 1,0 ${rx * 2},0 a${rx},${ry} 0 1,0 ${-rx * 2},0 Z`
      const cid = `${ids}-eye${i}`
      const small = expr === 'surpris'
      const ir = small ? 7 : 11
      return `<clipPath id="${cid}"><path d="${shape}"/></clipPath>` +
        `<path d="${shape}" fill="#fff"/>` +
        `<g clip-path="url(#${cid})">` +
        `<ellipse cx="${x}" cy="${Y + 1}" rx="${ir}" ry="${ir + 2}" fill="url(#${ids}-iris)"/>` +
        `<ellipse cx="${x}" cy="${Y + 1}" rx="${small ? 3 : 5}" ry="${small ? 4 : 7}" fill="${INK}"/>` +
        `<ellipse cx="${x}" cy="${Y - 12}" rx="16" ry="6" fill="${INK}" opacity=".25"/>` +
        `<circle cx="${x + 4}" cy="${Y - 5}" r="${small ? 2.5 : 4}" fill="#fff"/>` +
        `<circle cx="${x - 5}" cy="${Y + 7}" r="2" fill="#fff" opacity=".85"/>` +
        `</g>` + (stroke ? `<path d="${shape}" fill="none" stroke="${INK}" stroke-width="1.5" opacity=".5"/>` : '') +
        lashes(x, flip)
    }
    out.push(`<g class="eyes">${one(L, false, 0)}${one(R, true, 1)}</g>`)
    // Sourcils
    const brow = (x, flip) => {
      const s = flip ? -1 : 1
      // Le premier point est toujours le bout intérieur (côté nez)
      const up = expr === 'surpris' ? 6 : 0
      const inner = Y - 28 - up - (sad ? 6 : 0)
      const outer = Y - 25 - up + (sad ? 3 : 0)
      return `<path d="M${x - 12 * s},${inner} Q${x},${Y - 32 - up} ${x + 12 * s},${outer}" stroke="${o.browColor}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    }
    out.push(brow(L, true), brow(R, false))
    if (sad) out.push(`<path d="M${L + 10},${Y + 12} q-4,9 0,12 q4,-3 0,-12 Z" fill="#8fd8ff" stroke="#4aa8e0" stroke-width="1"/>`)
    return out.join('')
  }

  function mouth(expr) {
    const c = '#6b2235'
    switch (expr) {
      case 'joie': return `<path d="M107,144 Q120,164 133,144 Z" fill="${c}"/><ellipse cx="120" cy="154" rx="6" ry="3.6" fill="#ff7c9c"/>`
      case 'triste': return `<path d="M110,153 Q120,145 130,153" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`
      case 'surpris': return `<ellipse cx="120" cy="150" rx="5.5" ry="7" fill="${c}"/>`
      case 'malice': return `<path d="M110,146 Q115,152 120,146 Q125,152 130,146" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`
      default: return `<path d="M110,146 Q120,154 130,146" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    }
  }

  function outfit(o) {
    const c = o.cloth, sh = dark(c, 0.25), hi = light(c, 0.3)
    const sw = o.stroke ? `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"` : ''
    const torso = 'M80,252 C78,204 92,184 120,182 C148,184 162,204 160,252 Z'
    const parts = []
    if (o.style === 'marin') {
      parts.push(`<path d="${torso}" fill="${CLOTH.blanc}" ${sw}/>`)
      parts.push(`<path d="M90,188 L120,214 L150,188 L158,204 L120,230 L82,204 Z" fill="${c}" ${sw}/>`)
      parts.push(`<path d="M88,198 L120,222 L152,198" stroke="#fff" stroke-width="2.5" fill="none"/>`)
      parts.push(`<path d="M110,214 L130,214 L120,236 Z" fill="${CLOTH.rose}" ${sw}/>`)
    } else if (o.style === 'veste') {
      parts.push(`<path d="${torso}" fill="${c}" ${sw}/>`)
      parts.push(`<path d="M106,184 L120,228 L134,184 Z" fill="${CLOTH.blanc}"/>`)
      parts.push(`<path d="M106,184 L114,212 L104,206 Z M134,184 L126,212 L136,206 Z" fill="${sh}"/>`)
      parts.push(`<circle cx="120" cy="238" r="2.5" fill="${sh}"/>`)
    } else if (o.style === 'raye') {
      const cid = `${o.ids}-torso`
      parts.push(`<clipPath id="${cid}"><path d="${torso}"/></clipPath>`)
      parts.push(`<path d="${torso}" fill="${c}"/>`)
      parts.push(`<g clip-path="url(#${cid})">${[196, 212, 228, 244].map((y) => `<rect x="70" y="${y}" width="100" height="7" fill="${CLOTH.blanc}" opacity=".9"/>`).join('')}</g>`)
      parts.push(`<path d="${torso}" fill="none" ${sw}/>`)
      parts.push(`<path d="M106,183 Q120,194 134,183" stroke="${sh}" stroke-width="5" fill="none" stroke-linecap="round"/>`)
    } else if (o.style === 'tshirt') {
      parts.push(`<path d="${torso}" fill="${c}" ${sw}/>`)
      parts.push(`<path d="M108,183 Q120,196 132,183" fill="${o.skin}" stroke="${sh}" stroke-width="3"/>`)
      // Une note de musique imprimée
      parts.push(`<g fill="${hi}" opacity=".9"><circle cx="114" cy="230" r="5"/><circle cx="130" cy="226" r="5"/><path d="M118,230 V208 L134,204 V226 h-3 V209 l-10,2.5 V230 Z"/></g>`)
    } else {
      // Sweat à capuche
      parts.push(`<path d="${torso}" fill="${c}" ${sw}/>`)
      parts.push(`<path d="M90,190 C98,204 142,204 150,190 C142,178 98,178 90,190 Z" fill="${sh}" ${sw}/>`)
      parts.push(`<path d="M112,198 L110,220 M128,198 L130,220" stroke="${CLOTH.blanc}" stroke-width="2.5" stroke-linecap="round"/>`)
      parts.push(`<path d="M100,230 H140 V244 Q120,250 100,244 Z" fill="${sh}" opacity=".7"/>`)
    }
    if (o.shade) parts.push(`<path d="M146,196 C156,212 158,232 158,252 L146,252 Z" fill="${INK}" opacity=".12"/>`)
    return parts.join('')
  }

  function arms(o) {
    const sleeve = o.style === 'marin' ? CLOTH.blanc : o.cloth
    const sw = o.stroke ? INK : 'none'
    const arm = (x1, y1, x2, y2) =>
      (o.stroke ? `<path d="M${x1},${y1} L${x2},${y2}" stroke="${sw}" stroke-width="19" stroke-linecap="round"/>` : '') +
      `<path d="M${x1},${y1} L${x2},${y2}" stroke="${sleeve}" stroke-width="15" stroke-linecap="round"/>` +
      `<circle cx="${x2}" cy="${y2 + (y2 > y1 ? 6 : -6)}" r="8" fill="${o.skin}" ${o.stroke ? `stroke="${INK}" stroke-width="2.5"` : ''}/>`
    if (o.pose === 'victoire') return arm(90, 196, 62, 150) + arm(150, 196, 178, 150)
    if (o.pose === 'salut') return arm(90, 198, 84, 240) + arm(150, 196, 180, 156)
    return arm(90, 198, 84, 240) + arm(150, 198, 156, 240)
  }

  function accessory(name, o) {
    const sw = o.stroke ? `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"` : ''
    switch (name) {
      case 'casque':
        return `<path d="M52,118 C44,24 196,24 188,118" stroke="${INK}" stroke-width="9" fill="none" stroke-linecap="round"/>` +
          `<path d="M52,118 C44,24 196,24 188,118" stroke="${o.acc}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".9"/>` +
          `<rect x="40" y="98" width="22" height="38" rx="10" fill="${o.acc}" ${sw}/><rect x="178" y="98" width="22" height="38" rx="10" fill="${o.acc}" ${sw}/>` +
          `<rect x="46" y="106" width="6" height="22" rx="3" fill="#fff" opacity=".55"/><rect x="188" y="106" width="6" height="22" rx="3" fill="#fff" opacity=".55"/>`
      case 'chat':
        return `<path d="M70,72 L62,22 L102,50 Z" fill="${o.hair}" ${sw}/><path d="M74,62 L69,34 L92,50 Z" fill="#ff9cc3"/>` +
          `<path d="M170,72 L178,22 L138,50 Z" fill="${o.hair}" ${sw}/><path d="M166,62 L171,34 L148,50 Z" fill="#ff9cc3"/>`
      case 'couronne':
        return `<path d="M94,50 L98,20 L109,36 L120,14 L131,36 L142,20 L146,50 Z" fill="#ffcf5c" ${sw}/>` +
          `<circle cx="120" cy="40" r="4" fill="#ff5c9a"/><circle cx="104" cy="44" r="3" fill="#4fd8e8"/><circle cx="136" cy="44" r="3" fill="#4fd8e8"/>`
      case 'lunettes':
        return `<g fill="#bfe9ff" fill-opacity=".18" stroke="${INK}" stroke-width="3"><circle cx="97" cy="121" r="16"/><circle cx="143" cy="121" r="16"/></g><path d="M113,119 Q120,114 127,119" stroke="${INK}" stroke-width="3" fill="none"/>`
      case 'casquette':
        return `<path d="M62,84 C60,36 180,36 178,84 Z" fill="${o.acc}" ${sw}/><path d="M150,80 C178,74 202,80 210,90 L150,92 Z" fill="${dark(o.acc, 0.25)}" ${sw}/><circle cx="120" cy="44" r="4" fill="${dark(o.acc, 0.3)}"/>`
      case 'etoile':
        return `<path d="M164,58 l5,10 11,1.6 -8,7.8 1.9,11 -9.9,-5.2 -9.9,5.2 1.9,-11 -8,-7.8 11,-1.6 Z" fill="#ffcf5c" ${sw}/>`
      case 'aureole':
        return `<ellipse cx="120" cy="26" rx="32" ry="8" fill="none" stroke="#ffe08a" stroke-width="5"/><ellipse cx="120" cy="26" rx="32" ry="8" fill="none" stroke="#fff" stroke-width="1.5" opacity=".8"/>`
      case 'micro':
        return `<rect x="153" y="206" width="8" height="30" rx="3" fill="${INK}" transform="rotate(-18 157 221)"/><circle cx="151" cy="204" r="10" fill="#c9cce6" ${sw}/><path d="M144,201 h14 M144,206 h14" stroke="#8d91b5" stroke-width="1.5"/>`
      case 'meche':
        return `<path d="M120,46 C112,22 136,12 146,22 C132,20 126,30 126,46 Z" fill="${o.hair}" ${sw}/>`
      case 'blush':
        return ''
      default: return ''
    }
  }

  function background(bg, ids) {
    if (!bg || bg === 'aucun') return ''
    const tones = { rose: ['#ff5c9a', '#7a2c62'], cyan: ['#4fd8e8', '#1d4f6e'], violet: ['#a993ff', '#3e2f86'], ambre: ['#ffcf5c', '#8a4b16'], vert: ['#8fe388', '#1f5b3b'], aurore: ['#ff5c9a', '#4fd8e8'] }
    if (bg === 'scene') {
      return `<defs><radialGradient id="${ids}-spot" cx="50%" cy="0%" r="90%"><stop offset="0" stop-color="#fff6c8" stop-opacity=".55"/><stop offset=".6" stop-color="#a993ff" stop-opacity=".15"/><stop offset="1" stop-color="#0e0f1f" stop-opacity="0"/></radialGradient></defs>` +
        `<rect x="0" y="0" width="240" height="300" rx="28" fill="#161833"/><path d="M80,0 L160,0 L230,300 L10,300 Z" fill="url(#${ids}-spot)"/><ellipse cx="120" cy="284" rx="80" ry="10" fill="#000" opacity=".35"/>`
    }
    const [a, b] = tones[bg] || tones.rose
    return `<defs><linearGradient id="${ids}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>` +
      `<rect x="0" y="0" width="240" height="300" rx="28" fill="url(#${ids}-bg)" opacity="${bg === 'aurore' ? 0.85 : 0.6}"/>` +
      `<circle cx="196" cy="54" r="34" fill="#fff" opacity=".08"/><circle cx="40" cy="236" r="46" fill="#fff" opacity=".06"/>`
  }

  /**
   * Le personnage en SVG.
   * spec = { skin, hair, hairColor, eyes, iris, outfit, cloth, acc: [], accColor, expr, pose, bg }
   * render = 'plat' | 'anime' ; crop = 'corps' | 'buste' | 'tete'
   */
  function character(spec = {}, { render = 'anime', crop = 'corps', blink = false } = {}) {
    const ids = `pz${++uid}`
    const stroke = render === 'anime'
    const skin = pick(SKIN, spec.skin, 'peche')
    const hair = pick(HAIR, spec.hairColor, 'nuit')
    const hairStyle = backHair[spec.hair] ? spec.hair : 'court'
    const iris = pick(IRIS, spec.iris, 'azur')
    const cloth = pick(CLOTH, spec.cloth, 'rose')
    const acc = pick(CLOTH, spec.accColor, 'cyan')
    const expr = spec.expr || 'neutre'
    const accs = spec.acc || []
    const o = { stroke, shade: stroke, skin, hair, cloth, acc, style: spec.outfit || 'sweat', pose: spec.pose, ids }
    const sw = stroke ? `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"` : ''
    const viewBox = crop === 'tete' ? '42 8 156 170' : crop === 'buste' ? '30 6 180 220' : '0 0 240 300'
    const p = []
    p.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" class="pz${blink ? ' pz-blink' : ''}" role="img" aria-hidden="true">`)
    p.push(`<defs><linearGradient id="${ids}-iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark(iris, 0.45)}"/><stop offset=".55" stop-color="${iris}"/><stop offset="1" stop-color="${light(iris, 0.45)}"/></linearGradient></defs>`)
    p.push(background(spec.bg, ids))
    p.push('<g class="pz-body">')
    // Cheveux de derrière
    for (const d of extraBack[hairStyle] || []) p.push(`<path d="${d}" fill="${dark(hair, 0.08)}" ${sw}/>`)
    if (hairStyle === 'couettes') p.push(`<circle cx="72" cy="90" r="7" fill="${acc}" ${sw}/><circle cx="168" cy="90" r="7" fill="${acc}" ${sw}/>`)
    if (hairStyle === 'queue') p.push(`<circle cx="152" cy="76" r="7" fill="${acc}" ${sw}/>`)
    p.push(`<path d="${backHair[hairStyle]}" fill="${dark(hair, 0.12)}" ${sw}/>`)
    // Jambes et chaussures
    p.push(`<rect x="100" y="246" width="17" height="32" rx="6" fill="#2b2e57" ${sw}/><rect x="123" y="246" width="17" height="32" rx="6" fill="#2b2e57" ${sw}/>`)
    p.push(`<ellipse cx="107" cy="282" rx="14" ry="7" fill="#f3f2fb" ${sw}/><ellipse cx="133" cy="282" rx="14" ry="7" fill="#f3f2fb" ${sw}/>`)
    // Bras derrière la tenue, puis la tenue
    // Bras levés : dessinés après les cheveux, sinon une chevelure longue les cache
    const raised = o.pose === 'victoire' || o.pose === 'salut'
    if (!raised) p.push(arms(o))
    p.push(outfit(o))
    // Cou
    p.push(`<path d="M110,158 L110,184 Q120,190 130,184 L130,158 Z" fill="${dark(skin, 0.12)}" ${sw}/>`)
    // Tête
    p.push(`<ellipse cx="63" cy="118" rx="8" ry="11" fill="${skin}" ${sw}/><ellipse cx="177" cy="118" rx="8" ry="11" fill="${skin}" ${sw}/>`)
    p.push(`<path d="${HEAD}" fill="${skin}" ${sw}/>`)
    // Ombre portée de la frange, gardée dans la tête
    if (stroke) p.push(`<clipPath id="${ids}-head"><path d="${HEAD}"/></clipPath><g clip-path="url(#${ids}-head)"><path d="${fringe[hairStyle]}" transform="translate(0,7)" fill="${dark(skin, 0.16)}"/></g>`)
    // Visage
    p.push(`<ellipse cx="84" cy="141" rx="10" ry="5" fill="#ff6b9a" opacity=".32"/><ellipse cx="156" cy="141" rx="10" ry="5" fill="#ff6b9a" opacity=".32"/>`)
    p.push(`<path d="M119,133 l2,4" stroke="${dark(skin, 0.3)}" stroke-width="2" stroke-linecap="round"/>`)
    p.push(eyes({ style: spec.eyes || 'grands', iris, expr, stroke, browColor: dark(hair, 0.35) }, ids))
    p.push(mouth(expr))
    // Mèches devant les oreilles, frange
    for (const d of sideLocks[hairStyle] || []) p.push(`<path d="${d}" fill="${hair}" ${sw}/>`)
    p.push(`<path d="${fringe[hairStyle]}" fill="${hair}" ${sw}/>`)
    p.push(`<path d="M82,62 C98,52 132,50 156,60" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".32"/>`)
    p.push(`<path d="M92,72 l8,-4 M140,66 l9,3" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".28"/>`)
    if (raised) p.push(arms(o))
    for (const a of accs) p.push(accessory(a, o))
    p.push('</g></svg>')
    return p.join('')
  }

  // ---------- Pixel (16 × 22, contour automatique) ----------
  const PIXEL_MAP = [
    '................',
    '....hhhhhhhh....',
    '...hhhhhhhhhh...',
    '..hhhhhhhhhhhh..',
    '..hhhhhhhhhhhh..',
    '.hhhhshhhhshhhh.',
    '.hhsssssssssshh.',
    '.hhswessssewshh.',
    '.hhseesssseeshh.',
    '.hhsbssssssbshh.',
    '.hhssssmmsssshh.',
    '..h.ssssssss.h..',
    '....ssssssss....',
    '......ssss......',
    '...oooooooooo...',
    '..oooooooooooo..',
    '.soooooooooooos.',
    '.s.oooooooooo.s.',
    '...oooooooooo...',
    '....pppppppp....',
    '....ppp..ppp....',
    '...kkkk..kkkk...',
  ]
  function pixel(spec = {}, { size = 8 } = {}) {
    const pal = {
      h: pick(HAIR, spec.hairColor, 'nuit'), s: pick(SKIN, spec.skin, 'peche'), w: '#ffffff', e: pick(IRIS, spec.iris, 'azur'),
      b: '#ff8db0', m: '#6b2235', o: pick(CLOTH, spec.cloth, 'rose'), p: '#2b2e57', k: '#f3f2fb', a: pick(CLOTH, spec.accColor, 'cyan'),
    }
    const grid = PIXEL_MAP.map((r) => r.split(''))
    if ((spec.acc || []).includes('casque')) {
      for (let x = 2; x <= 13; x++) grid[0][x] = grid[0][x] === '.' && x > 3 && x < 12 ? 'a' : grid[0][x]
      for (const y of [6, 7, 8]) { grid[y][0] = 'a'; grid[y][15] = 'a' }
      for (const y of [1, 2, 3, 4, 5]) { grid[y][y < 3 ? 3 - y + 1 : 1] = grid[y][y < 3 ? 3 - y + 1 : 1] === '.' ? 'a' : grid[y][y < 3 ? 3 - y + 1 : 1] }
    }
    const W = 16, H = PIXEL_MAP.length
    const filled = (x, y) => y >= 0 && y < H && x >= 0 && x < W && grid[y][x] !== '.'
    let rects = ''
    for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
      if (filled(x, y)) rects += `<rect x="${x + 1}" y="${y + 1}" width="1.02" height="1.02" fill="${pal[grid[y][x]]}"/>`
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) rects += `<rect x="${x + 1}" y="${y + 1}" width="1.02" height="1.02" fill="${INK}"/>`
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W + 2} ${H + 2}" width="${(W + 2) * size}" height="${(H + 2) * size}" shape-rendering="crispEdges" class="pz pz-pixel" aria-hidden="true">${rects}</svg>`
  }

  window.Personnage = { character, pixel, SKIN, HAIR, IRIS, CLOTH }

  // Remplit les <div data-pz='{"spec":…}' data-render="anime" data-crop="buste">
  function fill(root = document) {
    for (const el of root.querySelectorAll('[data-pz]')) {
      const spec = JSON.parse(el.getAttribute('data-pz') || '{}')
      const render = el.getAttribute('data-render') || 'anime'
      el.innerHTML = render === 'pixel'
        ? pixel(spec, { size: Number(el.getAttribute('data-size') || 6) })
        : character(spec, { render, crop: el.getAttribute('data-crop') || 'corps', blink: el.hasAttribute('data-blink') })
    }
  }
  window.Personnage.fill = fill
  if (document.readyState !== 'loading') fill()
  else document.addEventListener('DOMContentLoaded', () => fill())
})()
