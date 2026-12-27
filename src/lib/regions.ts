import "server-only";
import GENERATED from "../generated/country-towns.json";
import { adminClient } from "./supabase";
import { fetchAll } from "./fetch-all";
import { kept } from "./kept";
import { brazilian } from "./brazilian";
import { fromRows, listedTowns, regionsOf, withMainTowns, type Placed, type Region, type Town, type TownRow } from "./geo/place";

export { regionOfPoint, regionsOf } from "./geo/place";
export type { Region, Town } from "./geo/place";
export const regionBySlug = (cc: string, slug: string) => regionsOf(cc).find((r) => r.slug === slug);
export const regionName = (r: Region, lang: string) => r.names?.[lang] ?? r.name;

/** The towns of the directory, written when the site is built (scripts/build-country-towns.ts). */
const BUILT = GENERATED as unknown as Record<string, TownRow[]>;
const FROM_BUILD = new Map<string, Town[]>();

/**
 * Every town of a country: those with listed clinics plus the main towns of each area.
 *
 * Taken from the list written at build time, with no database read. Reading the directory while the site ran meant
 * 7,000 rows and a point-in-area test for each, done again by every new server instance: on 27/12/2026 that was 200
 * reads of 1,000 rows in five minutes, on a database already slowed by crawlers. Only when the built list has nothing
 * for the country (first build, database unreachable at build time) is the directory read here, at most twice a day
 * per server instance.
 */
export async function countryTowns(country: string): Promise<Town[]> {
  const cc = country.toUpperCase();
  const built = BUILT[cc];
  if (built?.length) {
    let t = FROM_BUILD.get(cc);
    if (!t) { t = withMainTowns(cc, fromRows(built)); FROM_BUILD.set(cc, t); }
    return t;
  }
  try {
    return await kept(`country-towns:${cc}`, 12 * 3600 * 1000, async () => {
      const { data, error } = await fetchAll<Placed>((f, t) =>
        adminClient().from("directory_listings").select("city, lat, lng").eq("country", cc).neq("status", "removed").order("id").range(f, t));
      if (error) throw error;
      return withMainTowns(cc, listedTowns(cc, data));
    });
  } catch { return withMainTowns(cc, []); } // directory unavailable: main towns only, and nothing is kept
}

export const AREA_COPY: Record<string, { byArea: string; towns: string; other: string; none: string; soon: (c: string) => string; clinics: (n: number) => string; lead: (a: string) => string }> = {
  fr: { byArea: "Vétérinaires par région", towns: "Villes", other: "Autres zones", none: "Aucune clinique répertoriée pour le moment dans cette zone. Un vétérinaire en visio peut déjà vous conseiller.", soon: (c) => `Aucune clinique n'est encore répertoriée à ${c}. Vous pouvez déjà consulter un vétérinaire en visio ou demander une visite à domicile.`, clinics: (n) => `${n} clinique${n > 1 ? "s" : ""}`, lead: (a) => `Trouvez un vétérinaire en ${a} : cliniques ville par ville, vétérinaires à domicile et consultation en visio.` },
  it: { byArea: "Veterinari per zona", towns: "Città e comuni", other: "Altre zone", none: "Nessuna clinica in elenco per ora in questa zona. Un veterinario online può già consigliarti.", soon: (c) => `Nessuna clinica è ancora in elenco a ${c}. Puoi già parlare con un veterinario online o chiedere una visita a domicilio.`, clinics: (n) => `${n} ${n === 1 ? "clinica" : "cliniche"}`, lead: (a) => `Trova un veterinario in zona ${a}: cliniche città per città, veterinari a domicilio e visita online.` },
  en: { byArea: "Vets by area", towns: "Towns and cities", other: "Other areas", none: "No clinic listed yet in this area. A vet by video can already advise you.", soon: (c) => `No clinic is listed yet in ${c}. You can already talk to a vet by video or ask for a home visit.`, clinics: (n) => `${n} clinic${n === 1 ? "" : "s"}`, lead: (a) => `Find a vet in ${a}: clinics town by town, home-visit vets and video consultations.` },
  es: { byArea: "Veterinarios por zona", towns: "Ciudades y municipios", other: "Otras zonas", none: "Todavía no hay clínicas en la lista de esta zona. Un veterinario online ya puede aconsejarte.", soon: (c) => `Todavía no hay clínicas en la lista de ${c}. Ya puedes hablar con un veterinario online o pedir una visita a domicilio.`, clinics: (n) => `${n} clínica${n === 1 ? "" : "s"}`, lead: (a) => `Encuentra un veterinario en ${a}: clínicas ciudad por ciudad, veterinarios a domicilio y consulta online.` },
  pt: { byArea: "Veterinários por zona", towns: "Cidades", other: "Outras zonas", none: "Ainda não há clínicas listadas nesta zona. Um veterinário online já pode aconselhar.", soon: (c) => `Ainda não há clínicas listadas em ${c}. Já pode falar com um veterinário online ou pedir uma visita ao domicílio.`, clinics: (n) => `${n} clínica${n === 1 ? "" : "s"}`, lead: (a) => `Encontre um veterinário em ${a}: clínicas cidade a cidade, veterinários ao domicílio e consulta online.` },
  de: { byArea: "Tierärzte nach Region", towns: "Städte und Gemeinden", other: "Weitere Regionen", none: "In dieser Region ist noch keine Praxis gelistet. Ein Online-Tierarzt kann Sie bereits beraten.", soon: (c) => `In ${c} ist noch keine Praxis gelistet. Sie können bereits per Video mit einem Tierarzt sprechen oder einen Hausbesuch anfragen.`, clinics: (n) => `${n} ${n === 1 ? "Praxis" : "Praxen"}`, lead: (a) => `Tierarzt in ${a} finden: Praxen nach Ort, Hausbesuche und Videosprechstunde.` },
  pl: { byArea: "Weterynarze według regionu", towns: "Miasta i miejscowości", other: "Inne regiony", none: "W tym regionie nie ma jeszcze żadnej lecznicy na liście. Weterynarz online może już doradzić.", soon: (c) => `Na liście nie ma jeszcze lecznic: ${c}. Możesz już porozmawiać z weterynarzem online lub zamówić wizytę domową.`, clinics: (n) => `lecznice: ${n}`, lead: (a) => `Znajdź weterynarza — ${a}: lecznice według miejscowości, wizyty domowe i konsultacje wideo.` },
  nl: { byArea: "Dierenartsen per regio", towns: "Steden en gemeenten", other: "Andere regio's", none: "In deze regio staat nog geen praktijk vermeld. Een online dierenarts kan u al adviseren.", soon: (c) => `In ${c} staat nog geen praktijk vermeld. U kunt al videobellen met een dierenarts of een huisbezoek aanvragen.`, clinics: (n) => `${n} ${n === 1 ? "praktijk" : "praktijken"}`, lead: (a) => `Vind een dierenarts in ${a}: praktijken per plaats, dierenartsen aan huis en videoconsult.` },
};
// Brazil reads the Portuguese texts in its own Portuguese (the sentences built by a function too)
AREA_COPY["pt-BR"] = { ...brazilian(AREA_COPY.pt), soon: (c) => brazilian(AREA_COPY.pt.soon(c)), clinics: (n) => brazilian(AREA_COPY.pt.clinics(n)), lead: (a) => brazilian(AREA_COPY.pt.lead(a)) };
export const areaCopy = (lang: string, country?: string) => (country ? AREA_COPY[`${lang}-${country.toUpperCase()}`] : undefined) ?? AREA_COPY[lang] ?? AREA_COPY.en;
