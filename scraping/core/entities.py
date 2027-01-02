"""Conservative linkage. An office phone or network domain never identifies a person."""

import hashlib
import json
import re
import unicodedata
from collections import defaultdict
from urllib.parse import urlsplit

import phonenumbers
from rapidfuzz.fuzz import token_sort_ratio

FIELDS = """televet_id kind country name legal_name facility_type first_name last_name title
professional_type registration registry facilities address number postal_code city region latitude
longitude phone email website languages hours species specialties emergency home_visit
teleconsultation group service_areas interventions source_url source confidence verified_at
restrictions attribution provenance""".split()
CONTACT = """televet_id name email phone website country region source_url source collected_at
consent email_status restrictions attribution""".split()
EMAIL = re.compile(r"[^\s;@]+@[^\s;@]+\.[^\s;@.]+")
NON_DATA = {
    "televet_id",
    "source",
    "confidence",
    "source_url",
    "verified_at",
    "provenance",
    "attribution",
    "restrictions",
}


def digest(*values):
    return hashlib.sha256(json.dumps(values, sort_keys=True).encode()).hexdigest()[:32]


def clean(value, aliases):
    text = unicodedata.normalize("NFKD", str(value or "").casefold())
    tokens = re.findall(
        r"[^\W_]+", "".join(x for x in text if not unicodedata.combining(x))
    )
    return " ".join(aliases.get(x, x) for x in tokens)


def normalize(raw, config):
    row = {
        k: (v.strip() if isinstance(v, str) else v)
        for k, v in raw.items()
        if k in FIELDS and k not in NON_DATA and v not in (None, "", [], {})
    }
    row["country"] = config["iso"]
    row.setdefault("kind", "clinic")
    if row["kind"] not in ("clinic", "vet") or not row.get("name"):
        raise ValueError("missing name or unsupported kind")
    if row.get("phone"):
        phone = str(row.pop("phone")).split(";")[0]
        try:
            n = phonenumbers.parse(phone, config["iso"])
            if phonenumbers.is_possible_number(n):
                row["phone"] = phonenumbers.format_number(
                    n, phonenumbers.PhoneNumberFormat.E164
                )
        except phonenumbers.NumberParseException:
            pass
    if row.get("email"):
        email = str(row.pop("email")).split(";")[0].strip().lower()
        if EMAIL.fullmatch(email):
            row["email"] = email
    if "website" in row:
        url = urlsplit(str(row["website"]))
        if url.scheme not in ("http", "https") or not url.hostname or url.username:
            del row["website"]
    if "postal_code" in row:
        row["postal_code"] = str(row["postal_code"]).upper()
    if "region" in row:
        row["region"] = config.get("region_map", {}).get(row["region"], row["region"])
    for k, limit in [("latitude", 90), ("longitude", 180)]:
        if k in row:
            row[k] = float(row[k])
            if not -limit <= row[k] <= limit:
                raise ValueError("invalid coordinates")
    return row


class Index:
    def __init__(self, db, config):
        self.db = db
        self.config = config
        db.executescript("""
        CREATE TABLE IF NOT EXISTS entity(id TEXT PRIMARY KEY, body TEXT);
        CREATE TABLE IF NOT EXISTS alias(key TEXT PRIMARY KEY, id TEXT);
        CREATE TABLE IF NOT EXISTS review(a TEXT,b TEXT,score REAL,reason TEXT,PRIMARY KEY(a,b));
        """)
        self.rows = {
            k: json.loads(v) for k, v in db.execute("SELECT id,body FROM entity")
        }
        self.blocks = defaultdict(set)
        for k, r in self.rows.items():
            self.index(k, r)

    def signals(self, r):
        a = self.config["aliases"]
        street = clean(r.get("address"), a)
        number = clean(r.get("number"), a)
        if number and number not in street.split():
            street += " " + number
        city = clean(r.get("city"), a)
        postal = clean(r.get("postal_code"), {}).replace(" ", "")
        domain = (urlsplit(r.get("website", "")).hostname or "").removeprefix("www.")
        coords = ""
        if "latitude" in r and "longitude" in r:
            coords = f"{r['latitude']:.4f},{r['longitude']:.4f}"
        reg = (
            (str(r["registry"]) + ":" + str(r["registration"]))
            if r.get("registration") and r.get("registry")
            else ""
        )
        return dict(
            name=clean(r["name"], a),
            address=street,
            city=city,
            postal=postal,
            domain=domain,
            geo=coords,
            reg=reg,
            phone=r.get("phone"),
            email=r.get("email"),
        )

    def keys(self, r):
        for k, v in self.signals(r).items():
            if v and k not in ("city", "postal"):
                yield r["kind"], k, v

    def index(self, k, r):
        for key in self.keys(r):
            self.blocks[key].add(k)

    def match(self, r, other):
        a, b = self.signals(r), self.signals(other)
        same = {k for k in a if a[k] and a[k] == b[k]}
        diff = {k for k in a if a[k] and b[k] and a[k] != b[k]}
        sim = token_sort_ratio(a["name"], b["name"])
        if r["kind"] == "vet":
            if "reg" in same and sim >= 85:
                return "merge", 100
            return (
                ("review", sim)
                if "reg" in same or (sim >= 90 and "reg" not in diff)
                else ("skip", 0)
            )
        location = "address" in same and bool({"postal", "city"} & same)
        conflict = bool(diff & {"address", "postal", "city"})
        if "geo" in diff:
            conflict |= (
                abs(r["latitude"] - other["latitude"]) > 0.001
                or abs(r["longitude"] - other["longitude"]) > 0.001
            )
        score = round(
            min(
                100,
                sim * 0.5
                + 30 * location
                + 10 * len(same & {"phone", "email", "domain", "geo"}),
            ),
            1,
        )
        if (
            not conflict
            and location
            and ("name" in same or (sim >= 92 and same & {"phone", "email"}))
        ):
            return "merge", score
        if sim >= 80 or (location and same & {"email", "phone"}) or "geo" in same:
            return "review", score
        return "skip", score

    def ingest(self, raw, source, at):
        r = normalize(raw, self.config)
        sid = source["id"]
        url = raw.get("source_url") or source["url"]
        external = raw.get("external_id") or [
            url,
            r["name"],
            r.get("address"),
            r.get("postal_code"),
            r.get("registration"),
        ]
        alias = digest(self.config["iso"], sid, r["kind"], external)
        found = self.db.execute("SELECT id FROM alias WHERE key=?", (alias,)).fetchone()
        candidates = set().union(*(self.blocks[key] for key in self.keys(r)))
        choices = {}
        if not found:
            choices = {k: self.match(r, self.rows[k]) for k in candidates}
        matches = [k for k, (action, _) in choices.items() if action == "merge"]
        key = found[0] if found else (matches[0] if len(matches) == 1 else alias)
        old = self.rows.get(key, {})
        row = {**old, "televet_id": key}
        prov = dict(row.get("provenance", {}))
        evidence = dict(
            source=sid,
            url=url,
            confidence=source["confidence"],
            date=at,
            attribution=source.get("attribution", ""),
            restrictions=source["policy"]["reason"],
        )
        changed = False
        for field, value in r.items():
            if value in ("", None, []):
                continue
            prior = prov.get(field, {})
            if (prior.get("confidence", -1), prior.get("date", "")) > (
                source["confidence"],
                at,
            ):
                continue
            if row.get(field) != value:
                changed = True
            row[field] = value
            prov[field] = evidence
        row.update(
            source=prov["name"]["source"],
            source_url=prov["name"]["url"],
            confidence=prov["name"]["confidence"],
            verified_at=max(p["date"] for p in prov.values()),
            provenance=prov,
            restrictions=sorted(set(p["restrictions"] for p in prov.values())),
            attribution=sorted(
                set(p["attribution"] for p in prov.values() if p["attribution"])
            ),
        )
        self.db.execute(
            "INSERT OR REPLACE INTO entity VALUES(?,?)",
            (key, json.dumps(row, ensure_ascii=False)),
        )
        self.db.execute("INSERT OR IGNORE INTO alias VALUES(?,?)", (alias, key))
        ambiguous = 0
        for k, (action, score) in choices.items():
            if k != key and action != "skip":
                self.db.execute(
                    "INSERT OR IGNORE INTO review VALUES(?,?,?,?)",
                    (
                        *sorted([k, key]),
                        score,
                        "conflicting or insufficient identifiers",
                    ),
                )
                ambiguous += 1
        self.rows[key] = row
        self.index(key, row)
        return (
            row,
            ("new" if not old else "updated" if changed else "unchanged"),
            int(bool(old and not found)),
            ambiguous,
        )
