"""Parse the historical SVS export and current French practice profile text."""

import re
from urllib.parse import urlsplit

TYPES = {
    "Cabinet vétérinaire",
    "Clinique vétérinaire",
    "Laboratoire vétérinaire",
    "Office / établissement public",
}
SPECIES = {
    "Chevaux",
    "Animaux de rente",
    "Petits animaux / animaux domestiques",
    "Chats",
    "Chiens",
    "Mammifères domestiques",
    "Oiseaux",
    "Reptiles",
    "Animaux exotiques",
}
SERVICES = {
    "Chirurgie",
    "Médecine interne",
    "Dermatologie",
    "Gynécologie",
    "Dentisterie",
    "Imagerie",
    "Ophtalmologie",
    "Médecine générale",
    "Cardiologie",
    "Oncologie",
    "Anesthésie",
    "Orthopédie",
    "Neurologie",
}


def profile(r):
    text = r["detail_text"].split("Profil du cabinet\n", 1)[1]
    lines = text.strip().splitlines()
    name = lines[0].strip()
    i = next(i for i, x in enumerate(lines) if re.match(r"^(?:FL-)?\d{4}\s", x))
    postal, town = lines[i].split(maxsplit=1)
    city, _, region = town.rpartition(", ")
    if region == "Liechtenstein":
        return
    if not city or i < 2:
        raise ValueError("unrecognized address")
    header = lines[i + 1 : i + 6]
    contact = next(
        (x for x in header if re.fullmatch(r"[^\s@]+@[^\s@]+\.[a-zA-Z]+", x)), ""
    )
    website = next(
        (
            u
            for u in r["websites"].split("; ")
            if urlsplit(u).hostname and not urlsplit(u).hostname.endswith("gstsvs.ch")
        ),
        "",
    )
    lines = (
        lines[: lines.index("Offre de stages")] if "Offre de stages" in lines else lines
    )
    tags = set(lines)
    data = dict(
        name=name,
        facility_type=lines[1] if lines[1] in TYPES else "",
        address=lines[i - 1],
        postal_code=postal,
        city=city,
        region=region,
        phone=re.split(r";|oder", r["phones"])[0].lstrip("/"),
        email=contact,
        website=website,
        source_url=r["source_url"],
        species=sorted(tags & SPECIES),
        specialties=sorted(tags & SERVICES),
        home_visit=True if "Visites à domicile" in tags else None,
        emergency=True if "Téléphone d’urgence" in tags else None,
    )
    if "Heures d'ouverture" in tags and "Dimanche" in tags:
        start = lines.index("Heures d'ouverture") + 1
        end = lines.index("Dimanche") + 1
        while end < len(lines) and re.match(r"\d\d:|férmé|fermé", lines[end]):
            end += 1
        data["hours"] = " | ".join(lines[start:end])
    yield data
    if "Vétérinaires SVS" in tags:
        for x in lines[lines.index("Vétérinaires SVS") + 1 :]:
            if x in (
                "Caractéristiques du cabinet",
                "Prestations",
                "Mettre à jour les données",
            ):
                break
            match = re.fullmatch(
                r"([\w .’'-]+ [\w .’'-]+), ((?:Dr\. )?med\. vet\..*)", x
            )
            if match:
                yield dict(
                    kind="vet",
                    name=match[1],
                    title=match[2],
                    facilities=[name],
                    address=data["address"],
                    postal_code=postal,
                    city=city,
                    region=region,
                    source_url=r["source_url"],
                    external_id=r["source_url"] + "#" + match[1],
                )
