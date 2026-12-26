import { test } from "node:test";
import assert from "node:assert/strict";
import { renderPost, postImages, unsplashAt } from "../src/lib/blog";

const md = `## Titre\n\n![Chat qui boit](https://images.unsplash.com/photo-1?ixlib=rb-4.1.0#ar=6000x4000 "unsplash:jane:Jane Doe")\n\nTexte.\n\n![Chien](https://images.unsplash.com/photo-2?ixlib=rb-4.1.0#ar=4000x6000)\n`;

test("article pictures become figures with size, lazy loading and credit", () => {
  const html = renderPost(md, "fr");
  const figs = html.match(/<figure[\s\S]*?<\/figure>/g) ?? [];
  assert.equal(figs.length, 2);
  assert.match(figs[0], /width="1200" height="800"/);
  assert.match(figs[0], /fetchpriority="high"/);
  assert.match(figs[0], /alt="Chat qui boit"/);
  assert.match(figs[0], /Photo : <a href="https:\/\/unsplash\.com\/@jane\?utm_source=televet&amp;utm_medium=referral"/);
  assert.match(figs[1], /height="1800"/);
  assert.match(figs[1], /loading="lazy"/);
  assert.doesNotMatch(html, /#ar=/);
});

test("image list for structured data and sitemap", () => {
  const imgs = postImages(md, "/blog/x/img-1.webp");
  assert.equal(imgs.length, 3);
  assert.equal(imgs[0].url, "/blog/x/img-1.webp");
  assert.equal(imgs[1].url, unsplashAt("https://images.unsplash.com/photo-1?ixlib=rb-4.1.0#ar=6000x4000", 1200));
  assert.match(imgs[1].url, /fm=webp/);
});
