-- Review of the blog drafts by Televet vets (content/blog-drafts, shown on /<lang>/<country>/blog/brouillons).
-- One line per decision: a vet approves a draft (it is then published by the "Publish approved drafts" job) or asks for
-- a correction, with a note. The latest line of a draft is its state. Only the server reads or writes this table.
create table if not exists public.blog_reviews (
  id uuid primary key default gen_random_uuid(),
  lang text not null check (lang ~ '^[a-z]{2}$'),
  slug text not null check (slug ~ '^[a-z0-9-]{1,160}$'),
  status text not null check (status in ('approved', 'changes')),
  note text check (note is null or length(note) <= 4000),
  content_hash text not null check (content_hash ~ '^[0-9a-f]{32}$'),
  reviewer_user uuid references auth.users(id) on delete set null,
  reviewer_name text not null,                                               -- as shown on Televet when the decision was taken
  practitioner_id uuid references public.practitioners(id) on delete set null,
  practice_id uuid references public.practices(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists blog_reviews_draft on public.blog_reviews (lang, slug, created_at desc);
alter table public.blog_reviews enable row level security;
revoke all on public.blog_reviews from anon, authenticated;
