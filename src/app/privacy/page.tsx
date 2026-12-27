import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { visitorLocale } from "@/lib/visitor-locale";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: true } };

/**
 * Language-neutral address of the legal page, for places that accept a single link for every country
 * (Google sign-in consent screen, app stores, e-mails): each visitor is sent to the page in their own language.
 */
export default async function Page() {
  const { lang, country } = visitorLocale(await headers());
  redirect(`/${lang}/${country}/legal/privacy`);
}
