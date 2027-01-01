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
  // `at` : la place du texte en cours parmi les noms ; un nom repris garde la sienne
  const fresh = () => ({ value, names: artistNames(value), text: '', at: Infinity })
  const [state, setState] = useState(fresh)
  // Changé d'ailleurs (autre extrait, remplissage par l'IA) : on repart de la valeur reçue
  const { names, text, at } = state.value === value ? state : fresh()

  /** Les noms, avec ceux-ci à la place du texte en cours */
  const withText = (added: string[]) => [
    ...new Set([...names.slice(0, at), ...added, ...names.slice(at)]),
  ]
  const set = (names: string[], text = '', at = Infinity) => {
    const next = [...names.slice(0, at), text.trim(), ...names.slice(at)]
      .filter(Boolean)
      .join(' × ')
    setState({ value: next, names, text, at })
    if (next !== value) onChange(next)
  }
  /** « mister v » prend l'écriture de la banque, « Mister V » */
  const written = (typed: string) =>
    artistNames(typed).map(
      (name) => known.find((k) => normalizeAnswer(k.value) === normalizeAnswer(name))?.value ?? name
    )
  const add = (typed: string) => set(withText(written(typed)))
  const edit = (name: string) => {
    const all = withText(written(text))
    set(
      all.filter((n) => n !== name),
      name,
      all.indexOf(name)
    )
  }

  return (
    // Champ quitté vide : le prochain nom ira à la fin
    <div className={editor.aliases} onBlur={() => !text && at !== Infinity && set(names)}>
      {names.map((name) => (
        <span
          key={name}
          className={editor.alias}
          // Le champ garde le focus : le quitter y range son nom et décale les étiquettes avant le clic
          onMouseDown={(e) => e.preventDefault()}
        >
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
                text,
                names.indexOf(name) < at ? at - 1 : at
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
        onChange={(typed) => (typed.includes(',') ? add(typed) : set(names, typed, at))}
        onCommit={add}
        onBack={() => names.length > 0 && edit(names[names.length - 1])}
      />
    </div>
  )
}
