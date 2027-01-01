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
    expect(page.locator(".more-faq img, .more-faq picture")).to_have_count(0)
    expect(page.locator(".care-hero picture")).to_have_count(1)
    expect(page.locator(".care-symbol")).to_have_count(13)
    expect(page.locator(".care-species svg.pet-mark")).to_have_count(6)
    expect(page.locator(".home-more section")).to_have_count(8 if page.locator(".more-guides").count() else 7)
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
          if (innerWidth <= 700) {
            const [cat] = rects('.foot-walk');
            const groups = rects('.foot-group');
            if (cat.top < groups.at(-1).bottom || cat.bottom > rects('.foot-end')[0].top)
              problems.push('footer illustration overlaps navigation');
          }
          if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal overflow');
          for (const el of document.querySelectorAll('.site-header .in,.care a,.care-topic,.care-trust li,.foot-group')) {
            if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) problems.push(el.textContent.slice(0,40));
          }
          return problems;
        }""")
        assert not issues, (locale, width, issues)
        expect(page.locator(".foot-bird" if width <= 700 else ".foot-pair" if width <= 1110 else ".foot-sleep")).to_be_visible()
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


def check_results(page):
    from urllib.parse import urlparse, parse_qs

    def choose(pos, part):
        menu = page.locator(".find-tools details").nth(pos)
        menu.locator("summary").click()
        menu.locator(f'a[href*="{part}"]').first.click()
        page.wait_for_url(lambda url: part in url)

    for locale in LOCALES:
        page.goto(f"{BASE}/{locale}/recherche?type=video")
        page.evaluate("document.fonts.ready")
        expect(page.locator(".rs-top input[name=q]")).to_have_count(0)
        expect(page.locator(".find-tools summary")).to_have_count(3)
        for width in (320, 360, 390, 768, 1280):
            page.set_viewport_size({"width": width, "height": 810})
            issues = page.evaluate("""() => {
              const nodes = [...document.querySelectorAll('.find-intro, .rs-h1, .rs-card, .rs-time, .rs-act, .find-tools summary, .rs-head, .rs-empty, .rs-sub, .rs-day, .rs-book')];
              return nodes.filter(el => el.clientWidth && (el.scrollWidth > el.clientWidth + 2 ||
                el.getBoundingClientRect().right > innerWidth + 1)).map(el=>el.className || el.textContent);
            }""")
            assert not issues, (locale, width, issues)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (locale, width)
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(f"{BASE}/fr/fr")
    page.locator(".more-faq summary").first.click()
    expect(page.locator(".more-faq details p").first).to_be_visible()
    page.locator(".more-dir summary").first.click()
    expect(page.locator(".more-dir .more-links a").first).to_be_visible()
    assert page.locator(".more-dir .more-links a").count() > 90
    page.locator(".more-vets label").filter(has=page.locator('input[value=video]')).click()
    expect(page.locator(".more-vets input[name=q]")).to_be_hidden()
    page.locator(".more-vets button").click()
    expect(page.locator(".rs-card").first).to_be_visible()
    expect(page.locator(".rs-urgent")).to_have_count(0)
    for width in (360, 390):
        page.set_viewport_size({"width": width, "height": 844})
        # Weekday and date must stay on separate lines, including « Aujourd’hui ».
        day = page.locator(".rs-day:visible").first
        assert day.evaluate("""el => el.querySelector('small').getBoundingClientRect().top >=
            el.querySelector('b').getBoundingClientRect().bottom"""), width
        launcher = page.locator("#result-help .tvc-fab")
        expect(launcher).to_be_visible()
        assert launcher.bounding_box()["y"] >= page.locator(".rs-card").first.evaluate("c => c.getBoundingClientRect().bottom")
        launcher.click()
        expect(page.locator(".tvc-panel input")).to_be_focused()
        page.keyboard.press("Escape")
        expect(launcher).to_be_focused()
    page.locator(".find-tools summary").nth(2).click()
    page.keyboard.press("Escape")
    expect(page.locator(".find-panel").last).to_be_hidden()
    choose(0, "sp=cat")
    choose(1, "when=3d")
    choose(0, "lang=fr")
    choose(2, "type=home")
    page.locator(".rs-top input[name=q]").fill("Paris")
    page.locator(".rs-top button").click()
    page.wait_for_url(lambda url: 'q=Paris' in url)
    assert parse_qs(urlparse(page.url).query) == {"type":["home"],"sp":["cat"],"q":["Paris"],"when":["3d"],"lang":["fr"]}
    choose(2, "type=video")
    assert "q=Paris" not in page.url
    page.goto(f"{BASE}/fr/fr/recherche?type=video&sp=equine")
    expect(page.locator(".rs-empty")).to_be_visible()
    page.locator(".rs-empty .rs-book").click()
    expect(page.locator("a.rs-time").first).to_be_visible()
    href = page.locator("a.rs-time").first.get_attribute("href")
    assert "/reserver/" in href and "at=" in href and "service=" in href
    page.locator("a.rs-time").first.click()
    page.wait_for_url(f"{BASE}/fr/fr/reserver/**")
    expect(page.locator(".bk").first).to_be_visible()
    print("PASS search, filters, city, empty state, time slot and booking handoff")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        for locale in LOCALES:
            check_layout(page, locale)
        check_controls(page)
        check_results(page)
        assert not errors, errors
        browser.close()
