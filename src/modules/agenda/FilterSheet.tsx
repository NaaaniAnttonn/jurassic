import { useEffect, useState } from 'react'
import { IconCheck } from '../../components/Icons'
import { PALETTE, type SourceGroup } from './filter'

type Props = {
  groups: SourceGroup[]
  hidden: Set<string>
  colors: Record<string, string>
  names: Record<string, string>
  onName: (key: string, name: string | null) => void
  onColor: (key: string, color: string | null) => void
  onChange: (keys: string[], visible: boolean) => void
  onClose: () => void
}

/** Quels agendas afficher, et de quelle couleur (réglage propre à cet appareil) */
export default function FilterSheet({ groups, hidden, colors, names, onName, onColor, onChange, onClose }: Props) {
  const [editing, setEditing] = useState<string | null>(null) // agenda dont les réglages sont ouverts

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
                  <div key={s.key}>
                    <div className="ag-filter-line">
                      <label className="ag-filter-row">
                        <input
                          type="checkbox"
                          checked={!hidden.has(s.key)}
                          onChange={(e) => onChange([s.key], e.target.checked)}
                          style={{ accentColor: colors[s.key] ?? s.color }}
                        />
                        <span>{names[s.key]?.trim() || s.label}</span>
                      </label>
                      <button
                        type="button"
                        className="ag-color-btn"
                        aria-label={`Renommer ou changer la couleur de ${names[s.key]?.trim() || s.label} (${g.title})`}
                        aria-expanded={editing === s.key}
                        onClick={() => setEditing(editing === s.key ? null : s.key)}
                      >
                        <span style={{ background: colors[s.key] ?? s.preview ?? s.color }} />
                      </button>
                    </div>
                    {editing === s.key && (
                      <>
                      <label className="field ag-rename">
                        <span>Nom affiché</span>
                        <input
                          value={names[s.key] ?? ''}
                          placeholder={s.label}
                          maxLength={40}
                          onChange={(e) => onName(s.key, e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                        />
                      </label>
                      <div className="ag-palette" role="group" aria-label={`Choisir la couleur de ${s.label}`}>
                        {PALETTE.map(([hex, name]) => (
                          <button
                            key={hex}
                            type="button"
                            style={{ background: hex }}
                            aria-label={name}
                            aria-pressed={colors[s.key] === hex}
                            onClick={() => onColor(s.key, hex)}
                          >
                            {colors[s.key] === hex && <IconCheck size={20} />}
                          </button>
                        ))}
                        <button type="button" className="btn btn-ghost btn-sm ag-palette-reset" disabled={!colors[s.key]} onClick={() => onColor(s.key, null)}>
                          Couleur par défaut
                        </button>
                      </div>
                      </>
                    )}
                  </div>
                ))}
              </section>
            )
          })}
          <p className="small muted">Touche une pastille pour renommer un agenda ou changer sa couleur. Ces choix ne changent que ton affichage, sur cet appareil.</p>
        </div>
      </div>
    </div>
  )
}
