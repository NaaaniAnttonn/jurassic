-- =====================================================================
-- Jurassic — Étape 9 : widgets d'écran d'accueil (Android et iPhone)
-- À exécuter dans Supabase > SQL Editor
-- =====================================================================

-- Les prochains jours d'une personne, lus par son widget sans connexion.
-- Le jeton secret du lien iCal (calendar_feeds) fait office d'accès : « Créer un nouveau lien » le révoque.
-- Mêmes règles de visibilité que l'appli : pas d'événement privé ni d'agenda masqué de l'autre,
-- et « Occupé » sans titre ni lieu pour ses agendas en « busy ».
create or replace function public.widget_agenda(p_token text, p_days int default 14)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  tz     constant text := 'Europe/Paris';
  v_user uuid;
  v_space uuid;
  v_days int := least(greatest(coalesce(p_days, 14), 1), 31);
  v_from timestamptz;
  v_to   timestamptz;
  v_out  jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Lien invalide'; end if;
  select f.user_id, m.space_id into v_user, v_space
    from calendar_feeds f join space_members m on m.user_id = f.user_id
    where f.token = p_token;
  if v_user is null then raise exception 'Lien invalide'; end if;

  v_from := date_trunc('day', now() at time zone tz) at time zone tz;
  v_to   := (date_trunc('day', now() at time zone tz) + make_interval(days => v_days)) at time zone tz;

  with own as (
    select e.*, e.end_at - e.start_at as duration,
      case e.recurrence when 'daily' then 86400 when 'weekly' then 604800 when 'monthly' then 2629746 when 'yearly' then 31556952 end as step
    from events e
    where e.space_id = v_space and (not e.is_private or e.created_by = v_user)
  ),
  occ as (
    select id, title, location, all_day, for_users, created_by, start_at, end_at
    from own where recurrence is null
    union all
    -- Répétitions : à heure fixe à Paris, même après un changement d'heure
    select o.id, o.title, o.location, o.all_day, o.for_users, o.created_by, s.at, s.at + o.duration
    from own o
    cross join lateral (
      select greatest(0, floor(extract(epoch from (v_from - o.end_at)) / o.step)::int - 2) as first,
             ceil((v_days * 86400 + extract(epoch from o.duration)) / o.step)::int + 5 as len
    ) r
    cross join lateral generate_series(r.first, r.first + r.len) n
    cross join lateral (
      select (o.start_at at time zone tz) + case o.recurrence
        when 'daily' then make_interval(days => n)
        when 'weekly' then make_interval(weeks => n)
        when 'monthly' then make_interval(months => n)
        else make_interval(years => n) end as local
    ) l
    cross join lateral (select l.local at time zone tz as at) s
    where o.recurrence is not null
      -- 31 du mois, 29 février : la répétition saute, comme dans l'appli
      and (o.recurrence in ('daily', 'weekly') or extract(day from l.local) = extract(day from o.start_at at time zone tz))
      and (o.recurrence_until is null or l.local::date <= o.recurrence_until)
  ),
  items as (
    select title, location, all_day, start_at, end_at, null::text as calendar,
      case when for_users @> array[v_user] and cardinality(for_users) > 1 then 'both'
           when for_users @> array[v_user] or cardinality(for_users) = 0 then 'me'
           else 'partner' end as who,
      case when cardinality(for_users) > 1 then 'jurassic:both'
           else 'jurassic:' || coalesce(for_users[1], v_user) end as source
    from occ
    union all
    select
      case when x.user_id = v_user or x.visibility = 'details' then coalesce(d.title, 'Occupé') else 'Occupé' end,
      case when x.user_id = v_user or x.visibility = 'details' then d.location end,
      x.all_day, x.start_at, x.end_at, x.calendar_name,
      case when x.user_id = v_user then 'me' else 'partner' end,
      'ext:' || x.calendar_id
    from external_events x
    left join external_event_details d on d.event_id = x.id
    where x.space_id = v_space and (x.user_id = v_user or x.visibility <> 'hidden')
  )
  select jsonb_build_object(
    'me', (select jsonb_build_object('name', display_name, 'color', color) from profiles where id = v_user),
    'partner', (select jsonb_build_object('name', p.display_name, 'color', p.color)
                from space_members m join profiles p on p.id = m.user_id
                where m.space_id = v_space and m.user_id <> v_user limit 1),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', i.title, 'location', i.location, 'allDay', i.all_day, 'calendar', i.calendar,
        'who', i.who, 'source', i.source,
        'start', (extract(epoch from i.start_at) * 1000)::bigint, 'end', (extract(epoch from i.end_at) * 1000)::bigint
      ) order by i.start_at, i.title)
      from (
        select * from items
        where start_at < v_to and (end_at > v_from or start_at >= v_from)
        order by start_at limit 200
      ) i), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;
revoke execute on function public.widget_agenda(text, int) from public;
grant execute on function public.widget_agenda(text, int) to anon, authenticated;

-- L'API prend en compte la nouvelle fonction tout de suite
notify pgrst, 'reload schema';
