import { adminClient } from "./supabase";
import { sendEmail } from "./notify";
import { pushBooking } from "./push";
import { COUNTRIES, ZERO_DECIMAL } from "./countries";
import { serviceLabel, vetBookingEmail, vetCancelledEmail, vetRescheduleEmail, ownerProposalEmail, vetProposalAnswerEmail } from "./email/templates";
import { directionsUrl } from "./travel";

type Row = {
  id: string; status: string; type: string; starts_at: string; address: string | null; access_notes: string | null; motive: string | null;
  price_cents: number; currency: string; travel_min?: number | null;
  practices: { name: string; country: string; timezone: string; email: string | null; email_language: string | null; owner_user_id: string } | null;
  practitioners: { display_name: string } | null; services: { custom_name: string | null; catalog_code?: string | null } | null;
  owners: { full_name: string | null; phone: string | null } | null; pets: { name: string; species: string } | null;
};
const COLS = "id, status, type, starts_at, address, access_notes, motive, price_cents, currency, practices(name, country, timezone, email, email_language, owner_user_id), practitioners(display_name), services(custom_name, catalog_code), owners(full_name, phone), pets(name, species)";

/**
 * Tells the vet about a booking that just became visible to them: a request to accept or decline, or an appointment already
 * confirmed automatically. Phone notification (Televet Pro app) and e-mail; a home visit carries the address with a Google Maps
 * directions link. Never throws: a failed notification must not break a booking.
 */
export async function notifyVetNewBooking(bookingId: string): Promise<void> {
  try {
    const db = adminClient();
    let { data } = await db.from("bookings").select(`${COLS}, travel_min`).eq("id", bookingId).maybeSingle();
    if (!data) ({ data } = await db.from("bookings").select(COLS).eq("id", bookingId).maybeSingle()); // database not updated yet (migration 0016)
    const b = data as unknown as Row | null;
    if (!b || !b.practices || (b.status !== "pending" && b.status !== "confirmed")) return;
    const kind = b.status === "pending" ? "request" : "booked";
    await pushBooking(bookingId, kind === "request" ? "vet_request" : "vet_booked");

    const p = b.practices, c = COUNTRIES[p.country];
    let to = p.email;
    if (!to) to = (await db.auth.admin.getUserById(p.owner_user_id)).data.user?.email ?? null;
    if (!to) return;
    const lang = p.email_language || c?.languages[0] || "en", pathLang = c?.languages[0] ?? "en";
    const fmt = (l: string) => new Intl.DateTimeFormat(`${l}-${p.country}`, { dateStyle: "full", timeStyle: "short", timeZone: p.timezone }).format(new Date(b.starts_at));
    let when: string; try { when = fmt(lang); } catch { when = fmt("en"); }
    const home = b.type === "home" && !!b.address;
    const m = vetBookingEmail({
      lang, kind, vetName: b.practitioners?.display_name ?? p.name, when,
      client: b.owners?.full_name || "—", phone: b.owners?.phone, pet: b.pets ? `${b.pets.name} (${b.pets.species})` : null,
      service: serviceLabel(b.services?.custom_name, b.type, lang, b.services?.catalog_code), motive: b.motive,
      price: new Intl.NumberFormat(lang, { style: "currency", currency: b.currency }).format(ZERO_DECIMAL.has(b.currency) ? b.price_cents : b.price_cents / 100),
      address: home ? b.address : null, accessNotes: home ? b.access_notes : null, mapsUrl: home ? directionsUrl(b.address!) : null, travelMin: home ? b.travel_min ?? null : null,
      dashboardUrl: `${process.env.APP_URL}/${pathLang}/${p.country.toLowerCase()}/pro/dashboard`,
    });
    await sendEmail(to, m.subject, m.html);
  } catch (e) { console.error("vet notify", e); }
}

/** Tells the vet by e-mail that the owner cancelled a confirmed appointment (the app notification is sent by the caller). Never throws. */
export async function notifyVetCancelled(bookingId: string): Promise<void> {
  try {
    const db = adminClient();
    const { data } = await db.from("bookings").select(`${COLS}, payment_status`).eq("id", bookingId).maybeSingle();
    const b = data as unknown as (Row & { payment_status: string }) | null;
    if (!b || !b.practices || b.status !== "cancelled") return;
    const p = b.practices, c = COUNTRIES[p.country];
    let to = p.email;
    if (!to) to = (await db.auth.admin.getUserById(p.owner_user_id)).data.user?.email ?? null;
    if (!to) return;
    const lang = p.email_language || c?.languages[0] || "en", pathLang = c?.languages[0] ?? "en";
    const fmt = (l: string) => new Intl.DateTimeFormat(`${l}-${p.country}`, { dateStyle: "full", timeStyle: "short", timeZone: p.timezone }).format(new Date(b.starts_at));
    let when: string; try { when = fmt(lang); } catch { when = fmt("en"); }
    const m = vetCancelledEmail({
      lang, vetName: b.practitioners?.display_name ?? p.name, when, client: b.owners?.full_name || "—", pet: b.pets ? `${b.pets.name} (${b.pets.species})` : null,
      service: serviceLabel(b.services?.custom_name, b.type, lang, b.services?.catalog_code), paidOnline: b.payment_status === "captured" || b.payment_status === "authorized",
      dashboardUrl: `${process.env.APP_URL}/${pathLang}/${p.country.toLowerCase()}/pro/dashboard`,
    });
    await sendEmail(to, m.subject, m.html);
  } catch (e) { console.error("vet cancel notify", e); }
}

/** Tells Televet staff that a cancelled appointment paid online is waiting for a refund decision. Never throws. */
export async function notifyStaffRefundWaiting(bookingId: string): Promise<void> {
  try {
    const { data } = await adminClient().from("bookings").select(COLS).eq("id", bookingId).maybeSingle();
    const b = data as unknown as Row | null;
    if (!b || !b.practices) return;
    const amount = new Intl.NumberFormat("it", { style: "currency", currency: b.currency }).format(ZERO_DECIMAL.has(b.currency) ? b.price_cents : b.price_cents / 100);
    const when = new Intl.DateTimeFormat("it-IT", { dateStyle: "full", timeStyle: "short", timeZone: b.practices.timezone }).format(new Date(b.starts_at));
    const esc = (x: string) => x.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!));
    await sendEmail(process.env.CONTACT_TO || "contact@televet.co", `[Televet] Rimborso da approvare · ${amount}`,
      `<p>Un cliente ha annullato un appuntamento confermato e pagato online. Il rimborso non parte da solo: va approvato.</p>
<p><b>${esc(b.practices.name)}</b> · ${esc(b.practitioners?.display_name ?? "")}<br>${esc(when)}<br>Cliente: ${esc(b.owners?.full_name || "—")}<br>Importo: ${esc(amount)}</p>
<p><a href="${process.env.APP_URL}/admin/bookings">Apri gli appuntamenti nell'admin</a> e premi «Approva rimborso».</p>`);
  } catch (e) { console.error("refund notice", e); }
}

/** Tells the vet (copy to Televet staff) that the owner asks to move a confirmed appointment. Never throws. */
export async function notifyRescheduleRequest(bookingId: string, ownerEmail: string | null): Promise<void> {
  try {
    const db = adminClient();
    const { data } = await db.from("bookings").select(COLS).eq("id", bookingId).maybeSingle();
    const b = data as unknown as Row | null;
    if (!b || !b.practices || b.status !== "confirmed") return;
    const p = b.practices, c = COUNTRIES[p.country];
    let to = p.email;
    if (!to) to = (await db.auth.admin.getUserById(p.owner_user_id)).data.user?.email ?? null;
    const lang = p.email_language || c?.languages[0] || "en", pathLang = c?.languages[0] ?? "en";
    const fmt = (l: string) => new Intl.DateTimeFormat(`${l}-${p.country}`, { dateStyle: "full", timeStyle: "short", timeZone: p.timezone }).format(new Date(b.starts_at));
    let when: string; try { when = fmt(lang); } catch { when = fmt("en"); }
    const m = vetRescheduleEmail({
      lang, vetName: b.practitioners?.display_name ?? p.name, when, client: b.owners?.full_name || "—", contact: [b.owners?.phone, ownerEmail].filter(Boolean).join(" · "),
      pet: b.pets ? `${b.pets.name} (${b.pets.species})` : null, service: serviceLabel(b.services?.custom_name, b.type, lang, b.services?.catalog_code),
      dashboardUrl: `${process.env.APP_URL}/${pathLang}/${p.country.toLowerCase()}/pro/dashboard`,
    });
    if (to) await sendEmail(to, m.subject, m.html);
    await sendEmail(process.env.CONTACT_TO || "contact@televet.co", `[Televet] ${m.subject} · ${p.name}`, m.html);
  } catch (e) { console.error("reschedule notify", e); }
}

/** The vet proposed another time: the owner is told by e-mail, with both times and a button to answer in their account. Never throws. */
export async function notifyOwnerProposal(bookingId: string): Promise<void> {
  try {
    const db = adminClient();
    const { data } = await db.from("bookings").select(`${COLS}, owner_id, proposed_start, proposed_note`).eq("id", bookingId).maybeSingle();
    const b = data as unknown as (Row & { owner_id: string; proposed_start: string | null; proposed_note: string | null }) | null;
    if (!b || !b.practices || !b.proposed_start) return;
    const p = b.practices, c = COUNTRIES[p.country];
    const { data: u } = await db.auth.admin.getUserById(b.owner_id);
    const to = u.user?.email; if (!to) return;
    const { data: o } = await db.from("owners").select("language, full_name").eq("id", b.owner_id).maybeSingle();
    const lang = o?.language || c?.languages[0] || "en", pathLang = c?.languages.includes(lang) ? lang : c?.languages[0] ?? "en";
    const fmt = (iso: string) => { const f = (l: string) => new Intl.DateTimeFormat(`${l}-${p.country}`, { dateStyle: "full", timeStyle: "short", timeZone: p.timezone }).format(new Date(iso)); try { return f(lang); } catch { return f("en"); } };
    const m = ownerProposalEmail({ lang, name: o?.full_name || (u.user?.user_metadata as { full_name?: string } | null)?.full_name || "", practice: b.practitioners?.display_name ?? p.name, now: fmt(b.starts_at), next: fmt(b.proposed_start),
      note: b.proposed_note, service: serviceLabel(b.services?.custom_name, b.type, lang, b.services?.catalog_code), url: `${process.env.APP_URL}/${pathLang}/${p.country.toLowerCase()}/compte` });
    await sendEmail(to, m.subject, m.html);
  } catch (e) { console.error("proposal notify", e); }
}

/** The owner answered the vet's proposal: the vet is told the appointment moved, to the proposed time (accepted) or to another free time the owner chose. Never throws. */
export async function notifyVetProposalAnswer(bookingId: string, accepted: boolean): Promise<void> {
  try {
    const db = adminClient();
    const { data } = await db.from("bookings").select(COLS).eq("id", bookingId).maybeSingle();
    const b = data as unknown as Row | null;
    if (!b || !b.practices) return;
    const p = b.practices, c = COUNTRIES[p.country];
    let to = p.email;
    if (!to) to = (await db.auth.admin.getUserById(p.owner_user_id)).data.user?.email ?? null;
    if (!to) return;
    const lang = p.email_language || c?.languages[0] || "en", pathLang = c?.languages[0] ?? "en";
    const fmt = (l: string) => new Intl.DateTimeFormat(`${l}-${p.country}`, { dateStyle: "full", timeStyle: "short", timeZone: p.timezone }).format(new Date(b.starts_at));
    let when: string; try { when = fmt(lang); } catch { when = fmt("en"); }
    const m = vetProposalAnswerEmail({ lang, vetName: b.practitioners?.display_name ?? p.name, accepted, when, client: b.owners?.full_name || "—",
      service: serviceLabel(b.services?.custom_name, b.type, lang, b.services?.catalog_code), dashboardUrl: `${process.env.APP_URL}/${pathLang}/${p.country.toLowerCase()}/pro/dashboard` });
    await sendEmail(to, m.subject, m.html);
  } catch (e) { console.error("proposal answer notify", e); }
}
