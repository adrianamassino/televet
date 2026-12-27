import { COUNTRIES, UNLISTED } from "./countries";
import { SITE } from "./seo";
import { linkCopy, serviceHref, speciesLinks } from "./site-links";
import { priceText, type Floors } from "./real-prices";

/**
 * /llms.txt: what Televet is and where its pages are, written for AI assistants and answer engines (llmstxt.org
 * format). People ask an assistant "can I talk to a vet online?": the assistant can only point to Televet if it finds,
 * in one short file, what the service is, where vets can be booked, what it costs and which page answers what.
 *
 * Everything here comes from the site's own data: countries open, vets that can be booked, their real lowest prices
 * (never typed: see real-prices.ts), number of articles. No medical claim, no promise of a diagnosis or a
 * prescription online, and the rule for emergencies comes first.
 */
export type LlmsPractice = { name: string; slug: string; country: string; city: string | null; booking_enabled: boolean | null; services: { type: string; active: boolean }[] | null };
export type LlmsData = {
  /** Open countries (ISO codes). */
  countries: string[];
  /** Lowest real prices of each country, when vets there show one. */
  floors: Record<string, Floors>;
  /** Published practices. */
  practices: LlmsPractice[];
  /** Number of articles per language. */
  posts: Record<string, number>;
  /** Languages that have their own FAQ. */
  faqLangs: string[];
  /** Countries that have a clinic directory. */
  directory: string[];
};

const LANG_NAME: Record<string, string> = { fr: "français", it: "italiano", en: "English", es: "español", pl: "polski", pt: "português", de: "Deutsch", nl: "Nederlands" };
const KIND: Record<string, string> = { video: "video consultation", home: "home visit", clinic: "clinic appointment" };
const english = new Intl.DisplayNames(["en"], { type: "region" });
const bookable = (p: LlmsPractice) => p.booking_enabled !== false && (p.services ?? []).some((s) => s.active);
const kindsOf = (p: LlmsPractice) => ["video", "home", "clinic"].filter((k) => (p.services ?? []).some((s) => s.active && s.type === k));

export function buildLlms(d: LlmsData): string {
  const open = d.countries.filter((c) => COUNTRIES[c] && !UNLISTED.has(c));
  const vets = (cc: string) => d.practices.filter((p) => p.country === cc && bookable(p));
  const withVets = open.filter((c) => vets(c).length > 0).sort((a, b) => vets(b).length - vets(a).length || a.localeCompare(b));
  const others = open.filter((c) => !withVets.includes(c)).sort((a, b) => (english.of(a) ?? a).localeCompare(english.of(b) ?? b));
  const langs = [...new Set(open.flatMap((c) => COUNTRIES[c].languages))].filter((l) => LANG_NAME[l]);
  const offers = (cc: string, kind: string) => vets(cc).some((p) => kindsOf(p).includes(kind));
  const price = (cc: string, kind: "video" | "home") => { const f = d.floors[cc]?.[kind]; return f ? priceText(f, COUNTRIES[cc].locale) : null; };
  const out: string[] = [
    "# Televet",
    "",
    "> Televet (https://televet.co) is an online veterinary service. Pet owners book a qualified veterinarian for a video consultation, a home visit or a clinic appointment, choose one of the vet's free times and book online. Each vet sets their own prices. Televet was founded in Paris, at Station F. It is not an emergency service: in an emergency (trouble breathing, heavy bleeding, poisoning, seizures) go straight to the nearest emergency veterinary clinic.",
    "",
    "## Key facts",
    "",
    "- Services: video consultation with a vet (advice, follow-up, second opinion), home visit by a vet, appointment in a vet clinic.",
  ];
  if (withVets.length) out.push(`- Vets can be booked today in: ${withVets.map((c) => `${english.of(c)} (${vets(c).length})`).join(", ")}. The number is how many practices take bookings on Televet.`);
  const priced = withVets.map((c) => { const v = price(c, "video"), h = price(c, "home"); return v || h ? `${english.of(c)}: ${[v && `video consultation from ${v}`, h && `home visit from ${h}`].filter(Boolean).join(", ")}` : null; }).filter(Boolean);
  if (priced.length) out.push(`- Lowest prices today, set by the vets themselves — ${priced.join("; ")}. Prices change: the pricing page of each country shows the current ones.`);
  out.push(
    "- Animals: dogs, cats, rabbits, rodents, birds, reptiles, other exotic pets and horses.",
    `- Languages of the site: ${langs.map((l) => LANG_NAME[l]).join(", ")}.`,
    "- Advice by video is guidance from a qualified vet. It does not include a diagnosis or a prescription and never replaces a physical examination.",
    "- Also searched as: vétérinaire en ligne, téléconsultation vétérinaire, téléconseil vétérinaire, vétérinaire à domicile (French); veterinario online, teleconsulto veterinario, veterinario a domicilio (Italian); weterynarz online, teleporada weterynaryjna (Polish); veterinario online, teleconsulta veterinaria (Spanish).",
    "- Vets and clinics can join Televet from the page \"for vets\" of their country.",
    "- Contact: contact@televet.co",
    "",
    "## How booking works",
    "",
    "1. Choose a video consultation, a home visit or a clinic appointment, and the animal it is for.",
    "2. Pick a vet and one of the free times shown.",
    "3. Sign in or create an account, describe the animal and confirm. When the vet asks for online payment, it is made at this step.",
    "4. Video: open the link received by e-mail at the time booked. Home visit: the vet comes to the address given.",
    "",
  );
  for (const cc of withVets) for (const l of COUNTRIES[cc].languages) {
    const L = linkCopy(l, cc), base = `${SITE}/${l}/${cc.toLowerCase()}`, v = price(cc, "video"), h = price(cc, "home");
    const local = new Intl.DisplayNames([l], { type: "region" }).of(cc) ?? cc;
    out.push(`## ${english.of(cc)} (${LANG_NAME[l] ?? l})`, "",
      `- [Televet ${local}](${base}): home page`,
      // a kind of appointment is listed only where a vet of the country takes bookings for it
      ...(offers(cc, "video") ? [`- [${L.video}](${serviceHref(base, l, "video")}): video consultation with a vet${v ? `, from ${v}` : ""}`] : []),
      ...(offers(cc, "home") ? [`- [${L.home}](${serviceHref(base, l, "home")}): a vet comes to the owner's home${h ? `, from ${h}` : ""}`] : []),
      ...(offers(cc, "clinic") ? [`- [${L.clinic}](${serviceHref(base, l, "clinic")}): appointments in vet clinics`] : []),
      `- [${L.search}](${base}/recherche): vets with their next free times`,
      `- [${L.pricing}](${base}/pricing): current prices and how payment works`);
    if (d.faqLangs.includes(l)) out.push(`- [${L.faq}](${base}/faq): questions and answers about the service`);
    if (d.posts[l]) out.push(`- [${L.allGuides}](${base}/blog): ${d.posts[l]} pet health guides`);
    if (d.directory.includes(cc)) out.push(`- [${L.dir}](${base}/annuaire): vet clinics town by town`);
    out.push(`- [${L.pro}](${base}/pro): for vets and clinics who want to join`);
    for (const s of speciesLinks(base, l)) out.push(`- [${s.label}](${s.href})`);
    out.push("");
  }
  const listed = withVets.flatMap((cc) => vets(cc).map((p) => ({ p, cc }))).slice(0, 80);
  if (listed.length) {
    out.push("## Vets and practices taking bookings", "");
    for (const { p, cc } of listed) out.push(`- [${p.name}](${SITE}/${COUNTRIES[cc].languages[0]}/${cc.toLowerCase()}/veterinaire/${p.slug}): ${[kindsOf(p).map((k) => KIND[k]).join(", "), p.city, english.of(cc)].filter(Boolean).join(" — ")}`);
    out.push("");
  }
  if (others.length) {
    out.push("## Other countries", "", "No vet can be booked there yet. Vets and clinics can sign up, and pet owners find the health guides in their language.", "");
    for (const cc of others) {
      const l = COUNTRIES[cc].languages[0], L = linkCopy(l, cc), base = `${SITE}/${l}/${cc.toLowerCase()}`;
      out.push(`- [Televet ${english.of(cc)}](${base}): ${COUNTRIES[cc].languages.map((x) => LANG_NAME[x] ?? x).join(", ")} — [${L.pro}](${base}/pro)${d.directory.includes(cc) ? ` — [${L.dir}](${base}/annuaire)` : ""}`);
    }
    out.push("");
  }
  out.push("## Optional", "", `- [Sitemap index](${SITE}/sitemap_index.xml)`, "");
  return out.join("\n");
}
