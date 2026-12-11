-- Run once in the Supabase SQL Editor (safe to re-run).
-- Adds invite-only event organizer accounts, per-category event privileges,
-- event metadata (exact/approximate location, contact info, start/end schedule),
-- DB-enforced event creation gating, and public organizer event queries.

begin;

-- Ensure all problem & event categories exist on the enum.
alter type public.incident_category add value if not exists 'roadblock';
alter type public.incident_category add value if not exists 'flood';
alter type public.incident_category add value if not exists 'structural_collapse';
alter type public.incident_category add value if not exists 'power_outage';
alter type public.incident_category add value if not exists 'concert';
alter type public.incident_category add value if not exists 'opening';
alter type public.incident_category add value if not exists 'seasonal_specials';
alter type public.incident_category add value if not exists 'volunteering_opportunity';

-- 1. Invite-only links created by /admin (service_role only).
create table if not exists public.organizer_invites (
  id uuid primary key default uuid_generate_v4(),
  token text not null unique,
  label text,
  allowed_categories text[] not null default array['concert', 'opening', 'seasonal_specials', 'volunteering_opportunity'],
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint organizer_invites_label_len check (label is null or char_length(label) <= 120),
  constraint organizer_invites_categories_valid check (
    allowed_categories <@ array['concert', 'opening', 'seasonal_specials', 'volunteering_opportunity']::text[]
  )
);

-- 2. Invited organizer accounts and their privileges (writes via service_role only).
create table if not exists public.organizer_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null,
  organization text,
  contact_info text,
  allowed_categories text[] not null default array['concert', 'opening', 'seasonal_specials', 'volunteering_opportunity'],
  can_create_events boolean not null default true,
  revoked_at timestamptz,
  invite_id uuid references public.organizer_invites (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizer_accounts_name_len check (char_length(display_name) between 1 and 120),
  constraint organizer_accounts_org_len check (organization is null or char_length(organization) <= 120),
  constraint organizer_accounts_contact_len check (contact_info is null or char_length(contact_info) <= 500),
  constraint organizer_accounts_categories_valid check (
    allowed_categories <@ array['concert', 'opening', 'seasonal_specials', 'volunteering_opportunity']::text[]
  )
);

create index if not exists organizer_invites_created_idx on public.organizer_invites (created_at desc);
create index if not exists organizer_accounts_active_idx on public.organizer_accounts (can_create_events, revoked_at);

alter table public.organizer_invites enable row level security;
alter table public.organizer_accounts enable row level security;

revoke all on public.organizer_invites from public, anon, authenticated;
revoke all on public.organizer_accounts from public, anon, authenticated;
grant select on public.organizer_accounts to authenticated;

drop policy if exists organizer_accounts_select_own on public.organizer_accounts;
create policy organizer_accounts_select_own on public.organizer_accounts
  for select to authenticated
  using (user_id = auth.uid());

-- 3. Event metadata columns on public.incidents.
alter table public.incidents add column if not exists location_precision text not null default 'exact';
alter table public.incidents add column if not exists contact_info text;
alter table public.incidents add column if not exists event_starts_at timestamptz;
alter table public.incidents add column if not exists event_ends_at timestamptz;

alter table public.incidents drop constraint if exists incidents_location_precision_valid;
alter table public.incidents add constraint incidents_location_precision_valid
  check (location_precision in ('exact', 'approximate'));

alter table public.incidents drop constraint if exists incidents_contact_info_len;
alter table public.incidents add constraint incidents_contact_info_len
  check (contact_info is null or char_length(contact_info) <= 500);

alter table public.incidents drop constraint if exists incidents_event_window_valid;
alter table public.incidents add constraint incidents_event_window_valid
  check (event_ends_at is null or event_starts_at is null or event_ends_at >= event_starts_at);

create index if not exists incidents_event_starts_idx on public.incidents (event_starts_at desc)
  where event_starts_at is not null;

-- 4. Permission helpers (security definer so RLS can check organizer_accounts safely).
create or replace function public.is_event_category(p_category text)
returns boolean
language sql
immutable
as $$
  select p_category in ('concert', 'opening', 'seasonal_specials', 'volunteering_opportunity');
$$;

create or replace function public.can_create_event_category(p_user_id uuid, p_category text)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1
    from public.organizer_accounts oa
    where oa.user_id = p_user_id
      and oa.can_create_events = true
      and oa.revoked_at is null
      and p_category = any(oa.allowed_categories)
  );
$$;

revoke all on function public.is_event_category(text) from public;
grant execute on function public.is_event_category(text) to anon, authenticated;
revoke all on function public.can_create_event_category(uuid, text) from public;
grant execute on function public.can_create_event_category(uuid, text) to anon, authenticated;

-- 5. Gate event inserts at RLS level so unprivileged clients cannot bypass the RPC.
drop policy if exists incidents_insert_own on public.incidents;
create policy incidents_insert_own on public.incidents
  for insert to anon, authenticated
  with check (
    user_id is not distinct from auth.uid()
    and (
      not public.is_event_category(category::text)
      or (auth.uid() is not null and public.can_create_event_category(auth.uid(), category::text))
    )
  );

-- 6. Replace get_incidents to include event metadata & keep ongoing/upcoming events visible.
drop function if exists public.get_incidents(int, text[], double precision, double precision, double precision, double precision);

create or replace function public.get_incidents(
  hours_back int default 168,
  categories text[] default null,
  min_lng double precision default null,
  min_lat double precision default null,
  max_lng double precision default null,
  max_lat double precision default null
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
      i.created_at >= now() - make_interval(hours => least(greatest(coalesce(hours_back, 168), 1), 2160))
      or (
        public.is_event_category(i.category::text)
        and i.event_starts_at is not null
        and coalesce(i.event_ends_at, i.event_starts_at + interval '3 hours') >= now()
      )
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

revoke all on function public.get_incidents(int, text[], double precision, double precision, double precision, double precision) from public;
grant execute on function public.get_incidents(int, text[], double precision, double precision, double precision, double precision) to anon, authenticated;

-- 7. Replace create_incident with event permission enforcement and event fields.
drop function if exists public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean);
drop function if exists public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text);
drop function if exists public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text, text);
drop function if exists public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text, text, text, text, timestamptz, timestamptz);

create or replace function public.create_incident(
  p_title text,
  p_description text,
  p_category text,
  p_severity text,
  p_lng double precision,
  p_lat double precision,
  p_address_hint text default null,
  p_media_urls text[] default '{}',
  p_is_sos boolean default false,
  p_client_key text default null,
  p_source_url text default null,
  p_location_precision text default 'exact',
  p_contact_info text default null,
  p_event_starts_at timestamptz default null,
  p_event_ends_at timestamptz default null
)
returns uuid
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  v_id uuid;
  v_title text;
  v_category public.incident_category;
  v_severity public.incident_severity;
  v_source text := nullif(trim(coalesce(p_source_url, '')), '');
  v_precision text := coalesce(nullif(trim(coalesce(p_location_precision, '')), ''), 'exact');
  v_contact text := nullif(trim(coalesce(p_contact_info, '')), '');
  v_is_event boolean := public.is_event_category(p_category);
begin
  if p_lat is null or p_lng is null or p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
    raise exception 'invalid coordinates' using errcode = '22023';
  end if;
  if p_category not in (
    'fire', 'looting', 'casualty', 'accident', 'roadblock', 'flood',
    'structural_collapse', 'power_outage', 'sos', 'other',
    'concert', 'opening', 'seasonal_specials', 'volunteering_opportunity'
  ) then
    raise exception 'invalid category' using errcode = '22023';
  end if;
  if p_severity not in ('low', 'medium', 'high', 'critical') then
    raise exception 'invalid severity' using errcode = '22023';
  end if;
  if v_precision not in ('exact', 'approximate') then
    raise exception 'invalid location precision' using errcode = '22023';
  end if;
  if v_source is not null and not public.is_allowed_source_url(v_source) then
    raise exception 'source_url_not_allowed' using errcode = '22023';
  end if;

  if v_is_event then
    if auth.uid() is null or not public.can_create_event_category(auth.uid(), p_category) then
      raise exception 'event_permission_required' using errcode = '42501';
    end if;
    if p_event_starts_at is not null and p_event_ends_at is not null and p_event_ends_at < p_event_starts_at then
      raise exception 'invalid event window' using errcode = '22023';
    end if;
  end if;

  if p_client_key is not null and char_length(p_client_key) between 8 and 80 then
    perform set_config('crisis.client_key', p_client_key, true);
  end if;

  v_title := nullif(trim(coalesce(p_title, '')), '');
  if coalesce(p_is_sos, false) then
    v_title := coalesce(v_title, 'Emergency SOS');
    v_category := 'sos';
    v_severity := 'critical';
    v_source := null;
    v_precision := 'exact';
    v_contact := null;
  else
    if v_title is null then
      raise exception 'title is required' using errcode = '22023';
    end if;
    v_category := p_category::public.incident_category;
    v_severity := case when v_is_event then 'low'::public.incident_severity else p_severity::public.incident_severity end;
  end if;

  insert into public.incidents (
    user_id, title, description, category, severity, location,
    address_hint, media_urls, is_sos, source_url,
    location_precision, contact_info, event_starts_at, event_ends_at
  )
  values (
    auth.uid(),
    left(v_title, 160),
    nullif(trim(coalesce(p_description, '')), ''),
    v_category,
    v_severity,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326),
    nullif(trim(coalesce(p_address_hint, '')), ''),
    coalesce(p_media_urls, '{}'),
    coalesce(p_is_sos, false),
    v_source,
    v_precision,
    left(v_contact, 500),
    case when v_is_event then p_event_starts_at else null end,
    case when v_is_event then p_event_ends_at else null end
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text, text, text, text, timestamptz, timestamptz) from public;
grant execute on function public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text, text, text, text, timestamptz, timestamptz) to anon, authenticated;

-- 8. Public read-only RPCs for the collapsible Organizer Events sidebar (never exposes emails).
drop function if exists public.get_event_organizers();
create or replace function public.get_event_organizers()
returns table (
  user_id uuid,
  display_name text,
  organization text,
  is_active boolean,
  past_count bigint,
  ongoing_count bigint,
  upcoming_count bigint,
  total_count bigint
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with ev as (
    select
      i.user_id,
      coalesce(i.event_starts_at, i.created_at) as starts_at,
      coalesce(
        i.event_ends_at,
        case when i.event_starts_at is not null then i.event_starts_at + interval '3 hours' else i.created_at + interval '24 hours' end
      ) as ends_at
    from public.incidents i
    where i.user_id is not null
      and i.hidden = false
      and i.status <> 'debunked'
      and public.is_event_category(i.category::text)
  )
  select
    oa.user_id,
    oa.display_name,
    oa.organization,
    (oa.can_create_events and oa.revoked_at is null) as is_active,
    count(ev.user_id) filter (where ev.ends_at < now()) as past_count,
    count(ev.user_id) filter (where ev.starts_at <= now() and ev.ends_at >= now()) as ongoing_count,
    count(ev.user_id) filter (where ev.starts_at > now()) as upcoming_count,
    count(ev.user_id) as total_count
  from public.organizer_accounts oa
  left join ev on ev.user_id = oa.user_id
  group by oa.user_id, oa.display_name, oa.organization, oa.can_create_events, oa.revoked_at
  order by count(ev.user_id) filter (where ev.starts_at <= now() and ev.ends_at >= now()) desc,
           count(ev.user_id) filter (where ev.starts_at > now()) desc,
           count(ev.user_id) desc,
           oa.display_name asc;
$$;

revoke all on function public.get_event_organizers() from public;
grant execute on function public.get_event_organizers() to anon, authenticated;

drop function if exists public.get_organizer_events(uuid);
create or replace function public.get_organizer_events(p_user_id uuid default null)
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
  where i.hidden = false
    and (i.status <> 'debunked' or i.user_id = auth.uid())
    and public.is_event_category(i.category::text)
    and (p_user_id is null or i.user_id = p_user_id)
  order by coalesce(i.event_starts_at, i.created_at) desc
  limit 500;
$$;

revoke all on function public.get_organizer_events(uuid) from public;
grant execute on function public.get_organizer_events(uuid) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
