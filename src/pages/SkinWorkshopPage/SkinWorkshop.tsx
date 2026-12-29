import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  ImageUp,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import styles from '@/pages/SkinWorkshopPage/SkinWorkshop.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import Scene from '@/components/common/Scene'
import ChibiView from '@/components/avatar/ChibiView'
import ChromaMaker from '@/pages/SkinWorkshopPage/ChromaMaker'
import RarityPicker, { RarityTag } from '@/pages/SkinWorkshopPage/RarityPicker'
import SheetMaker from '@/pages/SkinWorkshopPage/SheetMaker'
import { wardrobeOf, type PieceRow, type SkinRow } from '@/pages/SkinWorkshopPage/wardrobe'
import { loadCatalogue, loadManifest } from '@/lib/avatar/bake'
import type { CustomSkin, CustomSkins } from '@/lib/avatar/customSkins'
import { resolveLook, type AvatarManifest } from '@/lib/avatar/manifest'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { loadProgress, type ChibiCatalogEntry } from '@/services/accountService'
import { loadWorkshopSkins, removeSkin, updateSkin } from '@/services/skinService'

const NAME_MAX = 24
type View = 'wardrobe' | 'skin' | 'chroma' | 'redo'

const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message) || fallback

interface Data {
  manifests: AvatarManifest[]
  catalogue: ChibiCatalogEntry[]
  custom: CustomSkins
}

/**
 * L'atelier des skins : les personnages, les skins de celui qu'on a choisi, et les réglages du
 * skin ouvert (nom, rareté, visibilité, chromas). Un skin du jeu se règle, sa planche se refait ;
 * seuls ceux de l'atelier se suppriment.
 */
export default function SkinWorkshop() {
  const [data, setData] = useState<Data | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [view, setView] = useState<View>('wardrobe')
  const [avatarId, setAvatarId] = useState('pulsar')
  // le skin ouvert, et la palette réglée : la sienne ou l'un de ses chromas
  const [skinId, setSkinId] = useState<string | null>(null)
  const [pieceId, setPieceId] = useState<string | null>(null)
  const settingsRef = useRef<HTMLElement>(null)
  const [removing, setRemoving] = useState<CustomSkin | null>(null)

  const reload = useCallback(async () => {
    const entries = await loadCatalogue()
    const [manifests, custom, progress] = await Promise.all([
      Promise.all(entries.map((e) => loadManifest(e.id))),
      loadWorkshopSkins(),
      loadProgress(),
    ])
    setData({ manifests, custom, catalogue: progress.chibi })
  }, [])

  useEffect(() => {
    reload().catch(() => setLoadError(true))
  }, [reload])

  if (loadError) return <p className={styles.note}>Les avatars ne se chargent pas.</p>
  if (!data) return <p className={styles.note}>Chargement des avatars…</p>

  const wardrobes = new Map(
    data.manifests.map((m) => {
      const entry = data.catalogue.find((c) => c.id === m.id)
      return [m.id, entry ? wardrobeOf(m, entry, data.custom) : []] as const
    })
  )
  const manifest = data.manifests.find((m) => m.id === avatarId) ?? data.manifests[0]
  const rows = wardrobes.get(manifest.id) ?? []
  const skin = rows.find((r) => r.id === skinId) ?? rows[1] ?? rows[0]
  const piece = skin?.chromas.find((c) => c.id === pieceId) ?? skin

  const openSkin = (id: string | null, chroma: string | null = null) => {
    setSkinId(id)
    setPieceId(chroma)
  }
  const editSkin = (id: string) => {
    openSkin(id)
    // au téléphone les réglages sont sous les skins ; au bureau ils sont déjà là
    window.setTimeout(() => settingsRef.current?.scrollIntoView({ block: 'nearest' }))
  }
  const chooseAvatar = (id: string) => {
    setAvatarId(id)
    openSkin(null)
  }
  const back = () => setView('wardrobe')

  async function change(id: string, over: Parameters<typeof updateSkin>[2], done: string) {
    try {
      await updateSkin(manifest.id, id, over)
      await reload()
      toast.success(done)
    } catch (e) {
      toast.error(errorText(e, 'Le skin n’a pas pu être modifié.'))
    }
  }

  async function confirmRemove() {
    const gone = removing
    setRemoving(null)
    if (!gone) return
    try {
      await removeSkin(gone.avatar, gone.outfit)
      await reload()
      toast.success(
        gone.kind === 'redo'
          ? `${gone.name} reprend son image d’origine.`
          : `${gone.name} est supprimé.`
      )
    } catch (e) {
      toast.error(errorText(e, 'Le skin n’a pas pu être retiré.'))
    }
  }

  if (view !== 'wardrobe') {
    const title = (
      <header className={styles.head}>
        <button
          type="button"
          className={styles.icon}
          aria-label="Skins"
          title="Skins"
          onClick={back}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <h1 className={styles.title}>{view === 'redo' ? `Image de ${skin.name}` : 'Nouveau'}</h1>
        {view !== 'redo' && (
          <div
            className={styles.segments}
            role="radiogroup"
            aria-label="Nouveau"
            onKeyDown={radioGroupKeys}
          >
            {(['skin', 'chroma'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                tabIndex={view === v ? 0 : -1}
                onClick={() => setView(v)}
              >
                {v === 'skin' ? 'Skin' : 'Chroma'}
              </button>
            ))}
          </div>
        )}
      </header>
    )
    if (view === 'chroma')
      return (
        <ChromaMaker
          title={title}
          manifests={data.manifests}
          wardrobes={wardrobes}
          start={{ avatar: manifest.id, skin: skin.id }}
          onSaved={async (avatar, on, id) => {
            await reload()
            setAvatarId(avatar)
            openSkin(on, id)
            back()
          }}
        />
      )
    return (
      <SheetMaker
        key={view}
        title={title}
        manifests={data.manifests}
        manifest={manifest}
        redo={view === 'redo' ? skin : null}
        onAvatar={chooseAvatar}
        onSaved={async (id) => {
          await reload()
          openSkin(id)
          back()
        }}
      />
    )
  }

  const actions = (p: PieceRow) => (
    <>
      {p.rarity && (
        <button
          type="button"
          className={styles.icon}
          aria-label={`Masquer ${p.name}`}
          title={p.hidden ? 'Montrer' : 'Masquer'}
          aria-pressed={p.hidden}
          onClick={() =>
            void change(
              p.id,
              { hidden: !p.hidden },
              p.hidden ? `${p.name} est de retour dans les paquets.` : `${p.name} est masqué.`
            )
          }
        >
          {p.hidden ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>
      )}
      {p.custom && (
        <button
          type="button"
          className={styles.icon}
          data-danger={p.custom.kind !== 'redo' || undefined}
          aria-label={
            p.custom.kind === 'redo' ? `Image d’origine de ${p.name}` : `Supprimer ${p.name}`
          }
          title={p.custom.kind === 'redo' ? 'Image d’origine' : 'Supprimer'}
          onClick={() => setRemoving({ ...p.custom!, name: p.name })}
        >
          {p.custom.kind === 'redo' ? (
            <RotateCcw size={18} aria-hidden="true" />
          ) : (
            <Trash2 size={18} aria-hidden="true" />
          )}
        </button>
      )}
    </>
  )

  return (
    <div className={styles.page}>
      <section className={`${styles.panel} ${styles.cast}`} aria-labelledby="cast-title">
        <h2 id="cast-title" className={styles.subtitle}>
          Personnages
        </h2>
        <div className={styles.castList}>
          {data.manifests.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={m === manifest}
              onClick={() => chooseAvatar(m.id)}
            >
              <ChibiView look={{ avatar: m.id }} crop="head" className={styles.face} label="" />
              <span>
                <b>{m.meta.name.fr}</b>
                <small>{wardrobes.get(m.id)?.length ?? 0} skins</small>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className={`${styles.panel} ${styles.wardrobe}`} aria-labelledby="skins-title">
        <header className={styles.head}>
          <h1 id="skins-title" className={styles.title}>
            {manifest.meta.name.fr}
          </h1>
          <button
            type="button"
            className={`${ds.btn} ${styles.solid}`}
            onClick={() => setView('skin')}
          >
            <Plus size={18} aria-hidden="true" /> Skin
          </button>
        </header>
        <ul className={styles.tiles} aria-label={`Skins de ${manifest.meta.name.fr}`}>
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className={styles.tile}
                aria-label={r.name}
                aria-pressed={r === skin}
                data-hidden={r.hidden || undefined}
                onClick={() => editSkin(r.id)}
              >
                <ChibiView
                  look={{ avatar: manifest.id, palette: r.id }}
                  className={styles.figure}
                  label=""
                />
                {r.custom && (
                  <small className={styles.mark}>
                    {r.custom.kind === 'redo' ? 'Image refaite' : 'Atelier'}
                  </small>
                )}
                <span className={styles.caption}>
                  <b>{r.name}</b>
                  {r.rarity && <RarityTag rarity={r.rarity} />}
                </span>
              </button>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={`${ds.btn} ${r === skin ? styles.solid : ds.btnSecondary}`}
                  aria-label={`Modifier ${r.name}`}
                  onClick={() => editSkin(r.id)}
                >
                  <Pencil size={16} aria-hidden="true" /> {r === skin ? 'En cours' : 'Modifier'}
                </button>
                {actions(r)}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {skin && piece && (
        <SkinSettings
          key={`${manifest.id}:${piece.id}`}
          ref={settingsRef}
          manifest={manifest}
          skin={skin}
          piece={piece}
          tools={piece === skin ? null : actions(piece)}
          onPiece={setPieceId}
          onRedo={() => setView('redo')}
          onNewChroma={() => setView('chroma')}
          onSave={(over) => change(piece.id, over, `${over.name} est enregistré.`)}
        />
      )}

      <ConfirmDialog
        isOpen={!!removing}
        title={
          removing?.kind === 'redo'
            ? 'Revenir à l’image d’origine ?'
            : `Supprimer ${removing?.name} ?`
        }
        message={
          removing?.kind === 'redo'
            ? 'Les images de l’atelier sont effacées : le skin reprend celles du jeu.'
            : removing?.kind === 'chroma'
              ? 'Les joueurs qui ont ce chroma le perdent. C’est définitif.'
              : 'Les joueurs qui ont ce skin le perdent, et ses chromas avec. Ses images sont effacées, c’est définitif.'
        }
        confirmText={removing?.kind === 'redo' ? 'Revenir' : 'Supprimer'}
        variant="danger"
        onConfirm={() => void confirmRemove()}
        onCancel={() => setRemoving(null)}
      />
    </div>
  )
}

/** Les réglages d'un skin ou de l'un de ses chromas ; la tenue dessinée n'a que ses chromas */
function SkinSettings({
  ref,
  manifest,
  skin,
  piece,
  tools,
  onPiece,
  onRedo,
  onNewChroma,
  onSave,
}: {
  ref: Ref<HTMLElement>
  manifest: AvatarManifest
  skin: SkinRow
  piece: PieceRow
  tools: ReactNode
  onPiece: (id: string) => void
  onRedo: () => void
  onNewChroma: () => void
  onSave: (over: { name: string; rarity: NonNullable<PieceRow['rarity']> }) => Promise<void>
}) {
  const [name, setName] = useState(piece.name)
  const [rarity, setRarity] = useState(piece.rarity)
  const [saving, setSaving] = useState(false)
  // un chroma se montre sur le skin ouvert ; des lunettes n'ont pas d'image à refaire
  const lookOf = (c: PieceRow) => ({ avatar: manifest.id, palette: skin.id, chroma: c.id })
  const redoable = manifest.outfits.some((o) => o.id === skin.id)
  const changed = name.trim() !== piece.name || rarity !== piece.rarity

  return (
    <aside ref={ref} className={`${styles.panel} ${styles.settings}`} data-testid="skin-settings">
      <header className={styles.head}>
        <h2 className={styles.subtitle}>Modifier {piece.name}</h2>
        {tools && <span className={styles.tools}>{tools}</span>}
      </header>
      <Scene className={styles.scene} figures={[{ id: piece.id, look: lookOf(piece) }]}>
        {redoable && piece === skin && (
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary} ${styles.sceneAction}`}
            onClick={onRedo}
          >
            <ImageUp size={16} aria-hidden="true" /> Changer l’image
          </button>
        )}
      </Scene>
      <form
        className={styles.form}
        onSubmit={async (e) => {
          e.preventDefault()
          if (!rarity) return
          setSaving(true)
          await onSave({ name: name.trim(), rarity })
          setSaving(false)
        }}
      >
        {rarity && (
          <>
            <label className={styles.field}>
              <span className={styles.label}>Nom</span>
              <input
                className={ds.input}
                value={name}
                maxLength={NAME_MAX}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <RarityPicker value={rarity} onChange={setRarity} />
          </>
        )}
        <div className={styles.field}>
          <span className={styles.label}>Chromas</span>
          <div className={styles.swatches} role="group" aria-label="Chromas">
            {[skin, ...skin.chromas].map((c) => {
              const { colors } = resolveLook(manifest, lookOf(c))
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-label={c.name}
                  title={c.name}
                  aria-pressed={c === piece}
                  data-hidden={c.hidden || undefined}
                  onClick={() => onPiece(c.id)}
                >
                  <i
                    style={{
                      background: `linear-gradient(135deg, ${colors.dominant} 50%, ${colors.accent} 50%)`,
                    }}
                  />
                </button>
              )
            })}
            <button
              type="button"
              className={styles.add}
              aria-label="Nouveau chroma"
              title="Nouveau chroma"
              onClick={onNewChroma}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        {rarity && (
          <div className={styles.footer}>
            <button
              type="submit"
              className={`${ds.btn} ${ds.btnPrimary}`}
              disabled={!changed || !name.trim() || saving}
            >
              <Check size={18} aria-hidden="true" /> Enregistrer
            </button>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              disabled={!changed || saving}
              onClick={() => {
                setName(piece.name)
                setRarity(piece.rarity)
              }}
            >
              Annuler
            </button>
          </div>
        )}
      </form>
    </aside>
  )
}
