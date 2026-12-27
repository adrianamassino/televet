import { COUNTRIES } from "@/lib/countries";
import { adminClient } from "@/lib/supabase";
import { kept } from "@/lib/kept";
import { faqLanguages } from "@/lib/faq";
import { blogLanguages, listPosts } from "@/lib/blog";
import { cityCounts } from "@/lib/site-links";
import { priceFloors, type Floors } from "@/lib/real-prices";
import { buildLlms, type LlmsPractice } from "@/lib/llms";

export const dynamic = "force-dynamic";
/**
 * /llms.txt — what Televet is and where its pages are, for AI assistants and answer engines (see src/lib/llms.ts).
 * Built from the site's own data, read at most once every ten minutes per server instance; the last known text is
 * served for six hours if the database does not answer.
 */
export async function GET() {
  const text = await kept("llms.txt", 10 * 60_000, async () => {
    const db = adminClient();
    const [countries, practices] = await Promise.all([
      db.from("countries").select("code").eq("published", true),
      db.from("practices").select("name, slug, country, city, booking_enabled, services(type, active)").eq("published", true).order("name").limit(1000),
    ]);
    if (countries.error) throw new Error(countries.error.message);
    if (practices.error) throw new Error(practices.error.message);
    const open = (countries.data ?? []).map((c) => c.code as string).filter((c) => COUNTRIES[c]);
    const floors: Record<string, Floors> = {}, directory: string[] = [];
    for (const cc of open) { floors[cc] = await priceFloors(cc); if ((await cityCounts(cc)).length) directory.push(cc); }
    return buildLlms({
      countries: open, floors, directory, practices: (practices.data ?? []) as unknown as LlmsPractice[],
      posts: Object.fromEntries(blogLanguages().map((l) => [l, listPosts(l).length])), faqLangs: faqLanguages(),
    });
  }, { staleMs: 6 * 3600_000 });
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
