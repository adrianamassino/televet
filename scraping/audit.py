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
    r"conditions.utilisation|terms|\blegal|mentions|copyright|impressum|disclaimer|licen[cs]e|nutzungs|avis.légal|download.policy",
    re.I,
)
RIGHTS = re.compile(
    r"licen[cs]e|droits réservés|copyright|reproduction (?:totale|à)|strictement interdit|usage commercial|automated|scrap|crawl|robot|ODbL|permi[st]|prohibit|autorisation|download.*day|urheberrecht",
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
        if s["adapter"] in ("overture", "stac"):
            report["metadata"] = body.decode()[:1700]
        if s["adapter"] == "stac":
            version = json.loads(body)["latest"]
            for theme in ["places", "divisions"]:
                root = c.base + "/" + version + "/"
                doc = json.loads(c.get(root + "catalog.json"))
                report["catalog_links"] = [
                    i["href"] for i in doc["links"] if i["rel"] == "child"
                ]
                for level in range(3):
                    target = next(
                        (
                            i
                            for i in doc["links"]
                            if i["rel"] == "child" and theme in i["href"]
                        ),
                        None,
                    )
                    if not target:
                        break
                    root = urljoin(root, target["href"])
                    doc = json.loads(c.get(root))
                    report[theme + str(level)] = [
                        root,
                        list(doc),
                        doc.get("license"),
                        [
                            i["href"]
                            for i in doc["links"]
                            if i["rel"] in ("child", "item")
                        ][:3],
                        str(doc.get("assets", ""))[:500],
                    ]
        if s["adapter"] == "overture":
            from xml.etree import ElementTree

            for group in [
                "theme=places/type=place",
                "theme=divisions/type=division_area",
            ]:
                xml = ElementTree.fromstring(
                    c.get(
                        c.base
                        + "/?list-type=2&prefix=release/2026-12-16.0/"
                        + group
                        + "/"
                    )
                )
                keys = [i.text for i in xml.findall(".//{*}Key")]
                report[group] = [len(keys), keys[:1]]
                if keys:
                    c.check(c.base + "/" + keys[0])
        if s["adapter"] == "terms":
            report["policies"] = (
                " ".join(
                    h.parent.get_text(" ", strip=True)[:1800]
                    for h in soup.select("h2,h3")
                    if h.get_text(strip=True).startswith(("Places", "Divisions"))
                )
                or soup.get_text(" ", strip=True)[-4900:]
            )
        if s["adapter"] == "metadata":
            report["resource_pages"] = {
                urljoin(s["url"], a["href"]): a.get_text(" ", strip=True)[:110]
                for a in soup.select('a[href*="/resource/"]')
                if a.get_text(strip=True)
            }
            report["links"] = [
                a["href"] for a in soup.select("a[href]") if "download" in a["href"]
            ][:15]
            report["formats"] = [
                a.get_text(" ", strip=True)[:140] for a in soup.select(".resource-item")
            ][:20]
            report["resources"] = [
                a["href"]
                for a in soup.select("a[href]")
                if re.search(r"\.csv|geojson|creativecommons|\.zip", a["href"], re.I)
            ][:18]
            for a in soup.select(".resource-item"):
                text = a.get_text(" ", strip=True)
                if re.search(
                    "municipalit|régions administratives", text, re.I
                ) and re.search("csv|geojson", text, re.I):
                    link = urljoin(s["url"], a.select_one("a[href]")["href"])
                    page = BeautifulSoup(c.get(link), "html.parser")
                    report.setdefault("downloads", []).extend(
                        [
                            x["href"]
                            for x in page.select("a[href]")
                            if re.search("download|csv|geojson", x["href"], re.I)
                        ]
                    )
                    break
        if s.get("dataset"):
            c.check(s["dataset"])
        if s["adapter"] == "catalog":
            report["catalog"] = {}
            for q in ["vétérinaire", "régions administratives"]:
                result = json.loads(c.get(s["search"], params={"q": q, "rows": 40}))[
                    "result"
                ]
                report["catalog"][q] = [
                    dict(
                        name=d["name"],
                        license=d.get("license_id"),
                        resources=[
                            a["url"]
                            for a in d["resources"]
                            if a["format"].lower() in ["csv", "geojson", "json"]
                        ][:5],
                    )
                    for d in result["results"]
                ]
        if s["adapter"] == "pbf":
            report["downloads"] = [
                a["href"]
                for a in soup.select("a[href]")
                if re.search(
                    "quebec|switzerland|Montreal.*pbf|Zurich.*pbf|licen|POLICY",
                    a["href"],
                )
            ][:10]
            report["intro"] = soup.get_text(" ", strip=True)[:450]
            for f in report["downloads"]:
                if f.endswith(".osm.pbf"):
                    c.check(urljoin(s["url"], f))
        if s["adapter"] == "svs":
            report["filters"] = [i.get("name") for i in soup.select("main [name]")][:55]
            report["listing_count"] = len(soup.select('a[href*="/cabinet/cabinet/"]'))
            report["nav"] = [
                a["href"]
                for a in soup.select("a[href]")
                if "plan du site" in a.get_text(" ", strip=True).lower()
                or "sitemap" in a["href"]
            ][:5]
            try:
                from xml.etree import ElementTree

                xml = ElementTree.fromstring(c.get(c.base + "/sitemap.xml"))
                report["sitemap"] = [
                    x.text for x in xml.findall(".//{*}sitemap/{*}loc")
                ][:20]
                report["profiles_in_sitemap"] = sum(
                    "/cabinet/cabinet/" in str(x.text) for x in xml.findall(".//{*}loc")
                )
            except Exception as e:
                report["errors"].append(str(e))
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
                    re.sub(r"\S+@\S+|(?:\d[ .()-]*){7,}", "[…]", m.group())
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
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--only", nargs="*")
    only = parser.parse_args().only
    clients = Clients()
    sources = {
        s["url"]: s
        for p in Path("scraping/countries").glob("*/config.json")
        for s in json.loads(p.read_text())["sources"]
    }
    sources = {
        u: s
        for u, s in sources.items()
        if not s.get("skip_audit") and (not only or s["id"] in only)
    }
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(lambda s: audit(s, clients), sources.values()))
    Path("audit.json").write_text(json.dumps(results, ensure_ascii=False, indent=2))
    for s, r in zip(sources.values(), results):
        print(s["id"], r["status"])
