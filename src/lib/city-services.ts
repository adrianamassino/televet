import "server-only";
import { adminClient } from "./supabase";
import { kept } from "./kept";
import { slugify } from "./seo";

type Svc = "home" | "video" | "clinic";

/** Published practices of a country offering one kind of service, with what a town page shows. Read once a minute per
 *  server instance, and the last known list is used if the database does not answer: a town page asked by a crawler
 *  (thousands of towns, most of them without a vet) then costs no database read. The rows are shared between requests:
 *  never modify them. */
export const practicesOffering = (cc: string, svc: Svc) => kept(`city-services:${cc}:${svc}`, 60_000, async () => {
  const { data, error } = await adminClient().from("practices")
    .select("id, name, slug, headline, address, postal_code, city, languages, phone, timezone, country, booking_enabled, commission_pct, commission_fixed_cents, services!inner(type, active, price_cents, currency, online_payment), service_zones(postal_codes)")
    .eq("country", cc).eq("published", true).eq("services.type", svc).eq("services.active", true);
  if (error) throw new Error(error.message);
  return data ?? [];
}, { staleMs: 15 * 60_000, shared: true });

type Placed = { city: string | null; address: string | null; postal_code: string | null; service_zones?: { postal_codes: string[] | null }[] | null };
/** Does this practice serve the town (its own town, its address, or a postal code it travels to)? A video consultation works from anywhere. */
export const servesTown = (p: Placed, svc: Svc, city: string): boolean => svc === "video"
  || (p.city ? slugify(p.city) === city : slugify(`${p.address ?? ""} ${p.postal_code ?? ""}`).includes(city))
  || (p.service_zones ?? []).some((z) => (z.postal_codes ?? []).some((pc) => slugify(pc) === city));

/** Is there a page /{service}/{town}? Used before linking to it: a link to a town without a vet is a dead link. */
export async function townHasService(cc: string, svc: Svc, city: string): Promise<boolean> {
  try { return (await practicesOffering(cc, svc)).some((p) => servesTown(p as unknown as Placed, svc, city)); } catch { return false; }
}
