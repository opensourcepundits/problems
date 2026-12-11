-- Run once in the Supabase SQL Editor (safe to re-run).
-- Adds event categories ('concert', 'opening', 'seasonal_specials', 'volunteering_opportunity')
-- to public.incident_category and updates whichever public.create_incident overload is installed.

begin;

alter type public.incident_category add value if not exists 'roadblock';
alter type public.incident_category add value if not exists 'flood';
alter type public.incident_category add value if not exists 'structural_collapse';
alter type public.incident_category add value if not exists 'power_outage';
alter type public.incident_category add value if not exists 'concert';
alter type public.incident_category add value if not exists 'opening';
alter type public.incident_category add value if not exists 'seasonal_specials';
alter type public.incident_category add value if not exists 'volunteering_opportunity';

do $migration$
begin
  if to_regprocedure('public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text, text)') is not null then
    execute $fn$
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
        p_source_url text default null
      )
      returns uuid
      language plpgsql
      security invoker
      set search_path = public, extensions
      as $body$
      declare
        v_id uuid;
        v_title text;
        v_category public.incident_category;
        v_severity public.incident_severity;
        v_source text := nullif(trim(coalesce(p_source_url, '')), '');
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
        if v_source is not null and not public.is_allowed_source_url(v_source) then
          raise exception 'source_url_not_allowed' using errcode = '22023';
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
        else
          if v_title is null then
            raise exception 'title is required' using errcode = '22023';
          end if;
          v_category := p_category::public.incident_category;
          v_severity := p_severity::public.incident_severity;
        end if;

        insert into public.incidents (
          user_id, title, description, category, severity, location,
          address_hint, media_urls, is_sos, source_url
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
          v_source
        )
        returning id into v_id;

        return v_id;
      end;
      $body$;
    $fn$;
    revoke all on function public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text, text) from public;
    grant execute on function public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text, text) to anon, authenticated;

  elsif to_regprocedure('public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text)') is not null then
    execute $fn$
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
        p_client_key text default null
      )
      returns uuid
      language plpgsql
      security invoker
      set search_path = public, extensions
      as $body$
      declare
        v_id uuid;
        v_title text;
        v_category public.incident_category;
        v_severity public.incident_severity;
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

        if p_client_key is not null and char_length(p_client_key) between 8 and 80 then
          perform set_config('crisis.client_key', p_client_key, true);
        end if;

        v_title := nullif(trim(coalesce(p_title, '')), '');
        if coalesce(p_is_sos, false) then
          v_title := coalesce(v_title, 'Emergency SOS');
          v_category := 'sos';
          v_severity := 'critical';
        else
          if v_title is null then
            raise exception 'title is required' using errcode = '22023';
          end if;
          v_category := p_category::public.incident_category;
          v_severity := p_severity::public.incident_severity;
        end if;

        insert into public.incidents (
          user_id, title, description, category, severity, location,
          address_hint, media_urls, is_sos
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
          coalesce(p_is_sos, false)
        )
        returning id into v_id;

        return v_id;
      end;
      $body$;
    $fn$;
    revoke all on function public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text) from public;
    grant execute on function public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean, text) to anon, authenticated;

  else
    execute $fn$
      create or replace function public.create_incident(
        p_title text,
        p_description text,
        p_category text,
        p_severity text,
        p_lng double precision,
        p_lat double precision,
        p_address_hint text default null,
        p_media_urls text[] default '{}',
        p_is_sos boolean default false
      )
      returns uuid
      language plpgsql
      security invoker
      set search_path = public, extensions
      as $body$
      declare
        v_id uuid;
        v_title text;
        v_category public.incident_category;
        v_severity public.incident_severity;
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

        v_title := nullif(trim(coalesce(p_title, '')), '');
        if coalesce(p_is_sos, false) then
          v_title := coalesce(v_title, 'Emergency SOS');
          v_category := 'sos';
          v_severity := 'critical';
        else
          if v_title is null then
            raise exception 'title is required' using errcode = '22023';
          end if;
          v_category := p_category::public.incident_category;
          v_severity := p_severity::public.incident_severity;
        end if;

        insert into public.incidents (
          user_id, title, description, category, severity, location,
          address_hint, media_urls, is_sos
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
          coalesce(p_is_sos, false)
        )
        returning id into v_id;

        return v_id;
      end;
      $body$;
    $fn$;
    revoke all on function public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean) from public;
    grant execute on function public.create_incident(text, text, text, text, double precision, double precision, text, text[], boolean) to anon, authenticated;
  end if;
end
$migration$;

notify pgrst, 'reload schema';

commit;
