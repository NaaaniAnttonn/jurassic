import { useEffect, useState } from 'react'
import { isIOS } from '../../lib/platform'
import { errorMessage, supabase } from '../../lib/supabase'
import { TOGETHER } from '../agenda/colors'
import { savedPrefs } from '../agenda/filter'
import iphoneScript from './scriptable.js?raw'
import './widget.css'

const APK = '/widget/jurassic-widget.apk'

/** Texte → base64 utilisable dans une adresse */
function encode(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Réglages : poser l'agenda sur l'écran d'accueil (appli compagnon sur Android, Scriptable sur iPhone) */
export default function WidgetCard({ onMessage }: { onMessage: (type: 'info' | 'error', text: string) => void }) {
  const [link, setLink] = useState('')
  const ios = isIOS()

  // Le lien est prêt avant le toucher : le téléphone n'ouvre une autre appli que juste après un geste
  useEffect(() => {
    supabase.rpc('feed_token', { p_regenerate: false }).then(({ data, error }) => {
      if (error) return onMessage('error', errorMessage(error))
      const d = encode({
        url: import.meta.env.VITE_SUPABASE_URL,
        key: import.meta.env.VITE_SUPABASE_ANON_KEY,
        token: data,
        together: TOGETHER,
        ...savedPrefs(),
      })
      setLink(
        ios
          ? `scriptable:///run/Jurassic?d=${d}`
          : `intent://connect?d=${d}#Intent;scheme=jurassic-widget;package=fr.jurassic.widget;S.browser_fallback_url=${encodeURIComponent(location.origin + APK)};end`,
      )
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ios])

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(iphoneScript)
      onMessage('info', 'Script copié. Colle-le dans Scriptable.')
    } catch {
      onMessage('error', 'Copie impossible sur cet appareil.')
    }
  }

  const connect = (
    <a className="btn btn-primary" href={link || undefined} aria-disabled={!link}>Connecter le widget</a>
  )

  return (
    <section className="card">
      <h2>Widget</h2>
      <p className="muted widget-intro">Vos prochains événements sur ton écran d’accueil, avec tes couleurs et tes agendas cochés.</p>
      {ios ? (
        <ol className="widget-steps">
          <li>
            <p>Installe l’appli gratuite Scriptable.</p>
            <a className="btn btn-secondary" href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noreferrer">Ouvrir l’App Store</a>
          </li>
          <li>
            <p>Copie le script. Dans Scriptable, touche +, colle-le, puis touche le titre en haut et nomme-le exactement <strong>Jurassic</strong>.</p>
            <button className="btn btn-secondary" onClick={copyScript}>Copier le script</button>
          </li>
          <li>
            <p>Reviens ici et connecte-le.</p>
            {connect}
          </li>
          <li>
            <p>Sur l’écran d’accueil, ajoute un widget Scriptable. Appuie longtemps dessus, « Modifier le widget », puis Script : Jurassic.</p>
          </li>
        </ol>
      ) : (
        <ol className="widget-steps">
          <li>
            <p>Installe l’appli du widget. Android demande d’autoriser cette source : c’est normal, elle ne vient pas du Play Store.</p>
            <a className="btn btn-secondary" href={APK} download>Télécharger l’appli</a>
          </li>
          <li>
            <p>Connecte-la, puis touche « Ajouter le widget ».</p>
            {connect}
          </li>
        </ol>
      )}
      <p className="small muted">Si tu changes tes couleurs, tes agendas cochés ou ton lien personnel, touche à nouveau « Connecter le widget ».</p>
    </section>
  )
}
