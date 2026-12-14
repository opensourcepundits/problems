-- Run once in the Supabase SQL Editor after event_accounts.sql (safe to re-run).
-- Extends public.get_incidents with optional from_at / to_at parameters so the
-- map can query and display only incidents and events active within a chosen date range.

begin;

create index if not exists incidents_event_window_idx
  on public.incidents (event_starts_at, event_ends_at)
  where event_starts_at is not null;

drop function if exists public.get_incidents(int, text[], double precision, double precision, double precision, double precision);
drop function if exists public.get_incidents(int, text[], double precision, double precision, double precision, double precision, timestamptz, timestamptz);

create or replace function public.get_incidents(
  hours_back int default 168,
  categories text[] default null,
  min_lng double precision default null,
  min_lat double precision default null,
  max_lng double precision default null,
  max_lat double precision default null,
  from_at timestamptz default null,
  to_at timestamptz default null
)
returns table (
  id uuid,
  user_id uuid,
  title text,
  description text,
  category text,
  severity text,
  lng double precision,
  lat double precision,
  address_hint text,
  media_urls text[],
  status text,
  is_sos boolean,
  created_at timestamptz,
  updated_at timestamptz,
  confirm_count bigint,
  deny_count bigint,
  comment_count bigint,
  author_name text,
  source_url text,
  location_precision text,
  contact_info text,
  event_starts_at timestamptz,
  event_ends_at timestamptz
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    i.id,
    i.user_id,
    i.title,
    i.description,
    i.category::text,
    i.severity::text,
    ST_X(i.location) as lng,
    ST_Y(i.location) as lat,
    i.address_hint,
    i.media_urls,
    i.status::text,
    i.is_sos,
    i.created_at,
    i.updated_at,
    (select count(*) from public.incident_confirmations c where c.incident_id = i.id and c.vote_type = 'confirm') as confirm_count,
    (select count(*) from public.incident_confirmations c where c.incident_id = i.id and c.vote_type = 'deny') as deny_count,
    (select count(*) from public.incident_comments m where m.incident_id = i.id) as comment_count,
    coalesce(oa.display_name, p.full_name) as author_name,
    i.source_url,
    i.location_precision,
    i.contact_info,
    i.event_starts_at,
    i.event_ends_at
  from public.incidents i
  left join public.profiles p on p.id = i.user_id
  left join public.organizer_accounts oa on oa.user_id = i.user_id
  where (
      case
        when from_at is not null or to_at is not null then
          (from_at is null or to_at is null or from_at <= to_at)
          and (
            case
              when public.is_event_category(i.category::text) and i.event_starts_at is not null then
                (to_at is null or i.event_starts_at <= to_at)
                and (from_at is null or coalesce(i.event_ends_at, i.event_starts_at + interval '3 hours') >= from_at)
              else
                (from_at is null or i.created_at >= from_at)
                and (to_at is null or i.created_at <= to_at)
            end
          )
        else
          i.created_at >= now() - make_interval(hours => least(greatest(coalesce(hours_back, 168), 1), 2160))
          or (
            public.is_event_category(i.category::text)
            and i.event_starts_at is not null
            and coalesce(i.event_ends_at, i.event_starts_at + interval '3 hours') >= now()
          )
      end
    )
    and i.hidden = false
    and (i.status <> 'debunked' or i.user_id = auth.uid())
    and (
      categories is null
      or cardinality(categories) = 0
      or i.category::text = any(categories)
    )
    and (
      min_lng is null or min_lat is null or max_lng is null or max_lat is null
      or ST_Intersects(i.location, ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326))
    )
  order by (i.severity = 'critical') desc, i.is_sos desc, i.created_at desc
  limit 2000;
$$;

revoke all on function public.get_incidents(int, text[], double precision, double precision, double precision, double precision, timestamptz, timestamptz) from public;
grant execute on function public.get_incidents(int, text[], double precision, double precision, double precision, double precision, timestamptz, timestamptz) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
