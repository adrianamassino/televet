/**
 * Prices announced on the site ("from 20 €") come from what vets really offer on Televet, country by country.
 * This file holds the rule for what counts as a real price; the reading of the prices is added next to it.
 */

/** Below this, a price is a placeholder left in an agenda (0 €, 1 €), not something a vet charges: it is never announced. */
export const PRICE_FLOOR_CENTS = 500;
export const isRealPrice = (cents: number | null | undefined): cents is number => typeof cents === "number" && cents >= PRICE_FLOOR_CENTS;
