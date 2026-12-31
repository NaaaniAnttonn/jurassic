import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { useSpace } from '../context/SpaceContext'
import Duo from './Duo'
import InviteCard from './InviteCard'
import { IconAgenda, IconHeart, IconListes, IconReglages, IconTaches } from './Icons'
import PastilleSheet from '../modules/pastilles/PastilleSheet'
import { PASTILLES, findPastille, type Pastille } from '../modules/pastilles/colors'

const tabs = [
  { to: '/agenda', label: 'Agenda', Icon: IconAgenda },
  { to: '/listes', label: 'Listes', Icon: IconListes },
  { to: '/taches', label: 'Tâches', Icon: IconTaches },
  { to: '/envies', label: 'Envies', Icon: IconHeart },
  { to: '/reglages', label: 'Réglages', Icon: IconReglages },
]

export default function Shell() {
  const { space, me, partner } = useSpace()
  const { pathname } = useLocation()
  const title = tabs.find((t) => pathname.startsWith(t.to))?.label ?? 'Jurassic'

  // Fenêtre des pastilles : ouverte par le bouton de l'en-tête, ou par une notification (?pastille=jaune)
  const [params, setParams] = useSearchParams()
  const [pastille, setPastille] = useState<{ received: Pastille | null } | null>(null)
  useEffect(() => {
    const id = params.get('pastille')
    if (!id) return
    setPastille({ received: findPastille(id) })
    const next = new URLSearchParams(params)
    next.delete('pastille')
    setParams(next, { replace: true })
  }, [params, setParams])
  const closePastille = useCallback(() => setPastille(null), [])

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <p className="topbar-space">{space?.name}</p>
          <h1 className="topbar-title">{title}</h1>
        </div>
        <div className="topbar-actions">
          <button type="button" className="pastille-trigger" aria-label="Envoyer une pastille" onClick={() => setPastille({ received: null })}>
            {PASTILLES.map((p) => <span key={p.id} style={{ background: p.color }} />)}
          </button>
          <Duo me={me} partner={partner} />
        </div>
      </header>

      {pastille && <PastilleSheet received={pastille.received} onClose={closePastille} />}

      <main className="content">
        {!partner && !pathname.startsWith('/reglages') && <InviteCard />}
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Navigation principale">
        {tabs.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `tab${isActive ? ' tab-active' : ''}`}>
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
