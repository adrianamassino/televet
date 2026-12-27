-- Vets and clinics that Televet puts forward: shown first in the lists (1 = first, 2 = second…).
-- Empty = normal order (whoever has the soonest free time). The card of a practice put forward says so.
alter table practices add column if not exists featured_rank integer check (featured_rank is null or featured_rank > 0);
comment on column practices.featured_rank is 'Put forward by Televet in the lists of vets: 1 = first. NULL = normal order (soonest free time). Set by Televet only.';

-- Only Televet decides who is put forward: anything written with a clinic's own login keeps the stored value
-- (same guard as for publication, commission and payment accounts; the rest of the function is unchanged).
create or replace function public.practices_guard() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.published := false; new.commission_pct := null; new.commission_fixed_cents := null;
    new.review_status := 'pending'; new.reviewed_at := null; new.reviewed_by := null; new.review_note := null;
    new.stripe_account_id := null; new.stripe_status := 'none'; new.mp_user_id := null; new.mp_status := 'none';
    new.onboarding_reminders := 0; new.onboarding_reminded_at := null;
    new.featured_rank := null;
  else
    new.published := old.published; new.commission_pct := old.commission_pct; new.commission_fixed_cents := old.commission_fixed_cents;
    new.review_status := old.review_status; new.reviewed_at := old.reviewed_at; new.reviewed_by := old.reviewed_by; new.review_note := old.review_note;
    new.stripe_account_id := old.stripe_account_id; new.stripe_status := old.stripe_status;
    new.mp_user_id := old.mp_user_id; new.mp_status := old.mp_status;
    new.owner_user_id := old.owner_user_id; new.country := old.country;
    new.onboarding_reminders := old.onboarding_reminders; new.onboarding_reminded_at := old.onboarding_reminded_at;
    new.featured_rank := old.featured_rank;
  end if;
  return new;
end $$;
