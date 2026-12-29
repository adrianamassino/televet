-- Booking: account → payment → animal (Adriana, 29/12/2026). The animal and the reason are now given AFTER the payment:
-- such a booking is created with details_pending = true, and the vet is told (and the appointment confirmed) once the
-- details are in, or after a short wait if the client never fills them. Bookings made the old way are unaffected.
alter table public.bookings add column if not exists details_pending boolean not null default false;
create index if not exists bookings_details_pending on public.bookings (created_at) where details_pending;
