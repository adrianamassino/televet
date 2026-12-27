import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// The address configured on the host may end with a slash ("https://televet.co/"): no link may ever carry a double slash.
process.env.APP_URL = "https://televet.co/";

test("the site address never ends with a slash, whatever APP_URL says", async () => {
  const { SITE, INDEXABLE, blogUrl } = await import("../src/lib/seo");
  assert.equal(SITE, "https://televet.co");
  assert.equal(INDEXABLE, true);
  assert.equal(blogUrl("fr", "FR", "urgences-chat"), "https://televet.co/fr/fr/blog/urgences-chat");
});

test("robots.txt: one slash before the sitemap, filtered search results are not crawled", async () => {
  const { robotsFor } = await import("../src/app/robots");
  const r = robotsFor("televet.co");
  assert.equal(r.sitemap, "https://televet.co/sitemap_index.xml");
  const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
  const blocked = ([] as string[]).concat(rule.disallow ?? []);
  assert.ok(blocked.includes("/*/recherche?"), "search results with filters must be blocked");
  assert.ok(!blocked.includes("/*/recherche"), "the plain search page stays open: it carries its own noindex tag");
});

test("robots.txt: any address other than televet.co closes the site to crawlers", async () => {
  const { robotsFor } = await import("../src/app/robots");
  for (const host of ["televet.adriana.workers.dev", "www.televet.co", "app.televet.co", "localhost:8787", ""]) {
    const r = robotsFor(host);
    assert.deepEqual(r.rules, [{ userAgent: "*", disallow: "/" }], host || "(no host)");
    assert.equal(r.sitemap, undefined);
  }
  assert.ok(robotsFor("televet.co:443").sitemap, "a port after the name changes nothing");
  assert.ok(robotsFor("TELEVET.CO").sitemap, "nor do capital letters");
});

test("the list of articles reads headers only and matches the files on disk", async () => {
  const { listPosts, readPost } = await import("../src/lib/blog");
  const dir = path.join(process.cwd(), "content", "blog", "fr");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
  const list = listPosts("fr");
  assert.equal(list.length, files.length);
  assert.deepEqual(list.map((p) => p.slug).sort(), files.map((f) => f.slice(0, -3)).sort());
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].published >= list[i].published, "newest first");
  assert.ok(!("html" in list[0]), "the list must not convert every article to HTML");
  const full = readPost("fr", list[0].slug)!;
  assert.equal(full.title, list[0].title);
  assert.ok(full.html.length > 500);
});
