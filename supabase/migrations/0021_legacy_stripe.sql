-- Admin tool: Stripe accounts that imported clinics had connected on the old site (kept in the private archive).
-- Readable only by the server (service role).
create or replace function public.admin_legacy_stripe() returns table (practice_id uuid, name text, account_id text, linked boolean)
language sql security definer set search_path = '' as $$
  select p.id, p.name, m.stripe_account_id, (p.stripe_account_id is not null)
  from legacy_full.import_map m join public.practices p on p.id = m.practice_id
  where m.stripe_account_id ~ '^acct_[A-Za-z0-9]+$' order by p.name
$$;
revoke all on function public.admin_legacy_stripe() from public, anon, authenticated;
grant execute on function public.admin_legacy_stripe() to service_role;
