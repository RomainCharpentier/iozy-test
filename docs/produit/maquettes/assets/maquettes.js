// Petits remplissages communs aux maquettes : en-tête de la galerie, icônes, QR codes
// fictifs, cadrans de chrono, égaliseurs, logo. Aucune donnée réelle.
(function () {
  const PAGES = [
    ['index.html', 'Galerie'],
    ['lancement.html', 'Lancer'],
    ['salon.html', 'Salon'],
    ['manche.html', 'Manche'],
    ['manche-classique.html', 'Manche classique'],
    ['manches-speciales.html', 'Manches spéciales'],
    ['profil-simple.html', 'Profil allégé'],
    ['ecran-salon.html', 'Écran de salon'],
    ['fin.html', 'Fin de partie'],
    ['packs.html', 'Packs'],
    ['soirees.html', 'Soirées'],
    ['design-system.html', 'Design system'],
    ['prototype.html', 'Prototype jouable'],
    ['personnage.html', 'Personnage 2D'],
    ['personnage-volume.html', 'Personnage en volume'],
    ['personnage-chibi.html', 'Personnage chibi'],
    ['profil.html', 'Profil'],
  ]
  const params = new URLSearchParams(location.search)
  if (params.has('render')) document.body.classList.add('render')

  const head = document.querySelector('.g-head')
  if (head) {
    const here = location.pathname.split('/').pop() || 'index.html'
    head.innerHTML =
      '<span class="brand">iozy<b>test</b> · maquettes</span>' +
      PAGES.map(([href, label]) => `<a href="${href}"${href === here ? ' class="on"' : ''}>${label}</a>`).join('')
  }

  // Icônes au trait (dessin proche de lucide-react, l'iconographie de l'app)
  const P = {
    play: '<path d="M7 4v16l13-8z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 13.8H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10.2 3V3a2 2 0 1 1 4 0v.1A1.7 1.7 0 0 0 17 4.6l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.8h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1z"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    redo: '<path d="M1 4v6h6"/><path d="M3.5 15a9 9 0 1 0 2.1-9.4L1 10"/>',
    qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
    volume: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    mute: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M23 9l-6 6M17 9l6 6"/>',
    tv: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M17 2l-5 5-5-5"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    chev: '<path d="M9 18l6-6-6-6"/>',
    alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    layers: '<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 17l10 5 10-5M2 12l10 5 10-5"/>',
    history: '<path d="M3 3v5h5"/><path d="M3.1 13a9 9 0 1 0 2.2-6.6L3 8"/><path d="M12 7v5l4 2"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>',
    skip: '<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0M12 20h.01"/>',
    bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
    star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    bolt: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',
    pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
    dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    crown: '<path d="M2 18h20L19 7l-5 5-2-7-2 7-5-5z"/>',
  }
  // Remplit un morceau de page : appelé au chargement, puis par le prototype sur ce qu'il génère
  function paintIn(root) {
  root.querySelectorAll('i[data-i]').forEach((el) => {
    const name = el.dataset.i
    const size = el.dataset.s || 18
    el.outerHTML = `<svg class="i" viewBox="0 0 24 24" style="width:${size}px;height:${size}px" aria-hidden="true">${P[name] || ''}</svg>`
  })

  // QR code fictif (motif déterministe, coins de repérage)
  root.querySelectorAll('.qr').forEach((el, k) => {
    let seed = 7 + k * 13
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
    const finder = (x, y) => {
      for (const [ox, oy] of [[0, 0], [18, 0], [0, 18]]) {
        const dx = x - ox, dy = y - oy
        if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) {
          const edge = dx === 0 || dy === 0 || dx === 6 || dy === 6
          const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
          return edge || core ? 1 : 0
        }
      }
      return -1
    }
    let html = ''
    for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
      const f = finder(x, y)
      const on = f === -1 ? rnd() > 0.52 : f === 1
      html += on ? '<i></i>' : '<b></b>'
    }
    el.innerHTML = html
  })

  // Cadran du chrono : data-ring = part restante (0..1)
  root.querySelectorAll('[data-ring]:not([data-done])').forEach((el) => {
    el.dataset.done = '1'
    const f = parseFloat(el.dataset.ring)
    const size = parseInt(el.dataset.size || '220', 10)
    const color = el.dataset.color || 'var(--cyan)'
    const w = Math.max(6, size / 18)
    const r = (size - w) / 2
    const c = 2 * Math.PI * r
    el.insertAdjacentHTML('afterbegin',
      `<svg width="${size}" height="${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--surface2)" stroke-width="${w}" fill="none"/>` +
      `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}"/></svg>`)
  })

  // Égaliseurs
  root.querySelectorAll('.eqbars').forEach((el) => {
    const n = parseInt(el.dataset.n || '5', 10)
    const hs = [40, 75, 100, 60, 85, 50, 95]
    el.innerHTML = Array.from({ length: n }, (_, i) => `<i style="height:${hs[i % hs.length]}%"></i>`).join('')
  })

  // Tuile du logo « Onde »
  root.querySelectorAll('.tile-logo').forEach((el) => {
    el.innerHTML = '<span style="display:flex;align-items:center;height:60%">' +
      [45, 85, 100, 60].map((h) => `<i style="height:${h}%"></i>`).join('') + '</span>'
  })
  }
  paintIn(document)
  window.__iozyPaint = paintIn
})()
