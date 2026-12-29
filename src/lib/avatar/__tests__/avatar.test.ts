import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { recolor, rgbToLab, zoneTransform } from '@/lib/avatar/recolor'
import {
  POSES,
  resolveLook,
  resolvePose,
  parseMap,
  type AvatarManifest,
} from '@/lib/avatar/manifest'
import { isGlasses } from '@/lib/avatar/glasses'
import { chibiOf, GUEST_CHIBI } from '@/lib/avatar/player'

const px = (...rgba: number[][]) => new Uint8ClampedArray(rgba.flat())

describe('recolor', () => {
  it('amène la couleur source sur la couleur cible et garde le trait', () => {
    const source = '#63c6cd'
    const pixels = px([0x63, 0xc6, 0xcd, 255], [0x2a, 0x1f, 0x3d, 255], [10, 20, 30, 0])
    const mask = px([255, 0, 0, 255], [255, 0, 0, 255], [255, 0, 0, 255])
    const out = new Uint8ClampedArray(pixels.length)
    recolor(pixels, [{ mask, channel: 0, t: zoneTransform(source, '#ff5c9a') }], out)
    // la couleur de base devient la cible (à l'arrondi près)
    expect(Math.abs(out[0] - 0xff)).toBeLessThanOrEqual(3)
    expect(Math.abs(out[1] - 0x5c)).toBeLessThanOrEqual(3)
    expect(Math.abs(out[2] - 0x9a)).toBeLessThanOrEqual(3)
    // le trait prune reste sombre, le pixel transparent est intact
    expect(rgbToLab(out[4], out[5], out[6])[0]).toBeLessThan(0.33)
    expect([...out.slice(8)]).toEqual([10, 20, 30, 0])
  })

  it('ne touche pas un pixel hors de toute zone', () => {
    const pixels = px([120, 80, 40, 255])
    const out = new Uint8ClampedArray(4)
    recolor(
      pixels,
      [{ mask: px([0, 0, 0, 255]), channel: 0, t: zoneTransform('#784828', '#4fd8e8') }],
      out
    )
    expect([...out]).toEqual([120, 80, 40, 255])
  })
})

describe('manifeste', () => {
  const m = JSON.parse(
    readFileSync(resolve(__dirname, '../../../../public/avatars/pulsar/manifest.json'), 'utf8')
  ) as AvatarManifest

  it('applique la palette et ignore une palette inconnue', () => {
    const { colors, palette } = resolveLook(m, { avatar: 'pulsar', palette: 'neon' })
    expect(palette.id).toBe('neon')
    expect(colors.dominant).toBe('#8fe388')
    expect(colors.skin).toBe(m.zones.skin.source)
    const fallback = resolveLook(m, { avatar: 'pulsar', palette: 'retiree' })
    expect(fallback.palette.id).toBe('origin')
    expect(fallback.colors.dominant).toBe(m.zones.dominant.source)
  })

  it('un skin repeint : la palette prend sa tenue, ses couleurs peintes et son cadrage', () => {
    const skin = {
      ...m.outfits[0],
      id: 'samourai',
      palettes: [],
      zones: { ...m.zones, dominant: { ...m.zones.dominant, source: '#123456' } },
    }
    const withSkin: AvatarManifest = {
      ...m,
      outfits: [
        {
          ...m.outfits[0],
          palettes: [
            ...m.outfits[0].palettes,
            { id: 'samourai', name: { fr: 'Samouraï' }, values: {}, outfit: 'samourai' },
          ],
        },
        skin,
      ],
    }
    const look = resolveLook(withSkin, { avatar: 'pulsar', palette: 'samourai' })
    expect(look.outfit.id).toBe('samourai')
    expect(look.colors.dominant).toBe('#123456')
    const tinted = resolveLook(withSkin, { avatar: 'pulsar', palette: 'samourai', chroma: 'neon' })
    expect(tinted.outfit.id).toBe('samourai')
    expect(tinted.colors.dominant).toBe(
      resolveLook(withSkin, { avatar: 'pulsar', palette: 'neon' }).colors.dominant
    )
    expect(tinted.finish).toBe('glow')
    expect(resolveLook(withSkin, { avatar: 'pulsar', palette: 'neon' }).outfit.id).toBe(
      m.outfits[0].id
    )
  })

  it('replie une pose non dessinée et lit les canaux', () => {
    const outfit = { ...m.outfits[0], frames: { neutral: m.outfits[0].frames.neutral } }
    expect(resolvePose(m, outfit, 'happy')).toBe('neutral')
    expect(resolvePose(m, m.outfits[0], 'sad')).toBe('sad')
    expect(parseMap('1.g')).toEqual({ texture: 1, channel: 1 })
  })
})

describe('lunettes', () => {
  it('le chibi d’un look, sinon l’invité ; des ids de lunettes connus', () => {
    const chibi = { avatar: 'pulsar', palette: 'lecture' }
    expect(chibiOf({ chibi })).toEqual(chibi)
    expect(chibiOf(null)).toEqual(GUEST_CHIBI)
    expect(isGlasses('prisme')).toBe(true)
    expect(isGlasses('couronne')).toBe(false)
  })

  it('les skins : des lunettes connues, une tenue repeinte exportée', () => {
    for (const id of ['pulsar', 'groove', 'orbit-7']) {
      const m = JSON.parse(
        readFileSync(resolve(__dirname, `../../../../public/avatars/${id}/manifest.json`), 'utf8')
      ) as AvatarManifest
      for (const p of m.outfits[0].palettes) {
        if (p.accessory) expect(isGlasses(p.accessory), `${id} ${p.id}`).toBe(true)
        if (p.outfit)
          expect(
            m.outfits.some((o) => o.id === p.outfit),
            `${id} ${p.id}`
          ).toBe(true)
      }
    }
  })

  it('chaque manifeste donne les deux yeux de chaque pose, l’œil proche à gauche', () => {
    for (const id of ['pulsar', 'groove', 'orbit-7']) {
      const m = JSON.parse(
        readFileSync(resolve(__dirname, `../../../../public/avatars/${id}/manifest.json`), 'utf8')
      ) as AvatarManifest
      for (const pose of POSES) {
        const eyes = m.rendering.anchor.eyes?.[pose]
        expect(eyes, `${id} ${pose}`).toBeTruthy()
        expect(eyes!.near[0]).toBeLessThan(eyes!.far[0])
      }
    }
  })
})
