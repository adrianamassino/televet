import { headers } from "next/headers";
import { permanentRedirect, redirect } from "next/navigation";
import { visitorLocale } from "@/lib/visitor-locale";

export const dynamic = "force-dynamic";

export default async function Home() {
  const h = await headers();
  // A visitor that states no language (search engines send none) gets the French home for good (308): it is the page that
  // took over from the old site's home. Before, a crawler reading from the United States was sent to the American page,
  // so the old address that ranked in France led to an English page (seen 29/12/2026, two days after the move).
  if (!h.get("accept-language")) permanentRedirect("/fr/fr");
  const { lang, country } = visitorLocale(h);
  redirect(`/${lang}/${country}`);
}
