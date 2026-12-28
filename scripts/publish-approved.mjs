// Publishes the blog drafts a Televet vet has approved (the «approve» button under each draft, table blog_reviews).
// Each approved draft is moved from content/blog-drafts/<lang>/ to content/blog/<lang>/, dated today, with the name of
// the vet who reviewed it; the blog index is rewritten by the job afterwards. Run by the job "Publish approved drafts"
// (.github/workflows/publish-approved.yml), which commits the result on main: that commit publishes the site.
// The list comes from the running site (/api/cron/approved-drafts), which only answers this repository's job.
// A draft a vet has not approved is never moved: nothing here publishes in bulk.
// What goes online is the text the vet read: an approval carries the fingerprint of the draft as the site showed it,
// and a draft whose file no longer has that fingerprint (it was edited since) is left for a new review.
// No dependency: the job runs this file before anything is installed.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** The fingerprint of a draft's file (front matter and text). The same function marks the drafts the site shows (scripts/build-drafts.mjs). */
export const fingerprint = (text) => createHash("sha256").update(String(text), "utf8").digest("hex").slice(0, 32);

/** The article as it is published: same text; today's dates; who reviewed it and when. */
export function publishedText(md, { now, reviewer, approvedAt }) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(md);
  if (!m) throw new Error("no front matter");
  let head = m[1];
  const set = (key, value) => { const re = new RegExp(`^${key}:.*$`, "m"), line = `${key}: ${value}`; head = re.test(head) ? head.replace(re, () => line) : `${head}\n${line}`; };
  set("published", now); set("modified", now);
  set("reviewed_by", JSON.stringify(String(reviewer ?? "").replace(/[\r\n]+/g, " ").trim()));
  set("reviewed_at", approvedAt || now);
  return `---\n${head}\n---\n${md.slice(m[0].length)}`;
}

/** An amount typed by hand (same rule as tests/real-prices.test.ts): a published article carries {video} / {home}, never a figure. */
export const AMOUNT = /[0-9][\u00A0\u202F ]?(?:€|euros?\b|EUR\b|zł|PLN\b|£)|(?:€|£|R\$)[\u00A0 ]?[0-9]/;

/** Moves the approved drafts that are still drafts. Returns what was published and what was left, with the reason. */
export function publish(list, { root = process.cwd(), now = new Date().toISOString() } = {}) {
  const done = [], left = [];
  for (const d of Array.isArray(list) ? list : []) {
    if (!/^[a-z]{2}$/.test(String(d?.lang)) || !/^[a-z0-9-]{1,160}$/.test(String(d?.slug))) { left.push(`${d?.lang}/${d?.slug}: not a plain address`); continue; }
    const src = path.join(root, "content", "blog-drafts", d.lang, `${d.slug}.md`), dst = path.join(root, "content", "blog", d.lang, `${d.slug}.md`);
    if (!fs.existsSync(src)) continue; // published by an earlier run
    if (fs.existsSync(dst)) { left.push(`${d.lang}/${d.slug}: an article already has this address`); continue; }
    const text = fs.readFileSync(src, "utf8");
    if (!d.hash || d.hash !== fingerprint(text)) { left.push(`${d.lang}/${d.slug}: the text changed since it was approved, it needs a new review`); continue; }
    // a few early drafts quote market prices (insurance, vaccines): the site does not let a vet approve them; checked again here
    if (text.split("\n").some((l) => AMOUNT.test(l))) { left.push(`${d.lang}/${d.slug}: the text holds an amount written by hand`); continue; }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, publishedText(text, { now, reviewer: d.reviewer, approvedAt: d.approved_at }));
    fs.rmSync(src);
    done.push(`${d.lang}/${d.slug}`);
  }
  return { done, left };
}

async function approved() {
  const app = (process.env.APP_URL || "https://televet.co").replace(/\/$/, "");
  const t = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=televet-cron`, { headers: { authorization: `bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  if (!t.ok) throw new Error(`job token: HTTP ${t.status}`);
  const r = await fetch(`${app}/api/cron/approved-drafts`, { headers: { authorization: `Bearer ${(await t.json()).value}` }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`approved drafts: HTTP ${r.status}`);
  return (await r.json()).drafts ?? [];
}

if (process.argv[1]?.endsWith("publish-approved.mjs")) {
  const { done, left } = publish(await approved());
  for (const l of left) console.log(`left as a draft — ${l}`);
  console.log(done.length ? `published: ${done.join(", ")}` : "no approved draft to publish");
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `published=${done.length}\n`);
  if (process.env.RUNNER_TEMP) fs.writeFileSync(path.join(process.env.RUNNER_TEMP, "message.txt"),
    `Blog: ${done.length === 1 ? "1 bozza approvata da un veterinario, pubblicata" : `${done.length} bozze approvate da un veterinario, pubblicate`} [skip netlify]\n\n${done.join("\n")}\n`);
}
