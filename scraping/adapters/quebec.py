"""Fetch only administrative polygons or municipal codes (CC BY 4.0, Québec)."""

import csv
import io
import json
import re
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

from bs4 import BeautifulSoup
from scraping.core.http import Clients, require
from scraping.core.policy import authorize


def municipalities(source, client):
    data = client.get(source["url"])
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252")
    rows = csv.DictReader(
        io.StringIO(text), delimiter=";" if ";" in text.splitlines()[0] else ","
    )
    print(rows.fieldnames)
    fields = [
        f
        for f in rows.fieldnames
        if re.search("munnom|reg|municode|muncode|latitude|longitude", f, re.I)
    ]
    if not fields:
        raise ValueError("unknown municipal schema")
    return [{k: r[k] for k in fields} for r in rows]


def boundaries(source, client, clients):
    page = BeautifulSoup(client.get(source["url"]), "html.parser")
    links = [a["href"] for a in page.select("a[href]") if ".zip" in a["href"].lower()]
    print("Boundary downloads", links[:2])
    url = next(
        u
        for u in links
        if urlsplit(u).hostname in source["hosts"] and u.lower().endswith(".zip")
    )
    c = clients.for_source({"url": url})
    c.check(url)
    import pyogrio
    import shapely
    from scraping.core.http import read

    with c.request(url) as r:
        require(r)
        raw = read(r, 180_000_000)
    with ZipFile(io.BytesIO(raw)) as z:
        names = [name for name in z.namelist() if name.lower().endswith(".shp")]
        print("Layers", names[:18])
        layer = next(n for n in names if re.search(r"(^|/)reg.*\.shp$", n, re.I))
    path = "/vsizip/" + str(Path("boundaries.zip").absolute()) + "/" + layer
    Path("boundaries.zip").write_bytes(raw)
    df = pyogrio.read_dataframe(path).to_crs(4326)
    print("Fields", list(df.columns))
    if len(df) != 17:
        raise ValueError("unexpected number of regions")
    df.geometry = shapely.simplify(df.geometry, 0.00005)
    return json.loads(df.to_json())


if __name__ == "__main__":
    clients = Clients()
    folder = Path("geography")
    folder.mkdir(exist_ok=True)
    for s in json.loads(Path("scraping/countries/CA-QC/config.json").read_text())[
        "references"
    ]:
        try:
            authorize(s)
            c = clients.for_source(s)
            output = (
                municipalities(s, c)
                if s["id"] == "municipalities"
                else boundaries(s, c, clients)
            )
            (folder / (s["id"] + ".json")).write_text(
                json.dumps(output, ensure_ascii=False)
            )
        except Exception as e:
            print(s["id"], type(e).__name__, str(e))
    if not list(folder.iterdir()):
        raise SystemExit("no geographic resources acquired")
