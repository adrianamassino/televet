"""Check the responsive homepage on the local design preview (see README.md)."""
import os
import shutil
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("QA_BASE", "http://127.0.0.1:3000")
LOCALES = "fr/fr it/it en/gb es/es de/de pl/pl pt/pt nl/be es/ar pt/br".split()


def check_layout(page, locale):
    page.goto(f"{BASE}/{locale}")
    expect(page.locator(".care-pets")).to_be_visible()
    page.evaluate("document.fonts.ready")
    for width in (360, 390, 768, 1111, 1280, 1440):
        page.set_viewport_size({"width": width, "height": 844})
        # Allow Chromium to apply the new media queries before measuring the logo and menu.
        page.wait_for_function("() => !document.getAnimations().some(a => a instanceof CSSTransition)")
        issues = page.evaluate("""() => {
          const problems = [];
          const rects = s => [...document.querySelectorAll(s)].map(el => el.getBoundingClientRect());
          const [video, home] = rects('.care-actions a');
          const pets = rects('.care-species a');
          if (video.y !== home.y || video.right > home.x) problems.push('consultation cards');
          if (pets.length !== 6 || !pets.every(p => p.y === pets[0].y)) problems.push('pets row');
          if (innerWidth <= 760) {
            const [trust, photo, animals] = rects('.care-trust, .care-stage picture, .care-pets');
            if (trust.bottom > photo.y + 1 || photo.bottom > animals.y + 1) problems.push('mobile order');
          }
          if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal overflow');
          for (const el of document.querySelectorAll('.site-header .in,.care a,.care-topic,.care-trust li,.foot-group')) {
            if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) problems.push(el.textContent.slice(0,40));
          }
          return problems;
        }""")
        assert not issues, (locale, width, issues)
    print("PASS layout", locale)


def check_controls(page):
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(f"{BASE}/fr/fr")
    page.locator(".site-burger summary").click()
    page.locator('.site-burger a[href$="#specialties"]').click()
    expect(page.locator(".site-burger nav")).to_be_hidden()
    expect(page.locator("#specialties")).to_be_in_viewport()
    topics = page.locator(".care-topic")
    expect(topics).to_have_count(11)
    for button in topics.all():
        button.click()
        dialog = page.locator(".care-dialog[open]")
        expect(dialog).to_be_visible()
        expect(dialog.locator("li").first).not_to_be_empty()
        expect(dialog.locator("a")).to_have_attribute("href", "/fr/fr/recherche")
        page.keyboard.press("Escape")
        expect(button).to_be_focused()
    page.locator('.care-species a[href="#small-pets"]').click()
    expect(page.locator("#small-pets a")).to_have_count(2)
    expect(page.locator("#small-pets")).to_be_visible()
    for group in page.locator(".foot-group").all():
        toggle = group.locator("button")
        toggle.click()
        expect(group.locator("ul")).to_be_visible()
        toggle.click()
        expect(group.locator("ul")).to_be_hidden()
    page.set_viewport_size({"width": 1280, "height": 850})
    expect(page.locator(".foot-group ul").first).to_be_visible()
    page.locator(".care-menu summary").click()
    page.locator('.care-menu a[href$="#how"]').click()
    expect(page.locator("#how")).to_be_in_viewport()
    for mode in ("video", "home", "clinic"):
        page.locator(f'.care-hero a[href$="type={mode}"]').click()
        expect(page).to_have_url(f"{BASE}/fr/fr/recherche?type={mode}")
        expect(page.locator(".rs-body")).to_be_visible()
        page.go_back()
    print("PASS navigation, topics, small pets, footer and search modes")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        for locale in LOCALES:
            check_layout(page, locale)
        check_controls(page)
        assert not errors, errors
        browser.close()
