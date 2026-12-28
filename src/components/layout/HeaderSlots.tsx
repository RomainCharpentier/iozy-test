import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Les places que l'écran affiché remplit dans l'en-tête : la pastille du salon, ses boutons,
 *  et leur double dans le menu « … » (petits écrans) */
type SlotName = 'room' | 'tools' | 'menu'
type Nodes = Record<SlotName, HTMLElement | null>
type SetNode = (node: HTMLElement | null) => void

const SlotsContext = createContext<{ nodes: Nodes; refs: Record<SlotName, SetNode> } | null>(null)

export function HeaderSlotsProvider({ children }: { children: ReactNode }) {
  const [room, setRoom] = useState<HTMLElement | null>(null)
  const [tools, setTools] = useState<HTMLElement | null>(null)
  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const value = useMemo(
    () => ({
      nodes: { room, tools, menu },
      refs: { room: setRoom, tools: setTools, menu: setMenu },
    }),
    [room, tools, menu]
  )
  return <SlotsContext.Provider value={value}>{children}</SlotsContext.Provider>
}

/** Les `ref` des places, pour l'en-tête */
export function useHeaderSlotRefs() {
  return useContext(SlotsContext)?.refs
}

/** Rend son contenu dans l'en-tête ; sur place quand il n'y en a pas (tests) */
export function HeaderSlot({ name, children }: { name: SlotName; children: ReactNode }) {
  const slots = useContext(SlotsContext)
  if (!slots) return <>{children}</>
  const node = slots.nodes[name]
  return node ? createPortal(children, node) : null
}
