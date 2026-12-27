-- 27/12/2026: every Spanish-speaking country gets its own version of the site (see src/lib/countries.ts).
-- Published at once: these versions are meant to be found by search engines in their own country.
-- No commission is set (0, as for every country until Adriana decides one).
insert into public.countries (code, currency, languages, payment_provider, published) values
  ('PE', 'PEN', '{es}', 'mercadopago', true),
  ('EC', 'USD', '{es}', 'stripe', true),
  ('BO', 'BOB', '{es}', 'stripe', true),
  ('VE', 'USD', '{es}', 'stripe', true),
  ('PY', 'PYG', '{es}', 'stripe', true),
  ('CR', 'CRC', '{es}', 'stripe', true),
  ('PA', 'USD', '{es}', 'stripe', true),
  ('DO', 'DOP', '{es}', 'stripe', true),
  ('GT', 'GTQ', '{es}', 'stripe', true),
  ('HN', 'HNL', '{es}', 'stripe', true),
  ('SV', 'USD', '{es}', 'stripe', true),
  ('NI', 'NIO', '{es}', 'stripe', true),
  ('PR', 'USD', '{es,en}', 'stripe', true)
on conflict (code) do nothing;
