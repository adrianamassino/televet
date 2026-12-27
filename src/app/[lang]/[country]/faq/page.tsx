import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { COUNTRIES } from "@/lib/countries";
import { faqFor, faqLanguages, faqWithPrices } from "@/lib/faq";
import { pick } from "@/lib/pick";
import { breadcrumbLd, faqLd, ldJson, organizationLd, pageMetadata, SITE } from "@/lib/seo";
import PageHero from "@/components/PageHero";

type P = { params: Promise<{ lang: string; country: string }> };
const TITLE: Record<string, string> = { fr: "FAQ téléconseil, téléconsultation et vétérinaire à domicile | Televet", it: "FAQ: veterinario online e a domicilio | Televet", en: "FAQ: online vet advice and home-visit vets | Televet", es: "FAQ: veterinario online y a domicilio | Televet", pl: "FAQ: teleporada i wizyta domowa weterynarza | Televet", pt: "FAQ: veterinário online e ao domicílio | Televet", "pt-BR": "FAQ: veterinário online e a domicílio | Televet", de: "FAQ: Online-Tierarzt und Tierarzt für Hausbesuche | Televet", nl: "FAQ: online dierenarts en dierenarts aan huis | Televet" };
const DESC: Record<string, string> = { fr: "Toutes les réponses sur le téléconseil vétérinaire, la téléconsultation, le vétérinaire à domicile, les tarifs, le paiement et les ordonnances.", it: "Tutte le risposte su teleconsiglio veterinario, videoconsulto, veterinario a domicilio, tariffe, pagamento e ricette.", en: "Answers about veterinary tele-advice, video consultations, home-visit vets, prices, payment and prescriptions.", es: "Todas las respuestas sobre el teleconsejo veterinario, la teleconsulta, el veterinario a domicilio, los precios, el pago y las recetas.", pl: "Odpowiedzi na pytania o teleporadę weterynaryjną, telekonsultację, wizyty domowe, ceny, płatności i recepty.", pt: "Todas as respostas sobre o teleaconselhamento veterinário, a teleconsulta, o veterinário ao domicílio, os preços, o pagamento e as receitas.", "pt-BR": "Todas as respostas sobre o teleaconselhamento veterinário, a teleconsulta, o veterinário a domicílio, os preços, o pagamento e as receitas.", de: "Antworten zu tierärztlicher Videoberatung, Videosprechstunde, Hausbesuchen, Preisen, Zahlung und Rezepten.", nl: "Antwoorden over videoadvies, videoconsulten, de dierenarts aan huis, tarieven, betaling en recepten." };
const H1: Record<string, string> = { fr: "Foire aux questions", it: "Domande frequenti", en: "Frequently asked questions", es: "Preguntas frecuentes", pl: "Najczęściej zadawane pytania", pt: "Perguntas frequentes", de: "Häufige Fragen", nl: "Veelgestelde vragen" };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params;
  const { translated } = faqFor(lang);
  return pageMetadata({
    title: pick(TITLE, lang, country, "fr"), description: pick(DESC, lang, country, "fr"), lang, country: country.toUpperCase(),
    path: (l, c) => `/${l}/${c.toLowerCase()}/faq`,
    index: translated, // untranslated fallbacks are not indexed (avoid duplicate content)
  });
}

export default async function FaqPage({ params }: P) {
  const { lang, country } = await params;
  const cc = country.toUpperCase();
  if (!COUNTRIES[cc] || !COUNTRIES[cc].languages.includes(lang)) notFound();
  const { items } = await faqWithPrices(lang, cc);
  const url = `${SITE}/${lang}/${country}/faq`;
  const ld = [organizationLd(), faqLd(items), breadcrumbLd([{ name: "Televet", url: `${SITE}/${lang}/${country}/` }, { name: "FAQ", url }])];
  return (
    <main className="wrap narrow">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
      <PageHero lang={lang} country={country} photo="faq">
        <nav aria-label="breadcrumb"><a href={`/${lang}/${country}/`}>Televet</a> › FAQ</nav>
        <h1>{H1[lang] ?? H1.en}</h1>
      </PageHero>
      {items.map((x, i) => (
        <details className="qa" key={i} open={i === 0}>
          <summary>{x.q}</summary>
          <p>{x.a}</p>
        </details>
      ))}
    </main>
  );
}

export const generateStaticParams = () => faqLanguages().flatMap((l) => Object.values(COUNTRIES).filter((c) => c.languages.includes(l)).map((c) => ({ lang: l, country: c.code.toLowerCase() })));
