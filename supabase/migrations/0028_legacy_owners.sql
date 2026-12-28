-- Admin: pet owners of the old Televet (private archive `legacy_full`, 2021 → 2026), one row per e-mail address.
-- Read-only, for staff: the archive is never exposed to the site. Readable only by the server (service role).
-- q = text searched in e-mail, name, phone, pet and clinic; yr = year of an appointment (null = all).
create or replace function public.admin_legacy_owners(q text default null, yr int default null, lim int default 300, off int default 0)
returns table (email text, name text, phone text, pets text, clinics text, appointments bigint, cancelled bigint, payments bigint, first_at timestamp, last_at timestamp, total bigint)
language sql stable security definer set search_path = '' as $$
  with ap as (
    select lower(trim(a.email)) as e, a.client_name, a.phone, a.patient_name, a.booking_date, coalesce(a.cancelled, false) as cancelled,
           nullif(trim(u.name), '') as clinic
    from legacy_full.appointments a
    left join legacy_full.vets v on v.vet_id = a.vet_vet_id
    left join legacy_full.users u on u.id = v.user_id
    where a.email like '%@%'
  ),
  pay as (
    select lower(trim(b.petowneremail)) as e, count(*) as n,
           max(nullif(trim(coalesce(b.petownername, '') || ' ' || coalesce(b.petownersurename, '')), '')) as nm, max(nullif(trim(b.petownerphonnum), '')) as ph
    from legacy_full.bookedpet b where b.petowneremail like '%@%' group by 1
  ),
  o as (
    select e,
           (array_agg(nullif(trim(client_name), '') order by booking_date desc) filter (where nullif(trim(client_name), '') is not null))[1] as name,
           (array_agg(nullif(trim(phone), '') order by booking_date desc) filter (where nullif(trim(phone), '') is not null))[1] as phone,
           (select string_agg(x, ', ') from (select distinct initcap(trim(p)) as x from unnest(array_agg(patient_name)) p where nullif(trim(p), '') is not null limit 6) s) as pets,
           (select string_agg(x, ', ') from (select distinct c as x from unnest(array_agg(clinic)) c where c is not null limit 4) s) as clinics,
           count(*) as appointments, count(*) filter (where cancelled) as cancelled, min(booking_date) as first_at, max(booking_date) as last_at,
           bool_or(yr is null or extract(year from booking_date)::int = yr) as in_year
    from ap group by e
  ),
  j as (
    select coalesce(o.e, pay.e) as email, coalesce(o.name, pay.nm) as name, coalesce(o.phone, pay.ph) as phone, o.pets, o.clinics,
           coalesce(o.appointments, 0) as appointments, coalesce(o.cancelled, 0) as cancelled, coalesce(pay.n, 0) as payments, o.first_at, o.last_at,
           coalesce(o.in_year, yr is null) as in_year
    from o full join pay on pay.e = o.e
  ),
  f as (
    select * from j where in_year and (coalesce(trim(q), '') = '' or
      (j.email || ' ' || coalesce(j.name, '') || ' ' || coalesce(j.phone, '') || ' ' || coalesce(j.pets, '') || ' ' || coalesce(j.clinics, '')) ilike '%' || trim(q) || '%')
  )
  select f.email, f.name, f.phone, f.pets, f.clinics, f.appointments, f.cancelled, f.payments, f.first_at, f.last_at, count(*) over () as total
  from f order by f.last_at desc nulls last, f.email
  limit greatest(1, least(coalesce(lim, 300), 10000)) offset greatest(0, coalesce(off, 0))
$$;
revoke all on function public.admin_legacy_owners(text, int, int, int) from public, anon, authenticated;
grant execute on function public.admin_legacy_owners(text, int, int, int) to service_role;
