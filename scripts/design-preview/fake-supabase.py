#!/usr/bin/env python3
"""Tiny stand-in for Supabase (PostgREST + Auth + Storage) used only to preview the design of data pages locally.
It serves fixture rows for any table, honours `eq.` filters on top-level columns, returns one object for
single/maybeSingle requests, accepts writes (and forgets them), and signs anyone in as the fixture user.
Run: python3 scripts/design-preview/fake-supabase.py 54321"""
import json, sys, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs, unquote

OWNER = "11111111-1111-4111-8111-111111111111"
VET_USER = "22222222-2222-4222-8222-222222222222"
PRACTICE = "33333333-3333-4333-8333-333333333333"
P1, P2 = "44444444-4444-4444-8444-444444444441", "44444444-4444-4444-8444-444444444442"
PET1, PET2 = "55555555-5555-4555-8555-555555555551", "55555555-5555-4555-8555-555555555552"
PHOTO1 = "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=600&q=70"
PHOTO2 = "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=600&q=70"
LOGO = "/logo.svg"

def rules(start="09:00", end="19:00"):
    return [{"weekday": d, "start_time": start, "end_time": end, "slot_min": 30} for d in (1, 2, 3, 4, 5)]

services = [
    {"id": "s1", "practice_id": PRACTICE, "practitioner_id": P1, "type": "video", "custom_name": None, "catalog_code": "video_advice", "description": "Téléconseil en visio : un avis, des conseils, une orientation.", "duration_min": 20, "price_cents": 2000, "currency": "EUR", "online_payment": True, "active": True, "weekdays": [1,2,3,4,5,6], "confirmation_note": None, "reminder_note": None},
    {"id": "s2", "practice_id": PRACTICE, "practitioner_id": P1, "type": "video", "custom_name": "Téléconsultation de suivi", "catalog_code": "video_followup", "description": "Suivi d'un animal déjà vu par le vétérinaire.", "duration_min": 30, "price_cents": 3500, "currency": "EUR", "online_payment": True, "active": True, "weekdays": [1,2,3,4,5], "confirmation_note": None, "reminder_note": None},
    {"id": "s3", "practice_id": PRACTICE, "practitioner_id": P2, "type": "home", "custom_name": None, "catalog_code": "home_consult", "description": "Consultation à votre domicile, Paris et petite couronne.", "duration_min": 45, "price_cents": 8000, "currency": "EUR", "online_payment": True, "active": True, "weekdays": [1,2,3,4,5], "confirmation_note": None, "reminder_note": None},
    {"id": "s4", "practice_id": PRACTICE, "practitioner_id": P2, "type": "home", "custom_name": "Vaccination à domicile", "catalog_code": "home_vaccine", "description": "Rappel de vaccin chez vous, carnet mis à jour.", "duration_min": 30, "price_cents": 7000, "currency": "EUR", "online_payment": True, "active": True, "weekdays": [1,2,3,4,5], "confirmation_note": None, "reminder_note": None},
    {"id": "s5", "practice_id": PRACTICE, "practitioner_id": P1, "type": "clinic", "custom_name": None, "catalog_code": "clinic_consult", "description": "Consultation au cabinet.", "duration_min": 30, "price_cents": 4500, "currency": "EUR", "online_payment": False, "active": True, "weekdays": [1,2,3,4,5], "confirmation_note": None, "reminder_note": None},
]
practitioners = [
    {"id": P1, "practice_id": PRACTICE, "approved": True, "active": True, "commission_pct": 10, "commission_fixed_cents": 0, "slug": "dr-claire-morel", "title": "Dr", "display_name": "Claire Morel", "photo_url": PHOTO1, "specialties": ["Médecine générale", "Félins", "Nutrition"], "bio": "Diplômée de l'ENVA, Claire a exercé huit ans en clinique à Paris avant de se consacrer au suivi à distance et à domicile. Elle aime prendre le temps d'expliquer.", "languages": ["fr", "en"], "species": ["dog", "cat", "rabbit"], "school": "ENVA Maisons-Alfort", "experience_years": 12, "lead_time_min": 60, "video_link": None, "opening_rules": rules()},
    {"id": P2, "practice_id": PRACTICE, "approved": True, "active": True, "commission_pct": 10, "commission_fixed_cents": 0, "slug": "dr-karim-benali", "title": "Dr", "display_name": "Karim Benali", "photo_url": PHOTO2, "specialties": ["Visites à domicile", "Chiens âgés", "Dermatologie"], "bio": "Karim se déplace à vélo cargo dans Paris et la petite couronne. Son credo : un animal examiné chez lui est un animal qui montre ses vrais symptômes.", "languages": ["fr", "ar", "es"], "species": ["dog", "cat"], "school": "VetAgro Sup Lyon", "experience_years": 9, "lead_time_min": 120, "video_link": None, "opening_rules": rules("08:30", "18:00")},
]
practice = {"id": PRACTICE, "owner_user_id": VET_USER, "name": "Cabinet Vétérinaire du Marais", "slug": "cabinet-veterinaire-du-marais", "kind": "clinic", "headline": "Téléconsultation et visites à domicile dans Paris, du lundi au samedi",
    "about": "Un cabinet de quartier qui a choisi de venir à vous : en visio pour un premier avis, chez vous pour l'examen, au cabinet pour les actes techniques. Nous suivons chiens, chats et lapins avec une attention particulière aux animaux âgés et anxieux.",
    "address": "12 rue des Archives", "postal_code": "75004", "city": "Paris", "phone": "+33 1 42 00 00 00", "email": "contact@exemple.fr", "website": "https://exemple.fr", "cover_url": None, "logo_url": LOGO,
    "languages": ["fr", "en", "es"], "species": ["dog", "cat", "rabbit", "rodent"], "facilities": ["parking", "wheelchair"], "payment_methods": ["card", "cash"], "access_info": "Métro Hôtel de Ville ou Rambuteau. Interphone « Cabinet », 1er étage avec ascenseur.", "founded_year": 2014,
    "timezone": "Europe/Paris", "country": "FR", "booking_enabled": True, "published": True, "auto_confirm": True, "stripe_status": "active", "mp_status": None, "commission_pct": 10, "commission_fixed_cents": 0,
    "widget_title": "Prendre rendez-vous", "email_language": "fr", "reminders": True, "lat": 48.8585, "lng": 2.3553,
    "services": services, "practitioners": practitioners, "service_zones": [{"id": "z1", "practice_id": PRACTICE, "postal_prefixes": ["75", "92", "93", "94"], "radius_km": 12}]}
practice2 = dict(practice, id="66666666-6666-4666-8666-666666666666", owner_user_id="x2", name="Dr Léa Fontaine — vétérinaire à domicile", slug="dr-lea-fontaine", kind="mobile", headline="Vétérinaire à domicile, chats et NAC, Paris Ouest", city="Boulogne-Billancourt", postal_code="92100", logo_url=None, lat=48.8397, lng=2.2399,
    services=[s for s in services if s["type"] != "clinic"], practitioners=[practitioners[1]])
practice3 = dict(practice, id="77777777-7777-4777-8777-777777777777", owner_user_id="x3", name="Visio Vét' Lyon", slug="visio-vet-lyon", kind="video", headline="Téléconseil 7 j/7, de 8 h à 22 h", city="Lyon", postal_code="69002", logo_url=None, lat=45.75, lng=4.83,
    services=[s for s in services if s["type"] == "video"], practitioners=[practitioners[0]])

pets = [
    {"id": PET1, "owner_id": OWNER, "name": "Noisette", "species": "cat", "created_at": "2026-01-10T10:00:00Z"},
    {"id": PET2, "owner_id": OWNER, "name": "Biscotte", "species": "dog", "created_at": "2026-03-02T10:00:00Z"},
]
bookings = [
    {"id": "b1", "practice_id": PRACTICE, "practitioner_id": P1, "owner_id": OWNER, "pet_id": PET1, "service_id": "s1", "starts_at": "2026-12-26T10:00:00Z", "ends_at": "2026-12-26T10:20:00Z", "type": "video", "status": "confirmed", "address": None, "motive": "Noisette éternue depuis deux jours et mange moins.", "access_notes": None, "price_cents": 2000, "currency": "EUR", "payment_status": "authorized", "video_room": "tv-noisette", "practices": {"name": practice["name"]}, "pets": {"name": "Noisette", "species": "cat"}, "owners": {"full_name": "Adriana M.", "phone": "+33 6 00 00 00 00"}, "services": {"custom_name": None, "catalog_code": "video_advice"}},
    {"id": "b2", "practice_id": PRACTICE, "practitioner_id": P2, "owner_id": OWNER, "pet_id": PET2, "service_id": "s3", "starts_at": "2026-12-29T14:30:00Z", "ends_at": "2026-12-29T15:15:00Z", "type": "home", "status": "pending", "address": "37 rue Quincampoix, 75004 Paris", "motive": "Bilan annuel et rappel de vaccin.", "access_notes": "Code 1234A, 3e étage.", "price_cents": 8000, "currency": "EUR", "payment_status": "authorized", "video_room": None, "practices": {"name": practice["name"]}, "pets": {"name": "Biscotte", "species": "dog"}, "owners": {"full_name": "Adriana M.", "phone": "+33 6 00 00 00 00"}, "services": {"custom_name": None, "catalog_code": "home_consult"}},
    {"id": "b3", "practice_id": PRACTICE, "practitioner_id": P1, "owner_id": OWNER, "pet_id": PET1, "service_id": "s2", "starts_at": "2026-11-18T09:00:00Z", "ends_at": "2026-11-18T09:30:00Z", "type": "video", "status": "done", "address": None, "motive": "Suivi après traitement.", "access_notes": None, "price_cents": 3500, "currency": "EUR", "payment_status": "captured", "video_room": None, "practices": {"name": practice["name"]}, "pets": {"name": "Noisette", "species": "cat"}, "owners": {"full_name": "Adriana M.", "phone": "+33 6 00 00 00 00"}, "services": {"custom_name": "Téléconsultation de suivi", "catalog_code": "video_followup"}},
    {"id": "b4", "practice_id": PRACTICE, "practitioner_id": P2, "owner_id": "99", "pet_id": "98", "service_id": "s4", "starts_at": "2026-12-27T11:00:00Z", "ends_at": "2026-12-27T11:30:00Z", "type": "home", "status": "confirmed", "address": "8 rue de Turenne, 75003 Paris", "motive": "Rappel vaccin.", "access_notes": None, "price_cents": 7000, "currency": "EUR", "payment_status": "authorized", "video_room": None, "practices": {"name": practice["name"]}, "pets": {"name": "Pixel", "species": "dog"}, "owners": {"full_name": "Thomas R.", "phone": "+33 6 11 11 11 11"}, "services": {"custom_name": "Vaccination à domicile", "catalog_code": "home_vaccine"}},
]
TABLES = {
    "practices": [practice, practice2, practice3], "practitioners": practitioners, "services": services, "opening_rules": rules(),
    "pets": pets, "owners": [{"id": OWNER, "full_name": "Adriana M.", "phone": "+33 6 00 00 00 00", "language": "fr"}],
    "bookings": bookings, "blocks": [{"id": "k1", "practitioner_id": P1, "starts_at": "2026-12-31T00:00:00Z", "ends_at": "2027-01-02T00:00:00Z", "reason": "Congés"}],
    "pet_health_records": [
        {"id": "r1", "pet_id": PET1, "kind": "vaccine", "name": "Typhus, coryza, leucose", "done_on": "2026-04-12", "next_due": "2027-04-12", "vet_name": "Dr Morel", "document_id": None},
        {"id": "r2", "pet_id": PET1, "kind": "antiparasitic", "name": "Traitement externe", "done_on": "2026-11-01", "next_due": "2026-12-01", "vet_name": None, "document_id": None},
        {"id": "r3", "pet_id": PET1, "kind": "visit", "name": "Suivi en visio", "done_on": "2026-11-18", "next_due": None, "vet_name": "Dr Morel", "document_id": None},
    ],
    "pet_documents": [], "calendar_connections": [{"practitioner_id": P1, "provider": "google", "status": "connected", "last_error": None}], "ical_feeds": [], "external_busy": [],
    "service_zones": practice["service_zones"], "countries": [],
    "cities": [{"id": "c1", "country": "FR", "name": "Paris", "slug": "paris", "directory_listings": [{"count": 2}]}, {"id": "c2", "country": "FR", "name": "Lyon", "slug": "lyon", "directory_listings": [{"count": 1}]}],
    "directory_listings": [
        {"id": "l1", "country": "FR", "name": "Clinique vétérinaire des Archives", "address": "10 rue des Archives", "postal_code": "75004", "city": "Paris", "city_id": "c1", "lat": 48.8575, "lng": 2.3572, "status": "unclaimed", "slug": "clinique-veterinaire-des-archives-paris-00001", "practice_id": None, "source": "sirene", "last_checked_at": "2026-12-01T00:00:00Z", "updated_at": "2026-12-01T00:00:00Z", "practices": None},
        {"id": "l2", "country": "FR", "name": "Cabinet Vétérinaire du Marais", "address": "12 rue des Archives", "postal_code": "75004", "city": "Paris", "city_id": "c1", "lat": 48.8580, "lng": 2.3570, "status": "claimed", "slug": "cabinet-veterinaire-du-marais-paris-00002", "practice_id": PRACTICE, "source": "sirene", "last_checked_at": "2026-12-01T00:00:00Z", "updated_at": "2026-12-01T00:00:00Z", "practices": {"slug": "cabinet-veterinaire-du-marais", "published": True}},
        {"id": "l3", "country": "FR", "name": "Clinique vétérinaire de la Croix-Rousse", "address": "3 place de la Croix-Rousse", "postal_code": "69004", "city": "Lyon", "city_id": "c2", "lat": 45.774, "lng": 4.832, "status": "unclaimed", "slug": "clinique-veterinaire-de-la-croix-rousse-lyon-00003", "practice_id": None, "source": "osm", "last_checked_at": None, "updated_at": "2026-12-01T00:00:00Z", "practices": None},
    ], "consultation_reports": [], "push_tokens": [], "chat_conversations": [], "chat_messages": [],
}
USER = {"id": OWNER, "aud": "authenticated", "role": "authenticated", "email": "adriana@exemple.fr", "app_metadata": {"provider": "email"}, "user_metadata": {"full_name": "Adriana M."}, "created_at": "2026-01-01T00:00:00Z"}
VET = dict(USER, id=VET_USER, email="cabinet@exemple.fr", user_metadata={"full_name": "Claire Morel"})

def pick(rows, q):
    out = rows
    for k, vals in q.items():
        if k in ("select", "order", "limit", "offset", "on_conflict", "columns") or k.startswith(("or", "and")): continue
        for v in vals:
            m = re.match(r"(eq|in|is)\.(.*)$", v)
            if not m: continue
            op, val = m.groups()
            if op == "eq": out = [r for r in out if k not in r or str(r.get(k)).lower() == val.lower()]
            elif op == "in": vs = [x.strip('"') for x in val.strip("()").split(",")]; out = [r for r in out if str(r.get(k)) in vs]
    return out

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code); self.send_header("content-type", ctype); self.send_header("access-control-allow-origin", "*")
        self.send_header("access-control-allow-headers", "*"); self.send_header("access-control-allow-methods", "*"); self.send_header("content-range", "0-9/10")
        self.send_header("content-length", str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_OPTIONS(self): self.send(204, b"")
    def body(self):
        n = int(self.headers.get("content-length") or 0); return json.loads(self.rfile.read(n) or b"null") if n else None
    def user(self):
        auth = self.headers.get("authorization", "")
        return VET if "vet" in auth else USER
    def do_GET(self):
        u = urlparse(self.path); q = parse_qs(unquote(u.query))
        if u.path.startswith("/auth/v1/user"): return self.send(200, self.user())
        if u.path.startswith("/rest/v1/"):
            t = u.path.split("/")[3]
            rows = pick(TABLES.get(t, []), q)
            # Match the practice join read by /api/availability without copying its nested services.
            if t == "services" and "practices(" in q.get("select", [""])[0]:
                clinics = {c["id"]: {k: c[k] for k in ("timezone", "published", "booking_enabled")} for c in TABLES["practices"]}
                rows = [dict(s, practices=clinics.get(s["practice_id"])) for s in rows]
            single = "object" in self.headers.get("accept", "")
            if single: return self.send(200, rows[0]) if rows else self.send(406, {"message": "no rows"})
            return self.send(200, rows)
        if u.path.startswith("/storage/"): return self.send(200, [])
        self.send(404, {"error": "nope"})
    def do_POST(self):
        u = urlparse(self.path); b = self.body()
        if u.path.startswith("/auth/v1/token"):
            tok = "vet" if (b or {}).get("email", "").startswith("cabinet") else "owner"
            usr = VET if tok == "vet" else USER
            return self.send(200, {"access_token": tok, "token_type": "bearer", "expires_in": 999999, "expires_at": 4102444800, "refresh_token": "r", "user": usr})
        if u.path.startswith("/auth/v1/logout"): return self.send(204, b"")
        if u.path.startswith("/rest/v1/"):
            rows = b if isinstance(b, list) else [b or {}]
            for r in rows: r.setdefault("id", "new-" + str(abs(hash(json.dumps(r, sort_keys=True))))[:8])
            return self.send(201, rows[0] if "object" in self.headers.get("accept", "") else rows)
        if u.path.startswith("/storage/"): return self.send(200, {"Key": "x"})
        self.send(200, {})
    do_PATCH = do_POST
    def do_PUT(self): self.do_POST()
    def do_DELETE(self): self.send(204, b"")

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 54321
    print("fake supabase on", port); ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
