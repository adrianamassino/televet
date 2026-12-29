import type { Metadata } from "next";
import { adminClient } from "@/lib/supabase";
import { ZERO_DECIMAL } from "@/lib/countries";
import { clientPricer } from "@/lib/client-price";
import { isOffered, priceFloors, priceText } from "@/lib/real-prices";
import { nextSlot } from "@/lib/next-slot";
import { breadcrumbLd, faqLd, ldJson, organizationLd, pageMetadata, SITE, veterinaryCareLd } from "@/lib/seo";
import { AREAS, childrenOf, coversArea, idfArea, mainCode, type Area } from "@/lib/idf";
import PageHero from "@/components/PageHero";

/**
 * Home-visit landing pages for Paris and Île-de-France (French only, like the French service guides):
 * /fr/fr/veterinaire-a-domicile/paris, /paris-15e, /hauts-de-seine, /boulogne-billancourt …
 * Each page shows the vets who really travel to that area (their postal codes or radius), their real price and
 * next free time, then a local guide. Written as facts about the service: no invented vets, prices or reviews.
 */
const SVC = "veterinaire-a-domicile";
const crumbsOf = (a: Area): Area[] => (a.parent ? [...crumbsOf(idfArea(a.parent)!), a] : [a]);
const zip = (a: Area) => (a.kind === "arr" || a.kind === "town" ? ` (${a.codes.join(", ")})` : "");

export function idfMetadata(a: Area, n: number): Metadata {
  const title = a.kind === "region" ? "Vétérinaire à domicile en Île-de-France : Paris et banlieue, RDV en ligne"
    : `Vétérinaire à domicile ${a.at.replace(/^(à|dans les|dans le|dans l'|en) /, "")}${a.kind === "arr" || a.kind === "town" ? ` (${a.codes[0]})` : ""} : RDV en ligne, prix affiché`;
  const q = a.quartiers ? ` (${a.quartiers.slice(0, 3).join(", ")}…)` : "";
  const description = `Vétérinaire qui se déplace chez vous ${a.at}${q} : chiens, chats, NAC. ${n ? `${n} vétérinaire${n > 1 ? "s" : ""} disponible${n > 1 ? "s" : ""}, prochains créneaux et prix` : "Créneaux et prix"} affichés avant de réserver en ligne.`;
  return pageMetadata({ title: `${title} | Televet`, description, lang: "fr", country: "FR", onlyCountry: "FR", index: true, path: () => `/fr/fr/${SVC}/${a.slug}` });
}

type Row = { id: string; name: string; slug: string; headline: string | null; city: string | null; postal_code: string | null; timezone: string; booking_enabled: boolean | null; languages: string[] | null;
  services: { type: string; active: boolean; price_cents: number; currency: string; online_payment: boolean }[]; service_zones: { postal_codes: string[] | null; center_lat: number | null; center_lng: number | null; radius_km: number | null }[] };

export async function idfVets(a: Area) {
  const db = adminClient();
  const { data } = await db.from("practices")
    .select("id, name, slug, headline, city, postal_code, timezone, booking_enabled, languages, commission_pct, commission_fixed_cents, services!inner(type, active, price_cents, currency, online_payment), service_zones(postal_codes, center_lat, center_lng, radius_km)")
    .eq("country", "FR").eq("published", true).eq("services.type", "home").eq("services.active", true);
  return ((data ?? []) as unknown as Row[]).filter((p) => coversArea(a, p));
}

export default async function IdfPage({ area: a }: { area: Area }) {
  const vets = await idfVets(a), db = adminClient(), rel = "/fr/fr", root = `${SITE}${rel}`;
  const money = (c: number, cur: string) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(ZERO_DECIMAL.has(cur) ? c : c / 100);
  const rows = await Promise.all(vets.slice(0, 30).map(async (p) => {
    const pricer = await clientPricer(db, p as never);
    const prices = p.services.filter((s) => s.type === "home" && isOffered(s)).map((s) => ({ c: s.online_payment ? pricer(s.price_cents, null, s.currency) : s.price_cents, cur: s.currency })).sort((x, y) => x.c - y.c);
    const next = p.booking_enabled !== false ? await nextSlot(p.id, p.timezone, "home").catch(() => null) : null;
    return { p, from: prices[0], next };
  }));
  const low = rows.map((r) => r.from).filter(Boolean).sort((x, y) => x!.c - y!.c)[0];
  // the price of an opinion by video is the lowest one vets really offer in France; nothing is said when there is none
  const fl = await priceFloors("FR"), visio = fl.video ? priceText(fl.video, "fr-FR") : null;
  const when = (iso: string, tz: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(iso));
  const search = `${rel}/recherche?type=home&q=${encodeURIComponent(mainCode(a))}`;
  const kids = childrenOf(a.slug), near = (a.near ?? []).map(idfArea).filter(Boolean) as Area[];
  const crumbs = crumbsOf(a), here = a.at, place = a.name;

  const faq = [
    { q: `Combien coûte un vétérinaire à domicile ${here} ?`, a: low ? `Sur Televet, les visites à domicile ${here} commencent à ${money(low.c, low.cur)}. Chaque vétérinaire fixe son tarif ; le prix total, déplacement compris, est affiché avant que vous confirmiez la réservation.` : `Chaque vétérinaire fixe son tarif. Le prix total, déplacement compris, est affiché avant que vous confirmiez la réservation : vous ne payez rien de plus sans le savoir.` },
    { q: `Un vétérinaire peut-il venir aujourd'hui ${here} ?`, a: `Les créneaux libres sont affichés en temps réel. Lancez une recherche avec votre code postal${a.kind === "arr" || a.kind === "town" ? ` (${a.codes[0]})` : ""} : vous voyez tout de suite le prochain horaire disponible et pouvez réserver en ligne.` },
    { q: "Quels animaux le vétérinaire à domicile peut-il soigner ?", a: "Surtout les chiens et les chats ; certains vétérinaires voient aussi les lapins et autres NAC. Les espèces soignées sont indiquées sur le profil de chaque vétérinaire." },
    { q: "Que peut faire le vétérinaire chez moi ?", a: "Consultation et examen clinique, vaccins et rappels selon son matériel, suivi d'un animal âgé ou malade, conseils de prévention, et accompagnement de fin de vie dans le calme de la maison. Les examens qui demandent un plateau technique (radiographie, chirurgie) se font en clinique." },
    { q: "Et en cas d'urgence la nuit ou le week-end ?", a: `Difficulté à respirer, saignement important, intoxication, convulsions : allez immédiatement dans une clinique vétérinaire d'urgence. Pour un premier avis en quelques minutes, un téléconseil vétérinaire en visio est possible${visio ? ` à partir de ${visio}` : ""} ; il ne remplace pas un examen et ne donne pas d'ordonnance.` },
  ];
  const ld = [organizationLd(), breadcrumbLd([{ name: "Televet", url: `${root}/` }, { name: "Vétérinaire à domicile", url: `${root}/${SVC}` }, ...crumbs.map((c) => ({ name: c.name, url: `${root}/${SVC}/${c.slug}` }))]),
    faqLd(faq),
    { "@context": "https://schema.org", "@type": "Service", name: `Vétérinaire à domicile ${here}`, serviceType: "Visite vétérinaire à domicile", provider: { "@type": "Organization", name: "Televet", url: SITE },
      areaServed: { "@type": a.kind === "dep" || a.kind === "region" ? "AdministrativeArea" : "City", name: place, ...(a.kind === "arr" || a.kind === "town" ? { postalCode: a.codes[0] } : {}) },
      ...(low ? { offers: { "@type": "Offer", priceCurrency: low.cur, price: (ZERO_DECIMAL.has(low.cur) ? low.c : low.c / 100).toFixed(0) } } : {}) },
    ...rows.map(({ p }) => veterinaryCareLd({ name: p.name, url: `${root}/veterinaire/${p.slug}`, description: p.headline ?? undefined, city: p.city ?? undefined, postalCode: p.postal_code ?? undefined, country: "FR", languages: p.languages ?? undefined }))];

  return (
    <main className="wrap narrow svc-page idf-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
      <PageHero lang="fr" country="fr" photo="home">
        <nav aria-label="breadcrumb"><a href={`${rel}/`}>Televet</a> › <a href={`${rel}/${SVC}`}>Vétérinaire à domicile</a>{crumbs.map((c, i) => <span key={c.slug}> › {i < crumbs.length - 1 ? <a href={`${rel}/${SVC}/${c.slug}`}>{c.name}</a> : c.name}</span>)}</nav>
        <h1>Vétérinaire à domicile {here}</h1>
        <p className="lead-p">Un vétérinaire se déplace chez vous {here}{zip(a)}{a.quartiers ? `, quartiers ${a.quartiers.join(", ")}` : ""} : votre animal reste au calme, sans transport ni salle d&apos;attente. Vous choisissez l&apos;horaire en ligne et le prix est affiché avant de réserver.</p>
        <p className="link-row"><a className="btn" href={search}>Voir les vétérinaires disponibles {here}</a> <a className="btn btn-quiet" href={`${rel}/teleconsultation-veterinaire`}>Avis en visio{visio ? ` dès ${visio}` : ""}</a></p>
      </PageHero>

      {rows.length > 0 ? <>
        <h2>{rows.length} vétérinaire{rows.length > 1 ? "s" : ""} qui se déplace{rows.length > 1 ? "nt" : ""} {here}</h2>
        <ul className="vet-list">{rows.map(({ p, from, next }) => (
          <li key={p.id} className="is-online"><div>
            <h3 style={{ fontSize: 19, margin: 0 }}><a href={`${rel}/veterinaire/${p.slug}`}>{p.name}</a></h3>
            {p.headline && <p>{p.headline}</p>}
            <p className="ok-p">{[from ? `À partir de ${money(from.c, from.cur)}` : "", next ? `Prochain créneau : ${when(next.start, p.timezone)}` : ""].filter(Boolean).join(" · ")}</p></div>
            {p.booking_enabled !== false ? <a className="btn" href={`${rel}/reserver/${p.slug}`}>Réserver</a> : <a className="btn btn-ghost" href={`${rel}/veterinaire/${p.slug}`}>Voir le profil</a>}
          </li>))}</ul>
      </> : <section className="idf-empty"><h2>Disponibilités {here}</h2>
        <p>Indiquez votre adresse dans la recherche : les vétérinaires qui couvrent votre rue apparaissent avec leurs prochains créneaux. Si aucun n&apos;est disponible au moment voulu, un vétérinaire peut vous conseiller en visio dans les minutes qui suivent{visio ? `, à partir de ${visio}` : ""}.</p>
        <p><a className="btn" href={search}>Lancer la recherche</a></p></section>}

      <h2>Comment ça marche</h2>
      <ol className="svc-steps">
        <li>Indiquez votre code postal{a.kind === "arr" || a.kind === "town" ? ` (${a.codes[0]})` : ""} ou votre adresse</li>
        <li>Choisissez un vétérinaire et un horaire : le prix total est affiché</li>
        <li>Donnez les informations d&apos;accès (digicode, étage, interphone)</li>
        <li>Le vétérinaire reçoit votre adresse et l&apos;itinéraire, et vient au rendez-vous</li>
      </ol>

      <h2>Pourquoi faire venir le vétérinaire {here} ?</h2>
      <ul>
        <li><strong>Moins de stress pour l&apos;animal</strong> : pas de caisse de transport, pas de trajet, pas d&apos;odeurs de clinique. Un chat examiné chez lui est souvent plus facile à ausculter.</li>
        <li><strong>Pas de trajet {a.kind === "arr" || a.kind === "city" ? "dans Paris" : "à organiser"}</strong> : utile sans voiture{a.kind === "arr" || a.kind === "city" ? ", quand le stationnement est difficile ou qu'un grand chien ne peut pas prendre les transports" : " ou avec un grand chien difficile à transporter"}.</li>
        <li><strong>Plusieurs animaux en une visite</strong> : vaccins de toute la maison, portée de chatons ou de chiots.</li>
        <li><strong>Animaux âgés, douloureux ou anxieux</strong>, et personnes qui ne peuvent pas se déplacer.</li>
        <li><strong>Fin de vie</strong> : un accompagnement dans le calme de la maison, avec la famille.</li>
      </ul>

      <h2>Ce que le vétérinaire peut faire chez vous</h2>
      <ul><li>Consultation et examen clinique complet</li><li>Vaccins, rappels et identification selon son matériel</li><li>Suivi d&apos;un animal âgé ou malade chronique</li><li>Conseils de prévention : vermifuges, antiparasitaires, alimentation, poids</li><li>Accompagnement de fin de vie</li></ul>
      <p>Les actes qui demandent un plateau technique (radiographie, échographie avancée, chirurgie, hospitalisation) se font en clinique : le vétérinaire vous oriente si besoin.</p>

      <h2>Prix d&apos;une visite à domicile {here}</h2>
      <p>{low ? `Les visites à domicile ${here} commencent à ${money(low.c, low.cur)} sur Televet. ` : ""}Chaque vétérinaire fixe son tarif ; le déplacement est compris, ou indiqué à part si vous êtes en limite de sa zone. Tout est affiché avant la réservation et le paiement se fait en ligne, de façon sécurisée.</p>

      {a.quartiers && <><h2>Quartiers desservis {here}</h2><p>{a.quartiers.join(" · ")} — code postal {a.codes.join(", ")}.</p></>}
      {kids.length > 0 && <><h2>{a.kind === "region" ? "Paris et départements d'Île-de-France" : a.kind === "city" ? "Vétérinaire à domicile par arrondissement" : `Villes ${a.at}`}</h2>
        <ul className="svc-towns">{kids.map((k) => <li key={k.slug}><a href={`${rel}/${SVC}/${k.slug}`}>{k.name}</a></li>)}</ul></>}
      {a.kind === "region" && <><h2>Villes d&apos;Île-de-France</h2><ul className="svc-towns">{AREAS.filter((x) => x.kind === "town").map((k) => <li key={k.slug}><a href={`${rel}/${SVC}/${k.slug}`}>{k.name}</a></li>)}</ul></>}
      {near.length > 0 && <><h2>À proximité</h2><ul className="svc-towns">{near.map((k) => <li key={k.slug}><a href={`${rel}/${SVC}/${k.slug}`}>Vétérinaire à domicile {k.at}</a></li>)}</ul></>}

      <h2>Questions fréquentes</h2>
      {faq.map((f) => <details key={f.q} className="svc-faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}
      <p className="sr-urgent" style={{ marginTop: 24 }}>Urgence (difficulté à respirer, saignement, intoxication, convulsions) : allez immédiatement dans une clinique vétérinaire d&apos;urgence. Une visite à domicile ne remplace pas les soins urgents.</p>
      <p><a href={`${rel}/blog/${encodeURIComponent("consultation-vétérinaires-à-domicile-urgences-tout-savoir")}`}>Guide complet : tout savoir sur le vétérinaire à domicile →</a></p>
    </main>
  );
}
