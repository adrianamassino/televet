-- The vet can propose another time for an appointment (Adriana, 29/12/2026). The proposal waits on the booking until the
-- client accepts it (the appointment moves) or keeps the current time (the proposal is cleared).
alter table public.bookings
  add column if not exists proposed_start timestamptz,
  add column if not exists proposed_end timestamptz,
  add column if not exists proposed_at timestamptz,
  add column if not exists proposed_note text;
