import { adminClient } from "./supabase";
import { fetchAll } from "./fetch-all";
import { faqLanguages } from "./faq";
import { blogLanguages, listPosts, postImageUrls } from "./blog";
import { kept } from "./kept";
import { builtCountries, builtDirectory, claimedNow, withClaims } from "./directory-built";
import { buildEntries, splitFiles, type Entry, type SitemapData } from "./sitemap";

/** Every clinic of the directory, for the sitemaps: from the files written at build time when they are there (no
 *  database read: 11,000 rows otherwise, by every new server instance asked for a sitemap), else from the database. */
async function directoryRows(): Promise<{ data: SitemapData["directoryCities"] }> {
  const countries = await builtCountries();
  if (countries) {
    const out: SitemapData["directoryCities"] = [];
    for (const cc of countries) {
      const dir = await builtDirectory(cc);
      if (!dir) { out.length = 0; break; }                      // a file is missing: do not publish half a directory
      for (const l of withClaims(dir.all, await claimedNow(cc))) if (l.city) out.push({ country: cc, city: l.city, slug: l.slug, address: l.address, postal_code: l.postal_code, status: l.status, updated_at: l.updated_at });
    }
    if (out.length) return { data: out };
  }
  const r = await fetchAll((f, t) => adminClient().from("directory_listings").select("country, city, slug, address, postal_code, status, updated_at").neq("status", "removed").not("city", "is", null).order("id").range(f, t));
  return { data: (r.data ?? []) as SitemapData["directoryCities"] };
}

async function load(): Promise<SitemapData> {
  const db = adminClient();
  const [{ data: countries }, { data: practices }, dir] = await Promise.all([
    db.from("countries").select("code").eq("published", true),
    (async () => {
      const q = (cols: string) => fetchAll((f, t) => db.from("practices").select(cols).eq("published", true).order("id").range(f, t));
      const r = await q("id, slug, country, city, updated_at, services(type, active), practitioners(slug, active, approved)");
      return r.error ? await q("id, slug, country, city, services(type, active), practitioners(slug, active, approved)") : r; // before migration 0017
    })(),
    directoryRows(),
  ]);
  return {
    countries: (countries ?? []).map((c) => c.code),
    faqLangs: faqLanguages(),
    blog: blogLanguages().map((lang) => ({ lang, posts: listPosts(lang).map((p) => ({ slug: p.slug, modified: p.modified || p.published, images: postImageUrls(lang, p.slug) })) })),
    practices: (practices ?? []) as unknown as SitemapData["practices"],
    directoryCities: (dir.data ?? []) as SitemapData["directoryCities"],
  };
}

/** All sitemap files, rebuilt at most every 30 minutes per server instance (Google reads the index, then each file). */
export const sitemapFiles = (): Promise<[string, Entry[]][]> => kept("sitemap-files", 30 * 60 * 1000, async () => [...splitFiles(buildEntries(await load())).entries()]);
