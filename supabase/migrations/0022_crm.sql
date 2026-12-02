-- CRM for the team: prospect contacts (vets, clinics), e-mail campaigns with one follow-up, and the history of each contact.
-- Only the server (service role) reads or writes these tables.
create table if not exists public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text, organization text, phone text, country text, city text,
  tags text[] not null default '{}',
  source text,
  status text not null default 'new' check (status in ('new','contacted','interested','signed_up','not_interested','unsubscribed','bounced')),
  notes text,
  unsub_token uuid not null default gen_random_uuid() unique,
  practice_id uuid references public.practices(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_contacts_country on public.crm_contacts (country);
create index if not exists crm_contacts_tags on public.crm_contacts using gin (tags);

create table if not exists public.crm_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text, tag text,
  subject text not null, body text not null,
  followup_days integer check (followup_days between 1 and 90),
  followup_subject text, followup_body text,
  status text not null default 'draft' check (status in ('draft','active','paused','done')),
  created_by text,
  created_at timestamptz not null default now(),
  started_at timestamptz
);

create table if not exists public.crm_sends (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.crm_campaigns(id) on delete cascade,
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  step smallint not null default 0,
  sent_at timestamptz not null default now(),
  unique (campaign_id, contact_id, step)
);
create index if not exists crm_sends_sent_at on public.crm_sends (sent_at);

create table if not exists public.crm_events (
  id bigint generated always as identity primary key,
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  type text not null,
  detail text,
  campaign_id uuid references public.crm_campaigns(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists crm_events_contact on public.crm_events (contact_id, created_at desc);

alter table public.crm_contacts enable row level security;
alter table public.crm_campaigns enable row level security;
alter table public.crm_sends enable row level security;
alter table public.crm_events enable row level security;
revoke all on public.crm_contacts, public.crm_campaigns, public.crm_sends, public.crm_events from anon, authenticated;
