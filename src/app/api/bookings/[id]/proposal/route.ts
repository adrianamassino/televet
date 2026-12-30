import { z } from "zod";
import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { notifyVetProposalAnswer } from "@/lib/vet-notify";
import { moveBookingInGoogle } from "@/lib/calendar/push";
import { computeSlots, filterWeekdays } from "@/lib/availability";
import { busyFor } from "@/lib/busy";

const Body = z.union([z.object({ accept: z.literal(true) }), z.object({ start: z.string().datetime() })]);
const CLEAR = { proposed_start: null, proposed_end: null, proposed_at: null, proposed_note: null };

/**
 * POST /api/bookings/:id/proposal — the client answers the time proposed by the vet.
 * { accept: true }: the appointment moves to the proposed time.
 * { start }: the client picks another time among the vet's free times (Adriana, 29/12/2026: "keeping the current time
 * makes no sense, the vet is not available then"): the appointment moves there at once, since the time is one the vet
 * offers. In both cases the database refuses a time another appointment took meanwhile, the reminders start again, the
 * vet's calendar follows and the vet is told. Nothing moves on the payment.
 */
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const body = Body.parse(await req.json());
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, owner_id, status, type, starts_at, ends_at, practitioner_id, service_id, proposed_start, proposed_end, practices(timezone)").eq("id", id).maybeSingle();
  if (!b || b.owner_id !== user.id) throw new HttpError(404, "not found");
  if (!b.proposed_start || !b.proposed_end) throw new HttpError(409, "no_proposal");
  if (b.status !== "pending" && b.status !== "confirmed") throw new HttpError(409, "not_open");
  let start: string, end: string;
  if ("accept" in body) {
    if (Date.parse(b.proposed_start) < Date.now()) throw new HttpError(409, "proposal_expired");
    start = b.proposed_start; end = b.proposed_end;
  } else {
    // one of the vet's free times, worked out as on the booking page
    const dur = Math.round((Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000), s0 = new Date(body.start);
    const [{ data: svc }, { data: prac }, { data: rules }] = await Promise.all([
      db.from("services").select("weekdays").eq("id", b.service_id).maybeSingle(),
      db.from("practitioners").select("lead_time_min").eq("id", b.practitioner_id).maybeSingle(),
      db.from("opening_rules").select("weekday, start_time, end_time, slot_min").eq("practitioner_id", b.practitioner_id),
    ]);
    const from = new Date(s0.getTime() - 86400000), tz = (b as unknown as { practices: { timezone: string } }).practices.timezone;
    const free = filterWeekdays(computeSlots({ rules: rules ?? [], timeZone: tz, durationMin: dur, from, days: 3, busy: await busyFor(b.practitioner_id, from, new Date(s0.getTime() + 2 * 86400000), b.type === "home"), leadTimeMin: prac?.lead_time_min ?? 120 }), svc?.weekdays ?? null);
    if (!free.some((x) => x.start === s0.toISOString())) throw new HttpError(409, "slot_unavailable");
    start = s0.toISOString(); end = new Date(s0.getTime() + dur * 60000).toISOString();
  }
  const { data: won, error } = await db.from("bookings").update({ starts_at: start, ends_at: end, reminder_24h_sent_at: null, reminder_2h_sent_at: null, ...CLEAR })
    .eq("id", id).eq("proposed_start", b.proposed_start).select("id");
  if (error) throw new HttpError(error.code === "23P01" ? 409 : 500, error.code === "23P01" ? "slot_unavailable" : error.message);
  if (!won?.length) throw new HttpError(409, "no_proposal");
  await moveBookingInGoogle(id, b.practitioner_id, new Date(start), new Date(end));
  await notifyVetProposalAnswer(id, "accept" in body);
  return json({ ok: true, moved: true, starts_at: start, ends_at: end });
});
