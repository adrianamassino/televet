-- Clinic activation is approved by the Televet team: the vet asks from the listing with the account e-mail
-- (and, if they wish, their registration number); no code, no document required.
alter table public.listing_claims add column if not exists order_number text;
alter table public.listing_claims drop constraint if exists listing_claims_method_check;
alter table public.listing_claims add constraint listing_claims_method_check check (method in ('email_domain','document','manual'));
