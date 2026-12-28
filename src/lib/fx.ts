/**
 * Televet's fixed commission is set in EUROS for every account (Adriana, 28/12/2026). When a vet prices a consultation in
 * another currency, the fee is converted with this table and rounded to a whole unit of that currency (ten euros become forty-four zloty).
 * Reference rates for one euro, x-rates.com table of 28 December 2026: to refresh from time to time, they move slowly.
 * A currency without a rate (null) cannot carry a fixed fee yet: online payment is refused for it rather than under-charged.
 */
export const EUR_RATES_DATE = "2026-12-28";
export const EUR_RATES: Record<string, number | null> = {
  EUR: 1, PLN: 4.433947, GBP: 0.835247, USD: 1.067146, BMD: 1.067146 /* pegged to the US dollar */, CHF: 0.922474, RON: 5.349653, AED: 3.919093, ILS: 3.541825,
  AUD: 1.639962, BRL: 6.05447, MXN: 21.262151, ARS: 1739.00877, CLP: 1087.75169, COP: 3640.149726,
  PEN: null, UYU: null, BOB: null, CRC: null, DOP: null, GTQ: null, HNL: null, NIO: null, PYG: null, MGA: null,
};
const ZERO_DECIMAL = new Set(["CLP", "JPY", "KRW", "MGA", "PYG"]); // same list as countries.ts (kept here so this file has no imports)

/** A fee of `eurCents` (1000 = ten euros) expressed in `currency`, in that currency's smallest stored unit; null when no rate is known. */
export function feeFromEur(eurCents: number, currency: string): number | null {
  const cur = (currency || "EUR").toUpperCase();
  if (cur === "EUR" || eurCents === 0) return eurCents;
  const rate = EUR_RATES[cur];
  if (!rate) return null;
  const units = (eurCents / 100) * rate;
  if (ZERO_DECIMAL.has(cur)) return Math.round(units / 100) * 100 || Math.round(units); // e.g. CLP: to the nearest hundred
  const whole = units >= 1000 ? Math.round(units / 10) * 10 : Math.round(units);       // whole units; big numbers to the nearest ten
  return Math.max(1, whole) * 100;
}
