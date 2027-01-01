import { useState } from 'react'
import { X } from 'lucide-react'
import styles from '@/components/editor/Editor.module.scss'
import { ALIASES_MAX, ALIAS_MAX_LENGTH, parseAliases } from '@/lib/questionAliases'

interface AliasInputProps {
  id: string
  aliases: string[]
  answer: string
  onChange: (aliases: string[]) => void
}

/** Les autres réponses acceptées, en étiquettes : Entrée, une virgule ou quitter le champ ajoute. */
export default function AliasInput({ id, aliases, answer, onChange }: AliasInputProps) {
  const [text, setText] = useState('')

  const add = (added: string) => {
    setText('')
    if (added.trim()) onChange(parseAliases([...aliases, added].join('\n'), answer))
  }

  return (
    <div className={styles.aliases}>
      {aliases.map((alias) => (
        <span key={alias} className={styles.alias}>
          {alias}
          <button
            type="button"
            aria-label={`Retirer « ${alias} »`}
            onClick={() => onChange(aliases.filter((a) => a !== alias))}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </span>
      ))}
      {aliases.length < ALIASES_MAX && (
        <input
          id={id}
          type="text"
          value={text}
          maxLength={ALIAS_MAX_LENGTH}
          placeholder="Ajouter"
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
          onBlur={() => add(text)}
          onKeyDown={(e) => {
            // Champ vide : Entrée valide la fiche
            if (e.key === ',' || (e.key === 'Enter' && text.trim())) {
              e.preventDefault()
              add(text)
            } else if (e.key === 'Backspace' && !text && aliases.length > 0) {
              onChange(aliases.slice(0, -1))
            }
          }}
        />
      )}
    </div>
  )
}
