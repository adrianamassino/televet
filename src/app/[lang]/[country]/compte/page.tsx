import OwnerAccount from "@/components/OwnerAccount";
import { pick } from "@/lib/pick";

export const dynamic = "force-dynamic";
const TITLE: Record<string, string> = { fr: "Mon compte", it: "Il mio account", en: "My account", es: "Mi cuenta", pl: "Moje konto", pt: "A minha conta", "pt-BR": "Minha conta", de: "Mein Konto", nl: "Mijn account" };

export async function generateMetadata({ params }: { params: Promise<{ lang: string; country: string }> }) {
  const { lang, country } = await params;
  return { title: `${pick(TITLE, lang, country)} · Televet`, robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ lang: string; country: string }> }) {
  const { lang, country } = await params;
  return <main className="narrow"><h1>{pick(TITLE, lang, country)}</h1><OwnerAccount lang={lang} country={country} /></main>;
}
