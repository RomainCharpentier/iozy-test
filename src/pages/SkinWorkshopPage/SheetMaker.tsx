import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { ClipboardCopy, Copy, Download, ImageUp, Plus, Save, WandSparkles } from 'lucide-react'
import { toast } from 'sonner'
import styles from '@/pages/SkinWorkshopPage/SkinWorkshop.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import ChibiView from '@/components/avatar/ChibiView'
import RarityPicker from '@/pages/SkinWorkshopPage/RarityPicker'
import { freeId, type SkinRow } from '@/pages/SkinWorkshopPage/wardrobe'
import { frameUrl } from '@/lib/avatar/bake'
import { POSES, type AvatarManifest, type Pose } from '@/lib/avatar/manifest'
import { wideStageOf } from '@/lib/avatar/player'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { buildSkinPrompt, CHARACTER_BRIEFS } from '@/lib/avatar/skinPrompt'
import type { Img } from '@/lib/avatar/sheet'
import {
  baseFigureHeight,
  cutSheet,
  decodePixels,
  originalSheet,
  type CutSkin,
} from '@/lib/avatar/sheetCanvas'
import type { Rarity } from '@/services/accountService'
import { saveSkin, writeOutfit } from '@/services/skinService'

const POSE_LABELS: Record<Pose, string> = { neutral: 'Neutre', happy: 'Content', sad: 'Déçu' }

const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message) || fallback

/**
 * Une planche de l'atelier, pour un nouveau skin ou pour refaire l'image d'un skin (`redo`) : un
 * prompt pour ChatGPT (la planche d'origine jointe, pour que le personnage ne dérive pas), la
 * planche collée ou déposée, découpée dans le navigateur, puis enregistrée.
 */
export default function SheetMaker({
  title,
  manifests,
  manifest,
  redo,
  onAvatar,
  onSaved,
}: {
  title: ReactNode
  manifests: AvatarManifest[]
  manifest: AvatarManifest
  redo: SkinRow | null
  onAvatar: (id: string) => void
  onSaved: (id: string) => Promise<void>
}) {
  // un skin existant : ChatGPT part de sa planche (modifier) ou de la tenue d'origine (refaire)
  const [fromSkin, setFromSkin] = useState(true)
  const [name, setName] = useState('')
  const [rarity, setRarity] = useState<Rarity>('legendaire')
  const [wish, setWish] = useState('')
  const [writing, setWriting] = useState(false)
  const [aiNotes, setAiNotes] = useState('')
  const [outfitText, setOutfitText] = useState('')
  const [freeAccessories, setFreeAccessories] = useState(false)
  const [sheet, setSheet] = useState<Img | null>(null)
  const [size, setSize] = useState(1)
  const [baseHeight, setBaseHeight] = useState<number | null>(null)
  const [result, setResult] = useState<CutSkin | null>(null)
  const [cutError, setCutError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [overlay, setOverlay] = useState(false)
  const [saving, setSaving] = useState(false)

  const editing = redo !== null && fromSkin
  // la planche de référence : celle du skin qu'on modifie, sinon la tenue d'origine
  const reference =
    (editing && manifest.outfits.find((o) => o.id === redo.id)) || manifest.outfits[0]
  const baseNeutral = reference.frames.neutral?.base
  const baseUrl = baseNeutral ? frameUrl(manifest.id, baseNeutral) : null

  // une tenue écrite pour un autre personnage ou un autre point de départ ne vaut plus
  useEffect(() => {
    setOutfitText('')
    setAiNotes('')
  }, [manifest.id, editing])

  useEffect(() => {
    setBaseHeight(null)
    if (baseUrl) baseFigureHeight(baseUrl).then(setBaseHeight, () => setBaseHeight(null))
  }, [baseUrl])

  // coller une image n'importe où dans la page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (file) {
        e.preventDefault()
        void takeSheet(file)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  const zoneSpecs = useMemo(() => {
    const outfit = redo ? manifest.outfits.find((o) => o.id === redo.id) : null
    const zones = outfit?.zones ?? manifest.zones
    return Object.fromEntries(
      Object.entries(zones).map(([id, z]) => [
        id,
        {
          ...z,
          seeds:
            (z as { seeds?: string[] }).seeds ??
            (manifest.zones[id] as { seeds?: string[] })?.seeds,
        },
      ])
    )
  }, [manifest, redo])

  // la découpe, refaite quand la planche, la taille ou le personnage change
  useEffect(() => {
    setResult(null)
    setCutError(null)
    if (!sheet || !baseHeight) return
    setBusy(true)
    const timer = window.setTimeout(() => {
      try {
        setResult(cutSheet(sheet, baseHeight, size, zoneSpecs))
      } catch (e) {
        setCutError(errorText(e, 'La planche ne se découpe pas.'))
      } finally {
        setBusy(false)
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [sheet, baseHeight, size, zoneSpecs])

  async function takeSheet(file: Blob) {
    try {
      const img = await decodePixels(file)
      setSize(1)
      setSheet(img)
    } catch {
      toast.error('Cette image ne se lit pas.')
    }
  }

  const brief = CHARACTER_BRIEFS[manifest.id]
  const characterName = manifest.meta.name.fr
  const from = editing ? redo.name : undefined
  const prompt = brief
    ? buildSkinPrompt({
        avatar: manifest.id,
        outfit:
          outfitText || (editing ? '(list the changes here)' : '(describe the new outfit here)'),
        freeAccessories,
        from,
      })
    : ''

  async function writePrompt() {
    setWriting(true)
    try {
      const { outfit, notes } = await writeOutfit(manifest.id, wish.trim(), freeAccessories, from)
      setOutfitText(outfit)
      setAiNotes(notes)
    } catch (e) {
      toast.error(errorText(e, 'La traduction n’a pas marché.'))
    } finally {
      setWriting(false)
    }
  }

  const drawSheet = () => originalSheet(manifest, (f) => frameUrl(manifest.id, f), reference.id)

  async function copySheet() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': await drawSheet() })])
      toast.success('Planche copiée.')
    } catch {
      toast.error('Copie impossible ici : télécharge la planche.')
    }
  }

  async function downloadSheet() {
    try {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(await drawSheet())
      a.download = `${manifest.id}-planche-${from ? redo!.id : 'origine'}.png`
      a.click()
      URL.revokeObjectURL(a.href)
    } catch (e) {
      toast.error(errorText(e, 'Planche impossible à créer.'))
    }
  }

  async function save() {
    if (!result) return
    const id =
      redo?.id ??
      freeId(
        name,
        manifest.outfits[0].palettes.map((p) => p.id)
      )
    setSaving(true)
    try {
      await saveSkin({
        avatar: manifest.id,
        outfit: id,
        ...(redo ? {} : { name: name.trim(), rarity }),
        zones: result.zones,
        head: result.head,
        files: result.files,
      })
      toast.success(redo ? 'Image remplacée.' : `${name.trim()} est dans les paquets.`)
      await onSaved(id)
    } catch (e) {
      toast.error(errorText(e, 'Le skin n’a pas pu être enregistré.'))
      setSaving(false)
    }
  }

  const look = { avatar: manifest.id, palette: editing ? redo.id : undefined }

  return (
    <div className={styles.maker}>
      <section className={styles.panel}>
        {title}
        {redo ? (
          <div className={styles.field}>
            <span className={styles.label}>Partir de</span>
            <div
              className={styles.segments}
              role="radiogroup"
              aria-label="Partir de"
              onKeyDown={radioGroupKeys}
            >
              {[true, false].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  role="radio"
                  aria-checked={fromSkin === value}
                  tabIndex={fromSkin === value ? 0 : -1}
                  onClick={() => setFromSkin(value)}
                >
                  {value ? redo.name : 'La tenue d’origine'}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className={styles.strip} role="group" aria-label="Personnage">
              {manifests.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={m === manifest}
                  onClick={() => onAvatar(m.id)}
                >
                  <ChibiView look={{ avatar: m.id }} crop="head" className={styles.face} label="" />
                  <b>{m.meta.name.fr}</b>
                </button>
              ))}
            </div>
            <div className={styles.pair}>
              <label className={styles.field}>
                <span className={styles.label}>Nom</span>
                <input
                  className={ds.input}
                  value={name}
                  maxLength={24}
                  placeholder="Pompier"
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <RarityPicker value={rarity} onChange={setRarity} />
            </div>
          </>
        )}
        <label className={styles.field}>
          <span className={styles.label}>{editing ? 'Ce qui change' : 'La tenue'}</span>
          <textarea
            className={`${ds.input} ${styles.textarea}`}
            rows={2}
            value={wish}
            maxLength={1200}
            placeholder={
              editing
                ? 'La veste en cyan, sans la cape, une écharpe marine.'
                : `${characterName} en pompier : grosse veste, bandes réfléchissantes, casque sous le bras.`
            }
            onChange={(e) => setWish(e.target.value)}
          />
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={freeAccessories}
            onChange={(e) => setFreeAccessories(e.target.checked)}
          />
          Accessoires libres
        </label>
        <label className={styles.field}>
          <span className={styles.label}>
            {editing ? 'Les changements en anglais' : 'La tenue en anglais'}
          </span>
          <textarea
            className={`${ds.input} ${styles.textarea}`}
            rows={2}
            value={outfitText}
            onChange={(e) => setOutfitText(e.target.value)}
          />
        </label>
        {aiNotes && <p className={styles.note}>{aiNotes}</p>}
        <div className={`${styles.field} ${styles.promptField}`}>
          <span id="prompt-label" className={styles.label}>
            Le prompt
          </span>
          <pre className={styles.prompt} tabIndex={0} aria-labelledby="prompt-label">
            {prompt}
          </pre>
        </div>
        <div className={styles.buttons}>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            disabled={!wish.trim() || writing || !brief}
            onClick={() => void writePrompt()}
          >
            <WandSparkles size={16} aria-hidden="true" />{' '}
            {writing ? 'Écriture…' : 'Écrire avec l’IA'}
          </button>
          <button
            type="button"
            className={`${ds.btn} ${styles.solid}`}
            disabled={!outfitText.trim() || !prompt}
            onClick={() =>
              navigator.clipboard.writeText(prompt).then(
                () => toast.success('Prompt copié.'),
                () => toast.error('Copie impossible : sélectionne le texte.')
              )
            }
          >
            <Copy size={16} aria-hidden="true" /> Copier le prompt
          </button>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={() => void copySheet()}
          >
            <ClipboardCopy size={16} aria-hidden="true" /> Copier la planche
          </button>
          <button
            type="button"
            className={styles.icon}
            aria-label="Télécharger la planche"
            title="Télécharger la planche"
            onClick={() => void downloadSheet()}
          >
            <Download size={18} aria-hidden="true" />
          </button>
        </div>
      </section>

      <aside
        className={`${styles.panel} ${styles.preview}`}
        aria-busy={busy}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const file = e.dataTransfer.files[0]
          if (file) void takeSheet(file)
        }}
      >
        <div
          className={styles.stage}
          data-theme="dark"
          style={{ '--decor': `url("${wideStageOf()}")` } as CSSProperties}
        >
          {result ? (
            <img src={result.previews.happy} alt="Le skin, content" />
          ) : (
            <ChibiView look={look} pose="happy" className={styles.stageFigure} label="" />
          )}
        </div>
        <div className={styles.poses}>
          {POSES.map((pose) => (
            <div
              key={pose}
              className={busy ? 'iozy-skeleton' : undefined}
              title={POSE_LABELS[pose]}
            >
              {result ? (
                <img
                  src={result.previews[pose]}
                  alt={`Le skin, ${POSE_LABELS[pose].toLowerCase()}`}
                />
              ) : (
                <ChibiView look={look} pose={pose} className={styles.poseFigure} label="" />
              )}
              {pose === 'neutral' && result && overlay && baseUrl && (
                <img className={styles.overlay} src={baseUrl} alt="" />
              )}
            </div>
          ))}
        </div>
        {sheet && (
          <>
            <label className={styles.field}>
              <span className={styles.label}>Taille {Math.round(size * 100)} %</span>
              <input
                type="range"
                min={0.7}
                max={1.3}
                step={0.02}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
              />
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={overlay}
                onChange={(e) => setOverlay(e.target.checked)}
              />
              Superposer {editing ? 'l’image actuelle' : 'l’origine'}
            </label>
          </>
        )}
        {(cutError || result?.overflow) && (
          <p className={styles.error} role="alert">
            {cutError ?? 'Une figure dépasse du cadre : réduis la taille.'}
          </p>
        )}
        <label className={styles.drop} data-filled={sheet ? true : undefined}>
          <ImageUp size={22} aria-hidden="true" />
          {sheet ? 'Une autre planche' : 'Déposer la planche'}
          <input
            type="file"
            accept="image/png,image/webp,image/jpeg"
            className="iozy-sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void takeSheet(file)
              e.target.value = ''
            }}
          />
        </label>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnPrimary} ${ds.btnLarge}`}
          disabled={!result || busy || saving || result.overflow || (!redo && !name.trim())}
          onClick={() => void save()}
        >
          {redo ? <Save size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}{' '}
          {saving ? 'Enregistrement…' : redo ? 'Enregistrer l’image' : 'Ajouter le skin'}
        </button>
      </aside>
    </div>
  )
}
