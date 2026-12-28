import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import ConfirmDialog from '@/components/common/ConfirmDialog'

function Page() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Quitter</button>
      <ConfirmDialog
        isOpen={open}
        title="Quitter ?"
        message="…"
        onConfirm={() => {}}
        onCancel={() => setOpen(false)}
      />
    </>
  )
}

it('fermer une fenêtre rend le focus au bouton qui l’a ouverte', async () => {
  render(<Page />)
  const button = screen.getByRole('button', { name: 'Quitter' })
  button.focus()
  fireEvent.click(button)
  fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(button))
})
