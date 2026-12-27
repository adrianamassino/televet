/**
 * "Pagine pronte", stage 1 (27/12/2026).
 *
 * The pages Next builds ahead (articles, blog lists, FAQ, pricing, legal pages, contact) are put among the site's
 * static files, each at its own address. Cloudflare then serves them the way it serves a picture: the site's code
 * does not run, the database is not read, and the request is not billed. A crawler that loads them a million times
 * costs nothing and slows nothing down (Adriana: "tipo Wix, dove non pagavo per i robot").
 *
 * How: wrangler runs this script just before it uploads the site (wrangler.jsonc → build.command), once OpenNext
 * has built it. A page `.next/server/app/<lang>/<country>/<page>.html` is copied to
 * `.open-next/assets/<lang>/<country>/<page>.html`, and Cloudflare serves `x.html` at the address `/x`
 * (html_handling "auto-trailing-slash", the default: OpenNext accepts no other setup, see AGENTS.md).
 *
 * What changes for these pages, and only for them:
 * - middleware and next.config do not run: no crawler budget (they cost nothing now), no header from next.config;
 * - a link towards one of them is followed as an ordinary page load: Next asks for the page's data, receives the
 *   page itself, and loads it (its own fallback, the same one it uses for a link to another site);
 * - `/x/` and `/x.html` are sent to `/x` by Cloudflare (307) instead of by Next (308).
 * What does not change: the page is the one built at publication, as before (the store of pages built ahead was
 * already read-only), so prices still follow the publication that the hourly `prices` workflow triggers.
 *
 * What stays with the site's code: everything rendered on request (home, search, profiles, booking, account, admin,
 * directory), every page of a country that is not put forward (UNLISTED: its "noindex" header comes from
 * next.config), and any page that was built as "not found" or as a redirect.
 *
 * On since 27/12/2026, 21:01: Adriana said yes ("Sì, pubblica"). PUBLISH below is the switch; `STATIC_PAGES=0`
 * (or `1`) overrides it for a local preview. To go back: PUBLISH = false and one publication — the site's code still
 * holds every one of these pages and serves them again at once.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { UNLISTED } from "../src/lib/countries";

/** The switch. It changes how every visitor receives these pages, at the next publication. */
export const PUBLISH = true;

const APP = ".next/server/app";
const ASSETS = ".open-next/assets";
/** What the last run copied (kept outside the served folder), so that a run with the switch off takes it away again. */
const LEDGER = ".open-next/static-pages.json";

/** The pages that become files, below `/<lang>/<country>/`. Anything else Next builds ahead (admin, sign-in…) stays with the code. */
const KIND = /^(?:pricing|contact|faq|blog|blog\/[^/]+|legal\/[^/]+)$/;

/**
 * Where a page built ahead goes among the static files, or null when the site's code must keep serving it.
 * `route` is its address without the leading slash ("fr/fr/blog/mon-article"); `status` the one Next recorded for it.
 */
export function fileFor(route: string, status: number = 200): string | null {
  const m = /^([a-z]{2})\/([a-z]{2})\/(.+)$/.exec(route);
  if (!m || !KIND.test(m[3])) return null;
  if (UNLISTED.has(m[2].toUpperCase())) return null; // its noindex header is sent by the code
  if (status !== 200) return null; // a "not found" or a redirect copied as a file would answer 200
  return `${route}.html`;
}

/** Every page Next built ahead, as addresses without the leading slash. */
function builtAhead(dir: string, under = ""): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name), rel = under ? `${under}/${name}` : name;
    if (statSync(full).isDirectory()) out.push(...builtAhead(full, rel));
    else if (name.endsWith(".html")) out.push(rel.slice(0, -".html".length));
  }
  return out;
}

const statusOf = (route: string): number => {
  try { return (JSON.parse(readFileSync(join(APP, `${route}.meta`), "utf8")) as { status?: number }).status ?? 200; } catch { return 200; }
};

/** Takes away what an earlier run copied. Only files this script wrote are ever removed. */
function clear(): number {
  if (!existsSync(LEDGER)) return 0;
  let n = 0;
  for (const f of JSON.parse(readFileSync(LEDGER, "utf8")) as string[]) if (existsSync(join(ASSETS, f))) { rmSync(join(ASSETS, f)); n++; }
  rmSync(LEDGER);
  return n;
}

export function run(env: Record<string, string | undefined> = process.env): { copied: number; kept: number; removed: number; on: boolean } {
  const on = env.STATIC_PAGES === "1" || (env.STATIC_PAGES !== "0" && PUBLISH);
  if (!existsSync(ASSETS) || !existsSync(APP)) { console.log("static pages: the site is not built yet, nothing to do"); return { copied: 0, kept: 0, removed: 0, on }; }
  const removed = clear();
  if (!on) { console.log(`static pages: off (pages built ahead are served by the site's code)${removed ? `; ${removed} files from an earlier run removed` : ""}`); return { copied: 0, kept: 0, removed, on }; }
  const done: string[] = [], byKind: Record<string, number> = {};
  let kept = 0;
  try {
    for (const route of builtAhead(APP)) {
      const to = fileFor(route, statusOf(route));
      if (!to) { kept++; continue; }
      const from = join(APP, `${route}.html`), dest = join(ASSETS, to);
      // Never over a file that is already there: a picture or a document of the site always wins over a copy.
      if (existsSync(dest) || !readFileSync(from, "utf8").trimEnd().endsWith("</html>")) { kept++; continue; }
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(from, dest);
      done.push(to);
      const kind = route.split("/")[2] + (route.split("/").length > 3 ? "/…" : "");
      byKind[kind] = (byKind[kind] ?? 0) + 1;
    }
  } finally {
    writeFileSync(LEDGER, JSON.stringify(done)); // written even after a failure, so that the next run can take the copies away
  }
  console.log(`static pages: ${done.length} pages served as files (${Object.entries(byKind).sort().map(([k, n]) => `${k} ${n}`).join(", ")}); ${kept} stay with the site's code`);
  return { copied: done.length, kept, removed, on };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try { run(); } catch (e) {
    // A failure here must not stop a publication: without the copies, the site's code serves these pages as before.
    try { clear(); } catch { /* nothing more to do */ }
    console.log(`static pages: failed (${e instanceof Error ? e.message : String(e)}); the site's code serves these pages`);
  }
}
