import { z } from "zod";
import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { notifyVetProposalAnswer } from "@/lib/vet-notify";
import { moveBookingInGoogle } from "@/lib/calendar/push";

const Body = z.object({ accept: z.boolean() });
const CLEAR = { proposed_start: null, proposed_end: null, proposed_at: null, proposed_note: null };

/**
 * POST /api/bookings/:id/proposal — the client answers the time proposed by the vet.
 * accept: the appointment moves to the proposed time (the database refuses it if another appointment took that time
 * meanwhile), the reminders start again, the vet's calendar follows. Otherwise the appointment stays where it was.
 * Either way the vet is told. Nothing moves on the payment.
 */
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const { accept } = Body.parse(await req.json());
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, owner_id, status, practitioner_id, proposed_start, proposed_end").eq("id", id).maybeSingle();
  if (!b || b.owner_id !== user.id) throw new HttpError(404, "not found");
  if (!b.proposed_start || !b.proposed_end) throw new HttpError(409, "no_proposal");
  if (b.status !== "pending" && b.status !== "confirmed") throw new HttpError(409, "not_open");
  if (!accept) {
    await db.from("bookings").update(CLEAR).eq("id", id);
    await notifyVetProposalAnswer(id, false);
    return json({ ok: true, moved: false });
  }
  if (Date.parse(b.proposed_start) < Date.now()) { await db.from("bookings").update(CLEAR).eq("id", id); throw new HttpError(409, "proposal_expired"); }
  const { data: won, error } = await db.from("bookings").update({ starts_at: b.proposed_start, ends_at: b.proposed_end, reminder_24h_sent_at: null, reminder_2h_sent_at: null, ...CLEAR })
    .eq("id", id).eq("proposed_start", b.proposed_start).select("id");
  if (error) throw new HttpError(error.code === "23P01" ? 409 : 500, error.code === "23P01" ? "slot_unavailable" : error.message);
  if (!won?.length) throw new HttpError(409, "no_proposal");
  await moveBookingInGoogle(id, b.practitioner_id, new Date(b.proposed_start), new Date(b.proposed_end));
  await notifyVetProposalAnswer(id, true);
  return json({ ok: true, moved: true, starts_at: b.proposed_start, ends_at: b.proposed_end });
});
