// Maquettes « personnage en volume » : trois rendus dessinés pour la comparaison (figurine
// vinyle, socle isométrique, papier découpé). Dessin fait main pour la maquette, pas le
// code de l'app. Chaque <div data-vol='{...}' data-style="vinyle|iso|papier"> est rempli.
(function () {
  let seq = 0

  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16)
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
      Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))
    )
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
  }

  const PEOPLE = {
    lea: { skin: '#f7c9a5', hair: '#ff7ab8', style: 'long', cloth: '#8f74ff', iris: '#9a5cff', acc: '#4fd8e8' },
    paul: { skin: '#c98c62', hair: '#4a2f22', style: 'court', cloth: '#2fb5c9', iris: '#3e8f5a', acc: '#ffcf5c' },
    mina: { skin: '#f2d2b6', hair: '#1f1d2e', style: 'chignon', cloth: '#ffb347', iris: '#6a4a2a', acc: '#ff5c9a' },
    theo: { skin: '#ffd9bf', hair: '#ffd25c', style: 'pique', cloth: '#5ccf7a', iris: '#3a6fd8', acc: '#a993ff' },
  }

  // ---------- Formes communes (vue de face, viewBox 240 × 300) ----------
  function shapes(p, o) {
    const dx = (o.turn || 0) * 16
    const pose = o.pose || 'repos'
    const armL = pose === 'victoire' ? 'M86 182 Q54 172 36 146' : 'M86 182 Q74 206 70 232'
    const armR =
      pose === 'victoire' ? 'M154 182 Q186 172 204 146' : pose === 'salut' ? 'M154 182 Q178 166 190 136' : 'M154 182 Q166 206 170 232'
    const handL = pose === 'victoire' ? [34, 142] : [70, 234]
    const handR = pose === 'victoire' ? [206, 142] : pose === 'salut' ? [191, 133] : [170, 234]
    const backHair = {
      long: 'M54 104 C46 60 194 60 186 104 C196 150 192 186 182 206 C170 214 156 206 150 196 L90 196 C84 206 70 214 58 206 C48 186 44 150 54 104 Z',
      court: 'M54 106 C46 52 194 52 186 106 C188 128 178 140 170 142 L70 142 C62 140 52 128 54 106 Z',
      chignon: 'M54 106 C46 52 194 52 186 106 C188 128 178 140 170 142 L70 142 C62 140 52 128 54 106 Z',
      pique: 'M56 108 C48 56 192 56 184 108 L178 132 L62 132 Z',
    }[p.style]
    const fringe = {
      long: 'M50 104 C46 34 194 34 190 104 C178 80 162 72 150 80 C140 66 118 64 106 78 C94 68 70 74 62 100 Z',
      court: 'M52 102 C48 36 192 36 188 102 C176 84 158 78 146 86 C136 74 112 72 102 84 C90 76 68 82 60 100 Z',
      chignon: 'M52 100 C50 40 190 40 188 100 C178 82 150 72 120 76 C92 72 64 82 52 100 Z',
      pique: 'M50 104 L56 50 L76 70 L84 28 L104 58 L120 20 L136 58 L156 28 L164 70 L184 50 L190 104 C176 86 158 80 146 88 C134 76 108 76 96 88 C84 80 64 86 50 104 Z',
    }[p.style]
    const mouth = {
      joie: `<path d="M${108 + dx} 130 Q${120 + dx} 146 ${132 + dx} 130 Z" fill="#5a2340"/><ellipse cx="${120 + dx}" cy="139" rx="5" ry="3" fill="#ff8fa8"/>`,
      neutre: `<path d="M${112 + dx} 134 Q${120 + dx} 139 ${128 + dx} 134" fill="none" stroke="#5a2340" stroke-width="3" stroke-linecap="round"/>`,
      triste: `<path d="M${111 + dx} 138 Q${120 + dx} 130 ${129 + dx} 138" fill="none" stroke="#5a2340" stroke-width="3" stroke-linecap="round"/>`,
      surpris: `<ellipse cx="${120 + dx}" cy="136" rx="6" ry="8" fill="#5a2340"/>`,
    }[o.expr || 'joie']
    return { dx, armL, armR, handL, handR, backHair, fringe, mouth }
  }

  function eyes(p, o, s, flat) {
    const dx = s.dx
    const lids = o.expr === 'triste'
    const out = []
    ;[
      [94, 0],
      [146, 1],
    ].forEach(([x, i]) => {
      const far = (o.turn || 0) > 0 ? i === 0 : (o.turn || 0) < 0 ? i === 1 : false
      const rx = far ? 10 : 13
      const cx = x + dx * (far ? 0.6 : 1)
      if (flat) {
        out.push(`<ellipse cx="${cx}" cy="108" rx="${rx}" ry="16" fill="#241a3d"/>`)
        out.push(`<ellipse cx="${cx}" cy="113" rx="${rx - 3}" ry="9" fill="${p.iris}"/>`)
      } else {
        out.push(`<ellipse cx="${cx}" cy="108" rx="${rx}" ry="16" fill="url(#${o.id}-eye)"/>`)
      }
      out.push(`<circle cx="${cx - 4}" cy="101" r="5" fill="#fff"/>`)
      out.push(`<circle cx="${cx + 5}" cy="115" r="2.4" fill="#fff" opacity=".9"/>`)
      if (lids)
        out.push(`<path d="M${cx - rx - 2} 104 Q${cx} 92 ${cx + rx + 2} 104 L${cx + rx + 2} 90 L${cx - rx - 2} 90 Z" fill="${p.skin}"/>`)
    })
    // Sourcils
    out.push(
      `<path d="M${82 + dx} 86 Q${94 + dx} 80 ${106 + dx} 86 M${134 + dx} 86 Q${146 + dx} 80 ${158 + dx} 86" stroke="${shade(p.hair, -0.35)}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    )
    return out.join('')
  }

  function flames(id) {
    return `<g filter="url(#${id}-glow)" opacity=".95">
      <path d="M40 270 C20 220 50 200 46 150 C70 180 72 120 96 100 C92 140 120 150 116 190 C140 160 150 120 146 90 C176 120 170 170 160 200 C180 180 196 170 200 140 C220 190 210 240 196 270 Z" fill="url(#${id}-fire)"/>
    </g>`
  }

  // ---------- A · Figurine vinyle (volume par dégradés et reflets) ----------
  function vinyle(p, o) {
    const id = o.id
    const s = shapes(p, o)
    const sk = p.skin, hr = p.hair, cl = p.cloth, ac = p.acc
    const defs = `<defs>
      <radialGradient id="${id}-skin" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${shade(sk, 0.45)}"/><stop offset=".55" stop-color="${sk}"/><stop offset="1" stop-color="${shade(sk, -0.28)}"/></radialGradient>
      <radialGradient id="${id}-hair" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="${shade(hr, 0.4)}"/><stop offset=".5" stop-color="${hr}"/><stop offset="1" stop-color="${shade(hr, -0.45)}"/></radialGradient>
      <radialGradient id="${id}-cloth" cx=".35" cy=".25" r=".95"><stop offset="0" stop-color="${shade(cl, 0.35)}"/><stop offset=".55" stop-color="${cl}"/><stop offset="1" stop-color="${shade(cl, -0.45)}"/></radialGradient>
      <linearGradient id="${id}-arm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(cl, 0.2)}"/><stop offset="1" stop-color="${shade(cl, -0.35)}"/></linearGradient>
      <radialGradient id="${id}-acc" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${shade(ac, 0.55)}"/><stop offset=".5" stop-color="${ac}"/><stop offset="1" stop-color="${shade(ac, -0.45)}"/></radialGradient>
      <linearGradient id="${id}-eye" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1230"/><stop offset=".55" stop-color="${shade(p.iris, -0.35)}"/><stop offset="1" stop-color="${shade(p.iris, 0.25)}"/></linearGradient>
      <linearGradient id="${id}-rim" x1="0" y1="0" x2="1" y2="0"><stop offset=".55" stop-color="#4fd8e8" stop-opacity="0"/><stop offset="1" stop-color="#9ff4ff" stop-opacity=".85"/></linearGradient>
      <linearGradient id="${id}-pants" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3b3f78"/><stop offset="1" stop-color="#1c1e3f"/></linearGradient>
      <radialGradient id="${id}-shoe" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9bce0"/></radialGradient>
      <radialGradient id="${id}-fire" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".35" stop-color="#ffb347"/><stop offset=".75" stop-color="#ff5c3a"/><stop offset="1" stop-color="#ff5c3a" stop-opacity="0"/></radialGradient>
      <filter id="${id}-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
      <filter id="${id}-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
      <filter id="${id}-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
    </defs>`
    const [hlx, hly] = s.handL, [hrx, hry] = s.handR
    const bun = p.style === 'chignon' ? `<circle cx="146" cy="40" r="22" fill="url(#${id}-hair)"/><ellipse cx="138" cy="32" rx="8" ry="4.5" fill="#fff" opacity=".35"/>` : ''
    const body = `
      ${o.fire ? flames(id) : ''}
      <ellipse cx="120" cy="284" rx="66" ry="11" fill="#000" opacity=".5" filter="url(#${id}-blur)"/>
      <rect x="95" y="236" width="20" height="40" rx="10" fill="url(#${id}-pants)"/>
      <rect x="125" y="236" width="20" height="40" rx="10" fill="url(#${id}-pants)"/>
      <ellipse cx="103" cy="279" rx="16" ry="9" fill="url(#${id}-shoe)"/><ellipse cx="139" cy="279" rx="16" ry="9" fill="url(#${id}-shoe)"/>
      <path d="${s.backHair}" fill="url(#${id}-hair)"/>
      <path d="${s.armL}" stroke="url(#${id}-arm)" stroke-width="24" stroke-linecap="round" fill="none"/>
      <path d="M82 178 Q82 165 97 164 L143 164 Q158 165 158 178 L166 236 Q168 252 151 252 L89 252 Q72 252 74 236 Z" fill="url(#${id}-cloth)"/>
      <path d="M96 214 L144 214 L148 240 L92 240 Z" fill="${shade(cl, -0.25)}" opacity=".55"/>
      <path d="M100 168 Q120 186 140 168" stroke="${shade(cl, -0.4)}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
      <ellipse cx="102" cy="182" rx="12" ry="18" fill="#fff" opacity=".14" filter="url(#${id}-soft)"/>
      <path d="${s.armR}" stroke="url(#${id}-arm)" stroke-width="24" stroke-linecap="round" fill="none"/>
      <circle cx="${hlx}" cy="${hly}" r="12" fill="url(#${id}-skin)"/><circle cx="${hrx}" cy="${hry}" r="12" fill="url(#${id}-skin)"/>
      <ellipse cx="120" cy="166" rx="34" ry="10" fill="#1a1030" opacity=".45" filter="url(#${id}-soft)"/>`
    const head = `
      ${bun}
      <ellipse cx="120" cy="100" rx="70" ry="64" fill="url(#${id}-skin)"/>
      <ellipse cx="120" cy="100" rx="70" ry="64" fill="none" stroke="url(#${id}-rim)" stroke-width="3"/>
      <ellipse cx="${82 + s.dx}" cy="128" rx="11" ry="6" fill="#ff7f9f" opacity=".5" filter="url(#${id}-soft)"/>
      <ellipse cx="${158 + s.dx}" cy="128" rx="11" ry="6" fill="#ff7f9f" opacity=".5" filter="url(#${id}-soft)"/>
      ${eyes(p, o, s, false)}
      <ellipse cx="${120 + s.dx}" cy="122" rx="3" ry="2" fill="${shade(sk, -0.3)}" opacity=".6"/>
      ${s.mouth}
      <path d="${s.fringe}" fill="url(#${id}-hair)" transform="translate(${s.dx * 0.35} 0)"/>
      <path d="M84 64 Q120 46 156 64" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".38" transform="translate(${s.dx * 0.35} 0)"/>
      <ellipse cx="88" cy="58" rx="12" ry="7" fill="#fff" opacity=".45" transform="rotate(-25 88 58) translate(${s.dx * 0.35} 0)"/>`
    const cupL = (o.turn || 0) > 0 ? 1.12 : (o.turn || 0) < 0 ? 0.86 : 1
    const cupR = (o.turn || 0) > 0 ? 0.86 : (o.turn || 0) < 0 ? 1.12 : 1
    const phones = `
      <path d="M48 100 C44 20 196 20 192 100" stroke="url(#${id}-acc)" stroke-width="10" fill="none" stroke-linecap="round"/>
      
      <g transform="translate(46 104) scale(${cupL}) translate(-46 -104)"><rect x="32" y="82" width="28" height="44" rx="12" fill="url(#${id}-acc)"/><rect x="36" y="88" width="8" height="26" rx="4" fill="#fff" opacity=".45"/></g>
      <g transform="translate(194 104) scale(${cupR}) translate(-194 -104)"><rect x="180" y="82" width="28" height="44" rx="12" fill="url(#${id}-acc)"/><rect x="184" y="88" width="8" height="26" rx="4" fill="#fff" opacity=".45"/></g>`
    return { defs, body, head, phones }
  }

  function svgOf(content, viewBox) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" class="vol-svg">${content}</svg>`
  }

  const HEAD_BOX = '24 14 192 176'

  function drawVinyle(p, o) {
    const v = vinyle(p, o)
    if (o.crop === 'tete') return svgOf(v.defs + v.head + v.phones, HEAD_BOX)
    return svgOf(v.defs + v.body + v.head + v.phones, '0 0 240 300')
  }

  // ---------- B · Socle isométrique ----------
  function tile(id, cx, cy, w, opt = {}) {
    const h = w / 2, d = opt.depth ?? 20
    const top = `M${cx} ${cy - h / 2} L${cx + w / 2} ${cy} L${cx} ${cy + h / 2} L${cx - w / 2} ${cy} Z`
    const left = `M${cx - w / 2} ${cy} L${cx} ${cy + h / 2} L${cx} ${cy + h / 2 + d} L${cx - w / 2} ${cy + d} Z`
    const right = `M${cx + w / 2} ${cy} L${cx} ${cy + h / 2} L${cx} ${cy + h / 2 + d} L${cx + w / 2} ${cy + d} Z`
    const glow = opt.glow || '#ff5c9a'
    return `<g>
      <path d="${left}" fill="${opt.left || '#1d2044'}"/>
      <path d="${right}" fill="${opt.right || '#14162f'}"/>
      <path d="${top}" fill="url(#${id}-tile)"/>
      <path d="M${cx - w / 2} ${cy} L${cx} ${cy - h / 2} L${cx + w / 2} ${cy}" stroke="${glow}" stroke-width="2" fill="none" opacity="${opt.lit ? 0.95 : 0.35}"/>
      <path d="M${cx - w / 2} ${cy} L${cx} ${cy + h / 2} L${cx + w / 2} ${cy}" stroke="#fff" stroke-width="1" fill="none" opacity=".12"/>
      ${opt.label ? `<text x="0" y="0" transform="matrix(0.894 0.447 0 1 ${cx - w / 2 + 14} ${cy + 15})" font-family="PJS, sans-serif" font-weight="700" font-size="${opt.labelSize || 13}" fill="#eef0ff" opacity=".9">${opt.label}</text>` : ''}
      ${opt.score ? `<text x="0" y="0" transform="matrix(0.894 -0.447 0 1 ${cx + 12} ${cy + h / 2 + 14})" font-family="PJS, sans-serif" font-weight="800" font-size="${opt.labelSize || 13}" fill="${glow}">${opt.score}</text>` : ''}
    </g>`
  }

  function tileDefs(id, lit) {
    return `<linearGradient id="${id}-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lit ? '#4a3a7a' : '#2f3364'}"/><stop offset="1" stop-color="${lit ? '#2b2350' : '#20234a'}"/></linearGradient>`
  }

  function drawIso(p, o) {
    const v = vinyle(p, { ...o, turn: o.turn ?? 0.6 })
    if (o.crop === 'tete') return svgOf(v.defs + v.head + v.phones, HEAD_BOX)
    const id = o.id
    const t = tile(id, 120, 300, 200, { depth: 26, lit: true, label: o.name || 'Léa', score: o.score })
    const fig = `<g transform="translate(36 100) scale(0.7)">${v.body}${v.head}${v.phones}</g>`
    return svgOf(`<defs>${tileDefs(id, true)}</defs>${v.defs}${t}${fig}`, '0 70 240 330')
  }

  // ---------- C · Papier découpé (calques en relief) ----------
  function paperLayers(p, o) {
    const id = o.id
    const s = shapes(p, o)
    const sk = p.skin, hr = p.hair, cl = p.cloth, ac = p.acc
    const cut = `stroke="#fff" stroke-width="3" stroke-linejoin="round"`
    const defs = `<defs>
      <filter id="${id}-ps" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="3" dy="4" stdDeviation="1.2" flood-color="#08071a" flood-opacity=".45"/></filter>
      <filter id="${id}-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" result="n"/><feColorMatrix in="n" type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .1"/></feComponentTransfer><feComposite in2="SourceGraphic" operator="in"/></filter>
    </defs>`
    const [hlx, hly] = s.handL, [hrx, hry] = s.handR
    const bun = p.style === 'chignon' ? `<circle cx="146" cy="40" r="22" fill="${hr}" ${cut}/>` : ''
    const back = `<g filter="url(#${id}-ps)">
      <ellipse cx="120" cy="284" rx="60" ry="9" fill="#000" opacity=".35"/>
      <path d="${s.backHair}" fill="${shade(hr, -0.2)}" ${cut}/>
      <rect x="95" y="236" width="20" height="40" rx="10" fill="#2c2f5e" ${cut}/><rect x="125" y="236" width="20" height="40" rx="10" fill="#2c2f5e" ${cut}/>
      <ellipse cx="103" cy="279" rx="16" ry="9" fill="#eceeff" ${cut}/><ellipse cx="139" cy="279" rx="16" ry="9" fill="#eceeff" ${cut}/>
    </g>`
    const body = `<g filter="url(#${id}-ps)">
      <path d="${s.armL}" stroke="#fff" stroke-width="30" stroke-linecap="round" fill="none"/>
      <path d="${s.armL}" stroke="${shade(cl, -0.15)}" stroke-width="24" stroke-linecap="round" fill="none"/>
      <path d="M82 178 Q82 165 97 164 L143 164 Q158 165 158 178 L166 236 Q168 252 151 252 L89 252 Q72 252 74 236 Z" fill="${cl}" ${cut}/>
      <path d="M96 214 L144 214 L148 240 L92 240 Z" fill="${shade(cl, -0.2)}"/>
      <path d="${s.armR}" stroke="#fff" stroke-width="30" stroke-linecap="round" fill="none"/>
      <path d="${s.armR}" stroke="${shade(cl, -0.15)}" stroke-width="24" stroke-linecap="round" fill="none"/>
      <circle cx="${hlx}" cy="${hly}" r="12" fill="${sk}" ${cut}/><circle cx="${hrx}" cy="${hry}" r="12" fill="${sk}" ${cut}/>
    </g>`
    const head = `<g filter="url(#${id}-ps)">${bun}<ellipse cx="120" cy="100" rx="70" ry="64" fill="${sk}" ${cut}/></g>`
    const face = `<g>
      <ellipse cx="${82 + s.dx}" cy="128" rx="11" ry="6" fill="#ff9fb6"/><ellipse cx="${158 + s.dx}" cy="128" rx="11" ry="6" fill="#ff9fb6"/>
      ${eyes(p, o, s, true)}${s.mouth}</g>`
    const front = `<g filter="url(#${id}-ps)">
      <path d="${s.fringe}" fill="${hr}" ${cut}/>
      <path d="M48 100 C44 20 196 20 192 100" stroke="#fff" stroke-width="15" fill="none" stroke-linecap="round"/>
      <path d="M48 100 C44 20 196 20 192 100" stroke="${ac}" stroke-width="10" fill="none" stroke-linecap="round"/>
      <rect x="32" y="82" width="28" height="44" rx="12" fill="${ac}" ${cut}/><rect x="180" y="82" width="28" height="44" rx="12" fill="${ac}" ${cut}/>
    </g>`
    return { defs, back, body, head, face, front }
  }

  function drawPapier(p, o, el) {
    const L = paperLayers(p, o)
    if (o.crop === 'tete') return svgOf(L.defs + L.head + L.face + L.front, HEAD_BOX)
    // Calques séparés en profondeur : la perspective CSS fait le relief
    const z = [0, 14, 26, 38, 50]
    const parts = [L.back, L.body, L.head, L.face, L.front]
    el.classList.add('vol-paper')
    return `<div class="vol-paper-card" style="--tilt:${o.tilt ?? -20}deg">` +
      parts.map((part, i) => `<div class="vol-layer" style="transform:translateZ(${z[i]}px)">${svgOf(L.defs.replace(/id="/g, `id="l${i}`).replace(/url\(#/g, `url(#l${i}`) + part.replace(/url\(#/g, `url(#l${i}`), '0 0 240 300')}</div>`).join('') +
      `</div>`
  }

  const DRAW = { vinyle: drawVinyle, iso: drawIso, papier: drawPapier }

  window.volDraw = function (style, who, opts = {}) {
    seq += 1
    const p = typeof who === 'string' ? PEOPLE[who] : who
    return DRAW[style](p, { id: `v${seq}`, ...opts }, opts.el || document.createElement('div'))
  }
  window.volTile = function (cx, cy, w, opt) {
    seq += 1
    const id = `t${seq}`
    return `<defs>${tileDefs(id, opt && opt.lit)}</defs>` + tile(id, cx, cy, w, opt)
  }
  window.volPeople = PEOPLE

  document.querySelectorAll('[data-vol]').forEach((el) => {
    const opts = JSON.parse(el.getAttribute('data-vol') || '{}')
    const style = el.getAttribute('data-style') || 'vinyle'
    el.innerHTML = window.volDraw(style, opts.who || 'lea', { ...opts, el })
  })
})()
