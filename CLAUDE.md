# Jurassic

PWA de couple (agenda, listes, tâches à deux) — Vite + React 18 + TypeScript, Supabase, Vercel.
Interface et code commentés **en français**. Le README détaille la mise en place étape par étape.

## Environnement
- Dev sous WSL. `npm run dev` répond dans WSL mais n'est pas joignable depuis le Chrome de Windows :
  on teste sur Vercel (https://jurassic-six.vercel.app), qui redéploie à chaque `git push` sur `main`.
- Vérifier avant de commit : `npm run typecheck` puis `npm run build`. Pas de tests automatisés.
- Supabase CLI (`npx supabase`) déjà connectée et liée au projet.
- `.env` (non versionné) : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`
  (mêmes variables dans Vercel).
- Secrets Supabase : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`.

## Structure
- `src/App.tsx` : session → espace couple → coque à onglets (`/agenda`, `/listes`, `/taches`, `/reglages`).
- `src/context/` : `AuthContext` (session) et `SpaceContext` (espace + profils, temps réel).
- `src/lib/` : client Supabase + `errorMessage()`, notifications push (`push.ts`), détection iOS/standalone.
- `src/modules/<fonctionnalité>/` : un dossier par fonctionnalité (CSS propre au module ; les classes
  partagées — `.btn*`, `.icon-btn`, `.card`, `.field`, `.small`, `.segmented-compact`, `.sheet*`, `.chip`,
  `.switch-row`, `.round-btn`, `.section-title`, `.tint`, `.toast-action`, `.sr-only` — vont dans `src/index.css`). `index.css` est chargé après les CSS des modules :
  pour surcharger une classe partagée, utiliser un sélecteur plus précis (ex. `.icon-btn.lp-trash`).
- En-tête commun dans `components/Shell.tsx` ; chaque page y ajoute ses boutons avec `<TopbarActions>` (dont `<AddButton>`)
  et peut changer le titre avec `useTopbarTitle()` (`components/Topbar.tsx`). Pas de bouton flottant.
- Style : tokens clair / sombre en haut de `index.css`. Carte colorée = classe `.tint` + `style={tint(couleur)}`
  (fond et texte dérivés de la couleur, contrastes vérifiés) ; trait ou point = `.tint-mark`. Pas de bordures sur les cartes.
- `src/sw.ts` : service worker maison (vite-plugin-pwa en `injectManifest`) : cache + réception des push.
- `supabase/migrations/` : SQL numéroté, exécuté **à la main** dans le SQL Editor.
- `supabase/functions/` : Edge Functions Deno (`send-push`, `send-reminders` [+ récap des listes et des tâches, anniversaire], `calendar-feed`, `sync-calendars`),
  déployées avec `npx supabase functions deploy <nom> --use-api` (`--no-verify-jwt` sauf `send-push`).

## Modèle et conventions
- Un compte = un seul espace (index unique sur `space_members.user_id`). Fonctions SQL
  `create/join/leave_space`, code d'invitation à 6 caractères.
- Toute table métier a `space_id` et une RLS basée sur `public.is_space_member(space_id)`,
  et est ajoutée à la publication `supabase_realtime`.
- Push : le client appelle `sendPush({ target: 'partner' | 'me' | 'all', ... })` → Edge Function `send-push`.

## Étapes
1. **Socle** (comptes, espace couple, push) — en ligne.
2. **Agenda** — en ligne (commit `3813b58`). Table `events` (répétition daily/weekly/monthly/yearly
   expansée côté client dans `recurrence.ts`, `for_users`, `is_private`, `reminder_minutes`).
   Rappels : pg_cron (migration 0003) appelle chaque minute `send-reminders` (déployée
   `--no-verify-jwt`, protégée par l'en-tête `x-cron-secret`), dédoublonnage via `reminder_log`,
   fuseau Europe/Paris. Modifier/supprimer un événement répété agit sur toute la série.
   Filtre « Agendas » (`agenda/filter.ts`) : sources masquées, couleur et nom affiché par agenda retenus dans `localStorage`, par appareil
   (`displayColor` posé sur l'événement à l'affichage ; liseré à la couleur de la personne).
   Trois vues : `MonthView` (mois compact + détail du jour), `FeedView` (semaine + fil), `DuoView` (une colonne chacun,
   soirées libres en commun calculées 18 h – 23 h sur tous les événements, même ceux masqués par le filtre).
3. **Synchro Google / iCloud** (lecture seule, migrations 0004 à 0006) :
   - Export : `calendar-feed?token=…` sert un .ics par personne (jeton dans `calendar_feeds`, RPC
     `feed_token(p_regenerate)`). Répétitions en RRULE avec `TZID=Europe/Paris`.
   - Import : `external_calendars` (URL secrète, RLS propriétaire seul) → `sync-calendars` (cron 15 min
     ou appel depuis l'appli) parse avec ical.js, déplie les occurrences (−31 j / +366 j) et les écrit
     dans `external_events` via la RPC `replace_external_events` (sautée si le hash n'a pas changé).
   - Visibilité par agenda (migration 0006) : `visibility` = details | busy | hidden. Titre/lieu/notes sont
     dans `external_event_details`, dont la RLS ne les renvoie à l'autre qu'en `details` ; sinon le client
     affiche « Occupé ». Ne jamais remettre ces champs dans `external_events` (lisible par l'autre).
   - Côté client, les `external_events` deviennent des `CalEvent` avec `external` (fiche en lecture seule).
   - Code iCal pur dans `*/ics.ts` (testable avec Node + esbuild), fuseau Paris dans `_shared/paris.ts`.
4. **Listes** (migration 0007) : `lists` + `list_items` (`space_id` dupliqué pour la RLS et le filtre temps réel).
   Liste « Courses » créée d'office (trigger sur `spaces`). Ordre manuel : `position` flottante, on insère
   à mi-chemin entre les voisins (`modules/listes/useDragSort.ts`, sans bibliothèque). Notification groupée :
   `notified = false` sur chaque ajout ; `send-reminders/lists.ts` envoie un récapitulatif 3 min après le
   dernier ajout d'une personne dans une liste, ou le bouton « Prévenir » le fait tout de suite.
5. **Tâches** (migration 0008) : table `tasks` (`for_users`, `due_date` jour sans heure, `recurrence`, `done`).
   Une tâche répétée n'est jamais « terminée » : la cocher avance `due_date` à la prochaine échéance
   postérieure à aujourd'hui (`modules/todo/due.ts`). Notifications « confiée » et « terminée » envoyées par le
   client ; récapitulatif de 9 h (heure de Paris) dans `send-reminders/tasks.ts`, une fois par jour et par
   personne grâce à `task_digest_log`.
6. **Envies** (migration 0009, onglet `/envies`) : table `wishes` (`category` en texte libre : Activités,
   Voyages, Restos par défaut + celles créées par l'utilisateur ; `done_on` = date de réalisation, null = à faire).
   Vue « Réalisées » : bilan par année. Notifications envoyées par le client (`envies/notify.ts`) :
   nouvelle envie, envie cochée, nouvelles photos.
   Photos (migration 0010) : bucket privé `envies`, chemins `<space_id>/<wish_id>/<id>.jpg` + `-mini.jpg`,
   accès réservé aux membres via `can_access_space_path()`. Table `wish_photos` pour lister. Réduction
   dans le navigateur (`envies/photos.ts`, 2048 px / 480 px en JPEG) ; liens signés d'une heure, en cache.
   Supprimer une envie ou une photo : effacer les fichiers du stockage **avant** les lignes. Pas de vidéos.
   Tirage au sort par catégorie (`envies/Draw.tsx`).
7. **Compteurs** (migration 0011, `modules/compteurs`) : `spaces.met_on` (date de rencontre) et table
   `countdowns` ; bande en haut de l'agenda + fiche. Calculs dans `compteurs/dates.ts` (un 29 février est
   fêté le 28). Comptes à rebours passés supprimés par le client au chargement. Notification d'anniversaire
   dans `send-reminders/anniversary.ts` (9 h, une par an via `anniversary_log`).

8. **Pastilles** (`modules/pastilles`, sans table) : code couleur vert / jaune / rouge / blanc envoyé en push
   à l'autre via `send-push`. Bouton rond à 4 points dans l'en-tête (`Shell.tsx`). La notification ouvre
   `/agenda?pastille=<id>` : `Shell` ouvre alors la fiche en mode « reçue » avec une réponse rapide
   (« Je suis là » pour le jaune, « On s'appelle ce soir » pour le rouge, un vert en retour sinon).

9. **Widgets** (migration 0012, `modules/widget`) : RPC `widget_agenda(p_token, p_days)` ouverte à `anon`, le jeton du lien
   iCal (`calendar_feeds`) faisant office d'accès ; elle déplie les répétitions et applique les mêmes visibilités que l'appli.
   La carte « Widget » des Réglages envoie connexion, couleurs, noms et agendas masqués par un lien (`intent://` / `scriptable://`).
   - Android : appli compagnon Java dans `android/` (aucune dépendance). Compilée et photographiée sur émulateur par
     `.github/workflows/android-widget.yml` à chaque changement de `android/` : APK commité dans `public/widget/`,
     captures sur la branche `apercu-widget`. Ne jamais perdre `android/app/jurassic.keystore` (mises à jour impossibles sinon).
   - iPhone : `modules/widget/scriptable.js`, copié tel quel dans l'appli Scriptable par l'utilisateur (à recopier après un changement).
   Les règles d'affichage sont écrites deux fois : garder `RowsService.java` et `scriptable.js` d'accord.

## Points d'attention
- Ne jamais commit le vrai `CRON_SECRET` : `0003_rappels_cron.sql` et `0005_synchro_cron.sql` gardent
  le placeholder `REMPLACE_PAR_TON_SECRET` dans le dépôt.
- Nouvelle migration = nouveau fichier `000N_*.sql`, à faire exécuter par l'utilisateur dans Supabase.
- Notifications sur iPhone uniquement depuis l'app ajoutée à l'écran d'accueil.
- `.github/workflows/keep-alive.yml` lit l'API REST Supabase le lundi et le jeudi pour éviter la mise en
  pause du projet gratuit (secrets GitHub `SUPABASE_URL` et `SUPABASE_ANON_KEY`).
- Pousser une modification de `.github/workflows/` exige un jeton GitHub avec le droit `workflow`.

## Idées futures
À ne pas développer maintenant, juste à garder en tête.

Après les listes et la to-do :
- **Recettes** : ingrédients et quantités, ajustement selon le nombre de personnes,
  bouton « ajouter aux courses » qui verse les ingrédients dans la liste en regroupant les doublons.
- **Envies, suite** : note et avis pour les restos.
- **Style personnalisé** : décos, illustrations, palette à nos goûts
  (les couleurs et la police sont centralisées dans `src/index.css`).

Bien plus tard :
- Carnet d'entretien des véhicules avec rappels.
- Fonctions de vie commune (tâches ménagères, documents) : seulement si on emménage ensemble.
