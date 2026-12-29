import { z } from "zod";
import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { notifyOwnerProposal } from "@/lib/vet-notify";

const Body = z.object({ start: z.string().datetime(), note: z.string().trim().max(500).optional() });

/**
 * POST /api/bookings/:id/propose — the vet proposes another time for an appointment that does not suit them (Adriana,
 * 29/12/2026). Nothing moves yet: the proposal waits on the booking, the client is told by e-mail and answers in their
 * account (POST /api/bookings/:id/proposal). A new proposal replaces the previous one.
 * DELETE — the vet withdraws the proposal.
 */
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const body = Body.parse(await req.json());
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, status, starts_at, ends_at, practitioner_id, practices(owner_user_id)").eq("id", id).maybeSingle();
  if (!b || (b as unknown as { practices: { owner_user_id: string } }).practices.owner_user_id !== user.id) throw new HttpError(404, "not found");
  if (b.status !== "pending" && b.status !== "confirmed") throw new HttpError(409, "not_open");
  const start = new Date(body.start), end = new Date(start.getTime() + (Date.parse(b.ends_at) - Date.parse(b.starts_at)));
  if (start.getTime() < Date.now() + 15 * 60000) throw new HttpError(400, "too_soon");
  if (start.toISOString() === new Date(b.starts_at).toISOString()) throw new HttpError(400, "same_time");
  // the proposed time must not sit on another appointment of this vet
  const { data: clash } = await db.from("bookings").select("id").eq("practitioner_id", b.practitioner_id).in("status", ["pending", "confirmed"]).neq("id", id)
    .lt("starts_at", end.toISOString()).gt("ends_at", start.toISOString()).limit(1);
  if (clash?.length) throw new HttpError(409, "slot_unavailable");
  const { error } = await db.from("bookings").update({ proposed_start: start.toISOString(), proposed_end: end.toISOString(), proposed_at: new Date().toISOString(), proposed_note: body.note || null }).eq("id", id);
  if (error) throw new HttpError(500, error.message);
  await notifyOwnerProposal(id);
  return json({ ok: true, proposed_start: start.toISOString() });
});

export const DELETE = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, practices(owner_user_id)").eq("id", id).maybeSingle();
  if (!b || (b as unknown as { practices: { owner_user_id: string } }).practices.owner_user_id !== user.id) throw new HttpError(404, "not found");
  await db.from("bookings").update({ proposed_start: null, proposed_end: null, proposed_at: null, proposed_note: null }).eq("id", id);
  return json({ ok: true });
});
