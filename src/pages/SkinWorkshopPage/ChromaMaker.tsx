import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { toast } from 'sonner'
import styles from '@/pages/SkinWorkshopPage/SkinWorkshop.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import RarityPicker, { RarityTag } from '@/pages/SkinWorkshopPage/RarityPicker'
import { freeId, type SkinRow } from '@/pages/SkinWorkshopPage/wardrobe'
import { frameUrl } from '@/lib/avatar/bake'
import {
  parseMap,
  POSES,
  resolveLook,
  type AvatarManifest,
  type AvatarOutfit,
  type AvatarZone,
  type Pose,
} from '@/lib/avatar/manifest'
import { wideStageOf } from '@/lib/avatar/player'
import { recolor, zoneTransform } from '@/lib/avatar/recolor'
import type { Img } from '@/lib/avatar/sheet'
import { decodePixels, encode } from '@/lib/avatar/sheetCanvas'
import type { Rarity } from '@/services/accountService'
import { saveChroma } from '@/services/skinService'

const ZONE_LABELS: Record<string, string> = {
  dominant: 'Dominante',
  hair: 'Cheveux',
  outfitMain: 'Tenue',
  accent: 'Accent',
  light: 'Clair',
}
const SUGGESTIONS = 6
type Textures = Record<Pose, Img[]>

/** Les textures d'une tenue : par pose, l'image puis ses masques */
async function loadTextures(avatar: string, outfit: AvatarOutfit): Promise<Textures> {
  const entries = await Promise.all(
    POSES.map(async (pose) => {
      const frame = outfit.frames[pose]
      const files = frame ? [frame.base, ...frame.zones] : []
      return [pose, await Promise.all(files.map((f) => decodePixels(frameUrl(avatar, f))))] as const
    })
  )
  return Object.fromEntries(entries) as Textures
}

function paint([base, ...masks]: Img[], zones: [string, AvatarZone][], values: Values) {
  if (!base) return ''
  const changed = zones.flatMap(([id, z]) => {
    const { texture, channel } = parseMap(z.map)
    if (!values[id] || !masks[texture]) return []
    const t = zoneTransform(z.source, values[id], { keepValue: z.keepValue })
    return [{ mask: masks[texture].data, channel, t }]
  })
  const data = recolor(base.data, changed, new Uint8ClampedArray(base.data.length))
  return encode({ ...base, data: data as Img['data'] }, 'webp')
}

/** zone → couleur choisie ; absente : celle de la tenue */
type Values = Record<string, string>

/** Un chroma : les couleurs d'une tenue changées, zone par zone ; la peau ne change jamais. */
export default function ChromaMaker({
  title,
  manifests,
  wardrobes,
  start,
  onSaved,
}: {
  title: ReactNode
  manifests: AvatarManifest[]
  wardrobes: Map<string, SkinRow[]>
  start: { avatar: string; skin: string }
  onSaved: (avatar: string, skin: string, id: string) => Promise<void>
}) {
  const [target, setTarget] = useState(start)
  const [name, setName] = useState('')
  const [rarity, setRarity] = useState<Rarity>('rare')
  const [values, setValues] = useState<Values>({})
  const [textures, setTextures] = useState<Textures | null>(null)
  const [previews, setPreviews] = useState<Record<Pose, string> | null>(null)
  const [saving, setSaving] = useState(false)

  const manifest = manifests.find((m) => m.id === target.avatar)!
  const skins = wardrobes.get(manifest.id)!
  const skin = skins.find((s) => s.id === target.skin)!
  const { outfit, zones } = useMemo(
    () => resolveLook(manifest, { avatar: target.avatar, palette: target.skin }),
    [manifest, target]
  )
  const editable = useMemo(() => Object.entries(zones).filter(([id]) => id !== 'skin'), [zones])
  // les couleurs proposées sont celles que le jeu emploie déjà pour cette zone
  const suggestions = useMemo(() => {
    const used = (id: string) =>
      manifests.flatMap((m) => m.outfits[0].palettes.flatMap((p) => p.values[id] ?? []))
    return Object.fromEntries(
      editable.map(([id]) => [
        id,
        [...new Set(used(id).map((c) => c.toLowerCase()))].slice(0, SUGGESTIONS),
      ])
    )
  }, [manifests, editable])

  useEffect(() => {
    let alive = true
    setTextures(null)
    loadTextures(manifest.id, outfit).then(
      (t) => alive && setTextures(t),
      () => toast.error('Ce skin ne se charge pas.')
    )
    return () => {
      alive = false
    }
  }, [manifest.id, outfit])

  useEffect(() => {
    if (!textures) return
    const timer = window.setTimeout(() => {
      setPreviews(
        Object.fromEntries(
          POSES.map((pose) => [pose, paint(textures[pose], editable, values)])
        ) as Record<Pose, string>
      )
    }, 80)
    return () => window.clearTimeout(timer)
  }, [textures, editable, values])

  const set = (id: string, hex: string) => setValues((v) => ({ ...v, [id]: hex.toLowerCase() }))

  async function save() {
    const id = freeId(
      name,
      manifest.outfits[0].palettes.map((p) => p.id)
    )
    const base = skin === skins[0] ? null : skin.id
    setSaving(true)
    try {
      await saveChroma({ avatar: manifest.id, id, base, name: name.trim(), rarity, values })
      toast.success(`${name.trim()} est dans les paquets.`)
      await onSaved(manifest.id, skin.id, id)
    } catch (e) {
      toast.error((e instanceof Error && e.message) || 'Le chroma n’a pas pu être enregistré.')
      setSaving(false)
    }
  }

  return (
    <div className={`${styles.maker} ${styles.chroma}`}>
      <aside
        className={styles.stage}
        data-theme="dark"
        style={{ '--decor': `url("${wideStageOf()}")` } as CSSProperties}
      >
        {previews?.happy && <img src={previews.happy} alt={`${skin.name}, content`} />}
        <div className={styles.stageName}>
          <b>{skin.name}</b>
          <span>
            {name} <RarityTag rarity={rarity} />
          </span>
        </div>
      </aside>
      <section className={styles.panel}>
        {title}
        <div className={styles.pair}>
          <label className={styles.field}>
            <span className={styles.label}>Skin</span>
            <select
              className={ds.input}
              value={`${target.avatar}:${target.skin}`}
              onChange={(e) => {
                const [avatar, id] = e.target.value.split(':')
                setTarget({ avatar, skin: id })
                setValues({})
              }}
            >
              {manifests.map((m) => (
                <optgroup key={m.id} label={m.meta.name.fr}>
                  {(wardrobes.get(m.id) ?? []).map((s) => (
                    <option key={s.id} value={`${m.id}:${s.id}`}>
                      {m.meta.name.fr}, {s.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Nom</span>
            <input
              className={ds.input}
              value={name}
              maxLength={24}
              placeholder="Minuit"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        </div>
        <div className={styles.zones}>
          {editable.map(([id, z]) => {
            const label = ZONE_LABELS[id] ?? id
            const chosen = values[id] ?? z.source.toLowerCase()
            return (
              <div key={id} className={styles.zone} role="group" aria-label={label}>
                <b>{label}</b>
                <span className={styles.color} style={{ background: z.source }} />
                <ArrowRight size={16} aria-hidden="true" />
                <input
                  type="color"
                  className={styles.color}
                  aria-label={`Nouvelle couleur, ${label.toLowerCase()}`}
                  value={chosen}
                  onChange={(e) => set(id, e.target.value)}
                />
                <span className={styles.dots}>
                  {suggestions[id].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={hex}
                      title={hex}
                      aria-pressed={chosen === hex}
                      style={{ background: hex }}
                      onClick={() => set(id, hex)}
                    />
                  ))}
                </span>
              </div>
            )
          })}
        </div>
        <RarityPicker value={rarity} onChange={setRarity} />
        <div className={styles.poses}>
          {POSES.map((pose) => (
            <div key={pose}>{previews?.[pose] && <img src={previews[pose]} alt="" />}</div>
          ))}
        </div>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnPrimary} ${ds.btnLarge} ${styles.start}`}
          disabled={saving || !name.trim() || !Object.keys(values).length}
          onClick={() => void save()}
        >
          <Plus size={18} aria-hidden="true" /> Ajouter le chroma
        </button>
      </section>
    </div>
  )
}
