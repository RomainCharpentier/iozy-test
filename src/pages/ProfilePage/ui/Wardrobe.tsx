import styles from '@/pages/ProfilePage/ui/Wardrobe.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import { ArrowLeft, Check, Eye, Gem, Info, Lock, Package } from 'lucide-react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import ChibiEffect, { EffectPreview } from '@/components/avatar/ChibiEffect'
import ChibiView from '@/components/avatar/ChibiView'
import DancingChibi, { DanceButton } from '@/components/avatar/DancingChibi'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { loadManifest } from '@/lib/avatar/bake'
import { resolveLook, type AvatarManifest } from '@/lib/avatar/manifest'
import { sceneOf, wideStageOf } from '@/lib/avatar/player'
import { arcPlaces } from '@/pages/ProfilePage/ui/arc'
import {
  RARITY_NAMES,
  byRarity,
  type AccountProgress,
  type ChibiChoice,
  type LookChoice,
  type LookSlot,
  type Rarity,
} from '@/services/accountService'

/** Une pièce à l'essai sur la scène : un chibi (avatar et palette), un fond, un cadre, un effet, un titre */
export type Trial = { slot: 'chibi'; chibi: ChibiChoice } | { slot: LookSlot; id: string }

type Category = 'skin' | LookSlot

const CATEGORY_NAMES: Record<Category, string> = {
  skin: 'Skins',
  bg: 'Fond',
  frame: 'Cadre',
  effect: 'Effet',
  title: 'Titre',
}

interface WardrobeProps {
  progress: AccountProgress
  /** Le chibi porté (choisi, ou tiré de l'id par le serveur) */
  chibi: ChibiChoice
  /** Ce que la scène montre : ce qui est porté, la pièce à l'essai par-dessus */
  shown: LookChoice & { chibi: ChibiChoice }
  trial: Trial | null
  /** Pour une pièce pas encore à soi : l'avoir, ou revenir */
  trialBar: ReactNode
  /** Un clic : une pièce à soi se porte, une autre s'essaie ; null : revenir à ce qui est porté */
  onPick: (trial: Trial | null) => void
  onOpenPack: () => void
  opening: boolean
  /** « Profil » : revenir à la carte */
  onDone: () => void
}

/**
 * Personnaliser (maquettes du 2026-12-29) : le personnage en grand debout sur un vinyle, les
 * personnages en têtes à gauche, ses couleurs sur le bord du disque, les autres pièces en
 * bannières à droite. Un clic porte une pièce à soi ; une autre s'essaie sur la scène.
 */
export default function Wardrobe({
  progress,
  chibi,
  shown,
  trial,
  trialBar,
  onPick,
  onOpenPack,
  opening,
  onDone,
}: WardrobeProps) {
  const [dances, setDances] = useState(0)
  const [category, setCategory] = useState<Category>('skin')
  const { look, catalog } = progress
  const avatar = progress.chibi.find((a) => a.id === shown.chibi.avatar) ?? progress.chibi[0]

  // Le manifeste range les palettes en couleurs et en skins (tenue repeinte, lunettes), ce que le
  // serveur ne sait pas ; illisible (`null`), tout est montré en skins
  const [read, setRead] = useState<{ avatar: string; manifest: AvatarManifest | null } | null>(null)
  useEffect(() => {
    let alive = true
    loadManifest(avatar.id).then(
      (manifest) => alive && setRead({ avatar: avatar.id, manifest }),
      () => alive && setRead({ avatar: avatar.id, manifest: null })
    )
    return () => {
      alive = false
    }
  }, [avatar.id])
  const known = read?.avatar === avatar.id ? read : null
  const manifest = known?.manifest
  const isSkin = (id: string) => {
    const drawn = manifest?.outfits[0].palettes.find((p) => p.id === id)
    return Boolean(drawn?.outfit || drawn?.accessory)
  }
  const colors = manifest ? avatar.palettes.filter((p) => !isSkin(p.id)) : []
  const skins = manifest
    ? avatar.palettes.filter((p) => isSkin(p.id)).sort(byRarity)
    : known
      ? avatar.palettes
      : []
  // Une couleur se porte sur la tenue dessinée (elle est la palette) ou sur un skin (son chroma)
  const drawnId = avatar.palettes[0].id
  const shownSkin = skins.find((p) => p.id === shown.chibi.palette)
  const shownColor = colors.find(
    (p) => p.id === (shownSkin ? (shown.chibi.chroma ?? drawnId) : shown.chibi.palette)
  )
  const inColor = (id: string): ChibiChoice =>
    !shownSkin
      ? { avatar: avatar.id, palette: id }
      : { avatar: avatar.id, palette: shownSkin.id, ...(id !== drawnId && { chroma: id }) }
  const isWorn = (c: ChibiChoice) =>
    c.avatar === chibi.avatar && c.palette === chibi.palette && c.chroma === chibi.chroma
  const wornDrawn = avatar.id === chibi.avatar && colors.some((p) => p.id === chibi.palette)

  const pickChibi = (next: ChibiChoice) =>
    onPick(isWorn(next) ? null : { slot: 'chibi', chibi: next })
  const pickPiece = (slot: LookSlot, id: string) => onPick(id === look[slot] ? null : { slot, id })
  const isTried = (slot: LookSlot, id: string) => trial?.slot === slot && trial.id === id

  /** En haut à droite : la pièce montrée de la case ouverte, sinon le skin */
  const drawn = avatar.palettes[0]
  const skinPiece = drawn.unlocked
    ? {
        label: shownSkin?.name ?? manifest?.outfits[0].name.fr ?? avatar.name,
        rarity: shownSkin?.rarity ?? null,
      }
    : // pas encore à soi : c'est le personnage qu'on essaie
      { label: avatar.name, rarity: drawn.rarity }
  const slotPiece =
    category === 'skin' || shown[category] === 'aucun'
      ? undefined
      : catalog[category].find((i) => i.id === shown[category])
  const piece = slotPiece ?? skinPiece

  const items =
    category === 'skin' ? [] : catalog[category].filter((i) => category !== 'title' || i.unlocked)
  // « Aucun » et la tenue de départ ne se gagnent pas : ils ne comptent pas
  const counted = category === 'skin' ? skins : catalog[category].filter((i) => i.id !== 'aucun')
  const { available } = progress.packs

  return (
    <div className={styles.wardrobe} data-testid="wardrobe">
      <h1 className="iozy-sr-only">Personnaliser</h1>
      <section
        className={styles.stage}
        style={{ '--decor': `url("${wideStageOf(shown.bg)}")` } as CSSProperties}
        data-theme="dark"
        aria-label="Ton personnage"
      >
        <div className={styles.top}>
          <button type="button" className={page.pill} onClick={onDone}>
            <ArrowLeft size={18} aria-hidden="true" />
            Profil
          </button>
          <span
            className={`${page.pill} ${styles.shards}`}
            aria-label={`${progress.shards} éclats`}
          >
            <Gem size={18} aria-hidden="true" />
            <span data-testid="shards">{progress.shards}</span>
          </span>
          <DanceButton
            className={`${page.pill} ${styles.dance}`}
            onDance={() => setDances((n) => n + 1)}
          />
          {available > 0 && (
            <button
              type="button"
              className={`${page.pill} ${page.amber} ${styles.packs}`}
              disabled={opening}
              onClick={onOpenPack}
              data-testid="packs"
            >
              <Package size={18} aria-hidden="true" />
              Paquets <span className={page.count}>{available}</span>
            </button>
          )}
        </div>

        <div className={styles.heads} role="group" aria-label="Personnage">
          {progress.chibi.map((a) => (
            <button
              key={a.id}
              type="button"
              className={styles.headBtn}
              aria-pressed={a.id === avatar.id}
              aria-label={
                a.palettes[0].unlocked
                  ? a.name
                  : pieceLabel(a.name, a.palettes[0], {
                      owned: false,
                      worn: false,
                      tried: trial?.slot === 'chibi' && a.id === avatar.id,
                    })
              }
              title={a.name}
              onClick={() =>
                pickChibi(
                  a.id === chibi.avatar ? chibi : { avatar: a.id, palette: a.palettes[0].id }
                )
              }
            >
              <ChibiView
                look={{ avatar: a.id, palette: a.palettes[0].id }}
                crop="head"
                label=""
                className={styles.head}
              />
              {!a.palettes[0].unlocked && (
                <span className={styles.headLock} aria-hidden="true">
                  <Lock size={12} strokeWidth={3} />
                </span>
              )}
            </button>
          ))}
        </div>

        <div className={styles.name}>
          {piece.rarity && (
            <span className={styles.rarity} data-rarity={piece.rarity}>
              {RARITY_NAMES[piece.rarity]}
            </span>
          )}
          <h2 className={styles.nameTitle}>{piece.label}</h2>
          {category === 'frame' && <PlayerAvatar className={styles.framed} look={framed(shown)} />}
        </div>

        <div className={styles.vinyl}>
          <span className={styles.disc} aria-hidden="true" />
          <div className={styles.figure}>
            <ChibiEffect effect={shown.effect} />
            <DancingChibi look={shown.chibi} dances={dances} className={styles.chibi} />
          </div>
          {manifest && (
            <div className={styles.arc} role="group" aria-label="Couleur">
              {arcPlaces(colors.length).map(({ x, y, row }, i) => {
                const p = colors[i]
                // la pastille est la même sur chaque skin : celle de la tenue dessinée
                const { palette, colors: c } = resolveLook(manifest, {
                  avatar: avatar.id,
                  palette: p.id,
                })
                const worn = isWorn(inColor(p.id))
                const tried = trial?.slot === 'chibi' && !p.unlocked && p.id === shownColor?.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={styles.swatch}
                    aria-pressed={p.id === shownColor?.id}
                    aria-label={pieceLabel(p.name, p, { owned: p.unlocked, worn, tried })}
                    title={p.name}
                    style={
                      {
                        left: `${50 + 50 * x}%`,
                        '--y': y,
                        '--row': row,
                        '--a': c.dominant,
                        '--b': palette?.values.outfitMain ?? c.accent,
                      } as CSSProperties
                    }
                    onClick={() => pickChibi(inColor(p.id))}
                  >
                    {!p.unlocked && (
                      <span className={styles.swatchLock} aria-hidden="true">
                        <Lock size={12} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                )
              })}
              {!trial && shownColor && (
                <b
                  className={styles.colorName}
                  style={{ '--row': colors.length > 7 ? 1 : 0 } as CSSProperties}
                  aria-hidden="true"
                >
                  {shownColor.name}
                </b>
              )}
            </div>
          )}
        </div>
      </section>

      {trial && (
        <div className={styles.trial} data-theme="dark">
          <span className={styles.trialName} role="status">
            <Eye size={16} aria-hidden="true" />
            Essai : {trialName(progress, trial)}
          </span>
          {trialBar}
        </div>
      )}

      <section className={`${page.panel} ${styles.panel}`} aria-label="Pièces à porter">
        <div className={page.seg} role="group" aria-label="Pièces">
          {(Object.keys(CATEGORY_NAMES) as Category[]).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              {CATEGORY_NAMES[c]}
            </button>
          ))}
        </div>

        <div className={styles.banners} role="group" aria-label={CATEGORY_NAMES[category]}>
          {category === 'skin' && manifest && (
            <Banner
              name={manifest.outfits[0].name.fr}
              owned
              worn={wornDrawn}
              tried={false}
              onClick={() => pickChibi(wornDrawn ? chibi : { avatar: avatar.id, palette: drawnId })}
              art={
                <Bust
                  look={
                    shownSkin || !manifest ? { avatar: avatar.id, palette: drawnId } : shown.chibi
                  }
                />
              }
            />
          )}
          {category === 'skin' &&
            skins.map((p) => (
              <Banner
                key={p.id}
                name={p.name}
                rarity={p.rarity}
                price={p.price}
                owned={p.unlocked}
                worn={avatar.id === chibi.avatar && p.id === chibi.palette}
                tried={
                  trial?.slot === 'chibi' &&
                  !p.unlocked &&
                  trial.chibi.avatar === avatar.id &&
                  trial.chibi.palette === p.id
                }
                onClick={() => pickChibi({ avatar: avatar.id, palette: p.id })}
                art={
                  <Bust
                    look={p === shownSkin ? shown.chibi : { avatar: avatar.id, palette: p.id }}
                  />
                }
              />
            ))}
          {category !== 'skin' &&
            items.map((item) => (
              <Banner
                key={item.id}
                name={item.label}
                rarity={item.rarity}
                price={item.price}
                owned={item.unlocked}
                worn={item.id === look[category]}
                tried={isTried(category, item.id)}
                onClick={() => pickPiece(category, item.id)}
                art={
                  category === 'bg' ? (
                    sceneOf(item.id) && (
                      <span
                        className={styles.artScene}
                        style={{ backgroundImage: `url(${sceneOf(item.id)})` }}
                      />
                    )
                  ) : category === 'frame' ? (
                    <PlayerAvatar
                      className={styles.artHead}
                      look={framed({ ...shown, frame: item.id })}
                    />
                  ) : category === 'effect' ? (
                    <span className={styles.artScene}>
                      <EffectPreview effect={item.id} look={shown.chibi} bg={shown.bg} />
                    </span>
                  ) : null
                }
              />
            ))}
        </div>

        {/* Les chances et les doublons, repliés : on gagne tout en jouant, ce n'est pas une boutique */}
        <details className={styles.odds}>
          <summary className={styles.oddsToggle}>
            <Info size={16} aria-hidden="true" />
            Chances et doublons
            <span className={styles.counted}>
              {counted.filter((i) => i.unlocked).length} sur {counted.length}
            </span>
          </summary>
          <p className={styles.oddsBody}>
            <span>Chances par pièce</span>
            {(Object.keys(RARITY_NAMES) as Rarity[]).map((r) => (
              <span key={r} className={styles.rarity} data-rarity={r}>
                {RARITY_NAMES[r]} {progress.rules.odds[r]} %
              </span>
            ))}
          </p>
          <p className={styles.oddsBody}>
            <span>Doublon</span>
            {(Object.keys(RARITY_NAMES) as Rarity[]).map((r) => (
              <span key={r} className={styles.rarity} data-rarity={r}>
                {RARITY_NAMES[r]} {progress.rules.shards[r]} éclats
              </span>
            ))}
          </p>
        </details>
      </section>
    </div>
  )
}

const framed = ({ bg, frame, chibi }: WardrobeProps['shown']) => ({ bg, frame, title: null, chibi })

const Bust = ({ look }: { look: ChibiChoice }) => (
  <ChibiView look={look} crop="bust" label="" className={styles.artBust} />
)

function trialName(progress: AccountProgress, trial: Trial): string {
  if (trial.slot !== 'chibi')
    return progress.catalog[trial.slot].find((i) => i.id === trial.id)?.label ?? trial.id
  const avatar = progress.chibi.find((a) => a.id === trial.chibi.avatar)
  const nameOf = (id?: string) => avatar?.palettes.find((p) => p.id === id)?.name
  const names = [nameOf(trial.chibi.palette), nameOf(trial.chibi.chroma)]
  // Un personnage pas encore à soi : son nom d'abord, sa tenue ensuite s'il en essaie une
  const drawn = avatar?.palettes[0]
  if (drawn && !drawn.unlocked) {
    names[0] = trial.chibi.palette === drawn.id ? undefined : names[0]
    names.unshift(avatar.name)
  }
  return names.filter(Boolean).join(', ')
}

interface PieceState {
  owned: boolean
  worn: boolean
  tried: boolean
}

/** Le nom lu commence par le texte visible, dans son ordre (« Toits, rare, 120 éclats, … ») */
function pieceLabel(
  name: string,
  { rarity, price }: { rarity?: Rarity | null; price?: number | null },
  { owned, worn, tried }: PieceState
) {
  const state = tried ? 'à l’essai' : worn ? 'porté' : owned ? 'à toi' : 'pas encore tiré'
  return [
    name,
    rarity && RARITY_NAMES[rarity].toLowerCase(),
    !owned && price != null && `${price} éclats`,
    state,
  ]
    .filter(Boolean)
    .join(', ')
}

/** Une pièce en bannière : son nom, sa rareté, son image à droite, et où elle en est */
function Banner({
  name,
  art,
  rarity,
  price,
  onClick,
  ...state
}: PieceState & {
  name: string
  art: ReactNode
  rarity?: Rarity | null
  price?: number | null
  onClick: () => void
}) {
  const { owned, worn, tried } = state
  return (
    <button
      type="button"
      className={styles.banner}
      aria-pressed={tried || worn}
      aria-label={pieceLabel(name, { rarity, price }, state)}
      data-rarity={rarity ?? undefined}
      data-owned={owned ? undefined : 'false'}
      data-slim={art ? undefined : 'true'}
      onClick={onClick}
    >
      {art && (
        <span className={styles.art} aria-hidden="true">
          {art}
        </span>
      )}
      <span className={styles.meta} aria-hidden="true">
        <span className={styles.bannerName}>{name}</span>
        {rarity && (
          <span className={styles.rarity} data-rarity={rarity}>
            {RARITY_NAMES[rarity]}
          </span>
        )}
        {!owned && price != null && (
          <span className={styles.price}>
            <Gem size={15} />
            {price}
          </span>
        )}
      </span>
      {(tried || worn) && (
        <span className={styles.mark} data-worn={worn ? 'true' : undefined} aria-hidden="true">
          {tried ? <Eye size={16} /> : <Check size={16} strokeWidth={3} />}
        </span>
      )}
    </button>
  )
}
