import styles from '@/pages/ProfilePage/ui/Wardrobe.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { Check, Eye, Gem, Info, Lock, Sparkles } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { EffectPreview } from '@/components/avatar/ChibiEffect'
import ChibiView from '@/components/avatar/ChibiView'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { loadManifest } from '@/lib/avatar/bake'
import { sceneOf } from '@/lib/avatar/player'
import {
  RARITY_NAMES,
  type AccountProgress,
  type ChibiChoice,
  type Rarity,
} from '@/services/accountService'

/** Les cases tenues par un id du catalogue (le chibi, lui, est un avatar et une palette) */
type PieceSlot = 'bg' | 'frame' | 'effect' | 'title'

/** Une pièce à l'essai sur la scène : un chibi (avatar et palette), un fond, un cadre, un effet, un titre */
export type Trial = { slot: 'chibi'; chibi: ChibiChoice } | { slot: PieceSlot; id: string }

type Category = 'avatar' | 'palette' | 'bg' | 'frame' | 'effect' | 'title'

const CATEGORY_NAMES: Record<Category, string> = {
  avatar: 'Avatar',
  palette: 'Skin',
  bg: 'Fond',
  frame: 'Cadre',
  effect: 'Effet',
  title: 'Titre',
}
// « Skins » : les palettes et les tenues repeintes, comme dans la charte des avatars (P2-14)
const SECTION_NAMES: Record<Category, string> = {
  avatar: 'Avatars',
  palette: 'Skins',
  bg: 'Fonds',
  frame: 'Cadres',
  effect: 'Effets',
  title: 'Titres',
}

interface WardrobeProps {
  progress: AccountProgress
  /** Le chibi porté (choisi, ou tiré de l'id par le serveur) */
  chibi: ChibiChoice
  trial: Trial | null
  /** Un clic : une pièce à soi se porte, une autre s'essaie ; null : revenir à ce qui est porté */
  onPick: (trial: Trial | null) => void
  onOpenPack: () => void
  opening: boolean
  /** « Terminé » : revenir à la carte */
  onDone: () => void
}

/**
 * L'inventaire de la cabine : les paquets à ouvrir et les éclats, ce qui est porté par
 * case, puis les pièces de la case choisie. Un clic porte une pièce à soi ; une pièce pas encore
 * tirée s'essaie sur la scène, qui dit combien d'éclats il faut pour l'avoir.
 */
export default function Wardrobe({
  progress,
  chibi,
  trial,
  onPick,
  onOpenPack,
  opening,
  onDone,
}: WardrobeProps) {
  const [category, setCategory] = useState<Category>('bg')
  const { look, catalog } = progress
  const shownChibi = trial?.slot === 'chibi' ? trial.chibi : chibi
  const avatar = progress.chibi.find((a) => a.id === shownChibi.avatar) ?? progress.chibi[0]

  const tryChibi = (next: ChibiChoice) =>
    onPick(
      next.avatar === chibi.avatar && next.palette === chibi.palette
        ? null
        : { slot: 'chibi', chibi: next }
    )
  const tryPiece = (slot: PieceSlot, id: string) => onPick(id === look[slot] ? null : { slot, id })
  const isTried = (slot: PieceSlot, id: string) => trial?.slot === slot && trial.id === id

  // Combien de pièces de la case sont à soi (« aucun » ne compte pas)
  // Skins rangés en « Couleurs » et « Tenues » (P2-14) : une tenue repeinte porte `outfit`
  // dans le manifeste, que le serveur ne connaît pas. Une seule grille en attendant.
  const [outfitSkins, setOutfitSkins] = useState<{ avatar: string; ids: Set<string> } | null>(null)
  useEffect(() => {
    let alive = true
    loadManifest(avatar.id)
      .then((m) => {
        const ids = new Set(m.outfits[0].palettes.filter((p) => p.outfit).map((p) => p.id))
        if (alive) setOutfitSkins({ avatar: avatar.id, ids })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [avatar.id])
  const outfitIds = outfitSkins?.avatar === avatar.id ? outfitSkins.ids : null
  const skinGroups: { title: string | null; list: typeof avatar.palettes }[] = outfitIds
    ? [
        { title: 'Couleurs', list: avatar.palettes.filter((p) => !outfitIds.has(p.id)) },
        { title: 'Tenues', list: avatar.palettes.filter((p) => outfitIds.has(p.id)) },
      ].filter((g) => g.list.length > 0)
    : [{ title: null, list: avatar.palettes }]

  const counts: Record<Category, [number, number]> = {
    avatar: [progress.chibi.length, progress.chibi.length],
    palette: [avatar.palettes.filter((p) => p.unlocked).length, avatar.palettes.length],
    bg: countOf(catalog.bg),
    frame: countOf(catalog.frame),
    effect: countOf(catalog.effect),
    title: countOf(catalog.title),
  }

  return (
    <div className={styles.wardrobe} data-testid="wardrobe">
      <Packs progress={progress} onOpen={onOpenPack} opening={opening} onDone={onDone} />

      <div className={styles.cats} role="group" aria-label="Pièces">
        {(Object.keys(CATEGORY_NAMES) as Category[]).map((c) => (
          <button
            key={c}
            type="button"
            className={styles.cat}
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
          >
            {CATEGORY_NAMES[c]}
          </button>
        ))}
      </div>

      <section className={styles.section} aria-labelledby="wardrobe-section">
        <header className={styles.sectionHead}>
          <h2 id="wardrobe-section" className={styles.sectionTitle}>
            {category === 'palette' ? `Skins de ${avatar.name}` : SECTION_NAMES[category]}{' '}
            <span className={styles.sectionCount}>
              {counts[category][0]} sur {counts[category][1]}
            </span>
          </h2>
        </header>

        {category === 'avatar' && (
          <div className={styles.grid} role="group" aria-label="Avatar">
            {progress.chibi.map((a) => {
              const next = {
                avatar: a.id,
                palette: a.id === chibi.avatar ? chibi.palette : a.palettes[0].id,
              }
              return (
                <Tile
                  key={a.id}
                  name={a.name}
                  worn={a.id === chibi.avatar}
                  tried={trial?.slot === 'chibi' && trial.chibi.avatar === a.id}
                  owned
                  onClick={() => tryChibi(next)}
                  art={
                    <ChibiView look={next} motion={null} label="" className={styles.artFigure} />
                  }
                />
              )
            })}
          </div>
        )}

        {category === 'palette' &&
          skinGroups.map(({ title, list }) => (
            <div key={title ?? 'skins'} className={styles.group}>
              {title && <h3 className={styles.groupTitle}>{title}</h3>}
              <div className={styles.grid} role="group" aria-label={title ?? 'Skin'}>
                {list.map((p) => (
                  <Tile
                    key={p.id}
                    name={p.name}
                    rarity={p.rarity}
                    price={p.price}
                    owned={p.unlocked}
                    worn={avatar.id === chibi.avatar && p.id === chibi.palette}
                    tried={
                      trial?.slot === 'chibi' &&
                      trial.chibi.avatar === avatar.id &&
                      trial.chibi.palette === p.id
                    }
                    onClick={() => tryChibi({ avatar: avatar.id, palette: p.id })}
                    art={
                      <ChibiView
                        look={{ avatar: avatar.id, palette: p.id }}
                        motion={null}
                        label=""
                        className={styles.artFigure}
                      />
                    }
                  />
                ))}
              </div>
            </div>
          ))}

        {category === 'bg' && (
          <div className={styles.grid} role="group" aria-label="Fond">
            {catalog.bg.map((item) => (
              <Tile
                key={item.id}
                name={item.label}
                rarity={item.rarity}
                price={item.price}
                owned={item.unlocked}
                worn={item.id === look.bg}
                tried={isTried('bg', item.id)}
                onClick={() => tryPiece('bg', item.id)}
                art={
                  <span
                    className={styles.artScene}
                    style={
                      sceneOf(item.id) ? { backgroundImage: `url(${sceneOf(item.id)})` } : undefined
                    }
                  />
                }
              />
            ))}
          </div>
        )}

        {category === 'frame' && (
          <div className={styles.grid} role="group" aria-label="Cadre">
            {catalog.frame.map((item) => (
              <Tile
                key={item.id}
                name={item.label}
                rarity={item.rarity}
                price={item.price}
                owned={item.unlocked}
                worn={item.id === look.frame}
                tried={isTried('frame', item.id)}
                onClick={() => tryPiece('frame', item.id)}
                art={
                  <PlayerAvatar
                    className={styles.artHead}
                    look={{ bg: 'aucun', frame: item.id, title: null, chibi }}
                  />
                }
              />
            ))}
          </div>
        )}

        {category === 'effect' && (
          <div className={styles.grid} role="group" aria-label="Effet">
            {catalog.effect.map((item) => (
              <Tile
                key={item.id}
                name={item.label}
                rarity={item.rarity}
                price={item.price}
                owned={item.unlocked}
                worn={item.id === look.effect}
                tried={isTried('effect', item.id)}
                onClick={() => tryPiece('effect', item.id)}
                art={
                  // L'effet sur le décor porté, autour du chibi porté : comme sur la scène
                  <EffectPreview effect={item.id} look={chibi} bg={look.bg} />
                }
              />
            ))}
          </div>
        )}

        {category === 'title' && (
          <div className={styles.titles} role="group" aria-label="Titre">
            {catalog.title
              .filter((item) => item.unlocked)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${ds.chip} ${styles.titleChip}`}
                  aria-pressed={item.id === (trial?.slot === 'title' ? trial.id : look.title)}
                  onClick={() => tryPiece('title', item.id)}
                >
                  {item.label}
                </button>
              ))}
          </div>
        )}
      </section>

      {/* Les chances et les doublons, repliés : on gagne tout en jouant, ce n'est pas une boutique */}
      <details className={styles.odds}>
        <summary className={styles.oddsToggle}>
          <Info size={16} aria-hidden="true" />
          Chances et doublons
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
    </div>
  )
}

function countOf(items: AccountProgress['catalog']['bg']): [number, number] {
  const real = items.filter((i) => i.id !== 'aucun')
  return [real.filter((i) => i.unlocked).length, real.length]
}

/** La barre des paquets : combien à ouvrir, « Ouvrir », les éclats, « Terminé » */
function Packs({
  progress,
  onOpen,
  opening,
  onDone,
}: {
  progress: AccountProgress
  onOpen: () => void
  opening: boolean
  onDone: () => void
}) {
  const { available } = progress.packs
  return (
    <section className={styles.packs} aria-labelledby="packs-title" data-testid="packs">
      <span className={styles.pack} aria-hidden="true">
        <Sparkles size={20} />
      </span>
      <h2 id="packs-title" className={styles.packsTitle}>
        {available === 0 ? 'Aucun paquet' : available === 1 ? '1 paquet' : `${available} paquets`}
      </h2>
      {available > 0 && (
        <button
          type="button"
          className={`${ds.btn} ${ds.btnPrimary}`}
          disabled={opening}
          onClick={onOpen}
        >
          {opening ? 'Ouverture…' : 'Ouvrir'}
        </button>
      )}
      <span className={styles.shards} aria-label={`${progress.shards} éclats`}>
        <Gem size={16} aria-hidden="true" />
        <span data-testid="shards">{progress.shards}</span>
      </span>
      <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={onDone}>
        <Check size={16} aria-hidden="true" />
        Terminé
      </button>
    </section>
  )
}

/** Une pièce de l'inventaire : son image, son nom, sa rareté, et où elle en est */
function Tile({
  name,
  art,
  rarity,
  price,
  owned,
  worn,
  tried,
  onClick,
}: {
  name: string
  art: ReactNode
  rarity?: Rarity | null
  price?: number | null
  owned: boolean
  worn: boolean
  tried: boolean
  onClick: () => void
}) {
  const state = tried ? 'à l’essai' : worn ? 'porté' : owned ? 'à toi' : 'pas encore tiré'
  const showPrice = !owned && price != null
  // Le nom lu commence par le texte visible, dans son ordre (« Toits, rare, 120 éclats, … »)
  const label = [
    name,
    rarity && RARITY_NAMES[rarity].toLowerCase(),
    showPrice && `${price} éclats`,
    state,
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <button
      type="button"
      className={styles.tile}
      aria-pressed={tried || (worn && !tried)}
      aria-label={label}
      data-rarity={rarity ?? undefined}
      data-owned={owned ? undefined : 'false'}
      data-tried={tried ? 'true' : undefined}
      onClick={onClick}
    >
      <span className={styles.art} aria-hidden="true">
        {art}
        {!owned && (
          <span className={styles.notYet}>
            <Lock size={12} />
            Pas encore tiré
          </span>
        )}
        {tried && (
          <span className={styles.mark}>
            <Eye size={13} />
          </span>
        )}
        {worn && !tried && (
          <span className={styles.mark} data-worn="true">
            <Check size={13} />
          </span>
        )}
      </span>
      <span className={styles.meta} aria-hidden="true">
        <span className={styles.tileName}>{name}</span>
        {rarity && (
          <span className={styles.rarity} data-rarity={rarity}>
            {RARITY_NAMES[rarity]}
          </span>
        )}
        {showPrice && (
          <span className={styles.price}>
            <Gem size={12} />
            {price} éclats
          </span>
        )}
      </span>
    </button>
  )
}
