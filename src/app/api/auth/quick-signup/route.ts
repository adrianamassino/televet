import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { adminClient, handle, HttpError, json } from "@/lib/supabase";

const Body = z.object({ email: z.string().trim().toLowerCase().email().max(200), lang: z.string().max(8).optional(), country: z.string().max(4).optional() });
const BOT = /bot|crawl|spider|headless|curl|wget|python|scrapy|httpclient|go-http|java\//i;

/**
 * POST /api/auth/quick-signup — booking with an e-mail address only (Adriana, 29/12/2026: "pay first, the password and the
 * check of the address come after"). A NEW address gets an account at once and the browser is signed in; the password is
 * chosen after the payment (POST /api/auth/quick-finish). An address that already has an account is never opened this
 * way: the answer is 409 "exists" and the person signs in with their password or with Google.
 */
export const POST = handle(async (req) => {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) throw new HttpError(403, "forbidden");
  const origin = req.headers.get("origin");
  if (origin) { try { if (new URL(origin).host !== new URL(req.url).host) throw new HttpError(403, "forbidden"); } catch { throw new HttpError(403, "forbidden"); } }
  const body = Body.parse(await req.json());
  const temp = `${crypto.randomUUID()}${crypto.randomUUID()}Aa1!`;   // never shown to anyone; replaced by the person's own password
  const { data, error } = await adminClient().auth.admin.createUser({ email: body.email, password: temp, email_confirm: true, user_metadata: { quick: true } });
  if (error || !data.user) {
    if (/already|registered|exists/i.test(error?.message ?? "")) throw new HttpError(409, "exists");
    throw new HttpError(500, error?.message ?? "signup failed");
  }
  await adminClient().from("owners").upsert({ id: data.user.id, full_name: "", country: body.country?.toUpperCase() ?? null, language: body.lang ?? "fr" }, { onConflict: "id", ignoreDuplicates: true });
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: s, error: e2 } = await anon.auth.signInWithPassword({ email: body.email, password: temp });
  if (e2 || !s.session) throw new HttpError(500, e2?.message ?? "session failed");
  return json({ access_token: s.session.access_token, refresh_token: s.session.refresh_token });
});
