import fr from "../../content/faq/fr.json";
import en from "../../content/faq/en.json";
import es from "../../content/faq/es.json";
import it from "../../content/faq/it.json";
import pl from "../../content/faq/pl.json";
import pt from "../../content/faq/pt.json";
import de from "../../content/faq/de.json";
import nl from "../../content/faq/nl.json";
import { brazilian } from "./brazilian";
import { fillDeep, priceFloors } from "./real-prices";
/** FAQ imported from televet.co (FR), then translated language by language: add content/faq/<lang>.json and list it here.
 *  A language without its file shows the French one (and its FAQ page is kept out of search engines). */
const FAQ: Record<string, { q: string; a: string }[]> = { fr, it, en, es, pl, pt, de, nl };
export const faqFor = (lang: string) => ({ items: FAQ[lang] ?? FAQ.fr, translated: lang in FAQ });
/** The FAQ as a page shows it: the prices are those vets really offer in the country (never typed in content/faq, see real-prices.ts). */
export async function faqWithPrices(lang: string, country: string) {
  const f = faqFor(lang), own = lang === "pt" && country.toUpperCase() === "BR" ? brazilian(f.items) : f.items; // Brazil reads it in its own Portuguese
  return { ...f, items: fillDeep(own, await priceFloors(country), `${lang}-${country.toUpperCase()}`) };
}
/** The FAQ with every price left out: what the chat assistant may read (it never quotes a price). */
export const faqWithoutPrices = (lang: string) => fillDeep(faqFor(lang).items, null, lang);
export const faqLanguages = () => Object.keys(FAQ);
