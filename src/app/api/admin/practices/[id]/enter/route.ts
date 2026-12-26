import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { audit } from "@/lib/admin-data";

/**
 * POST /api/admin/practices/:id/enter — Televet staff open the pro area as the clinic owner (support, checks after an import).
 * Returns a single-use sign-in token for the owner's account (valid for a short time); every use is written to the admin log.
 */
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const staff = await requireStaff(req);
  const db = adminClient();
  const { data: p } = await db.from("practices").select("id, name, country, owner_user_id, email_language").eq("id", id).single();
  if (!p) throw new HttpError(404, "not found");
  const { data: u } = await db.auth.admin.getUserById(p.owner_user_id);
  const email = u.user?.email;
  if (!email) throw new HttpError(409, "the clinic owner has no e-mail");
  const { data: link, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !link.properties?.hashed_token) throw new HttpError(500, error?.message ?? "could not create the sign-in token");
  await audit(db, staff.email ?? staff.id, "enter_as_clinic", { type: "practice", id: p.id, label: p.name }, { owner: email });
  const lang = p.email_language ?? "fr";
  return json({ token: link.properties.hashed_token, email, next: `/${lang}/${p.country.toLowerCase()}/pro/dashboard` });
});
