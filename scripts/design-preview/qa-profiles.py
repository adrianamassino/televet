"""Public profiles against scripts/design-preview/fake-supabase.py, never the live API."""
import os
import shutil
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("QA_BASE", "http://127.0.0.1:3000")
CLINIC = f"{BASE}/fr/fr/veterinaire/cabinet-veterinaire-du-marais"
VET = f"{CLINIC}/dr-claire-morel"
DIRECTORY = f"{BASE}/fr/fr/annuaire/lyon/clinique-veterinaire-de-la-croix-rousse-lyon-00003"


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
    expect(page.locator("dialog.reservation[open]")).to_be_visible()
    expect(page.locator(".bk-options [data-service]").first).to_be_visible()
    assert set(page.locator(".bk-options [data-service]").evaluate_all("els => els.map(el => el.dataset.service)")) == {mode}
    page.keyboard.press("Escape")
    page.wait_for_url(f"{url}?type={mode}")
    print("PASS", mode, url)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(reduced_motion="reduce")
        page.route("https://**/*", lambda route: route.abort())
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        check_modes(page, VET, "video", 2)
        check_modes(page, CLINIC, "home", 3)
        assert not errors, errors
        browser.close()
