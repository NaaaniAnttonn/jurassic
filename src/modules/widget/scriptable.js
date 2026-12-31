// Widget Jurassic pour iPhone, à coller dans l'appli Scriptable sous le nom « Jurassic ».
// Rien à remplir ici : le bouton « Connecter le widget » de Jurassic envoie la connexion,
// gardée dans le trousseau de l'iPhone.
const KEY = 'jurassic.widget'
const SITE = 'https://jurassic-six.vercel.app'
const DAYS = 21
const fm = FileManager.local()
const cachePath = fm.joinPath(fm.documentsDirectory(), 'jurassic-widget.json')

const C = {
  bg: Color.dynamic(new Color('#EEF2EA'), new Color('#0D110F')),
  text: Color.dynamic(new Color('#1E241F'), new Color('#EEF3EE')),
  muted: Color.dynamic(new Color('#56635A'), new Color('#A3AEA6')),
  accent: Color.dynamic(new Color('#4F7F33'), new Color('#A9D48A')),
  meta: Color.dynamic(new Color('#4A554D'), new Color('#C9D1CB')),
}

// ---------- Connexion ----------

function decode(d) {
  const b64 = d.replace(/-/g, '+').replace(/_/g, '/')
  return JSON.parse(Data.fromBase64String(b64 + '='.repeat((4 - (b64.length % 4)) % 4)).toRawString())
}

async function connect(d) {
  const alert = new Alert()
  try {
    const config = decode(d)
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url) || !/^[0-9a-f]{64}$/.test(config.token)) throw new Error()
    Keychain.set(KEY, JSON.stringify(config))
    if (fm.fileExists(cachePath)) fm.remove(cachePath)
    alert.title = 'Widget connecté'
    alert.message = 'Ajoute un widget Scriptable à ton écran d’accueil, puis choisis le script Jurassic.'
  } catch {
    alert.title = 'Connexion impossible'
    alert.message = 'Réessaie depuis Jurassic.'
  }
  alert.addAction('OK')
  await alert.presentAlert()
}

// ---------- Données ----------

/** L'agenda à jour, sinon le dernier reçu */
async function load(config) {
  try {
    const req = new Request(config.url + '/rest/v1/rpc/widget_agenda')
    req.method = 'POST'
    req.timeoutInterval = 12
    req.headers = { 'Content-Type': 'application/json', apikey: config.key, Authorization: 'Bearer ' + config.key }
    req.body = JSON.stringify({ p_token: config.token, p_days: DAYS })
    const agenda = await req.loadJSON()
    if (!Array.isArray(agenda.events)) {
      return { error: req.response.statusCode === 404 ? 'Script Supabase à exécuter' : 'Lien expiré, à reconnecter' }
    }
    fm.writeString(cachePath, JSON.stringify(agenda))
    return { agenda }
  } catch {
    if (fm.fileExists(cachePath)) return { agenda: JSON.parse(fm.readString(cachePath)), error: 'Hors ligne' }
    return { error: 'Hors ligne' }
  }
}

const dayOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const fr = (d, o) => d.toLocaleDateString('fr-FR', o)
const hour = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')

/** Événements à venir, rangés par jour (mêmes règles que le widget Android) */
function prepare(agenda, config, now) {
  const today = dayOf(now)
  const list = []
  for (const e of agenda.events) {
    if ((config.hidden || []).includes(e.source)) continue
    const start = new Date(e.start)
    const end = new Date(e.end)
    const first = dayOf(start)
    const last = end > start ? dayOf(new Date(e.end - 1)) : first
    if (last < today || (!e.allDay && end <= now)) continue
    const day = first < today ? today : first
    const until = fr(last, { weekday: 'short', day: 'numeric', month: 'short' })
    let when
    if (+last === +first) when = e.allDay ? 'Toute la journée' : `${hour(start)} – ${hour(end)}`
    else if (+last === +day) when = e.allDay ? 'Dernier jour' : `Jusqu’à ${hour(end)}`
    else when = (e.allDay || first < today ? 'Jusqu’au ' : `Dès ${hour(start)}, jusqu’au `) + until
    const calendar = e.calendar && ((config.names || {})[e.source] || e.calendar).trim()
    const people = [e.who !== 'partner' && agenda.me, e.who !== 'me' && agenda.partner].filter(Boolean)
    const own = e.who === 'both' ? config.together : (people[0] || {}).color
    list.push({
      title: e.title,
      meta: [when, calendar].filter(Boolean).join(' · '),
      day,
      whole: e.allDay || first < day,
      start: e.start,
      color: (config.colors || {})[e.source] || own || '#3F8F5A',
      people,
    })
  }
  return list.sort((a, b) => a.day - b.day || Number(b.whole) - Number(a.whole) || a.start - b.start)
}

function dayLabel(day, now) {
  const today = dayOf(now)
  if (+day === +today) return 'Aujourd’hui'
  if (+day === +plus(today, 1)) return 'Demain'
  return cap(fr(day, { weekday: 'long', day: 'numeric', month: 'long' }))
}

// ---------- Dessin ----------

/** Mélange de deux couleurs, comme les cartes teintées de l'appli */
function mix(a, b, part) {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  const [x, y] = [rgb(a), rgb(b)]
  return new Color('#' + x.map((v, i) => Math.round(v * part + y[i] * (1 - part)).toString(16).padStart(2, '0')).join(''))
}

function draw(result, config, family) {
  const now = new Date()
  const w = new ListWidget()
  w.backgroundColor = C.bg
  w.url = SITE + '/agenda'
  const small = family === 'small'
  w.setPadding(12, small ? 12 : 14, 12, small ? 12 : 14)
  // Le widget iPhone ne défile pas : on montre ce qui tient, en lignes de même hauteur
  let room = family === 'large' || family === 'extraLarge' ? 7.5 : 2.5

  const head = w.addStack()
  head.centerAlignContent()
  const title = head.addText(cap(fr(now, small ? { weekday: 'short', day: 'numeric' } : { weekday: 'long', day: 'numeric', month: 'long' })))
  title.font = Font.boldSystemFont(small ? 17 : 18)
  title.textColor = C.text
  title.lineLimit = 1
  head.addSpacer()
  if (result.error) {
    const err = head.addText(small ? '!' : result.error)
    err.font = Font.systemFont(12)
    err.textColor = C.muted
    err.lineLimit = 1
  }
  w.addSpacer(5)

  const events = result.agenda ? prepare(result.agenda, config, now) : []
  if (!events.length) {
    const empty = w.addText(!result.agenda ? result.error : 'Rien de prévu.')
    empty.font = Font.systemFont(14)
    empty.textColor = C.muted
    w.addSpacer()
    return w
  }

  let current = null
  for (const e of events) {
    const newDay = !current || +e.day !== +current
    // Un titre de jour prend une demi-ligne ; « Aujourd'hui » est déjà dit par la date du haut
    const label = newDay && +e.day !== +dayOf(now)
    const cost = 1 + (label ? 0.5 : 0)
    if (room < cost) break
    room -= cost
    if (newDay && current) w.addSpacer(2)
    current = e.day
    if (label) {
      const day = w.addText(small ? cap(fr(e.day, { weekday: 'short', day: 'numeric' })) : dayLabel(e.day, now))
      day.font = Font.boldSystemFont(12)
      day.textColor = C.muted
      day.lineLimit = 1
      w.addSpacer(3)
    }

    const row = w.addStack()
    row.centerAlignContent()
    row.backgroundColor = Color.dynamic(mix(e.color, '#FFFFFF', 0.17), mix(e.color, '#181E1B', 0.34))
    row.cornerRadius = 10
    row.setPadding(3, 10, 3, 8)
    const main = row.addStack()
    main.layoutVertically()
    const name = main.addText(e.title)
    name.font = Font.boldSystemFont(13)
    name.textColor = Color.dynamic(mix(e.color, '#000000', 0.8), mix(e.color, '#FFFFFF', 0.32))
    name.lineLimit = 1
    const meta = main.addText(e.meta)
    meta.font = Font.systemFont(11)
    meta.textColor = C.meta
    meta.lineLimit = 1
    row.addSpacer()
    if (!small) {
      for (const p of e.people) {
        const dot = row.addStack()
        dot.size = new Size(20, 20)
        dot.cornerRadius = 10
        dot.backgroundColor = new Color(p.color)
        dot.centerAlignContent()
        const initial = dot.addText((p.name.trim()[0] || '?').toUpperCase())
        initial.font = Font.boldSystemFont(11)
        initial.textColor = Color.white()
        row.addSpacer(2)
      }
    }
    w.addSpacer(3)
  }
  w.addSpacer()
  // iOS décide du moment exact ; on lui demande un quart d'heure
  w.refreshAfterDate = new Date(Date.now() + 15 * 60000)
  return w
}

// ---------- Départ ----------

const d = args.queryParameters.d
if (d) {
  await connect(d)
} else if (!Keychain.contains(KEY)) {
  const w = new ListWidget()
  w.backgroundColor = C.bg
  const t = w.addText('Ouvre Jurassic, puis Réglages → Widget → Connecter le widget.')
  t.font = Font.systemFont(13)
  t.textColor = C.muted
  if (config.runsInWidget) Script.setWidget(w)
  else await w.presentMedium()
} else {
  const saved = JSON.parse(Keychain.get(KEY))
  const w = draw(await load(saved), saved, config.widgetFamily || 'large')
  if (config.runsInWidget) Script.setWidget(w)
  else await w.presentLarge()
}
Script.complete()
