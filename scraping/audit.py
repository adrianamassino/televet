"""Review public usage policies, robots and landing-page structure. No profiles."""

import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin

from bs4 import BeautifulSoup
from scraping.core.http import Clients, origin

LEGAL = re.compile(
    r"conditions|terms|legal|utilisation|mentions|copyright|impressum|disclaimer|licen[cs]e|nutzungs|avis.légal|download.policy",
    re.I,
)
RIGHTS = re.compile(
    r"licen[cs]e|droits réservés|copyright|[Rr]eproduction|interdit|commercial|automat|scrap|crawl|robot|ODbL|permi[st]|prohibit|autorisation|download.*day|urheberrecht",
    re.I,
)


def audit(s, clients):
    report = dict(
        checked=datetime.now(timezone.utc).isoformat(),
        url=s["url"],
        status="blocked",
        terms={},
        errors=[],
    )
    try:
        c = clients.for_source(s)
        body = c.get(s["url"])
        soup = BeautifulSoup(body, "html.parser")
        report.update(
            title=soup.title.get_text(strip=True)[:110] if soup.title else "",
            tables=len(soup.select("table")),
            jsonld=len(soup.select('script[type="application/ld+json"]')),
        )
        if s.get("dataset"):
            c.check(s["dataset"])
        urls = []
        for a in soup.select("a[href]"):
            u = urljoin(s["url"], a["href"]).split("#")[0]
            if (
                LEGAL.search(a.get_text(" ", strip=True) + " " + u)
                and u not in urls
                and u.startswith("https://")
            ):
                urls.append(u)
        report["legal_links"] = urls[:20]
        for u in [s["url"]] + [
            x for x in urls if origin(x) == c.base and x != s["url"]
        ][:4]:
            try:
                page = soup if u == s["url"] else BeautifulSoup(c.get(u), "html.parser")
                report["terms"][u] = [
                    m.group()
                    for m in re.finditer(
                        r".{0,80}(?:" + RIGHTS.pattern + r").{0,160}",
                        page.get_text(" ", strip=True),
                        re.I,
                    )
                ][:12]
            except Exception as e:
                report["errors"].append(str(e))
        report["status"] = "review_required"
    except Exception as e:
        report["errors"].append(str(e))
    if "c" in locals():
        report["robots"] = c.robots
    return report


if __name__ == "__main__":
    clients = Clients()
    sources = {
        s["url"]: s
        for p in Path("scraping/countries").glob("*/config.json")
        for s in json.loads(p.read_text())["sources"]
    }
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(lambda s: audit(s, clients), sources.values()))
    Path("audit.json").write_text(json.dumps(results, ensure_ascii=False, indent=2))
    for s, r in zip(sources.values(), results):
        print(s["id"], r["status"])
