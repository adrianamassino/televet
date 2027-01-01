"""Public profiles against scripts/design-preview/fake-supabase.py, never the live API."""
import os
import shutil
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("QA_BASE", "http://127.0.0.1:3000")
CLINIC = f"{BASE}/fr/fr/veterinaire/cabinet-veterinaire-du-marais"
VET = f"{CLINIC}/dr-claire-morel"
DIRECTORY = f"{BASE}/fr/fr/annuaire/lyon/clinique-veterinaire-de-la-croix-rousse-lyon-00003"


def check_actions(page):
    # Both buttons need room even with a long payment label or a narrow viewport.
    companion = page.locator(".booking-companion")
    expect(companion).to_have_attribute("aria-hidden", "true")
    assert companion.evaluate("el => el.getAnimations({subtree: true}).length === 0"), "reduced motion"
    buttons = page.locator(".bk-actions .btn")
    expect(buttons).to_have_count(2)
    for width in (320, 360, 390, 768, 1440):
        page.set_viewport_size({"width": width, "height": 844})
        assert companion.evaluate("""el => {
          const art = el.querySelector('svg').getBoundingClientRect();
          return !art.height || (art.height >= 48 &&
            art.top >= el.previousElementSibling.getBoundingClientRect().bottom);
        }"""), width
        assert buttons.evaluate_all("""([back, next]) => {
          const a = back.getBoundingClientRect(), b = next.getBoundingClientRect();
          if ([back, next].some(el => el.scrollWidth > el.clientWidth + 1 || el.offsetHeight < 44)) return false;
          if (innerWidth <= 640) return b.top - a.bottom >= 14 && a.width === b.width && a.left === b.left;
          return b.left - a.right >= 14 || b.top - a.bottom >= 14;
        }"""), width


def check_modes(page, url, mode, count):
    page.goto(f"{url}?type={mode}")
    expect(page.locator(".profile-modes a")).to_have_count(count)
    selected = page.locator('.profile-modes a[data-selected=true]')
    expect(selected).to_have_count(1)
    expect(page.locator(".book-card .btn")).to_have_attribute("href", selected.get_attribute("href"))
    for link in page.locator('.profile a[href*="/veterinaire/"]').all():
        assert parse_qs(urlparse(link.get_attribute("href")).query)["type"] == [mode]
    page.evaluate("document.fonts.ready")
    for width in (320, 360, 390, 640, 768, 861, 1440):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (url, width)
        assert page.evaluate("""() => [...document.querySelectorAll('.profile-modes a, .book-card .btn, .anchor-nav a')]
            .every(el => el.offsetHeight >= 44 && el.scrollWidth <= el.clientWidth + 1)"""), (url, width)
    page.locator('.book-card .btn').click()
    expect(page.locator("dialog.reservation[open]")).to_be_visible(timeout=30000)
    if url == CLINIC:
        choice = page.locator(".vet-choice a")
        expect(choice).to_have_count(1)
        expect(choice).to_contain_text("Karim Benali")
        choice.click()
    expect(page.locator(".bk-options [data-service]").first).to_be_visible()
    assert set(page.locator(".bk-options [data-service]").evaluate_all("els => els.map(el => el.dataset.service)")) == {mode}
    page.locator(".bk-options [data-service]").first.click()
    expect(page.locator("button.bk-t:visible").first).to_be_visible(timeout=15000)
    page.locator("button.bk-t:visible").first.click()
    if mode == "home":
        check_actions(page)
        page.locator("#booking-address").fill("12 rue des Archives, 75004 Paris")
        page.locator(".bk-main section button.btn:not(.btn-ghost)").click()
    email = page.locator("#booking-email")
    expect(email).to_be_visible()
    check_actions(page)
    expect(page.locator("#booking-message, #booking-password, .bk-finish")).to_have_count(0)
    if mode == "video":
        expect(page.locator("#booking-address")).to_have_count(0)
        # Existing email must require ownership. Correcting a typo returns to email entry.
        page.route("**/api/auth/quick-signup", lambda r: r.fulfill(status=409, json={"error": "exists"}))
        email.fill("existing@example.test")
        page.locator(".bk-main form button.btn:not(.btn-ghost)").last.click()
        expect(page.locator("#booking-password")).to_be_visible()
        expect(email).to_have_value("existing@example.test")
        email.fill("corrected@example.test")
        expect(page.locator("#booking-password")).to_have_count(0)
        expect(page.locator("#booking-message, .bk-finish")).to_have_count(0)
        page.unroute("**/api/auth/quick-signup")
        page.route("**/api/auth/quick-signup", lambda r: r.fulfill(status=500, json={"error": "internal_error"}))
        page.locator(".bk-main form button.btn:not(.btn-ghost)").last.click()
        expect(page.locator(".bk-main [role=alert]")).to_contain_text("Impossible de terminer")
        expect(email).to_have_value("corrected@example.test")
        page.unroute("**/api/auth/quick-signup")
    page.keyboard.press("Escape")
    if url == CLINIC:
        expect(page.locator(".vet-choice a")).to_be_visible()
        page.keyboard.press("Escape")
    page.wait_for_url(f"{url}?type={mode}")
    print("PASS", mode, url)


def check_claim(page):
    page.goto(DIRECTORY)
    expect(page.locator("#claim-profile a.btn").first).to_be_visible()
    page.locator(".claim-interest input").fill("qa@example.test")
    page.route("**/api/directory/*/interest", lambda route: route.fulfill(status=500, json={"error": "internal_error"}))
    page.locator(".claim-interest button").click()
    expect(page.locator(".claim-interest [role=alert]")).to_be_visible()
    expect(page.locator(".claim-interest input")).to_have_value("qa@example.test")
    page.route("**/api/directory/*/interest", lambda route: route.fulfill(json={"ok": True}))
    page.locator(".claim-interest button").click()
    expect(page.locator(".claim-interest [role=status]")).to_be_visible()
    page.set_viewport_size({"width": 360, "height": 640})
    page.evaluate("window.scrollTo(0,0)")
    page.locator(".claim-dock button").click()
    expect(page.locator(".claim-dock")).to_have_count(0)
    # The design-preview account is confined to the local fixture and all writes are intercepted.
    page.evaluate("""() => localStorage.setItem('sb-127-auth-token', JSON.stringify({
        access_token:'vet', token_type:'bearer', expires_at:4102444800, refresh_token:'r',
        user:{id:'22222222-2222-4222-8222-222222222222',aud:'authenticated',role:'authenticated',
              email:'qa@example.test',app_metadata:{},user_metadata:{}}
    }))""")
    page.reload()
    form = page.locator("#claim-profile")
    form.locator("input").fill("QA")
    page.route("**/api/directory/*/claim", lambda route: route.fulfill(status=409, json={"error": "a claim is already open"}))
    form.locator("button").click()
    expect(form.locator("[role=alert]")).to_be_visible()
    expect(form.locator("input")).to_have_value("QA")
    expect(form.locator("[role=status]")).to_have_count(0)
    page.route("**/api/directory/*/claim", lambda route: route.fulfill(json={"claimId": "test", "next": "wait_review"}))
    form.locator("button").click()
    expect(form.locator("[role=status]")).to_be_visible()
    print("PASS directory, notifications, duplicate claim and pending review")


if __name__ == "__main__":
    assert urlparse(BASE).hostname in ("localhost", "127.0.0.1")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(reduced_motion="reduce")
        page.route("https://**/*", lambda route: route.abort())
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        check_modes(page, VET, "video", 2)
        check_modes(page, CLINIC, "home", 3)
        check_claim(page)
        assert not errors, errors
        browser.close()
