import { PetMark } from "@/components/CareArt";
import { welcome } from "@/lib/welcome-copy";
import { AnimalPortrait, PORTRAITS } from "@/components/AnimalPortrait";
import { pick } from "@/lib/pick";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { byFeaturedThenSoonest } from "@/lib/featured";
import { kept } from "@/lib/kept";
import { isOffered } from "@/lib/real-prices";
import { CalendarDays, ChevronDown, ChevronRight, CircleCheck, Cross, Hospital, House, MapPin, PawPrint, Search, SlidersHorizontal, Video, Stethoscope, X, type LucideIcon } from "lucide-react";
import { ResultsTools } from "./ResultsTools";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES, ZERO_DECIMAL } from "@/lib/countries";
import { pageMetadata } from "@/lib/seo";
import { slotPreview, type SlotPreview } from "@/lib/slot-preview";
import { clientPricer } from "@/lib/client-price";
import { coarsePlace, extractPostalCode, haversineKm, locate, matchZones, placeCodes, type ServiceZone } from "@/lib/zones";
import { coversArea, idfAreaOf } from "@/lib/idf";
import { HOME } from "../home-copy";
import { sr } from "./copy";
import ResultsMap, { type MapPoint } from "@/components/ResultsMap";
import { speciesName, treats } from "@/lib/species";
import { builtDirectory, type DirListing } from "@/lib/directory-built";
import { slugify } from "@/lib/seo";
import PlaceInput from "@/components/PlaceInput";
import { searchTowns } from "@/lib/search-towns";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; country: string }>; searchParams: Promise<{ q?: string; type?: string; when?: string; lang?: string; sp?: string }> };
type Svc = { type: string; active: boolean; price_cents: number; currency: string; online_payment: boolean };
type Row = { id: string; name: string; slug: string; kind: string; headline: string | null; address: string | null; postal_code: string | null; city: string | null; timezone: string; country: string;
  logo_url: string | null; cover_url: string | null; languages: string[] | null; species: string[] | null; lat: number | null; lng: number | null; booking_enabled: boolean | null; commission_pct: number | null; commission_fixed_cents: number | null; featured_rank: number | null; practitioners?: { display_name: string; photo_url: string | null; title: string | null; active: boolean; approved: boolean }[]; services: Svc[]; service_zones: ServiceZone[] };
const TYPES = ["home", "video", "clinic"] as const;
const icons: Record<string, LucideIcon> = { home: House, video: Video, clinic: Hospital, "": Stethoscope };
function ModeIcon({ mode }: { mode: string }) {
  const Icon = icons[mode];
  return <Icon size={19} aria-hidden />;
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params; const t = pick(HOME, lang, country);
  return pageMetadata({ title: `${t.results} | Televet`, description: t.desc, lang, country: country.toUpperCase(), index: false, path: (l, c) => `/${l}/${c.toLowerCase()}/recherche` });
}

export default async function Results({ params, searchParams }: P) {
  const { lang, country } = await params; const sp = await searchParams;
  const cc = country.toUpperCase(), t = pick(HOME, lang, country), s = sr(lang, country), base = `/${lang}/${country}`;
  if (!COUNTRIES[cc] || !COUNTRIES[cc].languages.includes(lang)) notFound();
  const raw = sp.type === "video" ? "" : (sp.q ?? "").trim().slice(0, 80), type = (TYPES as readonly string[]).includes(sp.type ?? "") ? sp.type! : "";
  const db = adminClient();
  let list: Row[] = [];
  try {
    // The vets of a country are read once a minute, not on every request: a wave of visits (or of robots) then costs
    // one read, and the last known list is shown if the database does not answer. The rows are shared: never modify them.
    list = await kept(`search:practices:${cc}`, 60_000, async () => {
      const { data, error } = await db.from("practices").select("id, name, slug, kind, headline, address, postal_code, city, timezone, country, logo_url, cover_url, languages, species, lat, lng, booking_enabled, commission_pct, commission_fixed_cents, featured_rank, practitioners(display_name,photo_url,title,active,approved), services(type, active, price_cents, currency, online_payment), service_zones(*)").eq("country", cc).eq("published", true).limit(500);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Row[];
    }, { staleMs: 15 * 60_000 });
  } catch { /* none */ }
  // filters: language spoken and animal treated narrow the list; "available today / within 3 days" is applied once the free times are known
  const SP = PORTRAITS;
  const fWhen = sp.when === "today" || sp.when === "3d" ? sp.when : "", fSp = (SP as readonly string[]).includes(sp.sp ?? "") ? sp.sp! : "";
  const spoken = [...new Set(list.flatMap((p) => p.languages ?? []))].sort();
  const fLang = spoken.includes(sp.lang ?? "") ? sp.lang! : "";
  if (fLang) list = list.filter((p) => (p.languages ?? []).includes(fLang));
  if (fSp) list = list.filter((p) => treats(p.species ?? [], fSp));

  // where: a home visit counts when the vet travels to the searched place (postal code or distance), not only when the clinic is there
  const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const q = norm(raw), postal = raw ? extractPostalCode(raw, cc) ?? (/^\d{4,5}$/.test(raw) ? raw : null) : null;
  const point = raw && type !== "video" ? await locate(raw, cc).catch(() => null) : null;
  const offers = (p: Row, k: string) => (p.services ?? []).some((x) => x.active && x.type === k);
  // a place typed by name: the address lookup may give several postal codes for a whole city, or none. Each code is tried, and Paris and
  // its region ("Paris", "Vincennes", "92") are matched on the vets' zones directly, so the result does not depend on the lookup
  const codes = placeCodes(postal, point?.postcode), area = cc === "FR" && raw ? idfAreaOf(raw) : undefined;
  const covers = (p: Row) => (p.service_zones ?? []).length > 0 && (
    (codes.length ? codes : [null]).some((pc) => matchZones(p.service_zones, { postalCode: pc, lat: point?.lat ?? null, lng: point?.lng ?? null, weekday: new Date().getDay() }).covered)
    || (!!area && coversArea(area, { service_zones: p.service_zones })));
  const textHit = (p: Row) => norm([p.address, p.postal_code, p.city, p.name].join(" ")).includes(q);
  const hits = list.filter((p) => {
    if (type && !offers(p, type)) return false;
    if (!q || type === "video") return true;                           // a video consultation works from anywhere
    if (type === "home") return covers(p) || textHit(p);
    return textHit(p) || (offers(p, "home") && covers(p));
  });

  const ymdTz = (d: Date, tz = COUNTRIES[cc].timezone ?? "Europe/Paris") => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const pricer = await clientPricer(db, { country: cc });
  type Card = { p: Row; from?: { c: number; cur: string }; next: SlotPreview | null; kinds: string[]; goesHome: boolean; km?: number };
  const build = async (ps: Row[], k: string, max: number): Promise<Card[]> => {
    // every matching practice gets its next free time first; the cap is applied after sorting, so the vets shown are the soonest available, not the first rows of the table
    const out = await Promise.all(ps.map(async (p) => {
      const prc = await clientPricer(db, p).catch(() => pricer);
      const svcs = (p.services ?? []).filter((x) => x.active && (!k || x.type === k));
      const prices = svcs.filter(isOffered).map((x) => ({ c: x.online_payment ? prc(x.price_cents, null, x.currency) : x.price_cents, cur: x.currency })).sort((a, b) => a.c - b.c);
      const next = p.booking_enabled !== false ? await slotPreview(p.id, p.timezone, k || undefined).catch(() => null) : null;
      return { p, from: prices[0], next, kinds: TYPES.filter((t2) => offers(p, t2)), goesHome: !!q && offers(p, "home") && covers(p),
        km: point && p.lat != null && p.lng != null ? haversineKm(point.lat, point.lng, p.lat, p.lng) : undefined };
    }));
    const lastDay = fWhen ? ymdTz(new Date(Date.now() + (fWhen === "today" ? 0 : 2) * 86400000)) : "";
    return out.filter((c) => !fWhen || (c.next && ymdTz(new Date(c.next.first), c.p.timezone) <= lastDay))
      .sort((a, b) => byFeaturedThenSoonest({ featured: a.p.featured_rank, first: a.next ? Date.parse(a.next.first) : null }, { featured: b.p.featured_rank, first: b.next ? Date.parse(b.next.first) : null })).slice(0, max);
  };
  // no service chosen: telemedicine first, then home visits near the place, then clinics (only for a place)
  const inPlace = (p: Row) => !q || textHit(p);
  const groups = type
    ? [{ k: type, cards: await build(hits, type, 30) }]
    : [
        { k: "video", cards: await build(list.filter((p) => offers(p, "video")), "video", 6) },
        { k: "home", cards: q ? await build(list.filter((p) => offers(p, "home") && (covers(p) || textHit(p))), "home", 8) : [] },
        { k: "clinic", cards: q ? await build(list.filter((p) => offers(p, "clinic") && inPlace(p)), "clinic", 6) : [] },
      ];
  const total = groups.reduce((n, g) => n + g.cards.length, 0);

  const loc = `${lang}-${cc}`;
  const money = (c: number, cur: string) => { try { return new Intl.NumberFormat(loc, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(ZERO_DECIMAL.has(cur) ? c : c / 100); } catch { return `${c} ${cur}`; } };
  const ymd = (d: Date, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const when = (iso: string, tz: string) => {
    const d = new Date(iso), diff = Math.round((Date.parse(ymd(d, tz)) - Date.parse(ymd(new Date(), tz))) / 86400000);
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { timeZone: tz, ...o }).format(d);
    const label = diff >= 0 && diff <= 1 ? new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(diff, "day") : f({ weekday: "short", day: "numeric", month: "short" });
    return `${label.charAt(0).toUpperCase()}${label.slice(1)} · ${f({ hour: "2-digit", minute: "2-digit" })}`;
  };
  const hm = (iso: string, tz: string) => new Intl.DateTimeFormat(loc, { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const dayHead = (day: string, tz: string) => {
    const d = new Date(`${day}T12:00:00Z`), diff = Math.round((Date.parse(day) - Date.parse(ymd(new Date(), tz))) / 86400000);
    const wd = diff === 0 || diff === 1 ? new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(diff, "day") : new Intl.DateTimeFormat(loc, { timeZone: "UTC", weekday: "short" }).format(d);
    return <><b>{wd.charAt(0).toUpperCase() + wd.slice(1).replace(".", "")}</b><small>{new Intl.DateTimeFormat(loc, { timeZone: "UTC", day: "numeric", month: "short" }).format(d)}</small></>;
  };
  const langNames = (l: string[]) => l.map((x) => { try { return new Intl.DisplayNames([lang], { type: "language" }).of(x) ?? x; } catch { return x; } }).join(", ");
  const cur = { q: raw, type, when: fWhen, lang: fLang, sp: fSp };
  const withF = (over: Partial<typeof cur>) => `${base}/recherche?${new URLSearchParams(Object.entries({ ...cur, ...over }).filter(([, v]) => v) as [string, string][])}`;
  const link = (type: string) => withF({ type, q: type === "video" ? "" : raw });
  const filtered = !!(fWhen || fLang || fSp);
  const langName = (c: string) => { try { const n = new Intl.DisplayNames([lang], { type: "language" }).of(c) ?? c; return n.charAt(0).toUpperCase() + n.slice(1); } catch { return c; } };
  // map: clinics only (a place the owner goes to); numbers follow the order of the cards
  const pins: MapPoint[] = groups.filter((g) => g.k === "clinic").flatMap((g) => g.cards).filter((c) => c.p.lat != null && c.p.lng != null)
    .map((c, i) => ({ id: `r-${c.p.slug}`, n: i + 1, name: c.p.name, lat: c.p.lat!, lng: c.p.lng!, href: `${base}/veterinaire/${c.p.slug}`, sub: [c.p.postal_code, c.p.city].filter(Boolean).join(" ") }));
  const pinOf = new Map(pins.map((x) => [x.id, x.n]));
  const city = raw.replace(/\d+/g, "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
  // Clinics of the directory for the place searched (Adriana, 28/12/2026: a search in a town with no Televet vet must not look
  // empty). Read from the files written at build time, never from the database. Not shown for a video search.
  const dnorm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const TOWN_ALIASES: Record<string, string[]> = { AR: ["caba=ciudad autonoma de buenos aires", "capital federal=ciudad autonoma de buenos aires", "buenos aires=ciudad autonoma de buenos aires"] };
  let dirHits: DirListing[] = [], dirTown = "";
  if (raw.trim() && type !== "video") {
    const dir = await builtDirectory(cc).catch(() => null);
    if (dir) {
      const qn = dnorm(raw.replace(/\d+/g, ""));
      const wanted = [qn, ...(TOWN_ALIASES[cc] ?? []).filter((x) => x.startsWith(`${qn}=`)).map((x) => x.split("=")[1])].filter(Boolean);
      const towns = [...dir.byTown.entries()].filter(([, ls]) => wanted.includes(dnorm(ls[0].city ?? "")));
      const loose = towns.length ? towns : qn.length >= 3 ? [...dir.byTown.entries()].filter(([, ls]) => dnorm(ls[0].city ?? "").includes(qn)) : [];
      const taken = new Set(groups.flatMap((g) => g.cards.map((c) => c.p.slug)));
      const all = loose.flatMap(([, ls]) => ls).filter((l) => !taken.has(l.slug));
      dirHits = all.slice(0, 12);
      dirTown = loose.length ? [...loose].sort((x, y) => y[1].length - x[1].length)[0][0] : "";
    }
  }
  const townNames = searchTowns(cc);
  const SEC: Record<string, [string, string]> = { video: [s.secV, s.secVd], home: [s.secH, s.secHd], clinic: [s.secC, ""] };

  // monogram when there is no logo: the meaningful words of the name ("Dr Léa Moreau" → LM, "Clinique des Deux Rives" → DR), in one of four brand tints
  const STOP = new Set(["dr", "dre", "docteur", "doctor", "dott", "dottssa", "clinique", "clinica", "clinic", "veterinaire", "veterinaires", "veterinaria", "veterinario", "veterinari", "veterinary", "vet", "vets", "centre", "center", "centro", "cabinet", "studio", "ambulatorio", "hopital", "hospital", "des", "du", "de", "la", "le", "les", "d", "l", "del", "della", "di", "the", "of", "y", "e", "et", "and"]);
  const initials = (name: string) => {
    const words = name.split(/[\s'’-]+/).filter(Boolean), keep = words.filter((w) => !STOP.has(norm(w).replace(/[^a-z]/g, "")));
    return (keep.length ? keep : words).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  };
  const tint = (name: string) => [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
  const kmText = (n: number) => `${new Intl.NumberFormat(loc, { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n)} km`;
  const unique = new Set(groups.flatMap((g) => g.cards.map((c) => c.p.id))).size;
  const heading = raw && type !== "video" ? `${s.vets} ${s.near} ${raw}`
    : (lang === "it" && cc !== "IT") || (lang === "fr" && cc !== "FR") ? s.vets : `${s.vets} ${s.anywhere}`;
  const MODES = ["", "video", "home", "clinic"] as const;

  const card = ({ p, from, next, kinds, goesHome, km }: Card, k: string) => {
    const href = `${base}/veterinaire/${p.slug}?type=${k}`, place = [p.postal_code, p.city].filter(Boolean).join(" ");
    const areas = k === "home" ? [...new Set((p.service_zones ?? []).flatMap(zone => {
      if (zone.mode === "postal") return zone.postal_codes ?? [];
      const city = coarsePlace(zone.label);
      return city && zone.mode === "radius" && zone.radius_km ? [`${city} · ${zone.radius_km} km`] : city ? [city] : [];
    }))] : [];
    const location = [p.city?.trim(), p.postal_code?.trim()].filter(Boolean).join(" · ");
    const areaLabel = areas.length ? areas.slice(0, 3).join(", ") : "";
    const showCity = p.city && !norm(areaLabel).includes(norm(p.city));
    const now = ymd(new Date(), p.timezone), today = !!next && ymd(new Date(next.first), p.timezone) === now;
    const staff = p.practitioners?.filter(v => v.active && v.approved);
    const vet = k !== "clinic" && p.kind === "vet" && staff?.length === 1 ? staff[0] : null;
    const pin = k === "clinic" ? pinOf.get(`r-${p.slug}`) : undefined, pic = vet?.photo_url || p.logo_url || p.cover_url;
    let rank = 0; // days that have free times, in order: phones show the first three
    return (
      <li key={p.id} id={k === "clinic" ? `r-${p.slug}` : undefined} className="rs-card">
        <div className="rs-id">
          <a className={`rs-media${pic ? "" : ` rs-mono m${tint(p.name)}${initials(p.name).length < 2 ? " one" : ""}`}`} href={href} tabIndex={-1} aria-hidden>
            {pic ? <img className={!vet?.photo_url && p.logo_url ? "rs-logo" : undefined} src={pic} alt="" loading="lazy" /> : initials(p.name)}
          </a>
          <div className="rs-who">
            <h3 className="rs-name"><a href={href}>{vet ? [vet.title,vet.display_name].filter(Boolean).join(" ") : p.name}</a></h3>
            {vet && <small>{p.name}</small>}
            {k === "home" && <div className="rs-area">
              <MapPin size={18} aria-hidden />
              <span>{areaLabel ? [showCity && p.city, areaLabel].filter(Boolean).join(" · ") : location || pick(welcome, lang, country).unknownArea}</span>
              {areas.length > 3 && <details><summary>+{areas.length - 3}</summary>{areas.slice(3).join(", ")}</details>}
            </div>}
            <p className="rs-kind">{t.kind[p.kind] ?? t.kind.vet}{p.languages?.length ? <span className="rs-langs">{s.langs} {langNames(p.languages)}</span> : null}</p>
            {p.featured_rank != null && <p className="rs-feat">{s.featured}</p>}
            {today && <p className="rs-today"><i className="rs-live" aria-hidden />{s.fToday}</p>}
          </div>
        </div>
        <div className="rs-info">
          {k === "clinic" && (p.address || place) ? (
            <p className="rs-where">{pin != null ? <span className="rs-pin" aria-hidden><b>{pin}</b></span> : <MapPin size={20} aria-hidden />}
              <span>{[p.address, place].filter(Boolean).join(", ")}</span>{km != null && <span className="rs-km">{kmText(km)}</span>}</p>
          ) : null}
          {goesHome && k !== "video" && <p className="rs-ok"><CircleCheck size={18} aria-hidden />{s.covers}</p>}
          {p.headline && <p className="rs-head">{p.headline}</p>}
          <ul className="rs-kinds">{kinds.map((x) => <li key={x} className={x === k ? "on" : undefined}><ModeIcon mode={x} />{t.tabs[x as "home"]}</li>)}</ul>
        </div>
        {next ? (
          <div className="rs-avail" role="group" aria-label={s.next}>
            <p className="rs-next">{s.next} : <b>{when(next.first, p.timezone)}</b></p>
            <ol className="rs-days">
              {next.days.map((d) => {
                const r = d.slots.length ? ++rank : 0;
                return (
                  <li key={d.day} className={[d.slots.length ? "" : "empty", r > 3 ? "late" : "", d.day === now ? "now" : ""].filter(Boolean).join(" ") || undefined}>
                    <span className="rs-day"><CalendarDays size={18} aria-hidden />{dayHead(d.day, p.timezone)}</span>
                    <span className="rs-times">
                      {d.slots.slice(0, 3).map((iso) => <a key={iso} className={`rs-time${iso === next.first ? " first" : ""}`} href={`${base}/reserver/${p.slug}?${new URLSearchParams({ service: next.serviceId, at: iso })}`}>{hm(iso, p.timezone)}</a>)}
                      {d.slots.length === 0 && <span className="rs-time none" aria-label={s.noDay}>—</span>}
                      {d.slots.length > 3 && <a className="rs-time more" href={`${base}/reserver/${p.slug}?service=${next.serviceId}`} aria-label={s.moreTimes}>+{d.slots.length - 3}</a>}
                    </span>
                  </li>
                );
              })}
            </ol>
            <a className="rs-more" href={`${base}/reserver/${p.slug}?service=${next.serviceId}`}>{s.moreTimes}<ChevronRight aria-hidden size={18} /></a>
          </div>
        ) : p.booking_enabled !== false ? <p className="rs-avail rs-noslot">{s.noSlot}</p> : null}
        <div className="rs-act">
          {from ? <p className="rs-price"><small>{s.from}</small> {money(from.c, from.cur)}</p> : <span />}
          {p.booking_enabled !== false ? <a className="rs-book" href={`${base}/reserver/${p.slug}?type=${k}`}>{s.book}</a> : <a className="rs-book ghost" href={href}>{s.profile}</a>}
        </div>
      </li>
    );
  };

  return (
    <main className="rs" lang={lang}>
      <section className="rs-top">
        <div className="rs-in">
          <PawPrint className="find-paw" aria-hidden />
          <nav aria-label="breadcrumb" className="rs-crumb"><a href={base}>Televet</a> › {t.results}</nav>
          <h1 className="rs-h1">{heading}</h1>
          <p className="find-caption">{type === "video" ? s.secVd : s.find}</p>
          <ResultsTools>
            <details name="results-options">
              <summary><SlidersHorizontal aria-hidden />{s.filters}{(fSp || fLang) && <i />}</summary>
              <nav className="find-panel find-filters" aria-label={s.filters}>
                <strong>{s.fAnimal}</strong>
                <div>{SP.map(c => <a key={c} aria-current={fSp === c || undefined} href={withF({ sp: c === fSp ? "" : c })}>
                  {c === "rodent" ? <AnimalPortrait code={c} /> : <PetMark code={c} />}{speciesName(c, lang, true)}</a>)}</div>
                {spoken.length > 1 && <>
                  <strong>{s.fLang}</strong>
                  <div>{spoken.map(c => <a key={c} aria-current={fLang === c || undefined} href={withF({ lang: c === fLang ? "" : c })}>{langName(c)}</a>)}</div>
                </>}
                {filtered && <a href={withF({ when: "", lang: "", sp: "" })}>{s.fClear}</a>}
              </nav>
            </details>
            <details name="results-options">
              <summary><CalendarDays aria-hidden />{s.availability}{fWhen && <i />}</summary>
              <nav className="find-panel" aria-label={s.availability}>
                {(["", "today", "3d"] as const).map(when => <a key={when} aria-current={when === fWhen || undefined} href={withF({ when })}>
                  {when === "today" ? s.fToday : when ? s.fSoon : s.fAll}</a>)}
              </nav>
            </details>
            <details name="results-options">
              <summary><ModeIcon mode={type} />{type ? t.tabs[type as keyof typeof t.tabs] : s.all}<ChevronDown aria-hidden /></summary>
              <nav className="find-panel" aria-label={s.modes}>
                {MODES.map(k => <a key={k} href={link(k)} aria-current={type === k ? "page" : undefined}>
                  <ModeIcon mode={k} />{k ? t.tabs[k] : s.all}</a>)}
              </nav>
            </details>
          </ResultsTools>
          {type !== "video" && <form className="care-location" action={`${base}/recherche`} method="get" role="search">
            {Object.entries(cur).map(([name, value]) => name !== "q" && value
              ? <input key={name} type="hidden" name={name} value={value} /> : null)}
            <label><MapPin aria-hidden />
              <PlaceInput defaultValue={raw} placeholder={t.ph} country={cc} lang={lang} towns={townNames} />
            </label>
            <button type="submit"><Search aria-hidden />{t.go}</button>
          </form>}
          {filtered && <nav className="find-active" aria-label={s.fClear}>
            {fWhen && <a href={withF({ when: "" })}>{fWhen === "today" ? s.fToday : s.fSoon}<X aria-hidden /></a>}
            {fSp && <a href={withF({ sp: "" })}>{speciesName(fSp, lang, true)}<X aria-hidden /></a>}
            {fLang && <a href={withF({ lang: "" })}>{langName(fLang)}<X aria-hidden /></a>}
          </nav>}
          {unique > 0 && <p className="rs-sub"><strong>{s.found(unique)}</strong> · {s.sortNext}
            {pins.length > 0 && <a href="#rs-map"><MapPin size={16} aria-hidden />{s.seeMap}</a>}</p>}
        </div>
      </section>

      <div className="rs-in rs-body">
        <div className="rs-results">
          <nav className="pet-choices" aria-label={s.fAnimal}>
            {SP.filter(code => code !== "rodent").map(code =>
              <a key={code} href={withF({ sp: fSp === code ? "" : code })}
                aria-current={fSp === code ? "true" : undefined}>
                <AnimalPortrait code={code} />
                <span>{speciesName(code, lang, true)}</span>
              </a>)}
          </nav>
          {total === 0 && dirHits.length > 0 && <p className="rs-none rs-none-dir"><Search size={18} aria-hidden /> {s.emptyTitle}. <span className="rs-empty-links">{TYPES.filter((k) => k !== type).map((k) => <a key={k} href={link(k)}><ModeIcon mode={k} />{t.tabs[k]}</a>)}</span></p>}
          {dirHits.length > 0 && <section className="rs-group" id="rs-directory">
            <header><h2>{s.dirTitle}</h2><p>{s.dirText}</p></header>
            <ul className="rs-dir">
              {dirHits.map((l) => <li key={l.slug}><a href={`${base}/annuaire/${slugify(l.city ?? "")}/${l.slug}`}>
                <span className="rs-dir-ico" aria-hidden><Hospital size={22} /></span>
                <span className="rs-dir-txt"><strong>{l.name}</strong><small>{[l.address, l.postal_code, l.city].filter(Boolean).join(", ")}</small></span>
                <ChevronRight size={20} aria-hidden /></a></li>)}
            </ul>
            {dirTown && <p className="rs-dir-all"><a className="rs-book" href={`${base}/annuaire/${dirTown}`}>{s.dirBtn}</a></p>}
          </section>}
          {total === 0 && dirHits.length === 0 && <div className="rs-empty"><Search size={56} aria-hidden /><h2>{s.emptyTitle}</h2><p>{filtered ? s.fNone : s.emptyText}</p>{filtered && <p><a className="rs-book" href={withF({ when: "", lang: "", sp: "" })}>{s.fClear}</a></p>}
            <p className="rs-empty-links">{TYPES.filter((k) => k !== type).map((k) => <a key={k} href={link(k)}><ModeIcon mode={k} />{t.tabs[k]}</a>)}</p></div>}
          {groups.map((g) => {
            if (!g.cards.length && (type || !total || g.k === "clinic")) return null;
            const [title, desc] = SEC[g.k];
            return <section key={g.k} className={`rs-sec rs-sec-${g.k}`} aria-labelledby={`rs-h-${g.k}`}>
              <header className={type ? "sr-only" : "rs-sec-head"}><span className="rs-sec-ico"><ModeIcon mode={g.k} /></span>
                <div><h2 id={`rs-h-${g.k}`}>{title}{g.cards.length ? <small>{s.found(g.cards.length)}</small> : null}</h2>{desc && <p>{desc}</p>}</div>
                {!type && g.cards.length > 0 && <a className="rs-all" href={link(g.k)}>{s.seeAll}</a>}</header>
              {g.cards.length ? <ol className="rs-list">{g.cards.map((c) => card(c, g.k))}</ol>
                : <p className="rs-none">{g.k === "video" ? s.noVideo : s.noHome}</p>}
            </section>;
          })}
          <p className="rs-urgent"><Cross size={20} aria-hidden />{s.urgent}</p>
        </div>
        <aside className="rs-aside">
          {pins.length > 0 && <div id="rs-map" className="rs-mapbox"><h3>{s.mapTitle}</h3><ResultsMap points={pins} label={s.mapTitle} /></div>}
          {type && type !== "video" && <div className="rs-promo"><Video size={40} aria-hidden /><h3>{s.videoTitle}</h3><p>{s.videoText}</p><a href={link("video")}>{s.videoBtn}</a></div>}
          {city && <div className="rs-note"><h3>{s.dirTitle}</h3><p>{s.dirText}</p><a href={`${base}/annuaire/${city}`}>{s.dirBtn}</a></div>}
        </aside>
      </div>
    </main>
  );
}
