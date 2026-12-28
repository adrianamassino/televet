-- CRM: the replies to the team's e-mails, kept next to the contact, and the answers the team sends back.
-- An e-mail that arrives is stored and shown, never obeyed; the assistant only prepares a draft that a person sends.
-- Only the server (service role) reads or writes this table.
create table if not exists public.crm_messages (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.crm_contacts(id) on delete cascade,     -- null: the sender is not among the contacts
  direction text not null check (direction in ('in', 'out')),
  kind text not null default 'reply' check (kind in ('reply', 'auto', 'bounce', 'unsubscribe')),
  provider_id text unique,                                                   -- the provider's id of a received e-mail: a notice delivered twice is stored once
  message_id text,                                                           -- the e-mail's own Message-ID, which the answer quotes (In-Reply-To)
  from_email text not null check (from_email = lower(from_email)),
  from_name text,
  to_email text,
  subject text check (subject is null or length(subject) <= 500),
  body text not null default '' check (length(body) <= 20000),
  draft text check (draft is null or length(draft) <= 20000),               -- the answer prepared by the assistant, for a person to read, change and send
  draft_at timestamptz,
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  answers uuid references public.crm_messages(id) on delete set null,        -- for a sent answer: the message it answers
  handled_by text,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists crm_messages_inbox on public.crm_messages (status, created_at desc) where direction = 'in';
create index if not exists crm_messages_contact on public.crm_messages (contact_id, created_at desc);
alter table public.crm_messages enable row level security;
revoke all on public.crm_messages from anon, authenticated;

-- A contact who answered leaves the automatic follow-ups: a person takes over.
alter table public.crm_contacts drop constraint if exists crm_contacts_status_check;
alter table public.crm_contacts add constraint crm_contacts_status_check
  check (status in ('new', 'contacted', 'replied', 'interested', 'signed_up', 'not_interested', 'unsubscribed', 'bounced'));
