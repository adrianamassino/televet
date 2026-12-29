import { z } from "zod";
import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";

const Body = z.object({ name: z.string().trim().max(120).optional(), email: z.string().trim().toLowerCase().email().max(200).optional(), password: z.string().min(8).max(200).optional() });

/**
 * POST /api/auth/quick-finish — after the payment, an account opened with an e-mail only (quick-signup) gets its name,
 * its password, and the person confirms the address is right (they can correct a typo; no code is sent). Only for such
 * accounts, and only until the password is chosen. Any signed-in owner may use it to set their name.
 */
export const POST = handle(async (req) => {
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const body = Body.parse(await req.json());
  const db = adminClient();
  if (body.name) await db.from("owners").upsert({ id: user.id, full_name: body.name }, { onConflict: "id" });
  const quick = (user.user_metadata as { quick?: boolean } | null)?.quick === true;
  if (quick && (body.password || body.email)) {
    const patch: { password?: string; email?: string; email_confirm?: boolean; user_metadata: Record<string, unknown> } = { user_metadata: { ...(user.user_metadata ?? {}), quick: !body.password, ...(body.name ? { full_name: body.name } : {}) } };
    if (body.password) patch.password = body.password;
    if (body.email && body.email !== (user.email ?? "").toLowerCase()) { patch.email = body.email; patch.email_confirm = true; }
    const { error } = await db.auth.admin.updateUserById(user.id, patch);
    if (error) throw new HttpError(/already|registered|exists/i.test(error.message) ? 409 : 400, /already|registered|exists/i.test(error.message) ? "exists" : error.message);
  } else if (body.name) {
    await db.auth.admin.updateUserById(user.id, { user_metadata: { ...(user.user_metadata ?? {}), full_name: body.name } }).catch(() => undefined);
  }
  return json({ ok: true, email: body.email ?? user.email });
});
