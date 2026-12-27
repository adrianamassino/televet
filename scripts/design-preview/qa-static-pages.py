"""Pages built ahead served as plain files (scripts/static-pages.ts): do they still behave as pages of the site?

Run against the local Cloudflare preview started with STATIC_PAGES=1, on a phone-sized screen:
    QA_BASE=http://localhost:8787 python3 scripts/design-preview/qa-static-pages.py

It checks what a file cannot guarantee by itself: the page comes alive (React attaches to it without an error),
links from it and towards it work, accented addresses load, and the back button returns where it should.
"""
import asyncio, os, re, sys
from urllib.parse import quote, unquote, urlsplit
from playwright.async_api import async_playwright

BASE = os.environ.get("QA_BASE", "http://localhost:8787")
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + ((" — " + str(detail)) if detail else ""))


ALIVE = """() => [...document.querySelectorAll('a, button')].some(el => Object.keys(el).some(k => k.startsWith('__reactFiber') || k.startsWith('__reactProps')))"""
STATIC_LINK = re.compile(r"^/[a-z]{2}/[a-z]{2}/(pricing|faq|contact|blog)$")


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="fr-FR",
                                        user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1")
        pg = await ctx.new_page()
        errors, served, failed = [], {}, []
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))

        def on_response(r):
            u = urlsplit(r.url)
            if u.netloc != urlsplit(BASE).netloc:
                return
            h = r.headers
            if r.request.resource_type in ("document", "fetch", "xhr") and not u.path.startswith(("/_next/", "/api/")):
                served.setdefault(unquote(u.path), []).append({"status": r.status, "rsc": "_rsc=" in u.query, "file": "etag" in h and not any(k.startswith("x-nextjs") or k == "x-opennext" for k in h), "type": h.get("content-type", "")})
            if r.status >= 400 and not u.path.startswith("/api/"):
                failed.append(f"{r.status} {u.path}")
        pg.on("response", on_response)

        def real_errors():
            # The local preview cannot reach Stripe or the map tiles, and the test database has no sign-in: not this script's subject.
            return [e for e in errors if not re.search(r"stripe|ERR_TUNNEL|ERR_CONNECTION|net::ERR|Failed to load resource|supabase|auth", e, re.I)]

        # 1. A page served as a file comes alive.
        await pg.goto(BASE + "/fr/fr/pricing", wait_until="networkidle", timeout=90000)
        first = served.get("/fr/fr/pricing", [{}])[0]
        check("pricing is served as a file", first.get("file") and first.get("status") == 200, first)
        await pg.wait_for_function(ALIVE, timeout=20000)
        check("pricing comes alive (React attached)", await pg.evaluate(ALIVE))
        check("pricing: no error while coming alive", not real_errors(), real_errors()[:3])
        hydr = [e for e in errors if re.search(r"hydrat|#418|#423|#425|did not match", e, re.I)]
        check("pricing: the page built ahead matches what the browser builds", not hydr, hydr[:2])
        title = await pg.title()
        check("pricing has its title", "Televet" in title, title)

        # 2. From a file to a page rendered on request. (The site's links are plain links: every click is a page load,
        #    whether the page left is a file or not.)
        home = pg.locator('a[href="/fr/fr"], a[href="/fr/fr/"]').first
        if await home.count():
            await home.click()
            await pg.wait_for_url(re.compile(r"/fr/fr/?$"), timeout=30000)
            await pg.wait_for_load_state("networkidle")
            await pg.wait_for_function(ALIVE, timeout=20000)
            check("file → home: arrives and comes alive", urlsplit(pg.url).path.rstrip("/") == "/fr/fr", pg.url)
        else:
            check("file → home: a link to the home exists", False)
            await pg.goto(BASE + "/fr/fr", wait_until="networkidle")

        # 3. From a page rendered on request to a file: loads as an ordinary page.
        hrefs = await pg.evaluate("() => [...document.querySelectorAll('a[href]')].filter(a => a.offsetParent !== null).map(a => a.getAttribute('href'))")
        targets = [h for h in dict.fromkeys(hrefs) if STATIC_LINK.match(h or "")]
        check("home links to pages served as files", bool(targets), targets[:6])
        before = {k: len(v) for k, v in served.items()}
        if targets:
            t = targets[0]
            await pg.evaluate("() => { window.__same = true; }")
            await pg.locator(f'a[href="{t}"] >> visible=true').first.click()
            await pg.wait_for_url(re.compile(re.escape(t) + r"/?$"), timeout=30000)
            await pg.wait_for_load_state("networkidle")
            await pg.wait_for_function(ALIVE, timeout=20000)
            got = served.get(t, [])[before.get(t, 0):]
            check(f"home → {t}: arrives and comes alive", urlsplit(pg.url).path == t and await pg.evaluate(ALIVE), pg.url)
            check(f"home → {t}: loaded as a page of its own", await pg.evaluate("() => window.__same !== true"))
            check(f"home → {t}: served as a file", any(g["file"] and not g["rsc"] for g in got), got)
            print(f"     requests for {t} after the click: {len(got)} ({sum(1 for g in got if g['rsc'])} asked as data and answered with the page)")
            await pg.go_back(wait_until="networkidle")
            check("back button returns to the home", urlsplit(pg.url).path.rstrip("/") == "/fr/fr", pg.url)

        # 4. How many pages-as-files the home asks for in advance (each is a full page downloaded for nothing).
        await pg.goto(BASE + "/fr/fr", wait_until="networkidle")
        mark = {k: len(v) for k, v in served.items()}
        await pg.evaluate("async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } }")
        await pg.wait_for_load_state("networkidle")
        ahead = {k: len(v) - mark.get(k, 0) for k, v in served.items() if len(v) > mark.get(k, 0) and any(g["rsc"] and g["file"] for g in v[mark.get(k, 0):])}
        print(f"     home, scrolled to the bottom: {len(ahead)} pages-as-files asked in advance: {sorted(ahead)[:8]}")
        check("home does not download dozens of pages in advance", len(ahead) <= 8, len(ahead))

        # 5. Between two files.
        await pg.goto(BASE + "/fr/fr/faq", wait_until="networkidle")
        await pg.wait_for_function(ALIVE, timeout=20000)
        nxt = await pg.evaluate("() => [...document.querySelectorAll('a[href]')].filter(a => a.offsetParent !== null).map(a => a.getAttribute('href')).find(h => /^\\/fr\\/fr\\/(pricing|contact|blog)$/.test(h))")
        if nxt:
            await pg.locator(f'a[href="{nxt}"] >> visible=true').first.click()
            await pg.wait_for_url(re.compile(re.escape(nxt) + r"/?$"), timeout=30000)
            await pg.wait_for_function(ALIVE, timeout=20000)
            check(f"faq → {nxt}: arrives and comes alive", urlsplit(pg.url).path == nxt)
        else:
            check("faq links to another page served as a file", False)

        # 6. An article with accented letters in its address, reached from its list.
        for loc in ("pl/pl", "it/it", "fr/fr"):
            await pg.goto(f"{BASE}/{loc}/blog", wait_until="networkidle")
            art = await pg.evaluate("(loc) => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).find(h => h && h.startsWith('/' + loc + '/blog/') && /[^\\x00-\\x7f]|%[0-9A-Fa-f]{2}/.test(h))", loc)
            if not art:
                print(f"     {loc}: no accented address in the list")
                continue
            path = unquote(art)
            await pg.evaluate("() => { window.__same = true; }")
            await pg.locator(f'a[href="{art}"]').first.click()
            await pg.wait_for_url(lambda u: unquote(urlsplit(u).path) == path, timeout=30000)
            await pg.wait_for_load_state("networkidle")
            await pg.wait_for_function(ALIVE, timeout=20000)
            got = served.get(path, [])
            check(f"{loc}: accented article opens from the list and comes alive", bool(await pg.locator("h1").count()), path[:70])
            check(f"{loc}: accented article is served as a file", any(g["file"] and g["status"] == 200 and not g["rsc"] for g in got), got[-2:])
            check(f"{loc}: one request for the article, not two", len(got) == 1, len(got))
            r = await ctx.request.get(BASE + quote(path), max_redirects=0)
            check(f"{loc}: the same address typed by hand answers 200", r.status == 200, r.status)
            r = await ctx.request.get(BASE + quote(path).lower().replace(loc + "/blog", loc + "/blog"), max_redirects=0)
            print(f"     {loc}: lower-case escapes answer {r.status} {r.headers.get('location', '')[:60]}")
            canon = await pg.evaluate("() => document.querySelector('link[rel=canonical]')?.href")
            check(f"{loc}: canonical address is the article's own", canon and unquote(urlsplit(canon).path) == path, canon)

        # 7. From an article to booking (a page rendered on request).
        await pg.goto(BASE + "/fr/fr/blog", wait_until="networkidle")
        art = await pg.evaluate("() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).find(h => h && h.startsWith('/fr/fr/blog/'))")
        await pg.goto(BASE + art, wait_until="networkidle")
        await pg.wait_for_function(ALIVE, timeout=20000)
        cta = await pg.evaluate("() => [...document.querySelectorAll('a[href]')].filter(a => a.offsetParent !== null).map(a => a.getAttribute('href')).find(h => /^\\/fr\\/fr\\/(recherche|veterinaire|reserver|[a-z-]*veterinaire[a-z-]*)(\\?|\\/|$)/.test(h))")
        if cta:
            await pg.locator(f'a[href="{cta}"] >> visible=true').first.click()
            await pg.wait_for_load_state("networkidle")
            check("article → its call to action: arrives", urlsplit(pg.url).path.startswith(urlsplit(cta).path.rstrip("/")), pg.url)
        else:
            check("article has a visible link to search or booking", False)

        check("no page of the site answered an error", not failed, failed[:5])
        check("no error in the browser during the whole visit", not real_errors(), real_errors()[:3])
        await browser.close()
    ok = sum(1 for _, o, _ in results if o)
    print(f"\n{ok}/{len(results)} checks passed")
    sys.exit(0 if ok == len(results) else 1)


asyncio.run(main())
