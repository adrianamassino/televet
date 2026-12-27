import fr from "../../content/faq/fr.json";
import { fillDeep, priceFloors } from "./real-prices";
/** FAQ imported from televet.co (FR). Add content/faq/<lang>.json for each translated language. */
const FAQ: Record<string, { q: string; a: string }[]> = { fr };
export const faqFor = (lang: string) => ({ items: FAQ[lang] ?? FAQ.fr, translated: lang in FAQ });
/** The FAQ as a page shows it: the prices are those vets really offer in the country (never typed in content/faq, see real-prices.ts). */
export async function faqWithPrices(lang: string, country: string) {
  const f = faqFor(lang);
  return { ...f, items: fillDeep(f.items, await priceFloors(country), `${lang}-${country.toUpperCase()}`) };
}
/** The FAQ with every price left out: what the chat assistant may read (it never quotes a price). */
export const faqWithoutPrices = (lang: string) => fillDeep(faqFor(lang).items, null, lang);
export const faqLanguages = () => Object.keys(FAQ);
