import { useEffect } from 'react'
import type { SourceGroup } from './filter'

type Props = {
  groups: SourceGroup[]
  hidden: Set<string>
  onChange: (keys: string[], visible: boolean) => void
  onClose: () => void
}

/** Cases à cocher : quels agendas afficher (réglage propre à cet appareil) */
export default function FilterSheet({ groups, hidden, onChange, onClose }: Props) {
  // Fermeture avec Échap + blocage du défilement derrière
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="filter-title" onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Fermer</button>
          <h2 id="filter-title">Agendas affichés</h2>
          <span />
        </header>

        <div className="sheet-body">
          {groups.map((g) => {
            const keys = g.sources.map((s) => s.key)
            const allVisible = keys.every((k) => !hidden.has(k))
            return (
              <section key={g.title} className="ag-filter-group" aria-label={g.title}>
                <div className="ag-filter-head">
                  <h3>{g.title}</h3>
                  {keys.length > 1 && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(keys, !allVisible)}>
                      {allVisible ? 'Tout décocher' : 'Tout cocher'}
                    </button>
                  )}
                </div>
                {g.sources.map((s) => (
                  <label key={s.key} className="ag-filter-row">
                    <input
                      type="checkbox"
                      checked={!hidden.has(s.key)}
                      onChange={(e) => onChange([s.key], e.target.checked)}
                      style={{ accentColor: s.color }}
                    />
                    <span>{s.label}</span>
                  </label>
                ))}
              </section>
            )
          })}
          <p className="small muted">Ce choix ne change que ton affichage, sur cet appareil.</p>
        </div>
      </div>
    </div>
  )
}
