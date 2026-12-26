-- First-party conversion counting: no cookie, no IP, no personal data. One row per event.
create table if not exists public.site_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  name text not null check (name in ('article_view', 'cta_click', 'booking_start', 'booking_sent', 'booking_paid')),
  lang text, country text, path text,
  article text,        -- the article the visit started from (kept for the whole visit)
  placement text,      -- which button: sticky, available_now, article, see_also…
  service text         -- video, home, clinic
);
create index if not exists site_events_at on public.site_events (at desc);
create index if not exists site_events_article on public.site_events (article, at desc);
alter table public.site_events enable row level security;
revoke all on public.site_events from anon, authenticated;

-- Counts per article and language over the last N days (admin page).
create or replace function public.site_event_stats(days int default 30)
returns table (article text, lang text, views bigint, clicks bigint, starts bigint, sent bigint, paid bigint)
language sql stable security invoker as $$
  select coalesce(article, '(nessun articolo)'), coalesce(lang, '?'),
    count(*) filter (where name = 'article_view'), count(*) filter (where name = 'cta_click'),
    count(*) filter (where name = 'booking_start'), count(*) filter (where name = 'booking_sent'),
    count(*) filter (where name = 'booking_paid')
  from public.site_events where at > now() - make_interval(days => days)
  group by 1, 2 order by 3 desc, 4 desc limit 500;
$$;
revoke all on function public.site_event_stats(int) from public, anon, authenticated;
