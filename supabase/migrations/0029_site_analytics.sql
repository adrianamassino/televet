-- Internal analytics (admin → Analytics): pages seen, visitor country, origin of the visit, conversions by page.
-- Still anonymous: no cookie, no IP, no visitor identifier. One row per event in site_events (migration 0023).
alter table public.site_events drop constraint if exists site_events_name_check;
alter table public.site_events add constraint site_events_name_check
  check (name in ('page_view', 'article_view', 'cta_click', 'booking_start', 'booking_sent', 'booking_paid'));
alter table public.site_events
  add column if not exists visitor_country text,  -- two letters, from the network (not the IP itself)
  add column if not exists device text,           -- mobile, tablet, desktop
  add column if not exists page_type text,        -- home, article, search, profile, booking, directory, service…
  add column if not exists entry boolean not null default false, -- first page of a visit
  add column if not exists channel text,          -- search, ai, social, email, campaign, referral, direct
  add column if not exists source text,           -- Google, ChatGPT, Instagram, a site name…
  add column if not exists ref_host text,
  add column if not exists utm_campaign text,
  add column if not exists landing text;          -- first page of the visit the event belongs to
create index if not exists site_events_name_at on public.site_events (name, at desc);

-- Everything the admin page shows, in one read. `site` filters on the country edition of the site (FR, AR…), null = all.
create or replace function public.admin_site_analytics(days int default 30, site text default null)
returns jsonb language sql stable security invoker set search_path = public as $$
  with e as (
    select * from public.site_events
    where at > now() - make_interval(days => days) and (site is null or upper(country) = upper(site))
  ), top as (
    select jsonb_build_object(
      'views',  count(*) filter (where name = 'page_view'),
      'visits', count(*) filter (where name = 'page_view' and entry),
      'clicks', count(*) filter (where name = 'cta_click'),
      'starts', count(*) filter (where name = 'booking_start'),
      'sent',   count(*) filter (where name = 'booking_sent'),
      'paid',   count(*) filter (where name = 'booking_paid')) j from e
  ), by_day as (
    select coalesce(jsonb_agg(x order by x->>'day'), '[]'::jsonb) j from (
      select jsonb_build_object('day', to_char(date_trunc('day', at at time zone 'Europe/Paris'), 'YYYY-MM-DD'),
        'views', count(*) filter (where name = 'page_view'), 'visits', count(*) filter (where name = 'page_view' and entry),
        'sent', count(*) filter (where name = 'booking_sent')) x
      from e group by date_trunc('day', at at time zone 'Europe/Paris')) t
  ), grp as (
    select dim, key, count(*) filter (where name = 'page_view') views, count(*) filter (where name = 'page_view' and entry) visits,
      count(*) filter (where name = 'cta_click') clicks, count(*) filter (where name = 'booking_start') starts,
      count(*) filter (where name = 'booking_sent') sent, count(*) filter (where name = 'booking_paid') paid
    from e cross join lateral (values
      ('visitor', coalesce(visitor_country, '?')), ('site', coalesce(upper(country), '?') || ' · ' || coalesce(lang, '?')),
      ('channel', coalesce(channel, '?')), ('source', coalesce(source, '?')), ('device', coalesce(device, '?')),
      ('type', coalesce(page_type, '?')), ('page', coalesce(path, '?')), ('landing', coalesce(landing, '?')),
      ('campaign', nullif(utm_campaign, ''))) d(dim, key)
    where key is not null group by dim, key
  ), ranked as (
    select *, row_number() over (partition by dim order by (case when dim = 'landing' then visits + sent * 1000 else views end) desc, sent desc, starts desc) rn from grp
  )
  select jsonb_build_object('days', days, 'totals', (select j from top), 'by_day', (select j from by_day),
    'groups', coalesce((select jsonb_object_agg(dim, rows) from (
      select dim, jsonb_agg(jsonb_build_object('key', key, 'views', views, 'visits', visits, 'clicks', clicks, 'starts', starts, 'sent', sent, 'paid', paid) order by rn) rows
      from ranked where rn <= 50 group by dim) g), '{}'::jsonb));
$$;
revoke all on function public.admin_site_analytics(int, text) from public, anon, authenticated;
grant execute on function public.admin_site_analytics(int, text) to service_role;
