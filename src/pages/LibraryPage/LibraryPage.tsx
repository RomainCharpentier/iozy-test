import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import browse from '@/styles/shared/Browse.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { memo, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CloudOff, Inbox, Library, ListMusic, Play, Plus, Search, SearchX, X } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import WorkSheet from '@/pages/LibraryPage/WorkSheet'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useProposalCount } from '@/lib/bank/proposalCount'
import { universesOf } from '@/lib/game/universes'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { loadCategories } from '@/services/categoryService'
import {
  countSounds,
  describeWork,
  libraryApi,
  searchWorks,
  type Work,
} from '@/services/libraryService'
import { DEFAULT_CATEGORIES, type CategoryInfo } from '@/types'
import { getYouTubeThumbnailUrl } from '@/utils/youtube'

/** `/bibliotheque` : tous les sons du jeu, une carte par œuvre ; on cherche, on écoute. */
export default function LibraryPage() {
  // undefined : en route ; null : le serveur ne répond pas
  const [works, setWorks] = useState<Work[] | null | undefined>(undefined)
  const [infos, setInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  const [query, setQuery] = useState('')
  const [universe, setUniverse] = useState<string | null>(null)
  const [open, setOpen] = useState<Work | null>(null)
  const canEdit = useCanEdit() === true
  const waiting = useProposalCount()

  const load = () => {
    setWorks(undefined)
    libraryApi.works().then(setWorks, () => setWorks(null))
  }
  useEffect(() => {
    document.title = 'Bibliothèque · IozyTest'
    load()
    void loadCategories().then((list) => list.length > 0 && setInfos(list))
  }, [])

  const universes = useMemo(
    () => universesOf([...new Set((works ?? []).flatMap((work) => work.categories))], infos),
    [works, infos]
  )
  // La liste se redessine après la frappe, jamais avant elle
  const wanted = useDeferredValue(query)
  const shown = useMemo(
    () => searchWorks(works ?? [], wanted, universes.find((u) => u.id === universe)?.categories),
    [works, wanted, universe, universes]
  )
  const count = countSounds(shown)
  const choices = [{ id: null, name: 'Tout' }, ...universes]

  return (
    <div className={browse.screen}>
      <header className={browse.head}>
        <h1 className={browse.title}>
          Bibliothèque
          {works && (
            <small role="status">
              {count.toLocaleString('fr-FR')} son{count > 1 && 's'}
            </small>
          )}
        </h1>
        {canEdit ? (
          <nav className={styles.manage} aria-label="Banque de sons">
            <Link to="/editeur" className={`${ds.btn} ${ds.btnSecondary}`}>
              <ListMusic size={18} aria-hidden="true" />
              Gérer
            </Link>
            <Link to="/editeur/propositions" className={`${ds.btn} ${ds.btnSecondary}`}>
              <Inbox size={18} aria-hidden="true" />
              Propositions
              {waiting > 0 && <span className={styles.badge}>{waiting}</span>}
            </Link>
            <Link
              to="/editeur/importer"
              state={{ from: '/bibliotheque' }}
              className={`${ds.btn} ${ds.btnPrimary}`}
            >
              <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
              Importer
            </Link>
          </nav>
        ) : (
          <Link to="/bibliotheque/proposer" className={`${ds.btn} ${ds.btnPrimary} ${ds.btnLarge}`}>
            <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
            Proposer un son
          </Link>
        )}
      </header>

      <div className={styles.tools}>
        <div className={styles.search}>
          <Search size={18} aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Titre, artiste"
            aria-label="Chercher un titre ou un artiste"
            autoComplete="off"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Effacer la recherche">
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
        {universes.length > 1 && (
          <div
            className={page.seg}
            role="radiogroup"
            aria-label="Univers"
            onKeyDown={radioGroupKeys}
          >
            {choices.map(({ id, name }) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={universe === id}
                tabIndex={universe === id ? 0 : -1}
                onClick={() => setUniverse(id)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      {works === undefined ? (
        <div role="status">
          <span className="iozy-sr-only">Chargement de la bibliothèque…</span>
          <div className={styles.works} aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className={`iozy-skeleton ${styles.skeleton}`} />
            ))}
          </div>
        </div>
      ) : works === null ? (
        <EmptyState
          icon={CloudOff}
          title="La bibliothèque ne répond pas"
          action={
            <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={load}>
              Réessayer
            </button>
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={works.length > 0 ? SearchX : Library}
          title={works.length > 0 ? 'Aucun son trouvé' : 'Pas encore de son'}
        />
      ) : (
        <Works works={shown} infos={infos} onOpen={setOpen} />
      )}
      {open && (
        <WorkSheet work={open} infos={infos} canEdit={canEdit} onClose={() => setOpen(null)} />
      )}
    </div>
  )
}

/** Les cartes ; ouvrir une œuvre ou taper une lettre ne les redessine pas */
const Works = memo(function Works({
  works,
  infos,
  onOpen,
}: {
  works: Work[]
  infos: CategoryInfo[]
  onOpen: (work: Work) => void
}) {
  return (
    <ul className={styles.works} data-testid="library">
      {works.map((work) => (
        <li key={work.id}>
          <button type="button" className={styles.work} onClick={() => onOpen(work)}>
            <span className={styles.thumb}>
              <img src={getYouTubeThumbnailUrl(work.sounds[0].video)} alt="" loading="lazy" />
              <i>
                <Play size={17} fill="currentColor" aria-hidden="true" />
              </i>
            </span>
            <b>{work.title}</b>
            <small>{describeWork(work, infos)}</small>
          </button>
        </li>
      ))}
    </ul>
  )
})
