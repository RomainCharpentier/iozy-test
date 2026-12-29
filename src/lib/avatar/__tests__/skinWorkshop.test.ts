import { describe, expect, it } from 'vitest'
import {
  classify,
  composeFrame,
  cutOut,
  deriveZones,
  findFigures,
  FRAME_H,
  FRAME_W,
  GROUND_Y,
  headBox,
  placement,
  type Img,
} from '@/lib/avatar/sheet'
import { mergeCustomSkins, type CustomSkin } from '@/lib/avatar/customSkins'
import { buildSkinPrompt, CHARACTER_BRIEFS } from '@/lib/avatar/skinPrompt'
import type { AvatarManifest } from '@/lib/avatar/manifest'

function image(w: number, h: number, rgb: [number, number, number]): Img {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let p = 0; p < w * h; p++) data.set([...rgb, 255], p * 4)
  return { width: w, height: h, data }
}
function rect(
  img: Img,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rgb: [number, number, number]
) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) img.data.set([...rgb, 255], (y * img.width + x) * 4)
}

describe('découpe d’une planche', () => {
  // trois « personnages » sur un gris un peu différent de #808080 : tête rose, corps bleu
  const sheet = image(300, 120, [126, 129, 127])
  for (const x of [30, 130, 230]) {
    rect(sheet, x, 20, x + 40, 40, [250, 120, 160])
    rect(sheet, x, 40, x + 40, 100, [40, 60, 200])
  }

  it('trouve le fond et les trois figures', () => {
    const { bg, figures } = findFigures(sheet)
    expect(bg).toEqual([126, 129, 127])
    expect(figures.map((f) => [f.x0, f.y0, f.x1, f.y1])).toEqual([
      [30, 20, 70, 100],
      [130, 20, 170, 100],
      [230, 20, 270, 100],
    ])
    expect(figures[0].feetX).toBeCloseTo(49.5)
  })

  it('pose la figure pieds au centre, sur le sol, puis la détoure et range ses couleurs', () => {
    const { bg, figures } = findFigures(sheet)
    const at = placement(figures[0], 10)
    expect(at).toMatchObject({ width: 400, height: 800, top: GROUND_Y - 800, fits: true })
    expect(at.left + (figures[0].feetX - figures[0].x0) * 10).toBeCloseTo(FRAME_W / 2, 0)
    // la figure agrandie « à la main » (le canvas le fait dans le navigateur)
    const crop = image(400, 800, [40, 60, 200])
    rect(crop, 0, 0, 400, 200, [250, 120, 160])
    const frame = composeFrame(crop, bg, at.left, at.top)
    expect([frame.width, frame.height]).toEqual([FRAME_W, FRAME_H])
    const { cut, alpha } = cutOut(frame)
    expect(alpha[0]).toBe(0)
    expect(alpha[(at.top + 300) * FRAME_W + at.left + 10]).toBe(1)
    const masks = classify(cut, alpha, [
      ['dominant', ['#f878a0']],
      ['outfitMain', ['#283cc8']],
    ])
    const inHead = (at.top + 100) * FRAME_W + at.left + 200
    const inBody = (at.top + 500) * FRAME_W + at.left + 200
    expect([masks[0][inHead], masks[1][inHead], masks[0][inBody], masks[1][inBody]]).toEqual([
      1, 0, 0, 1,
    ])
    const zones = deriveZones(cut, masks, ['dominant', 'outfitMain'], { dominant: 0.35 })
    expect(zones).toEqual({
      dominant: { map: '0.r', source: '#fa78a0', keepValue: 0.35 },
      outfitMain: { map: '0.g', source: '#283cc8', keepValue: 0.4 },
    })
    const [x, y, side] = headBox(alpha, FRAME_W)
    expect(side).toBeCloseTo(0.42 * 800 * 1.06, 0)
    expect(x + side / 2).toBeCloseTo(FRAME_W / 2, -1)
    expect(y).toBeLessThan(at.top)
  })

  it('efface les morceaux détachés trop petits (bout de la pose voisine), garde les autres', () => {
    const frame = image(200, 200, [128, 128, 128])
    rect(frame, 20, 20, 120, 180, [40, 60, 200]) // la figure : 16 000 px
    rect(frame, 150, 30, 160, 40, [40, 60, 200]) // un éclat de 100 px (0,6 %)
    rect(frame, 150, 100, 190, 150, [250, 120, 160]) // un accessoire détaché de 2 000 px
    const { cut, alpha } = cutOut(frame)
    expect(alpha[35 * 200 + 155]).toBe(0)
    expect(cut.data[(35 * 200 + 155) * 4 + 3]).toBe(0)
    expect(alpha[50 * 200 + 50]).toBe(1)
    expect(alpha[120 * 200 + 170]).toBe(1)
  })

  it('refuse une planche sans trois personnages', () => {
    const empty = image(300, 120, [128, 128, 128])
    rect(empty, 30, 20, 70, 100, [0, 0, 0])
    expect(() => findFigures(empty)).toThrow(/deuxième tiers/)
  })
})

describe('skins de l’atelier dans le manifeste', () => {
  const manifest = {
    id: 'kazoo',
    version: '0.1.0',
    outfits: [
      {
        id: 'parade',
        frames: { neutral: { base: 'parade/neutral.webp', zones: [] } },
        palettes: [
          { id: 'origine', values: {} },
          { id: 'combat', values: {}, outfit: 'combat' },
          { id: 'platine', values: {} },
        ],
      },
      { id: 'combat', frames: {}, palettes: [] },
    ],
  } as unknown as AvatarManifest
  const skin = (over: Partial<CustomSkin>): CustomSkin => ({
    avatar: 'kazoo',
    outfit: 'pompier',
    kind: 'new',
    name: 'Pompier',
    rarity: 'mythique',
    rev: 'r1',
    zones: { dominant: { map: '0.r', source: '#fcb231', keepValue: 0.35 } },
    head: [1, 2, 3, 3],
    files: { neutral: 'neutral.webp', 'neutral-zones-a': 'neutral-zones-a.png' },
    createdAt: '',
    ...over,
  })

  it('ajoute une tenue et sa palette avant Platine, remplace une tenue refaite', () => {
    const m = mergeCustomSkins(manifest, {
      skins: [skin({}), skin({ outfit: 'combat', kind: 'redo', rev: 'r2' })],
    })
    expect(m.outfits[0].palettes.map((p) => p.id)).toEqual([
      'origine',
      'combat',
      'pompier',
      'platine',
    ])
    const pompier = m.outfits.find((o) => o.id === 'pompier')!
    expect(pompier.frames.neutral?.base).toMatch(
      /\/api\/skins\/files\/kazoo\/pompier\/r1\/neutral\.webp$/
    )
    expect(pompier.frames.neutral?.zones).toHaveLength(1)
    expect(pompier.framing?.head).toEqual([1, 2, 3, 3])
    expect(m.outfits[1].frames.neutral?.base).toMatch(/combat\/r2\/neutral\.webp$/)
    expect(m.version).toBe('0.1.0+r1+r2')
    expect(manifest.outfits[0].palettes).toHaveLength(3)
  })

  it('laisse le manifeste tel quel sans skin du personnage', () => {
    const skins = [skin({ avatar: 'miso' })]
    expect(mergeCustomSkins(manifest, { skins, overrides: { 'miso:mage': {} } })).toBe(manifest)
  })

  it('un chroma habille sa tenue d’autres couleurs, un réglage renomme un skin du jeu', () => {
    const values = { dominant: '#ff0000' }
    const chroma = skin({ outfit: 'caserne', kind: 'chroma', name: 'Caserne', values, files: {} })
    const m = mergeCustomSkins(manifest, {
      skins: [{ ...chroma, base: 'pompier' }, skin({})],
      overrides: { 'kazoo:combat': { name: 'Boxe', hidden: true } },
    })
    const { palettes } = m.outfits[0]
    expect(palettes.find((p) => p.id === 'caserne')).toMatchObject({ outfit: 'pompier', values })
    expect(palettes.find((p) => p.id === 'combat')?.name.fr).toBe('Boxe')
    expect(m.outfits.some((o) => o.id === 'caserne')).toBe(false)
  })
})

describe('prompt d’un skin', () => {
  it('part de la planche jointe et garde visage, coiffure et accessoires', () => {
    const prompt = buildSkinPrompt({ avatar: 'riff', outfit: 'A firefighter uniform.' })
    expect(prompt).toMatch(/attached image is the ORIGINAL model sheet of Riff/)
    expect(prompt).toMatch(/pink mohawk/)
    expect(prompt).toMatch(/accessories, unchanged: an electric guitar/)
    expect(prompt).toMatch(/NEW OUTFIT: A firefighter uniform\./)
    expect(prompt).toMatch(/#808080/)
    expect(buildSkinPrompt({ avatar: 'riff', outfit: 'x', freeAccessories: true })).toMatch(
      /MAY change/
    )
  })

  it('modifie un skin à partir de sa planche, sans toucher au reste', () => {
    const prompt = buildSkinPrompt({
      avatar: 'kazoo',
      outfit: 'Make the jacket cyan.',
      from: 'Tambour-major',
    })
    expect(prompt).toMatch(/wearing his "Tambour-major" outfit/)
    expect(prompt).toMatch(/every part of the outfit that the changes do not mention/)
    expect(prompt).toMatch(/CHANGES: Make the jacket cyan\./)
    expect(prompt).not.toMatch(/NEW OUTFIT/)
    // les accessoires du skin, pas ceux de la tenue d'origine
    expect(prompt).toMatch(/accessories, unchanged: as in the attached image/)
    expect(prompt).not.toMatch(/shako/)
  })

  it('a une fiche pour chacun des onze personnages', () => {
    expect(Object.keys(CHARACTER_BRIEFS)).toHaveLength(11)
  })
})
