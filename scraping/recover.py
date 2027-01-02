"""Verify retained GitHub ZIPs without extracting arbitrary members."""

import csv
import hashlib
import io
import json
from pathlib import Path
from zipfile import ZipFile

DIGESTS = {
    "18251309790": "d357815aa39c6984f093eb62cff349763c96b9d65e05fffb1416d5ee11277fec",
    "18429606259": "e3afbdd9a2a4d89c8e3befdbf74476df39cb42badde363caacd5fd69405319b4",
}


def archive(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGESTS[path.stem]:
        raise ValueError("artifact digest mismatch")
    return ZipFile(path)


def rows(z, filename):
    return list(csv.DictReader(io.StringIO(z.read(filename).decode("utf-8-sig"))))


def swiss(path):
    with archive(path) as z:
        records = rows(z, "clinics.csv")
        links = json.loads(z.read("links.json"))
        if (
            records != json.loads(z.read("records.json"))
            or {r["source_url"]: r["listing_text"] for r in records} != links
        ):
            raise ValueError("CSV, JSON and URLs disagree")
        return records, json.loads(z.read("report.json"))


def verify(folder):
    records, report = swiss(folder / "18251309790.zip")
    counts = [
        int(x.split()[-1]) for x in (folder / "listings.txt").read_text().splitlines()
    ]
    assert (
        len(records)
        == len(set(x["source_url"] for x in records))
        == counts[-1]
        == report["exported"]
    )
    report.update(
        pages=len(counts),
        unique_profiles=len({x["detail_text"] for x in records}),
        below_six={
            i + 1: b - a
            for i, (a, b) in enumerate(zip([0] + counts, counts))
            if b - a < 6
        },
        outside=sum("Liechtenstein" in r["detail_text"] for r in records),
    )
    with archive(folder / "18429606259.zip") as z:
        qc = dict(
            links=len(rows(z, "candidate_links.csv")),
            clinics=len(rows(z, "clinic_candidates.csv")),
            pending=sum(
                s["status"] == "permission_pending"
                for s in json.loads(z.read("extraction_report.json"))["sources"]
            ),
        )
    print(json.dumps(dict(CH=report, QC=qc), indent=2))


if __name__ == "__main__":
    import sys

    verify(Path(sys.argv[1]))
