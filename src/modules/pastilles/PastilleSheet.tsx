import { useEffect, useRef, useState } from 'react'
import { useSpace } from '../../context/SpaceContext'
import { sendPush } from '../../lib/push'
import { errorMessage } from '../../lib/supabase'
import { PASTILLES, QUICK_REPLY, type Pastille } from './colors'
import './pastilles.css'

type Props = {
  /** Pastille reçue (ouverture depuis la notification), sinon simple envoi */
  received: Pastille | null
  onClose: () => void
}

export default function PastilleSheet({ received, onClose }: Props) {
  const { me, partner } = useSpace()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>()

  // Fermeture avec Échap + blocage du défilement derrière
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      clearTimeout(closeTimer.current)
    }
  }, [onClose])

  const myName = me?.display_name ?? 'Ton amour'
  const partnerName = partner?.display_name ?? 'l’autre'

  const send = async (payload: { title: string; body: string; url: string }, done: string) => {
    if (busy || !partner) return
    setBusy(true)
    setStatus(null)
    try {
      const res = await sendPush({ target: 'partner', ...payload })
      if (res.sent > 0) {
        setStatus({ ok: true, text: done })
        closeTimer.current = setTimeout(onClose, 1400)
      } else {
        setStatus({ ok: false, text: `${partnerName} n’a pas activé les notifications : la pastille n’est pas arrivée.` })
      }
    } catch (e) {
      setStatus({ ok: false, text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const sendPastille = (p: Pastille) =>
    send({ title: `${p.emoji} ${myName}`, body: p.meaning, url: `/agenda?pastille=${p.id}` }, `${p.emoji} Pastille envoyée à ${partnerName}`)

  const reply = received ? QUICK_REPLY[received.id] : null
  const green = PASTILLES[0]

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="pastille-title" onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Fermer</button>
          <h2 id="pastille-title">Pastilles</h2>
          <span />
        </header>

        <div className="sheet-body pastille-body">
          {received && (
            <section className="pastille-received card">
              <span className="pastille-dot pastille-dot-lg" style={{ background: received.color }} aria-hidden />
              <div>
                <p className="pastille-received-who">{partnerName} t’a envoyé du {received.label.toLowerCase()}</p>
                <p className="small">{received.meaning}</p>
              </div>
              {reply && (
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  disabled={busy || !partner}
                  onClick={() =>
                    reply === 'pastille'
                      ? sendPastille(green)
                      : send({ title: reply.title(myName), body: reply.body, url: '/agenda' }, 'Réponse envoyée')
                  }
                >
                  {reply === 'pastille' ? `Renvoyer un ${green.emoji}` : reply.button}
                </button>
              )}
            </section>
          )}

          <p className="pastille-intro">
            {partner ? <>Envoie une pastille à <strong>{partnerName}</strong> : elle arrive en notification.</> : 'Invite d’abord l’autre dans ton espace pour envoyer des pastilles.'}
          </p>

          <div className="pastille-grid">
            {PASTILLES.map((p) => (
              <button key={p.id} type="button" className="pastille-btn" disabled={busy || !partner} onClick={() => sendPastille(p)}>
                <span className="pastille-dot" style={{ background: p.color }} aria-hidden />
                <span className="pastille-label">{p.label}</span>
                <span className="pastille-meaning">{p.meaning}</span>
              </button>
            ))}
          </div>

          <p className={`pastille-status${status ? (status.ok ? ' ok' : ' ko') : ''}`} role="status" aria-live="polite">
            {busy ? 'Envoi…' : status?.text ?? ''}
          </p>
        </div>
      </div>
    </div>
  )
}
