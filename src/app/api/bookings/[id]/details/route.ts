import { z } from "zod";
import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { releaseDetails } from "@/lib/booking-details";

const Body = z.object({
  petId: z.string().uuid().optional(),
  newPet: z.object({ name: z.string().trim().min(1).max(80), species: z.string().min(1).max(40) }).optional(),
  motive: z.string().max(1000).optional(),
  transcriptConsent: z.boolean().optional(),
});

/**
 * POST /api/bookings/:id/details — after the payment the client says which animal the appointment is for (one of
 * theirs, or a new one) and why. The vet is then told and, when the vet confirms automatically, the appointment is confirmed.
 */
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const body = Body.parse(await req.json());
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, owner_id, status, type").eq("id", id).maybeSingle();
  if (!b || b.owner_id !== user.id) throw new HttpError(404, "not found");
  if (b.status !== "pending" && b.status !== "confirmed") throw new HttpError(409, "not_open");
  let petId = body.petId ?? null;
  if (petId) {
    const { data: pet } = await db.from("pets").select("id").eq("id", petId).eq("owner_id", user.id).maybeSingle();
    if (!pet) throw new HttpError(400, "invalid pet");
  } else if (body.newPet) {
    const { data: pet, error } = await db.from("pets").insert({ owner_id: user.id, name: body.newPet.name, species: body.newPet.species }).select("id").single();
    if (error || !pet) throw new HttpError(500, error?.message ?? "pet");
    petId = pet.id;
  } else throw new HttpError(400, "pet_required");
  const patch: Record<string, unknown> = { pet_id: petId, motive: body.motive?.trim() || null };
  if (b.type === "video" && body.transcriptConsent !== undefined) patch.transcript_consent = body.transcriptConsent;
  const { error } = await db.from("bookings").update(patch).eq("id", id);
  if (error) throw new HttpError(500, error.message);
  await releaseDetails(id);
  const { data: now } = await db.from("bookings").select("status").eq("id", id).maybeSingle();
  return json({ ok: true, petId, status: now?.status ?? b.status });
});
