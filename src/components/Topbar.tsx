import { createContext, useContext, useLayoutEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconPlus } from './Icons'

type TopbarValue = {
  /** Emplacement des boutons de la page, à droite du titre */
  slot: HTMLElement | null
  setTitle: (t: { title: string; subtitle?: string } | null) => void
}
export const TopbarContext = createContext<TopbarValue>({ slot: null, setTitle: () => undefined })

/** Boutons propres à une page, affichés dans l'en-tête */
export function TopbarActions({ children }: { children: ReactNode }) {
  const { slot } = useContext(TopbarContext)
  return slot ? createPortal(children, slot) : null
}

/** Remplace le titre de l'onglet tant que la page est affichée */
export function useTopbarTitle(title: string, subtitle?: string) {
  const { setTitle } = useContext(TopbarContext)
  useLayoutEffect(() => {
    setTitle({ title, subtitle })
    return () => setTitle(null)
  }, [title, subtitle, setTitle])
}

/** Le bouton + de la page, toujours au même endroit */
export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="round-btn round-btn-add" onClick={onClick} aria-label={label}>
      <IconPlus size={24} />
    </button>
  )
}
