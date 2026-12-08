import { useCallback, useEffect, useMemo, useState } from 'react'
import { ClipboardCopy, Download, ImagePlus, Languages, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import styles from '@/pages/SkinWorkshopPage/SkinWorkshop.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import SectionHeader from '@/components/common/SectionHeader'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import ChibiView from '@/components/avatar/ChibiView'
import { frameUrl, loadCatalogue, loadManifest } from '@/lib/avatar/bake'
import type { CustomSkin } from '@/lib/avatar/customSkins'
import type { AvatarManifest, Pose } from '@/lib/avatar/manifest'
import { POSES } from '@/lib/avatar/manifest'
import { buildSkinPrompt, CHARACTER_BRIEFS } from '@/lib/avatar/skinPrompt'
import type { Img } from '@/lib/avatar/sheet'
import {
  baseFigureHeight,
  cutSheet,
  decodePixels,
  originalSheet,
  type CutSkin,
} from '@/lib/avatar/sheetCanvas'
import { loadWorkshopSkins, removeSkin, saveSkin, writeOutfit } from '@/services/skinService'

const NEW = ''
const ID_RE = /^[a-z][a-z0-9-]{1,23}$/
const POSE_LABELS: Record<Pose, string> = { neutral: 'Neutre', happy: 'Content', sad: 'Déçu' }
type Rarity = 'legendaire' | 'mythique'

const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message) || fallback

/**
 * L'atelier des skins : un prompt pour ChatGPT (la planche d'origine jointe, pour que le
 * personnage ne dérive pas), la planche collée, découpée dans le navigateur, puis enregistrée.
 */
export default function SkinWorkshop() {
  const [manifests, setManifests] = useState<AvatarManifest[] | null>(null)
  const [skins, setSkins] = useState<CustomSkin[]>([])
  const [loadError, setLoadError] = useState(false)
  const [avatarId, setAvatarId] = useState('pulsar')
  const [target, setTarget] = useState(NEW)
  // un skin existant : ChatGPT part de sa planche (modifier) ou de la tenue d'origine (refaire)
  const [fromSkin, setFromSkin] = useState(true)
  const [outfitId, setOutfitId] = useState('')
  const [name, setName] = useState('')
  const [rarity, setRarity] = useState<Rarity>('legendaire')
  const [wish, setWish] = useState('')
  const [writing, setWriting] = useState(false)
  const [aiNotes, setAiNotes] = useState('')
  const [outfitText, setOutfitText] = useState('')
  const [freeAccessories, setFreeAccessories] = useState(false)
  const [sheet, setSheet] = useState<{ img: Img; url: string } | null>(null)
  const [size, setSize] = useState(1)
  const [baseHeight, setBaseHeight] = useState<number | null>(null)
  const [result, setResult] = useState<CutSkin | null>(null)
  const [cutError, setCutError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [overlay, setOverlay] = useState(false)
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState<CustomSkin | null>(null)

  const reload = useCallback(async () => {
    const entries = await loadCatalogue()
    const [all, list] = await Promise.all([
      Promise.all(entries.map((e) => loadManifest(e.id))),
      loadWorkshopSkins(),
    ])
    setManifests(all)
    setSkins(list)
  }, [])

  useEffect(() => {
    reload().catch(() => setLoadError(true))
  }, [reload])

  const manifest = manifests?.find((m) => m.id === avatarId) ?? null
  const editing = target !== NEW && fromSkin
  // la planche de référence : celle du skin qu'on modifie, sinon la tenue d'origine
  const reference =
    (editing && manifest?.outfits.find((o) => o.id === target)) || manifest?.outfits[0] || null
  const baseNeutral = reference?.frames.neutral?.base
  const baseUrl = manifest && baseNeutral ? frameUrl(manifest.id, baseNeutral) : null

  // une tenue écrite pour un autre skin ou un autre point de départ ne vaut plus
  useEffect(() => {
    setOutfitText('')
    setAiNotes('')
  }, [avatarId, target, editing])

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

  useEffect(
    () => () => {
      if (sheet) URL.revokeObjectURL(sheet.url)
    },
    [sheet]
  )

  const existing = useMemo(
    () => manifest?.outfits[0].palettes.filter((p) => p.outfit) ?? [],
    [manifest]
  )
  const zoneSpecs = useMemo(() => {
    if (!manifest) return null
    const outfit = target ? manifest.outfits.find((o) => o.id === target) : null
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
  }, [manifest, target])

  // la découpe, refaite quand la planche, la taille ou le personnage change
  useEffect(() => {
    setResult(null)
    setCutError(null)
    if (!sheet || !baseHeight || !zoneSpecs) return
    setBusy(true)
    const timer = window.setTimeout(() => {
      try {
        setResult(cutSheet(sheet.img, baseHeight, size, zoneSpecs))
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
      setSheet({ img, url: URL.createObjectURL(file) })
    } catch {
      toast.error('Cette image ne se lit pas.')
    }
  }

  if (loadError) return <p className={styles.note}>Les avatars ne se chargent pas.</p>
  if (!manifests || !manifest) return <p className={styles.note}>Chargement des avatars…</p>

  const brief = CHARACTER_BRIEFS[avatarId]
  const characterName = manifest.meta.name.fr
  const targetName = existing.find((p) => p.id === target)?.name.fr ?? ''
  const from = editing ? targetName : undefined
  const prompt = brief
    ? buildSkinPrompt({
        avatar: avatarId,
        outfit:
          outfitText || (editing ? '(list the changes here)' : '(describe the new outfit here)'),
        freeAccessories,
        from,
      })
    : null
  const sheetName = editing ? `la planche de ${targetName}` : 'la planche d’origine'
  const taken = new Set(manifest.outfits[0].palettes.map((p) => p.id))
  const idProblem =
    target !== NEW
      ? null
      : !ID_RE.test(outfitId)
        ? 'Identifiant : 2 à 24 lettres minuscules, chiffres ou tirets, en commençant par une lettre.'
        : taken.has(outfitId)
          ? 'Cet identifiant est déjà pris : choisis le skin dans la liste pour refaire sa planche.'
          : !name.trim()
            ? 'Donne un nom au skin.'
            : null
  const mySkins = skins.filter((s) => s.avatar === avatarId)

  async function writePrompt() {
    setWriting(true)
    try {
      const { outfit, notes } = await writeOutfit(avatarId, wish.trim(), freeAccessories, from)
      setOutfitText(outfit)
      setAiNotes(notes)
    } catch (e) {
      toast.error(errorText(e, 'La traduction n’a pas marché.'))
    } finally {
      setWriting(false)
    }
  }

  function chooseAvatar(id: string) {
    setAvatarId(id)
    setTarget(NEW)
    setSheet(null)
  }

  async function copySheet() {
    try {
      const blob = await originalSheet(manifest!, (f) => frameUrl(manifest!.id, f), reference!.id)
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      toast.success(
        `${sheetName[0].toUpperCase()}${sheetName.slice(1)} copiée : colle-la dans ChatGPT avec le prompt.`
      )
    } catch {
      toast.error('Copie impossible ici : télécharge la planche.')
    }
  }

  async function downloadSheet() {
    const blob = await originalSheet(manifest!, (f) => frameUrl(manifest!.id, f), reference!.id)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${avatarId}-planche-${editing ? target : 'origine'}.png`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function save() {
    if (!result) return
    setSaving(true)
    try {
      await saveSkin({
        avatar: avatarId,
        outfit: target || outfitId,
        ...(target ? {} : { name: name.trim(), rarity }),
        zones: result.zones,
        head: result.head,
        files: result.files,
      })
      toast.success(target ? 'Planche remplacée.' : `${name.trim()} est dans les paquets.`)
      setSheet(null)
      if (!target) setTarget(outfitId)
      await reload()
    } catch (e) {
      toast.error(errorText(e, 'Le skin n’a pas pu être enregistré.'))
    } finally {
      setSaving(false)
    }
  }

  async function confirmRemove() {
    const skin = removing
    setRemoving(null)
    if (!skin) return
    try {
      await removeSkin(skin.avatar, skin.outfit)
      toast.success(
        skin.kind === 'new'
          ? `${skin.name} est retiré.`
          : `${skin.name} reprend sa planche d’origine.`
      )
      if (skin.kind === 'new' && target === skin.outfit) setTarget(NEW)
      await reload()
    } catch (e) {
      toast.error(errorText(e, 'Le skin n’a pas pu être retiré.'))
    }
  }

  return (
    <div className={styles.page}>
      <SectionHeader
        level={1}
        title="Atelier des skins"
        subtitle="ChatGPT dessine la tenue à partir de la planche d’origine, l’app découpe les trois poses."
      />

      <section className={styles.step} aria-labelledby="step-who">
        <h2 id="step-who" className={styles.stepTitle}>
          <span className={styles.stepNumber}>1</span> Le personnage et le skin
        </h2>
        <div className={styles.cast} role="group" aria-label="Personnage">
          {manifests.map((m) => (
            <button
              key={m.id}
              type="button"
              className={styles.castMember}
              aria-pressed={m.id === avatarId}
              onClick={() => chooseAvatar(m.id)}
            >
              <ChibiView look={{ avatar: m.id }} crop="head" height={64} label="" />
              <span>{m.meta.name.fr}</span>
            </button>
          ))}
        </div>
        <div className={styles.wardrobe} role="group" aria-label={`Skins de ${characterName}`}>
          <button
            type="button"
            className={styles.castMember}
            aria-pressed={target === NEW}
            onClick={() => setTarget(NEW)}
          >
            <span className={styles.newSkin} aria-hidden>
              <Plus size={28} />
            </span>
            <span>Nouveau skin</span>
          </button>
          {existing.map((p) => (
            <button
              key={p.id}
              type="button"
              className={styles.castMember}
              aria-pressed={target === p.id}
              onClick={() => {
                setTarget(p.id)
                setFromSkin(true)
              }}
            >
              <ChibiView look={{ avatar: avatarId, palette: p.id }} height={120} label="" />
              <span>{p.name.fr}</span>
            </button>
          ))}
        </div>
        {target === NEW ? (
          <div className={styles.fields}>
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
            <label className={styles.field}>
              <span className={styles.label}>Identifiant</span>
              <input
                className={ds.input}
                value={outfitId}
                maxLength={24}
                placeholder="pompier"
                onChange={(e) => setOutfitId(e.target.value.toLowerCase())}
              />
            </label>
            <div className={styles.field}>
              <span className={styles.label}>Rareté</span>
              <div className={styles.chips} role="group" aria-label="Rareté">
                {(['legendaire', 'mythique'] as Rarity[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`${ds.chip} ${rarity === r ? ds.chipActive : ''}`}
                    aria-pressed={rarity === r}
                    onClick={() => setRarity(r)}
                  >
                    {r === 'legendaire' ? 'Légendaire' : 'Mythique'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.field}>
            <span className={styles.label}>Partir de</span>
            <div className={styles.chips} role="group" aria-label="Partir de">
              {[
                { value: true, label: `${targetName} (le modifier)` },
                { value: false, label: 'La tenue d’origine (le refaire)' },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  className={`${ds.chip} ${fromSkin === o.value ? ds.chipActive : ''}`}
                  aria-pressed={fromSkin === o.value}
                  onClick={() => setFromSkin(o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className={styles.note}>
              {editing
                ? `ChatGPT part de la planche actuelle de ${targetName} et n’applique que tes changements.`
                : `ChatGPT redessine ${targetName} à partir de la tenue d’origine.`}{' '}
              La nouvelle planche remplace ses images ; son nom et sa rareté ne changent pas.
            </p>
          </div>
        )}
      </section>

      <section className={styles.step} aria-labelledby="step-prompt">
        <h2 id="step-prompt" className={styles.stepTitle}>
          <span className={styles.stepNumber}>2</span> Le prompt pour ChatGPT
        </h2>
        <label className={styles.field}>
          <span className={styles.label}>
            {editing ? `Ce que tu changes à ${targetName}` : 'Ce que tu veux'}{' '}
            <span className={styles.labelDim}>(en français, comme tu le dirais)</span>
          </span>
          <textarea
            className={`${ds.input} ${styles.textarea}`}
            rows={3}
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
          Les accessoires peuvent changer (tenue clin d’œil)
          {brief && !editing && <span className={styles.labelDim}> · {brief.accessories}</span>}
        </label>
        <div className={styles.actions}>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnPrimary}`}
            disabled={!wish.trim() || writing || !brief}
            onClick={writePrompt}
          >
            <Languages size={16} aria-hidden /> {writing ? 'Écriture…' : 'Écrire le prompt'}
          </button>
          <span className={styles.note}>
            Traduit en anglais, aux couleurs de {characterName}, sans logo ni nom de série.
          </span>
        </div>
        {aiNotes && <p className={styles.aiNote}>{aiNotes}</p>}
        <label className={styles.field}>
          <span className={styles.label}>
            {editing ? 'Les changements dans le prompt' : 'La tenue dans le prompt'}{' '}
            <span className={styles.labelDim}>(anglais, modifiable)</span>
          </span>
          <textarea
            className={`${ds.input} ${styles.textarea}`}
            rows={3}
            value={outfitText}
            placeholder="Écrite par « Écrire le prompt », ou directement en anglais."
            onChange={(e) => setOutfitText(e.target.value)}
          />
        </label>
        {prompt && <pre className={styles.prompt}>{prompt}</pre>}
        <div className={styles.actions}>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            disabled={!outfitText.trim() || !prompt}
            onClick={() =>
              navigator.clipboard.writeText(prompt ?? '').then(
                () => toast.success('Prompt copié.'),
                () => toast.error('Copie impossible : sélectionne le texte.')
              )
            }
          >
            <ClipboardCopy size={16} aria-hidden /> Copier le prompt
          </button>
          <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={copySheet}>
            <ClipboardCopy size={16} aria-hidden /> Copier {sheetName}
          </button>
          <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={downloadSheet}>
            <Download size={16} aria-hidden /> Télécharger la planche
          </button>
        </div>
        <ol className={styles.tips}>
          <li>Une nouvelle conversation ChatGPT pour chaque skin.</li>
          <li>
            {`Joins ${editing ? `la planche de ${targetName}` : `la planche d’origine de ${characterName}`}, puis colle le prompt.`}
          </li>
          <li>
            Si le visage, la coiffure ou la taille de la tête ont changé, régénère : on ne retouche
            jamais le personnage.
          </li>
        </ol>
      </section>

      <section className={styles.step} aria-labelledby="step-sheet">
        <h2 id="step-sheet" className={styles.stepTitle}>
          <span className={styles.stepNumber}>3</span> La planche de ChatGPT
        </h2>
        <div className={styles.drop}>
          {sheet ? (
            <img className={styles.sheet} src={sheet.url} alt="La planche collée" />
          ) : (
            <p className={styles.note}>
              Copie l’image dans ChatGPT puis <kbd>Ctrl</kbd> + <kbd>V</kbd> ici, ou choisis le
              fichier.
            </p>
          )}
          <label className={`${ds.btn} ${ds.btnSecondary}`}>
            <ImagePlus size={16} aria-hidden /> {sheet ? 'Une autre image' : 'Choisir une image'}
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
        </div>
      </section>

      {sheet && (
        <section className={styles.step} aria-labelledby="step-result" aria-busy={busy}>
          <h2 id="step-result" className={styles.stepTitle}>
            <span className={styles.stepNumber}>4</span> Le découpage
          </h2>
          {cutError && <p className={styles.error}>{cutError}</p>}
          <div className={styles.compare}>
            <figure className={`${styles.pose} ${styles.poseOrigin}`}>
              <div className={styles.frame}>
                {baseUrl && (
                  <img
                    src={baseUrl}
                    alt={`${characterName}, ${editing ? targetName : 'tenue d’origine'}`}
                  />
                )}
              </div>
              <figcaption>{editing ? 'Avant' : 'Origine'}</figcaption>
            </figure>
            {POSES.map((pose) => (
              <figure key={pose} className={styles.pose}>
                <div className={`${styles.frame} ${result ? '' : 'iozy-skeleton'}`}>
                  {result && (
                    <img
                      src={result.previews[pose]}
                      alt={`Skin, ${POSE_LABELS[pose].toLowerCase()}`}
                    />
                  )}
                  {pose === 'neutral' && overlay && baseUrl && (
                    <img className={styles.overlay} src={baseUrl} alt="" aria-hidden />
                  )}
                </div>
                <figcaption>{POSE_LABELS[pose]}</figcaption>
              </figure>
            ))}
          </div>
          <div className={styles.controls}>
            <label className={styles.field}>
              <span className={styles.label}>
                Taille <span className={styles.labelDim}>{Math.round(size * 100)} %</span>
              </span>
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
              Superposer {editing ? 'l’avant' : 'l’origine'} (comparer la tête)
            </label>
          </div>
          <p className={styles.note}>
            À 100 %, le skin a la hauteur{' '}
            {editing ? `de ${targetName} avant` : 'de la tenue d’origine'}. Une coiffe haute le
            rapetisse : agrandis jusqu’à ce que les têtes se superposent.
          </p>
          {result?.overflow && (
            <p className={styles.error}>Une figure dépasse du cadre : réduis la taille.</p>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnPrimary}`}
              disabled={!result || busy || saving || !!idProblem || result.overflow}
              onClick={save}
            >
              <Save size={16} aria-hidden /> {saving ? 'Enregistrement…' : 'Enregistrer le skin'}
            </button>
            {idProblem && <span className={styles.note}>{idProblem}</span>}
          </div>
        </section>
      )}

      <section className={styles.step} aria-labelledby="step-saved">
        <h2 id="step-saved" className={styles.stepTitle}>
          Skins de l’atelier · {characterName}
        </h2>
        {mySkins.length === 0 ? (
          <p className={styles.note}>Aucun pour l’instant.</p>
        ) : (
          <ul className={styles.saved}>
            {mySkins.map((s) => (
              <li key={s.outfit} className={styles.savedItem}>
                <ChibiView
                  look={{ avatar: s.avatar, palette: s.outfit }}
                  pose="happy"
                  height={150}
                  label={`${characterName}, ${s.name}`}
                />
                <span className={styles.savedName}>{s.name}</span>
                <span className={styles.labelDim}>
                  {s.kind === 'new'
                    ? s.rarity === 'mythique'
                      ? 'Mythique'
                      : 'Légendaire'
                    : 'Planche refaite'}
                </span>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnTertiary}`}
                  onClick={() => setRemoving(s)}
                >
                  <Trash2 size={16} aria-hidden /> Retirer
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        isOpen={!!removing}
        title={
          removing?.kind === 'new'
            ? `Retirer ${removing?.name} ?`
            : `Revenir à la planche d’origine ?`
        }
        message={
          removing?.kind === 'new'
            ? 'Le skin quitte les paquets ; les joueurs qui l’avaient le perdent. Ses images sont effacées.'
            : 'Les images de l’atelier sont effacées : le skin reprend celles du jeu.'
        }
        confirmText="Retirer"
        variant="danger"
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
    </div>
  )
}
