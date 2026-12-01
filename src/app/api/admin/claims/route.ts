import { adminClient, handle, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { emailMatchesWebsite } from "@/lib/directory";

/** GET /api/admin/claims?status=pending — activation requests with what the team needs to check them. */
export const GET = handle(async (req) => {
  await requireStaff(req);
  const status = new URL(req.url).searchParams.get("status") ?? "pending";
  const db = adminClient();
  const { data: claims } = await db.from("listing_claims").select("id, listing_id, user_id, method, email, order_number, status, note, created_at, reviewed_at").eq("status", status).order("created_at", { ascending: false }).limit(200);
  const ids = [...new Set((claims ?? []).map((c) => c.listing_id))];
  const { data: listings } = ids.length ? await db.from("directory_listings").select("id, name, address, postal_code, city, country, phone, website, slug, source").in("id", ids) : { data: [] };
  const L = new Map((listings ?? []).map((l) => [l.id, l]));
  const items = await Promise.all((claims ?? []).map(async (c) => {
    const l = L.get(c.listing_id) ?? null;
    let email = c.email as string | null;
    if (!email) { const { data } = await db.auth.admin.getUserById(c.user_id); email = data.user?.email ?? null; }
    const domain = email?.split("@")[1] ?? "";
    const free = /^(gmail|googlemail|yahoo|hotmail|outlook|live|icloud|me|orange|wanadoo|free|sfr|laposte|libero|alice|tiscali|virgilio|gmx|web|proton|protonmail)\./.test(domain);
    return { ...c, email, listing: l, sameDomain: !!(email && l?.website && emailMatchesWebsite(email, l.website)), freeMail: free };
  }));
  return json({ items });
});
