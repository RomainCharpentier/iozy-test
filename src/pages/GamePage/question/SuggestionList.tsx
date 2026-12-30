import styles from '@/pages/GamePage/question/AnswerInput.module.scss'
import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { SUGGESTION_MIN_CHARS } from '@/lib/game/rules'
import { normalizeAnswer } from '@/utils/answerNormalization'
import { matchRange, rankSuggestions } from '@/pages/GamePage/question/suggestionMatch'

/** La suggestion, avec la partie qui correspond à la saisie en gras */
function Highlighted({ text, typed }: { text: string; typed: string }) {
  const range = matchRange(text, typed)
  if (!range) return <>{text}</>
  const [from, to] = range
  return (
    <>
      {text.slice(0, from)}
      <mark className={styles.suggestionMatch}>{text.slice(from, to)}</mark>
      {text.slice(to)}
    </>
  )
}

/**
 * L'autocomplétion d'un champ de réponse (titre, artiste) : ce qu'elle propose, le clavier et
 * les attributs du champ. La liste se rend par `SuggestionList`.
 */
export function useSuggestionList({
  value,
  pool,
  disabled,
  onChange,
  onSubmit,
}: {
  value: string
  pool: string[]
  /** Champ figé : ni liste, ni clavier */
  disabled: boolean
  onChange: (value: string) => void
  onSubmit: (value?: string) => void
}) {
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [open, setOpen] = useState(false)
  // Valeur pour laquelle la liste a été fermée (suggestion choisie, Entrée, Échap) :
  // elle ne se rouvre qu'à la prochaine modification du champ, qui reste toujours éditable.
  const [dismissedValue, setDismissedValue] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listboxId = useId()
  const optionId = (index: number) => `${listboxId}-option-${index}`

  // Suggestions : préfixe sur le pool, recalculées à chaque modification
  useEffect(() => {
    // Pas avant trois caractères (A-03) : deux lettres réduisaient le choix à une réponse
    if (
      disabled ||
      !value.trim() ||
      value.trim().length < SUGGESTION_MIN_CHARS ||
      pool.length === 0
    ) {
      setSuggestions([])
      setOpen(false)
      setSelectedIndex(-1)
      return
    }

    // « pokemon » propose « Pokémon », « aruto » → « Naruto » (suggestionMatch)
    const matching = rankSuggestions(pool, value)

    setSuggestions(matching)
    setOpen(matching.length > 0 && value !== dismissedValue)
    // La première est présélectionnée : Entrée sur « Supe » propose « Super Mario Bros. »
    // au lieu de gâcher un essai sur un mot coupé. Échap ferme la liste pour envoyer la saisie.
    setSelectedIndex(matching.length > 0 ? 0 : -1)
  }, [value, pool, disabled, dismissedValue])

  // Scroll automatique vers la suggestion sélectionnée
  useEffect(() => {
    if (selectedIndex >= 0 && listRef.current) {
      const selectedElement = listRef.current.children[selectedIndex] as HTMLElement
      // scrollIntoView absent de jsdom
      selectedElement?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'nearest',
      })
    }
  }, [selectedIndex])

  const close = (forValue: string) => {
    setDismissedValue(forValue)
    setOpen(false)
    setSelectedIndex(-1)
  }

  // Choix d'une suggestion (clavier ou souris) : complète le champ, SANS l'envoyer.
  // On relit, puis Entrée (ou « Proposer ») envoie : en règle « rapidité », un essai
  // ne part jamais d'un choix dans la liste fait trop vite.
  const choose = (suggestion: string) => {
    close(suggestion)
    onChange(suggestion)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return
    if (e.key === 'Enter') {
      e.preventDefault()
      const picked = open && selectedIndex >= 0 ? suggestions[selectedIndex] : undefined
      // La suggestion est déjà ce qui est tapé (« bleach » → « Bleach ») : rien à
      // compléter, Entrée envoie
      if (picked && normalizeAnswer(picked) !== normalizeAnswer(value)) {
        choose(picked)
      } else if (picked) {
        close(picked)
        onChange(picked)
        onSubmit(picked)
      } else {
        close(value)
        onSubmit()
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (open && suggestions.length > 0) {
        setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0))
      } else if (suggestions.length > 0) {
        setOpen(true)
        setSelectedIndex(0)
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (open && suggestions.length > 0) {
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1))
      } else if (suggestions.length > 0) {
        setOpen(true)
        setSelectedIndex(suggestions.length - 1)
      }
    } else if (e.key === 'Escape') {
      if (open) close(value)
    }
  }

  // Rien à proposer quand la seule suggestion est déjà écrite
  const nothingToAdd =
    suggestions.length === 1 && normalizeAnswer(suggestions[0]) === normalizeAnswer(value)
  const isOpen = open && suggestions.length > 0 && !nothingToAdd && !disabled

  // Téléphone, clavier ouvert : la liste s'ouvre dessous. La page remonte juste assez pour la
  // montrer, sans porter le champ plus haut que 45 % de la place : le cadran reste au-dessus.
  useEffect(() => {
    const list = listRef.current
    const view = window.visualViewport
    if (!isOpen || !list?.parentElement || !view) return
    const hidden = list.getBoundingClientRect().bottom + 8 - (view.offsetTop + view.height)
    const room =
      list.parentElement.getBoundingClientRect().top - view.offsetTop - view.height * 0.45
    const by = Math.min(hidden, room)
    if (by > 0) window.scrollBy({ top: by, behavior: 'smooth' })
  }, [isOpen, suggestions.length])

  return {
    value,
    isOpen,
    suggestions,
    selectedIndex,
    setSelectedIndex,
    close,
    choose,
    listRef,
    listboxId,
    optionId,
    /** À poser sur le champ */
    inputProps: {
      role: 'combobox',
      onKeyDown,
      'aria-autocomplete': 'list',
      'aria-expanded': isOpen,
      'aria-controls': listboxId,
      'aria-activedescendant': isOpen && selectedIndex >= 0 ? optionId(selectedIndex) : undefined,
      autoComplete: 'off',
    } as const,
  }
}

/** La liste, au-dessus du champ (dessous sur téléphone) ; son parent est en `position: relative` */
export default function SuggestionList({ list }: { list: ReturnType<typeof useSuggestionList> }) {
  if (!list.isOpen) return null
  return (
    <div
      className={styles.suggestions}
      role="listbox"
      id={list.listboxId}
      aria-label="Suggestions"
      ref={list.listRef}
    >
      {list.suggestions.map((suggestion, index) => (
        <div
          key={suggestion}
          id={list.optionId(index)}
          role="option"
          // Le surlignage coupe le texte en morceaux : le nom reste entier
          aria-label={suggestion}
          aria-selected={index === list.selectedIndex}
          className={`${styles.suggestion} ${index === list.selectedIndex ? styles.suggestionActive : ''}`}
          onClick={() => list.choose(suggestion)}
          // La liste s'ouvre parfois sous une souris immobile : elle n'a rien choisi
          onMouseMove={(e) => {
            if (e.movementX || e.movementY) list.setSelectedIndex(index)
          }}
          onMouseDown={(e) => {
            // Garder le focus dans le champ
            e.preventDefault()
          }}
        >
          <Highlighted text={suggestion} typed={list.value} />
        </div>
      ))}
    </div>
  )
}
