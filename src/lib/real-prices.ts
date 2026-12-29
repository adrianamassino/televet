/**
 * Prices announced on the site ("from 20 €") come from what vets really offer on Televet, country by country.
 * Nobody types an amount in a text: copy and articles carry a placeholder, filled from the agendas.
 *
 *   "Téléconseil{? — dès {video}?}"                     → "Téléconseil — dès 20 €" in France,
 *                                                          "Téléconseil" in a country where no vet offers it yet
 *   "{?À partir de {home}||Fixé par le vétérinaire?}"   → the text after || is shown when there is no real price
 *
 * {video} = the lowest price a client pays for a video consultation in the country of the page, {home} = for a home visit.
 * Pages rendered on request read the agendas (kept ten minutes). Pages built ahead (articles, pricing, FAQ) take the
 * value at build time: .github/workflows/prices.yml publishes the site again as soon as a lowest price changes.
 */
import lastKnown from "@/generated/price-floors.json";
import { amounts, resolveRule } from "@/lib/commission";
import { ZERO_DECIMAL } from "@/lib/countries";
import { fetchAll } from "@/lib/fetch-all";
import { kept } from "@/lib/kept";
import { publicClient } from "@/lib/supabase";

/** Below this, a price is a placeholder left in an agenda (0 €, 1 €), not something a vet charges: it is never announced. */
export const PRICE_FLOOR_CENTS = 500;
export const isRealPrice = (cents: number | null | undefined): cents is number => typeof cents === "number" && cents >= PRICE_FLOOR_CENTS;

export type OfferedService = { type: string; active: boolean; price_cents: number; currency: string; online_payment: boolean };

/**
 * A price a client can really book: the service is on, the amount is not a placeholder, and a consultation at a
 * distance is paid on Televet (a video service without online payment is not something Televet can announce a price for).
 */
export const isOffered = (s: OfferedService): boolean => s.active && isRealPrice(s.price_cents) && (s.online_payment || s.type !== "video");

export const PRICE_KINDS = ["video", "home"] as const;
export type PriceKind = (typeof PRICE_KINDS)[number];
export type Floor = { cents: number; currency: string };
export type Floors = Partial<Record<PriceKind, Floor>>;
export type FloorsByCountry = Record<string, Floors>;

export type PricedPractice = {
  country: string; booking_enabled?: boolean | null; commission_pct?: number | string | null; commission_fixed_cents?: number | null;
  stripe_status?: string | null; mp_status?: string | null; services?: OfferedService[] | null;
};
export type CountryRule = { code: string; default_commission_pct?: number | string | null; default_commission_fixed_cents?: number | null };

const isKind = (t: string): t is PriceKind => (PRICE_KINDS as readonly string[]).includes(t);

/**
 * The lowest price a client pays, per country and kind of consultation, among published practices.
 * Counted: practices that take bookings; services a client can book (isOffered); services paid online only when the
 * practice can be paid (payment account active). The amount is what the client pays, Televet's fixed fee included.
 * When a country mixes currencies, the one most services use is kept (amounts in two currencies cannot be compared).
 */
export function floorsFrom(practices: PricedPractice[], countries: CountryRule[] = []): FloorsByCountry {
  const rules = new Map(countries.map((c) => [c.code, c]));
  const seen = new Map<string, Map<string, { n: number; min: number }>>();
  for (const p of practices) {
    if (p.booking_enabled === false) continue;
    const c = rules.get(p.country);
    const rule = resolveRule({ practice: { pct: p.commission_pct, fixed: p.commission_fixed_cents }, country: { pct: c?.default_commission_pct, fixed: c?.default_commission_fixed_cents } });
    const payable = p.stripe_status === "active" || p.mp_status === "active";
    for (const s of p.services ?? []) {
      if (!isKind(s.type) || !isOffered(s) || (s.online_payment && !payable)) continue;
      const cents = s.online_payment ? amounts(s.price_cents, rule, s.currency).total : s.price_cents;
      const key = `${p.country}/${s.type}`, byCur = seen.get(key) ?? new Map<string, { n: number; min: number }>();
      const cur = byCur.get(s.currency) ?? { n: 0, min: Infinity };
      byCur.set(s.currency, { n: cur.n + 1, min: Math.min(cur.min, cents) });
      seen.set(key, byCur);
    }
  }
  const out: FloorsByCountry = {};
  for (const cc of [...new Set([...seen.keys()].map((k) => k.split("/")[0]))].sort()) {
    const f: Floors = {};
    for (const kind of PRICE_KINDS) {
      const byCur = seen.get(`${cc}/${kind}`);
      if (!byCur) continue;
      const [currency, v] = [...byCur.entries()].sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1))[0];
      f[kind] = { cents: v.min, currency };
    }
    out[cc] = f;
  }
  return out;
}

async function readFloors(): Promise<FloorsByCountry> {
  const db = publicClient();
  const [ps, cs] = await Promise.all([
    fetchAll<PricedPractice>((f, t) => db.from("practices")
      .select("country, booking_enabled, commission_pct, commission_fixed_cents, stripe_status, mp_status, services(type, active, price_cents, currency, online_payment)")
      .eq("published", true).order("id").range(f, t) as never),
    db.from("countries").select("code, default_commission_pct, default_commission_fixed_cents"),
  ]);
  if (ps.error) throw new Error(`prices: ${ps.error.message}`);
  if (cs.error) throw new Error(`prices: ${cs.error.message}`);
  return floorsFrom(ps.data, (cs.data ?? []) as CountryRule[]);
}

/** Every country's lowest prices, read from the agendas (kept ten minutes). Throws when the agendas cannot be read. */
export const liveFloors = (): Promise<FloorsByCountry> => kept("price-floors", 10 * 60_000, readFloors, { staleMs: 60 * 60_000, shared: true });

/**
 * The lowest prices of one country, for a page. When the agendas cannot be read, the last prices published with the
 * site are used (src/generated/price-floors.json) rather than no price at all.
 */
export async function priceFloors(country: string): Promise<Floors> {
  let all: FloorsByCountry;
  try { all = await liveFloors(); } catch { all = lastKnown as FloorsByCountry; }
  return all[country.toUpperCase()] ?? {};
}

/** "20 €", "€20", "15,50 €": whole amounts without cents, never rounded. */
export function priceText(f: Floor, locale: string): string {
  const zero = ZERO_DECIMAL.has(f.currency), amount = zero ? f.cents : f.cents / 100, digits = zero || f.cents % 100 === 0 ? 0 : 2;
  try { return new Intl.NumberFormat(locale, { style: "currency", currency: f.currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount); }
  catch { return `${amount} ${f.currency}`; }
}

const SEGMENT = /\{\?([\s\S]*?)\?\}/g, PLACE = /\{(video|home)\}/g;

/**
 * Puts the real prices of a country in a text (see the top of this file for the notation).
 * A part between {? and ?} is dropped as a whole when one of its prices does not exist; with no prices at all
 * (floors empty or missing) every such part is dropped, so a text never shows a brace or an invented amount.
 */
export function fillPrices(text: string, floors: Floors | null | undefined, locale: string): string {
  if (!text.includes("{")) return text;
  const put = (s: string): string | null => {
    let ok = true;
    const out = s.replace(PLACE, (_m, k: PriceKind) => { const f = floors?.[k]; if (!f) { ok = false; return ""; } return priceText(f, locale); });
    return ok ? out : null;
  };
  return text
    .replace(SEGMENT, (_m, inner: string) => { const i = inner.indexOf("||"); return put(i < 0 ? inner : inner.slice(0, i)) ?? (i < 0 ? "" : put(inner.slice(i + 2)) ?? ""); })
    .replace(PLACE, (_m, k: PriceKind) => { const f = floors?.[k]; return f ? priceText(f, locale) : ""; });
}

/** fillPrices on every text of a piece of copy (cards, lists of questions and answers…). */
export function fillDeep<T>(value: T, floors: Floors | null | undefined, locale: string): T {
  if (typeof value === "string") return fillPrices(value, floors, locale) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => fillDeep(v, floors, locale)) as unknown as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, fillDeep(v, floors, locale)])) as T;
  return value;
}

/** True when a text carries a price placeholder (used to keep prices out of what the chat assistant may quote). */
export const hasPricePlaceholder = (text: string): boolean => /\{\?|\{(video|home)\}/.test(text);
