/**
 * Booking form, kept while the owner signs in.
 * Signing in is the last step of a booking: the owner first picks a time and describes the animal, then signs in.
 * Google and Apple leave the page and come back to it, so what was typed is parked in this tab (sessionStorage):
 * it never leaves the browser, it is read once, and it is ignored after 30 minutes or once the time has passed.
 */
export type DraftSlot = { start: string; end: string; day: string };

export interface BookingDraft {
  /** Whose booking page this is (practitioner id): a draft is never applied to another vet's page. */
  key: string;
  at: number;
  /** True when the owner had finished the form and only sign-in was missing: the request is sent on return. */
  send: boolean;
  serviceId: string;
  slot: DraftSlot;
  petId: string;
  petName: string;
  species: string;
  motive: string;
  address: string;
  access: string;
  consent: boolean;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const DRAFT_KEY = "tv-booking-draft";
export const DRAFT_MAX_MS = 30 * 60 * 1000;

/** This tab's storage, or null where the browser refuses it (the owner then fills the form again after signing in). */
export function tabStore(): Store | null {
  try { return typeof window === "undefined" ? null : window.sessionStorage; } catch { return null; }
}

export function saveDraft(store: Store | null, draft: Omit<BookingDraft, "at">, now = Date.now()): void {
  try { store?.setItem(DRAFT_KEY, JSON.stringify({ ...draft, at: now })); } catch { /* storage full or refused */ }
}

export function clearDraft(store: Store | null): void {
  try { store?.removeItem(DRAFT_KEY); } catch { /* nothing to clear */ }
}

export function loadDraft(store: Store | null, key: string, now = Date.now()): BookingDraft | null {
  try {
    const d = JSON.parse(store?.getItem(DRAFT_KEY) ?? "null") as BookingDraft | null;
    if (!d || d.key !== key || typeof d.at !== "number" || now - d.at > DRAFT_MAX_MS || d.at > now + 60000) return null;
    if (!d.serviceId || !d.slot || !(Date.parse(d.slot.start) > now)) return null;
    return {
      key: d.key, at: d.at, send: d.send === true, serviceId: String(d.serviceId),
      slot: { start: String(d.slot.start), end: String(d.slot.end), day: String(d.slot.day) },
      petId: String(d.petId ?? ""), petName: String(d.petName ?? ""), species: String(d.species ?? "dog"),
      motive: String(d.motive ?? ""), address: String(d.address ?? ""), access: String(d.access ?? ""), consent: d.consent === true,
    };
  } catch { return null; }
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/**
 * The animal a request is for: the one picked in the owner's list; else one they already have under the name they
 * typed before signing in (no second "Milo"); else a new one. Null when nothing was picked or typed.
 */
export function petChoice(pets: { id: string; name: string }[], petId: string, petName: string): { id: string } | { create: string } | null {
  if (petId && petId !== "new" && pets.some((p) => p.id === petId)) return { id: petId };
  const typed = petName.trim();
  if (!typed) return null;
  const known = pets.find((p) => same(p.name, typed));
  return known ? { id: known.id } : { create: typed };
}
