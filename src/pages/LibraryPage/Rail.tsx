import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import { useState, type DragEvent } from 'react'
import { CircleDashed, Flag, Inbox, Library, ListVideo, Plus, type LucideIcon } from 'lucide-react'
import type { ListId, View } from '@/lib/bank/rows'
import { themeLookOf } from '@/lib/game/themeLook'
import { themeNameOf } from '@/lib/game/subThemes'
import type { Universe } from '@/lib/game/universes'
import type { Category, CategoryInfo } from '@/types'

export const LISTS: { id: ListId; name: string; Icon: LucideIcon; urgent: boolean }[] = [
  { id: 'review', name: 'À vérifier', Icon: Flag, urgent: true },
  { id: 'gaps', name: 'À compléter', Icon: CircleDashed, urgent: false },
  { id: 'proposals', name: 'Propositions', Icon: Inbox, urgent: true },
  { id: 'imports', name: 'Importer', Icon: ListVideo, urgent: false },
]

const count = (n: number) => n.toLocaleString('fr-FR')

interface RailProps {
  /** En rangée qui glisse, au téléphone */
  phone: boolean
  view: View
  universes: Universe[]
  infos: CategoryInfo[]
  /** Sons par portée : '' pour tout, `univers:<id>`, ou un thème */
  counts: Map<string, number>
  lists: Record<ListId, number>
  onScope: (scope: string) => void
  onList: (list: ListId) => void
  onAddTheme?: () => void
  /** Des lignes sont en train d'être glissées */
  dragging: boolean
  onDrop: (theme: Category) => void
}

/** Les thèmes, et au-dessus ce qu'un éditeur a à traiter */
export default function Rail({
  phone,
  view,
  universes,
  infos,
  counts,
  lists,
  onScope,
  onList,
  onAddTheme,
  dragging,
  onDrop,
}: RailProps) {
  const [over, setOver] = useState<string | null>(null)
  const todo = LISTS.filter(({ id }) => lists[id] > 0 || view.list === id)

  const line = (
    scope: string,
    name: string,
    Icon: LucideIcon,
    tone?: string,
    level: 'top' | 'sub' = 'top'
  ) => {
    const isTheme = scope !== '' && !scope.startsWith('univers:')
    const drop = isTheme &&
      dragging && {
        onDragOver: (event: DragEvent) => {
          event.preventDefault()
          setOver(scope)
        },
        onDragLeave: () => setOver(null),
        onDrop: (event: DragEvent) => {
          event.preventDefault()
          setOver(null)
          onDrop(scope)
        },
      }
    return (
      <button
        key={scope}
        type="button"
        data-level={level}
        data-drop={isTheme || undefined}
        data-over={over === scope || undefined}
        aria-pressed={!view.list && view.scope === scope}
        onClick={() => onScope(scope)}
        {...drop}
      >
        <Icon size={18} color={tone} aria-hidden="true" />
        <span>{name}</span>
        <small>{count(counts.get(scope) ?? 0)}</small>
      </button>
    )
  }

  return (
    <nav
      className={phone ? styles.strip : styles.rail}
      aria-label="Thèmes"
      data-dragging={dragging || undefined}
    >
      {todo.length > 0 && (
        <div className={styles.todo}>
          {todo.map(({ id, name, Icon, urgent }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view.list === id}
              onClick={() => onList(id)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{name}</span>
              <small data-urgent={(urgent && lists[id] > 0) || undefined}>{count(lists[id])}</small>
            </button>
          ))}
        </div>
      )}
      {line('', 'Tout', Library)}
      {universes.map(({ id, name, Icon, tone, categories }) => {
        const themes = categories.map((theme) => {
          const look = themeLookOf(theme)
          const alone = categories.length === 1
          return line(
            theme,
            themeNameOf(theme, infos),
            look.Icon,
            look.tone,
            alone || phone ? 'top' : 'sub'
          )
        })
        return categories.length === 1 || phone
          ? themes
          : [line(`univers:${id}`, name, Icon, tone), ...themes]
      })}
      {onAddTheme && (
        <button
          type="button"
          className={styles.addTheme}
          onClick={onAddTheme}
          aria-label="Ajouter un thème"
        >
          <Plus size={18} aria-hidden="true" />
          {!phone && <span>Ajouter un thème</span>}
        </button>
      )}
    </nav>
  )
}
