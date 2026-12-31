import editor from '@/components/editor/Editor.module.scss'
import { useState } from 'react'
import { X } from 'lucide-react'
import FieldInput, { type KnownFieldValues } from '@/components/editor/FieldInput'
import { artistNames } from '@/lib/questionFields'
import { normalizeAnswer } from '@/utils/answerNormalization'

interface ArtistInputProps {
  id?: string
  label: string
  placeholder?: string
  /** « Lady Gaga × Bruno Mars », le principal d'abord */
  value: string
  known?: KnownFieldValues[string]
  onChange: (value: string) => void
}

/**
 * Les artistes, un par étiquette : personne n'a à taper le « × ». Entrée, une virgule ou quitter
 * le champ ajoute ; un clic sur un nom le reprend dans le champ. Le texte en cours fait déjà
 * partie de la valeur : enregistrer sans valider le dernier nom ne le perd pas.
 */
export default function ArtistInput({
  id,
  label,
  placeholder,
  value,
  known = [],
  onChange,
}: ArtistInputProps) {
  const [state, setState] = useState({ value, names: artistNames(value), text: '' })
  // Changé d'ailleurs (autre extrait, remplissage par l'IA) : on repart de la valeur reçue
  const current = state.value === value ? state : { value, names: artistNames(value), text: '' }
  const { names, text } = current

  const set = (names: string[], text = '') => {
    const next = [...names, text.trim()].filter(Boolean).join(' × ')
    setState({ value: next, names, text })
    if (next !== value) onChange(next)
  }
  /** « mister v » prend l'écriture de la banque, « Mister V » */
  const add = (typed: string) => {
    const added = artistNames(typed).map(
      (name) => known.find((k) => normalizeAnswer(k.value) === normalizeAnswer(name))?.value ?? name
    )
    set([...new Set([...names, ...added])])
  }
  const edit = (name: string) =>
    set([...names.filter((n) => n !== name), ...artistNames(text)], name)

  return (
    <div className={editor.aliases}>
      {names.map((name) => (
        <span key={name} className={editor.alias}>
          <button
            type="button"
            className={editor.aliasName}
            aria-label={`Modifier « ${name} »`}
            onClick={(e) => {
              edit(name)
              e.currentTarget.closest(`.${editor.aliases}`)?.querySelector('input')?.focus()
            }}
          >
            {name}
          </button>
          <button
            type="button"
            aria-label={`Retirer « ${name} »`}
            onClick={() =>
              set(
                names.filter((n) => n !== name),
                text
              )
            }
          >
            <X size={15} aria-hidden="true" />
          </button>
        </span>
      ))}
      <FieldInput
        id={id}
        label={label}
        placeholder={names.length > 0 ? 'Ajouter' : placeholder}
        value={text}
        known={known.filter((k) => !names.includes(k.value))}
        // Une virgule tapée ou collée finit le nom (Android ne dit pas la touche)
        onChange={(typed) => (typed.includes(',') ? add(typed) : set(names, typed))}
        onCommit={add}
        onBack={() => names.length > 0 && edit(names[names.length - 1])}
      />
    </div>
  )
}
