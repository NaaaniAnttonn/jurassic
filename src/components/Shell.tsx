import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { useSpace } from '../context/SpaceContext'
import { TopbarContext } from './Topbar'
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
  const { space, partner } = useSpace()
  const { pathname } = useLocation()
  const tabTitle = tabs.find((t) => pathname.startsWith(t.to))?.label ?? 'Jurassic'

  // Chaque page peut remplacer le titre et ajouter ses boutons (voir Topbar.tsx)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [custom, setTitle] = useState<{ title: string; subtitle?: string } | null>(null)
  const topbar = useMemo(() => ({ slot, setTitle }), [slot])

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
        <div className="topbar-main">
          <h1 className="topbar-title">{custom?.title ?? tabTitle}</h1>
          <p className="topbar-space">{custom?.subtitle ?? space?.name}</p>
        </div>
        <div className="topbar-actions">
          <button type="button" className="round-btn pastille-trigger" aria-label="Envoyer une pastille" onClick={() => setPastille({ received: null })}>
            {PASTILLES.map((p) => <span key={p.id} style={{ background: p.color }} />)}
          </button>
          <div className="topbar-actions" ref={setSlot} />
        </div>
      </header>

      {pastille && <PastilleSheet received={pastille.received} onClose={closePastille} />}

      <main className="content">
        {!partner && !pathname.startsWith('/reglages') && <InviteCard />}
        <TopbarContext.Provider value={topbar}>
          <Outlet />
        </TopbarContext.Provider>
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
