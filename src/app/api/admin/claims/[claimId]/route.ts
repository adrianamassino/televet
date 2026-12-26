import { z } from "zod";
import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { approveClaim } from "@/lib/directory-claims";
import { sendEmail } from "@/lib/notify";

/** POST /api/admin/claims/:claimId { approve, note } — Televet team reviews document-based claims (ADMIN_EMAILS). */
export const POST = handle(async (req, ctx) => {
  const { claimId } = await ctx.params;
  const user = await requireStaff(req);
  const { approve, note } = z.object({ approve: z.boolean(), note: z.string().max(500).optional() }).parse(await req.json());
  const db = adminClient();
  const { data: c } = await db.from("listing_claims").select("id, listing_id, user_id, status, email").eq("id", claimId).single();
  if (!c || c.status !== "pending") throw new HttpError(404, "not found");
  if (approve) await approveClaim(claimId, c.listing_id, c.user_id, user.id);
  else { await db.from("listing_claims").update({ status: "rejected", note: note ?? null, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", claimId); await db.from("directory_listings").update({ status: "unclaimed" }).eq("id", c.listing_id).eq("status", "claim_pending"); }
  // tell the vet (the request page promises an e-mail)
  try {
    const { data: l } = await db.from("directory_listings").select("name").eq("id", c.listing_id).single();
    const to = c.email ?? (await db.auth.admin.getUserById(c.user_id)).data.user?.email;
    const name = (l?.name ?? "").replace(/[<>&]/g, "");
    if (to) await sendEmail(to, approve ? `Televet · ${name} est activée` : `Televet · votre demande pour ${name}`,
      approve ? `<p>Bonne nouvelle : votre demande pour <b>${name}</b> est validée.</p><p>Connectez-vous à votre espace pro pour compléter le profil, vos horaires et vos consultations : <a href="https://televet.co/fr/fr/pro/dashboard">televet.co</a></p><p>— L'équipe Televet · Your request for ${name} is approved: sign in to your pro area to complete the profile.</p>`
        : `<p>Nous n'avons pas pu confirmer que cette adresse e-mail appartient à <b>${name}</b>.</p><p>Répondez à ce message avec une adresse professionnelle de la clinique ou votre numéro d'inscription à l'Ordre, et nous reprenons la vérification.</p><p>— L'équipe Televet · We could not confirm this e-mail belongs to ${name}: reply with a clinic address or your registration number.</p>`);
  } catch { /* the decision stands even if the e-mail fails */ }
  return json({ ok: true });
});
