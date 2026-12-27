import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { forgetKept, kept } from "../src/lib/kept";
import { readTimeoutFetch } from "../src/lib/supabase";
import { middleware } from "../src/middleware";

// 27/12/2026: a crawler asked for the search page 36,000 times in an hour. Each request read the database about
// fifty times, the database went down, and every page with live data hung. What keeps that from happening again.

test("a wave of requests costs one read: the last result is served while one request reads the new one", async () => {
  forgetKept();
  let clock = 0, reads = 0, release: (v: string) => void = () => {};
  const slow = () => { reads++; return new Promise<string>((r) => { release = r; }); };
  const fast = async () => `v${++reads}`;
  const o = { now: () => clock, staleMs: 600_000 };
  assert.equal(await kept("k", 60_000, fast, o), "v1");
  clock = 61_000;                                                     // the result has expired
  const refreshing = kept("k", 60_000, slow, o);                      // one request starts reading again…
  for (let i = 0; i < 50; i++) assert.equal(await kept("k", 60_000, slow, o), "v1");   // …fifty others get the last result at once
  assert.equal(reads, 2, "only one of them reads the database");
  release("v2");
  assert.equal(await refreshing, "v2");
  assert.equal(await kept("k", 60_000, fast, o), "v2");
});

test("a database that does not answer: pages keep showing the last known data for a while, then say so", async () => {
  forgetKept();
  let clock = 0, tries = 0;
  const down = async () => { tries++; throw new Error("database down"); };
  const o = { now: () => clock, staleMs: 600_000 };
  assert.equal(await kept("k", 60_000, async () => "last known", o), "last known");
  clock = 61_000;
  assert.equal(await kept("k", 60_000, down, o), "last known", "the read failed: the last result is served instead of an error");
  assert.equal(await kept("k", 60_000, down, o), "last known");
  assert.equal(tries, 1, "and the database is left alone for half a minute");
  clock = 61_000 + 31_000;
  assert.equal(await kept("k", 60_000, down, o), "last known");
  assert.equal(tries, 2);
  clock = 60_000 + 600_000 + 40_000;                                  // past the time the last result may be shown
  await assert.rejects(kept("k", 60_000, down, o), /database down/);
  // without staleMs nothing changes: a failure is an error, as before
  forgetKept();
  await assert.rejects(kept("plain", 1000, down, () => clock), /database down/);
});

test("reads give up after ten seconds; writes are never cut short", async () => {
  const seen: { method: string; signal: boolean }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_input: unknown, init?: RequestInit) => { seen.push({ method: init?.method ?? "GET", signal: !!init?.signal }); return new Response("{}"); }) as typeof fetch;
  try {
    await readTimeoutFetch("https://db.example/rest/v1/practices");
    await readTimeoutFetch("https://db.example/rest/v1/practices", { method: "GET" });
    await readTimeoutFetch("https://db.example/rest/v1/bookings", { method: "POST", body: "{}" });
    await readTimeoutFetch("https://db.example/rest/v1/bookings", { method: "PATCH", body: "{}" });
  } finally { globalThis.fetch = real; }
  assert.deepEqual(seen, [{ method: "GET", signal: true }, { method: "GET", signal: true }, { method: "POST", signal: false }, { method: "PATCH", signal: false }]);
});

test("lists of vets are not recomputed on every request", () => {
  assert.match(readFileSync("src/app/[lang]/[country]/recherche/page.tsx", "utf8"), /kept\(`search:practices:\$\{cc\}`, 60_000,[\s\S]{0,700}staleMs/);
  assert.match(readFileSync("src/lib/slot-preview.ts", "utf8"), /kept\(`slot-preview:[\s\S]{0,200}staleMs/);
  assert.match(readFileSync("src/lib/next-slot.ts", "utf8"), /kept\(`next-slot:[\s\S]{0,200}staleMs/);
  assert.match(readFileSync("src/lib/client-price.ts", "utf8"), /kept\(`country-rule:/);
  assert.match(readFileSync("src/app/[lang]/[country]/page.tsx", "utf8"), /kept\(`home:vets:\$\{cc\}`/);
  // "the database did not answer" is never kept as "no free time"
  for (const f of ["src/lib/slot-preview.ts", "src/lib/next-slot.ts"]) assert.match(readFileSync(f, "utf8"), /if \(error\) throw new Error\(error\.message\)/, f);
});

test("one address per page: upper-case language or country is sent to the lower-case address for good", () => {
  const go = (path: string) => middleware(new NextRequest(`https://televet.co${path}`));
  const to = (path: string) => { const r = go(path); return r.status === 308 ? new URL(r.headers.get("location")!).pathname + new URL(r.headers.get("location")!).search : `pass ${r.status}`; };
  assert.equal(to("/fr/FR/recherche"), "/fr/fr/recherche");
  assert.equal(to("/de/CH/recherche?type=video"), "/de/ch/recherche?type=video");
  assert.equal(to("/EN/fr/annuaire/vannes/clinique-00014"), "/en/fr/annuaire/vannes/clinique-00014");
  assert.equal(to("/fr/FR"), "/fr/fr");
  for (const ok of ["/fr/fr/recherche", "/pl/pl", "/fr/fr/blog/à-quelle-fréquence", "/", "/m/pay", "/admin", "/enter", "/privacy"]) assert.equal(to(ok), "pass 200", ok);
  // the list of articles announces its translations in lower case (it was the source of the upper-case addresses)
  assert.match(readFileSync("src/app/[lang]/[country]/blog/page.tsx", "utf8"), /path: \(l, c\) => `\/\$\{l\}\/\$\{c\.toLowerCase\(\)\}\/blog`/);
  for (const f of ["src/app/[lang]/[country]/recherche/page.tsx", "src/app/[lang]/[country]/pricing/page.tsx"]) assert.doesNotMatch(readFileSync(f, "utf8"), /path: \(l, [ck]\) => `\/\$\{l\}\/\$\{[ck]\}\//, f);
});
