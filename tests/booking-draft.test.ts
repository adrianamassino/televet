import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DRAFT_KEY, DRAFT_MAX_MS, clearDraft, loadDraft, petChoice, saveDraft, type BookingDraft } from "../src/lib/booking-draft";

/** A tab's storage, in memory. */
function store(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), size: () => m.size };
}

const NOW = Date.parse("2026-12-27T10:00:00Z");
const draft = (over: Partial<Omit<BookingDraft, "at">> = {}): Omit<BookingDraft, "at"> => ({
  key: "vet-1", send: true, serviceId: "svc-1",
  slot: { start: "2026-12-28T09:00:00.000Z", end: "2026-12-28T09:20:00.000Z", day: "2026-12-28" },
  petId: "", petName: "Milo", species: "cat", motive: "Il tousse depuis hier", address: "", access: "", consent: true, ...over,
});

test("booking draft: what was typed before signing in comes back after the trip to Google", () => {
  const s = store();
  saveDraft(s, draft(), NOW);
  const d = loadDraft(s, "vet-1", NOW + 90_000);
  assert.ok(d);
  assert.equal(d.petName, "Milo");
  assert.equal(d.species, "cat");
  assert.equal(d.motive, "Il tousse depuis hier");
  assert.equal(d.slot.start, "2026-12-28T09:00:00.000Z");
  assert.equal(d.send, true);
  assert.equal(d.consent, true);
});

test("booking draft: never applied to another vet's page, nor when it is stale or the time has passed", () => {
  const s = store();
  saveDraft(s, draft(), NOW);
  assert.equal(loadDraft(s, "vet-2", NOW + 1000), null, "another practitioner");
  assert.equal(loadDraft(s, "vet-1", NOW + DRAFT_MAX_MS + 1), null, "older than 30 minutes");
  saveDraft(s, draft({ slot: { start: "2026-12-27T10:05:00.000Z", end: "2026-12-27T10:25:00.000Z", day: "2026-12-27" } }), NOW);
  assert.ok(loadDraft(s, "vet-1", NOW + 60_000), "slot still ahead");
  assert.equal(loadDraft(s, "vet-1", NOW + 10 * 60_000), null, "slot already started");
});

test("booking draft: unreadable or missing storage is treated as no draft", () => {
  assert.equal(loadDraft(null, "vet-1", NOW), null);
  assert.equal(loadDraft(store({ [DRAFT_KEY]: "{not json" }), "vet-1", NOW), null);
  assert.equal(loadDraft(store({ [DRAFT_KEY]: JSON.stringify({ key: "vet-1", at: NOW }) }), "vet-1", NOW), null, "no slot");
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); }, removeItem: () => { throw new Error("denied"); } };
  assert.equal(loadDraft(broken, "vet-1", NOW), null);
  assert.doesNotThrow(() => saveDraft(broken, draft(), NOW));
  assert.doesNotThrow(() => clearDraft(broken));
  assert.doesNotThrow(() => saveDraft(null, draft(), NOW));
});

test("booking draft: read once", () => {
  const s = store();
  saveDraft(s, draft(), NOW);
  assert.ok(loadDraft(s, "vet-1", NOW));
  clearDraft(s);
  assert.equal(s.size(), 0);
  assert.equal(loadDraft(s, "vet-1", NOW), null);
});

test("booking: the animal typed before signing in is not created twice", () => {
  const pets = [{ id: "p1", name: "Milo" }, { id: "p2", name: "Nala" }];
  assert.deepEqual(petChoice(pets, "p2", ""), { id: "p2" }, "picked in the list");
  assert.deepEqual(petChoice(pets, "", "  milo "), { id: "p1" }, "same name as an animal they already have");
  assert.deepEqual(petChoice(pets, "new", "Rex"), { create: "Rex" }, "a new animal");
  assert.deepEqual(petChoice([], "", "Rex"), { create: "Rex" }, "first animal of a new account");
  assert.deepEqual(petChoice(pets, "gone", "Rex"), { create: "Rex" }, "an id that is not theirs is ignored");
  assert.equal(petChoice(pets, "new", "   "), null, "nothing picked, nothing typed");
});

test("booking flow: account, then payment, then the animal, in every language of the form (order set by Adriana, 29/12/2026)", () => {
  const src = readFileSync("src/components/BookingFlow.tsx", "utf8");
  const line = src.split("\n").find((l) => l.startsWith("const PF_STEPS")) ?? "";
  const rows = [...line.matchAll(/(\w\w): \[("[^\]]+")\]/g)].map((m) => JSON.parse(`[${m[2]}]`) as string[]);
  assert.equal(rows.length, 8, "step labels found in the eight languages");
  const account = new Set(["Compte", "Account", "Cuenta", "Konto", "Conta"]);
  for (const r of rows) {
    assert.equal(r.length, 4);
    assert.ok(account.has(r[1]), `account is the second step: ${r.join(" → ")}`);
  }
  assert.match(src, /auth: 1, pay: 2, details: 3/, "the progress bar follows the same order");
  assert.match(src, /detailsLater: true/, "the time is reserved before the animal is asked");
  for (const lang of ["fr", "it", "en", "es", "pl", "pt", "de", "nl"]) assert.match(src, new RegExp(`\\n  ${lang}: \\{ where: `), `pay-first texts in ${lang}`);
});
