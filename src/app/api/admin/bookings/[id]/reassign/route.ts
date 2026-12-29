import { z } from "zod";
import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { audit } from "@/lib/admin-data";
import { COUNTRIES } from "@/lib/countries";
import { moveBookingPayout } from "@/lib/payments/stripe";
import { ensureRoom, loadBooking } from "@/lib/booking-mail";
import { pushBookingToGoogle } from "@/lib/calendar/push";
import { notifyVetNewBooking } from "@/lib/vet-notify";
import { sendEmail } from "@/lib/notify";
import { ownerMovedEmail, serviceLabel, vetMovedAwayEmail } from "@/lib/email/templates";

type Cand = { practitionerId: string; vet: string; practice: string; practiceId: string; serviceId: string; duration: number; currency: string; account: string | null };
type Bk = { id: string; status: string; type: string; starts_at: string; ends_at: string; price_cents: number; commission_cents: number; currency: string; provider: string | null; payment_ref: string | null; payment_status: string;
  owner_id: string; practice_id: string; practitioner_id: string; practices: { name: string; country: string; timezone: string; email: string | null; email_language: string | null; owner_user_id: string }; practitioners: { display_name: string } | null;
  owners: { full_name: string; language: string } | null; services: { custom_name: string | null; catalog_code: string } | null };

const COLS = "id, status, type, starts_at, ends_at, price_cents, commission_cents, currency, provider, payment_ref, payment_status, owner_id, practice_id, practitioner_id, practices(name, country, timezone, email, email_language, owner_user_id), practitioners(display_name), owners(full_name, language), services(custom_name, catalog_code)";

/** The vets an appointment can go to: approved, in a published clinic of the same country, with the same kind of consultation in the same currency. */
async function candidates(b: Bk): Promise<Cand[]> {
  const { data } = await adminClient().from("services")
    .select("id, catalog_code, duration_min, currency, practitioner_id, practitioners!inner(id, display_name, active, approved), practices!inner(id, name, country, published, booking_enabled, stripe_account_id, stripe_status)")
    .eq("type", b.type).eq("active", true).eq("currency", b.currency).not("practitioner_id", "is", null);
  type R = { id: string; catalog_code: string; duration_min: number; currency: string; practitioner_id: string; practitioners: { id: string; display_name: string; active: boolean; approved: boolean }; practices: { id: string; name: string; country: string; published: boolean; booking_enabled: boolean; stripe_account_id: string | null; stripe_status: string } };
  const seen = new Set<string>(), out: Cand[] = [];
  // the same consultation as the one booked comes first, so the client keeps what they chose
  const rows = ((data ?? []) as unknown as R[]).sort((x, y) => Number(y.catalog_code === b.services?.catalog_code) - Number(x.catalog_code === b.services?.catalog_code));
  for (const r of rows) {
    if (r.practitioner_id === b.practitioner_id || seen.has(r.practitioner_id)) continue;
    if (!r.practitioners.active || !r.practitioners.approved || !r.practices.published || !r.practices.booking_enabled || r.practices.country !== b.practices.country) continue;
    seen.add(r.practitioner_id);
    out.push({ practitionerId: r.practitioner_id, vet: r.practitioners.display_name, practice: r.practices.name, practiceId: r.practices.id, serviceId: r.id, duration: r.duration_min, currency: r.currency, account: r.practices.stripe_status === "active" ? r.practices.stripe_account_id : null });
  }
  return out.sort((x, y) => x.vet.localeCompare(y.vet));
}

async function load(id: string): Promise<Bk> {
  const { data } = await adminClient().from("bookings").select(COLS).eq("id", id).maybeSingle();
  if (!data) throw new HttpError(404, "Appuntamento non trovato");
  return data as unknown as Bk;
}

/** GET — who the appointment can be moved to. */
export const GET = handle(async (req, ctx) => {
  await requireStaff(req);
  const b = await load((await ctx.params).id);
  return json({ booking: { starts_at: b.starts_at, type: b.type, vet: b.practitioners?.display_name ?? b.practices.name, paidOnline: b.provider === "stripe" && b.payment_status === "captured" },
    candidates: (await candidates(b)).map((c) => ({ practitionerId: c.practitionerId, vet: c.vet, practice: c.practice, serviceId: c.serviceId, canBePaid: !!c.account })) });
});

const Body = z.object({ practitionerId: z.string().uuid(), start: z.string().datetime().optional(), reason: z.string().trim().max(200).optional() });

/**
 * POST { practitionerId, start?, reason? } — staff move an appointment to another vet (Adriana, 29/12/2026: "if a vet does
 * not honour it, I move it to another one and the payment follows"). The appointment keeps its client, animal, reason
 * and price; it takes the new vet's consultation of the same kind, at the same time or at `start`. The database refuses
 * a time the new vet already has. A payment already taken follows: the first vet's share comes back and goes to the
 * new vet. If Stripe refuses that step the appointment is moved all the same and the answer says the money was not.
 * The client and both vets are told.
 */
export const POST = handle(async (req, ctx) => {
  const staff = await requireStaff(req);
  const { id } = await ctx.params;
  const body = Body.parse(await req.json());
  const db = adminClient(), b = await load(id);
  if (b.status !== "pending" && b.status !== "confirmed") throw new HttpError(409, "Si può spostare solo un appuntamento in attesa o confermato");
  const to = (await candidates(b)).find((c) => c.practitionerId === body.practitionerId);
  if (!to) throw new HttpError(400, "Questo veterinario non offre lo stesso tipo di consulto nello stesso paese");
  const paid = b.provider === "stripe" && b.payment_status === "captured" && !!b.payment_ref;
  if (paid && !to.account) throw new HttpError(409, "Il veterinario scelto non ha ancora i pagamenti Stripe attivi: il pagamento non potrebbe seguirlo");
  const start = new Date(body.start ?? b.starts_at), end = new Date(start.getTime() + to.duration * 60000);
  const { data: clash } = await db.from("bookings").select("id").eq("practitioner_id", to.practitionerId).in("status", ["pending", "confirmed"]).neq("id", id).lt("starts_at", end.toISOString()).gt("ends_at", start.toISOString()).limit(1);
  if (clash?.length) throw new HttpError(409, "Il veterinario scelto ha già un appuntamento a quell'ora: scegli un altro orario");

  const { data: won, error } = await db.from("bookings").update({
    practice_id: to.practiceId, practitioner_id: to.practitionerId, service_id: to.serviceId, starts_at: start.toISOString(), ends_at: end.toISOString(), status: "confirmed",
    video_room: null, video_url: null, reminder_24h_sent_at: null, reminder_2h_sent_at: null, proposed_start: null, proposed_end: null, proposed_at: null, proposed_note: null,
  }).eq("id", id).eq("practitioner_id", b.practitioner_id).in("status", ["pending", "confirmed"]).select("id");
  if (error) throw new HttpError(error.code === "23P01" ? 409 : 500, error.code === "23P01" ? "Il veterinario scelto ha già un appuntamento a quell'ora: scegli un altro orario" : error.message);
  if (!won?.length) throw new HttpError(409, "L'appuntamento è cambiato nel frattempo: ricarica la pagina");

  // the money follows the appointment
  let payment: "moved" | "none" | "failed" = "none", paymentError = "";
  if (paid) {
    try { await moveBookingPayout({ paymentIntentId: b.payment_ref!, bookingId: id, toAccount: to.account!, amount: b.price_cents, fee: b.commission_cents, currency: b.currency }); payment = "moved"; }
    catch (e) { payment = "failed"; paymentError = (e as Error).message.slice(0, 300); console.error("move payout", e); }
  }
  await audit(db, staff.email ?? "staff", "reassign_booking", { type: "booking", id, label: `${b.practitioners?.display_name ?? b.practices.name} → ${to.vet}` }, { reason: body.reason ?? null, from: b.practitioner_id, to: to.practitionerId, start: start.toISOString(), payment, paymentError });

  // video room for the new time, the new vet's calendar, and everybody told. None of this may undo the move.
  try {
    const full = await loadBooking(id);
    if (full) { await ensureRoom(full).catch((e) => console.error("video room", e)); await pushBookingToGoogle(full); }
    await notifyVetNewBooking(id);
    const c = COUNTRIES[b.practices.country], fmt = (l: string) => { const f = (x: string) => new Intl.DateTimeFormat(`${x}-${b.practices.country}`, { dateStyle: "full", timeStyle: "short", timeZone: b.practices.timezone }).format(start); try { return f(l); } catch { return f("en"); } };
    const svc = (l: string) => serviceLabel(b.services?.custom_name, b.type, l, b.services?.catalog_code);
    const oldVet = b.practitioners?.display_name ?? b.practices.name;
    const { data: u } = await db.auth.admin.getUserById(b.owner_id);
    if (u.user?.email) {
      const l = b.owners?.language || c?.languages[0] || "en", pathLang = c?.languages.includes(l) ? l : c?.languages[0] ?? "en";
      const m = ownerMovedEmail({ lang: l, name: b.owners?.full_name ?? "", oldVet, newVet: to.vet, when: fmt(l), service: svc(l), url: `${process.env.APP_URL}/${pathLang}/${b.practices.country.toLowerCase()}/compte` });
      await sendEmail(u.user.email, m.subject, m.html);
    }
    let oldTo = b.practices.email;
    if (!oldTo) oldTo = (await db.auth.admin.getUserById(b.practices.owner_user_id)).data.user?.email ?? null;
    if (oldTo) { const l = b.practices.email_language || c?.languages[0] || "en"; const m = vetMovedAwayEmail({ lang: l, vetName: oldVet, when: fmt(l), client: b.owners?.full_name || "—", service: svc(l) }); await sendEmail(oldTo, m.subject, m.html); }
  } catch (e) { console.error("reassign notify", e); }
  return json({ ok: true, vet: to.vet, starts_at: start.toISOString(), payment, paymentError });
});
