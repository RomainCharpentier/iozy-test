import styles from '@/pages/PacksPage/PackLibrary.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Library, ListPlus, Play, Plus } from 'lucide-react'
import SectionHeader from '@/components/common/SectionHeader'
import EmptyState from '@/components/common/EmptyState'
import PackCover from '@/components/common/PackCover'
import { useCanEdit } from '@/hooks/useCanEdit'
import { describePackSize, loadPacks, type PackSummary } from '@/services/packService'
import { loadCategories } from '@/services/categoryService'
import { usePlayPack } from '@/pages/PacksPage/usePlayPack'
import type { CategoryInfo } from '@/types'

/** La bibliothèque (N-01) : chaque pack dit sa taille, sa durée et ses thèmes ; on le joue d'un geste. */
export default function PackLibrary() {
  const canEdit = useCanEdit()
  const [packs, setPacks] = useState<PackSummary[] | null>(null)
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const { play, sheet } = usePlayPack()

  useEffect(() => {
    let cancelled = false
    loadPacks().then((list) => !cancelled && setPacks(list))
    loadCategories()
      .then((list) => !cancelled && setCategories(list))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const themeName = (id: string) => categories.find((c) => c.id === id)?.name ?? id
  const playable = (packs ?? []).filter((p) => p.count > 0)

  const subtitle =
    packs === null
      ? 'Chargement des packs…'
      : packs.length === 0
        ? canEdit
          ? 'Un pack, c’est une sélection d’extraits qui se joue d’un geste.'
          : 'Aucun pack pour l’instant.'
        : `${packs.length} pack${packs.length > 1 ? 's' : ''}${
            playable.length < packs.length
              ? ` · ${playable.length} jouable${playable.length > 1 ? 's' : ''}`
              : ''
          }`

  const actions = canEdit ? (
    <div className={styles.actions}>
      <Link to="/packs/importer" className={`${ds.btn} ${ds.btnSecondary}`}>
        <ListPlus size={16} aria-hidden="true" />
        Depuis une playlist
      </Link>
      <Link to="/packs/nouveau" className={`${ds.btn} ${ds.btnPrimary}`}>
        <Plus size={16} aria-hidden="true" />
        Créer un pack
      </Link>
    </div>
  ) : undefined

  return (
    <>
      <SectionHeader
        level={1}
        title={canEdit ? 'Tes packs' : 'Les packs'}
        subtitle={subtitle}
        action={actions}
      />

      {packs === null ? (
        <div className={styles.grid} role="status">
          <span className="iozy-sr-only">Chargement des packs…</span>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} aria-hidden="true" className={`iozy-skeleton ${styles.skeleton}`} />
          ))}
        </div>
      ) : packs.length === 0 ? (
        <EmptyState
          icon={Library}
          title="Aucun pack"
          detail={
            canEdit
              ? 'Crée-en un à partir d’une playlist YouTube, ou choisis des extraits dans ta banque.'
              : 'Celui qui prépare les soirées en ajoutera ; en attendant, « Partie rapide » joue toute la banque.'
          }
          action={
            canEdit ? (
              <Link to="/packs/importer" className={`${ds.btn} ${ds.btnPrimary}`}>
                Depuis une playlist
              </Link>
            ) : (
              <Link to="/" className={`${ds.btn} ${ds.btnSecondary}`}>
                Partie rapide
              </Link>
            )
          }
        />
      ) : (
        <ul className={styles.grid}>
          {packs.map((pack) => (
            <li key={pack.id} className={styles.card}>
              <Link to={`/packs/${encodeURIComponent(pack.id)}`} className={styles.cardLink}>
                <PackCover cover={pack.cover} name={pack.name} />
                <span className={styles.cardText}>
                  <span className={styles.cardName}>{pack.name}</span>
                  <span className={styles.cardMeta}>
                    {pack.count > 0 ? describePackSize(pack.count) : 'Aucun extrait jouable'}
                  </span>
                  {pack.categories.length > 0 && (
                    <span className={styles.cardThemes}>
                      {pack.categories.slice(0, 3).map(themeName).join(' · ')}
                      {pack.categories.length > 3 ? ` · +${pack.categories.length - 3}` : ''}
                    </span>
                  )}
                </span>
              </Link>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnSecondary} ${styles.play}`}
                onClick={() => play(pack)}
                disabled={pack.count === 0}
                aria-label={`Jouer le pack ${pack.name}`}
              >
                <Play size={16} aria-hidden="true" />
                Jouer
              </button>
            </li>
          ))}
        </ul>
      )}
      {sheet}
    </>
  )
}
