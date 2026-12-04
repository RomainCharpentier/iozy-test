import styles from '@/pages/PacksPage/PackPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { RotateCcw, Trash2, X } from 'lucide-react'
import SectionHeader from '@/components/common/SectionHeader'
import EmptyState from '@/components/common/EmptyState'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import {
  daysLeftInTrash,
  loadTrash,
  purgeFromTrash,
  restoreFromTrash,
  type TrashEntry,
} from '@/services/packService'

/** La corbeille (A-09) : un extrait supprimé y reste 30 jours, à sa place dans ses packs. */
export default function TrashPanel() {
  const [entries, setEntries] = useState<TrashEntry[] | null>(null)
  const [purging, setPurging] = useState<TrashEntry | null>(null)

  useEffect(() => {
    loadTrash()
      .then(setEntries)
      .catch(() => setEntries([]))
  }, [])

  const drop = (id: string) => setEntries((list) => (list ?? []).filter((e) => e.id !== id))

  const restore = async (entry: TrashEntry) => {
    try {
      await restoreFromTrash(entry.id)
      drop(entry.id)
      toast.success(`« ${entry.question.answer} » est revenu dans la banque et dans ses packs.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Restauration impossible')
    }
  }

  const purge = async () => {
    const entry = purging
    setPurging(null)
    if (!entry) return
    try {
      await purgeFromTrash(entry.id)
      drop(entry.id)
      toast.success(`« ${entry.question.answer} » est supprimé définitivement.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Suppression impossible')
    }
  }

  return (
    <>
      <SectionHeader
        level={1}
        title="Corbeille"
        subtitle="Un extrait supprimé y reste 30 jours ; restauré, il retrouve ses thèmes et ses packs."
      />
      {entries === null ? (
        <p role="status" className={styles.loading}>
          Chargement…
        </p>
      ) : entries.length === 0 ? (
        <EmptyState icon={Trash2} title="La corbeille est vide" />
      ) : (
        <ul className={styles.list} aria-label="Extraits à la corbeille">
          {entries.map((entry) => {
            const days = daysLeftInTrash(entry.deletedAt)
            return (
              <li key={entry.id} className={styles.row}>
                <span className={styles.rowText}>
                  <span className={styles.rowAnswer}>{entry.question.answer}</span>
                  <span className={styles.rowMeta}>
                    {days > 1 ? `encore ${days} jours` : 'dernier jour'}
                  </span>
                </span>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  onClick={() => restore(entry)}
                  aria-label={`Restaurer « ${entry.question.answer} »`}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Restaurer
                </button>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnTertiary}`}
                  onClick={() => setPurging(entry)}
                  aria-label={`Supprimer définitivement « ${entry.question.answer} »`}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <ConfirmDialog
        isOpen={purging !== null}
        title="Supprimer définitivement ?"
        message={`« ${purging?.question.answer ?? ''} » ne pourra plus être restauré.`}
        confirmText="Supprimer"
        cancelText="Annuler"
        variant="danger"
        onConfirm={purge}
        onCancel={() => setPurging(null)}
      />
    </>
  )
}
