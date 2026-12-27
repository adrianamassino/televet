"""Booking flow with sign-in as the last step: three paths, on a phone-sized screen, against the local preview."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

OUT = sys.argv[1]
BASE = os.environ.get("QA_BASE", "http://localhost:3000")
URL = BASE + "/fr/fr/reserver/cabinet-veterinaire-du-marais"
OWNER = {"id": "11111111-1111-4111-8111-111111111111", "aud": "authenticated", "role": "authenticated", "email": "x@exemple.fr", "app_metadata": {}, "user_metadata": {}}
SESSION = json.dumps({"access_token": "owner", "token_type": "bearer", "expires_in": 999999, "expires_at": 4102444800, "refresh_token": "r", "user": OWNER})
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + ((" — " + str(detail)) if detail else ""))

async def steps_state(pg):
    return await pg.evaluate("""() => [...document.querySelectorAll('.bk-steps li')].map(li => (li.className || '-') + ':' + li.querySelector('span').textContent)""")

async def to_details(pg):
    await pg.goto(URL, wait_until="networkidle", timeout=90000)
    if await pg.locator(".bk-options button").count():
        await pg.locator(".bk-options button").first.click()
    await pg.wait_for_selector(".bk-week:not(.loading), .bk-none", timeout=30000)
    n = await pg.locator("button.bk-t").count()
    if n == 0:
        return False
    await pg.locator("button.bk-t").first.click()
    await pg.wait_for_selector("text=Votre animal >> visible=true", timeout=15000)
    return True

async def fake_slots(route):
    # the local preview has no opening hours: one free time, three days ahead
    await route.fulfill(status=200, content_type="application/json", body=json.dumps({"slots": [
        {"start": "2026-12-30T10:00:00.000Z", "end": "2026-12-30T10:20:00.000Z", "day": "2026-12-30"},
        {"start": "2026-12-30T10:30:00.000Z", "end": "2026-12-30T10:50:00.000Z", "day": "2026-12-30"}]}))

async def capture_bookings(pg, sink):
    async def handler(route):
        sink.append(json.loads(route.request.post_data or "{}"))
        await route.fulfill(status=200, content_type="application/json", body="{}")
    await pg.route("**/api/bookings", handler)

async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # A — not signed in, Google at the end
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx.route("**/api/availability**", fake_slots)
        pg = await ctx.new_page()
        ok = await to_details(pg)
        check("A: after the time, the animal form comes first (no sign-in wall)", ok and await pg.locator("h2", has_text="Votre animal").count() == 1)
        check("A: no empty list of animals for a visitor", await pg.locator(".bk-main option", has_text="Nouvel animal").count() == 0)
        st = await steps_state(pg)
        check("A: progress bar = Horaire ✓, Votre animal en cours, Compte, Confirmation", st == ["done:Horaire", "on:Votre animal", "-:Compte", "-:Confirmation"], st)
        await pg.screenshot(path=OUT + "/A1-animal.png", full_page=True)
        await pg.get_by_placeholder("Nom").fill("Milo")
        await pg.locator("textarea.field").fill("Il tousse depuis hier")
        btn = pg.locator(".bk-main button.btn", has_text="Continuer")
        check("A: the button says Continuer", await btn.count() == 1)
        await btn.click()
        await pg.wait_for_selector("text=Connectez-vous pour réserver", timeout=10000)
        st = await steps_state(pg)
        check("A: sign-in is step 3", st == ["done:Horaire", "done:Votre animal", "on:Compte", "-:Confirmation"], st)
        await pg.screenshot(path=OUT + "/A2-compte.png", full_page=True)
        w = await pg.evaluate("document.documentElement.scrollWidth")
        check("A: no sideways scroll at 390 px", w <= 390, w)
        # back keeps what was typed
        await pg.locator(".bk-main button", has_text="Retour").click()
        check("A: Retour keeps the animal's name", await pg.get_by_placeholder("Nom").input_value() == "Milo")
        await pg.locator(".bk-main button.btn", has_text="Continuer").click()
        await pg.wait_for_selector("text=Connectez-vous pour réserver")
        # leave for "Google"
        async def fake_google(route):
            await route.fulfill(status=200, content_type="text/html", body="<html><body>google</body></html>")
        await ctx.route("**/auth/v1/authorize**", fake_google)
        async with pg.expect_navigation(url="**/auth/v1/authorize**", timeout=15000):
            await pg.get_by_role("button", name="Continuer avec Google").click()
        check("A: Google is asked to come back to this booking page", "redirect_to=" in pg.url and "reserver%252Fcabinet-veterinaire-du-marais" in pg.url or "reserver" in pg.url, pg.url[:160])
        # come back signed in
        await ctx.add_init_script("try{localStorage.setItem('sb-127-auth-token', %s)}catch(e){}" % json.dumps(SESSION))
        sent, pets_posts = [], []
        await capture_bookings(pg, sent)
        pg.on("request", lambda r: pets_posts.append(r.post_data) if r.method == "POST" and "/rest/v1/pets" in r.url else None)
        await pg.goto(URL, wait_until="networkidle", timeout=90000)
        try:
            await pg.wait_for_selector("text=Demande envoyée", timeout=15000)
            done = True
        except Exception:
            done = False
        check("A: back from Google, the request leaves by itself", done and len(sent) == 1, f"requests={len(sent)}")
        if sent:
            s = sent[0]
            check("A: the request carries what was typed before signing in", s.get("motive") == "Il tousse depuis hier" and bool(s.get("start")) and bool(s.get("serviceId")), {k: s.get(k) for k in ("serviceId", "start", "petId", "motive")})
            check("A: Milo is created once", len(pets_posts) == 1 and '"Milo"' in (pets_posts[0] or ""), pets_posts)
        await pg.screenshot(path=OUT + "/A3-envoyee.png", full_page=True)
        draft = await pg.evaluate("sessionStorage.getItem('tv-booking-draft')")
        check("A: nothing left in the tab afterwards", draft is None, draft)
        # a reload must not send it again
        await pg.goto(URL, wait_until="networkidle", timeout=90000)
        await pg.wait_for_timeout(1500)
        check("A: reloading the page does not send a second request", len(sent) == 1, len(sent))
        await ctx.close()

        # B — not signed in, e-mail sign-in at the end, animal already known under that name
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx.route("**/api/availability**", fake_slots)
        pg = await ctx.new_page()
        sent, pets_posts = [], []
        await capture_bookings(pg, sent)
        pg.on("request", lambda r: pets_posts.append(r.post_data) if r.method == "POST" and "/rest/v1/pets" in r.url else None)
        await to_details(pg)
        await pg.get_by_placeholder("Nom").fill("noisette")
        await pg.locator(".bk-main button.btn", has_text="Continuer").click()
        await pg.wait_for_selector("text=Connectez-vous pour réserver")
        await pg.locator(".bk-main button", has_text="J'ai déjà un compte").click()
        await pg.locator("input[type=email]").fill("x@exemple.fr")
        await pg.locator("input[type=password]").fill("motdepasse1")
        await pg.locator(".bk-main button.btn", has_text="Me connecter").click()
        try:
            await pg.wait_for_selector("text=Demande envoyée", timeout=15000)
            done = True
        except Exception:
            done = False
        check("B: e-mail sign-in sends the request in the same gesture", done and len(sent) == 1, f"requests={len(sent)}")
        if sent:
            check("B: Noisette already exists, so no second Noisette", len(pets_posts) == 0 and sent[0].get("petId") == "55555555-5555-4555-8555-555555555551", {"petId": sent[0].get("petId"), "inserts": len(pets_posts)})
        await ctx.close()

        # C — already signed in: no sign-in step at all
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx.add_init_script("try{localStorage.setItem('sb-127-auth-token', %s)}catch(e){}" % json.dumps(SESSION))
        await ctx.route("**/api/availability**", fake_slots)
        pg = await ctx.new_page()
        sent = []
        await capture_bookings(pg, sent)
        await to_details(pg)
        await pg.wait_for_selector(".bk-main select.field >> nth=0", timeout=10000)
        opts = await pg.locator(".bk-main select.field >> nth=0").locator("option").all_text_contents()
        check("C: a signed-in owner picks among their animals", opts[:2] == ["Noisette", "Biscotte"], opts)
        await pg.screenshot(path=OUT + "/C1-animal-connecte.png", full_page=True)
        await pg.locator(".bk-main p > button.btn:not(.btn-ghost)").last.click()
        try:
            await pg.wait_for_selector("text=Demande envoyée, text=Total", timeout=15000)
        except Exception:
            pass
        await pg.wait_for_timeout(800)
        asked_login = await pg.locator("text=Connectez-vous pour réserver").count()
        check("C: no sign-in step for someone already signed in", asked_login == 0 and len(sent) == 1, f"requests={len(sent)}")
        await ctx.close()
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} checks passed")
    sys.exit(1 if bad else 0)

asyncio.run(main())
