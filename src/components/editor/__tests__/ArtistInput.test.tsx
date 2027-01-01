import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import ArtistInput from '@/components/editor/ArtistInput'

const KNOWN = ['Cyprien', 'Mister V'].map((value) => ({ value, count: 2 }))
let saved = ''

function Form({ start }: { start: string }) {
  const [value, setValue] = useState(start)
  saved = value
  return <ArtistInput label="Artiste" id="a" value={value} known={KNOWN} onChange={setValue} />
}
const input = () => screen.getByRole('combobox') as HTMLInputElement
const type = (value: string) => fireEvent.change(input(), { target: { value } })
const names = () =>
  screen.queryAllByRole('button', { name: /^Modifier/ }).map((button) => button.textContent)

beforeEach(() => {
  saved = ''
})

it('un nom à la fois : Entrée ou une virgule ajoute, à l’écriture de la banque', () => {
  render(<Form start="" />)
  type('cyprien')
  fireEvent.keyDown(input(), { key: 'Enter' })
  expect(names()).toEqual(['Cyprien'])
  type('mister v,')
  expect(names()).toEqual(['Cyprien', 'Mister V'])
  expect(input().value).toBe('')
  expect(saved).toBe('Cyprien × Mister V')
})

it('Entrée prend la suggestion qui commence pareil ; une virgule garde ce qui est tapé', () => {
  render(<Form start="" />)
  type('cyp')
  fireEvent.keyDown(input(), { key: 'Enter' })
  type('mist,')
  expect(names()).toEqual(['Cyprien', 'mist'])
})

it('le nom encore dans le champ compte déjà, et quitter le champ le range', () => {
  render(<Form start="Cyprien" />)
  type('Norman')
  expect(saved).toBe('Cyprien × Norman')
  expect(names()).toEqual(['Cyprien'])
  fireEvent.blur(input())
  expect(names()).toEqual(['Cyprien', 'Norman'])
})

it('une ancienne écriture ou un collage se découpe ; un groupe reste entier', () => {
  render(<Form start="Mister V, Jérémie Dethelot" />)
  expect(names()).toEqual(['Mister V', 'Jérémie Dethelot'])
  type('Bigflo & Oli feat. Julien Doré, Angèle')
  expect(names().slice(2)).toEqual(['Bigflo & Oli', 'Julien Doré', 'Angèle'])
})

it('un clic ou Retour arrière reprend un nom à corriger, la croix le retire', () => {
  render(<Form start="Ciprien × Mister V" />)
  fireEvent.click(screen.getByRole('button', { name: 'Modifier « Ciprien »' }))
  expect(input().value).toBe('Ciprien')
  expect(names()).toEqual(['Mister V'])
  fireEvent.click(screen.getByRole('button', { name: 'Retirer « Mister V »' }))
  expect(saved).toBe('Ciprien')
  fireEvent.keyDown(input(), { key: 'Enter' })
  fireEvent.keyDown(input(), { key: 'Backspace' })
  expect(input().value).toBe('Ciprien')
})

it('le premier artiste corrigé reste le premier ; un nom ajouté ensuite va à la fin', () => {
  render(<Form start="Ciprien × Mister V" />)
  fireEvent.click(screen.getByRole('button', { name: 'Modifier « Ciprien »' }))
  expect(saved).toBe('Ciprien × Mister V')
  type('')
  type('cyprien')
  fireEvent.keyDown(input(), { key: 'Enter' })
  expect(saved).toBe('Cyprien × Mister V')
  type('Norman,')
  expect(names()).toEqual(['Cyprien', 'Mister V', 'Norman'])
})

it('reprendre un autre nom range d’abord celui du champ à sa place', () => {
  render(<Form start="A × B × C" />)
  fireEvent.click(screen.getByRole('button', { name: 'Modifier « A »' }))
  fireEvent.click(screen.getByRole('button', { name: 'Modifier « C »' }))
  expect(saved).toBe('A × B × C')
  fireEvent.click(screen.getByRole('button', { name: 'Retirer « A »' }))
  expect(saved).toBe('B × C')
})

it('appuyer sur une étiquette garde le focus au champ : rien ne glisse sous la souris avant le clic', () => {
  render(<Form start="A × B × C" />)
  fireEvent.click(screen.getByRole('button', { name: 'Modifier « A »' }))
  // `false` : l'action par défaut (perdre le focus) est empêchée
  expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Modifier « C »' }))).toBe(false)
  expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Retirer « C »' }))).toBe(false)
})

it('un nom effacé puis le champ quitté : le suivant s’ajoute à la fin', () => {
  render(<Form start="A × B" />)
  fireEvent.click(screen.getByRole('button', { name: 'Modifier « A »' }))
  type('')
  fireEvent.blur(input())
  type('C,')
  expect(saved).toBe('B × C')
})
