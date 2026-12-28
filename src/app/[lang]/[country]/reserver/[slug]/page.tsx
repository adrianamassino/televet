import { serviceTitle } from "@/lib/consult-catalog";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BookingFlow, { type SvcIn } from "@/components/BookingFlow";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES } from "@/lib/countries";
import { clientPricer } from "@/lib/client-price";

export const metadata: Metadata = { robots: { index: false, follow: false } };
type P = { params: Promise<{ lang: string; country: string; slug: string }>; searchParams: Promise<{ type?: string; service?: string; vet?: string; at?: string }> };

const CHOOSE: Record<string, string> = { fr: "Choisissez votre vétérinaire", it: "Scegli il veterinario", en: "Choose your vet", es: "Elige tu veterinario", pt: "Escolha o veterinário", de: "Wählen Sie Ihren Tierarzt", nl: "Kies uw dierenarts", pl: "Wybierz weterynarza" };

export default async function Page({ params, searchParams }: P) {
  const { lang, country, slug } = await params;
  const { type, service, vet, at } = await searchParams;
  const c = COUNTRIES[country.toUpperCase()];
  if (!c || !c.languages.includes(lang)) notFound();
  const db = adminClient();
  const { data: p } = await db.from("practices")
    .select("id, name, timezone, country, logo_url, kind, postal_code, city, commission_pct, commission_fixed_cents, services(id, practitioner_id, type, custom_name, catalog_code, duration_min, price_cents, currency, online_payment, active), practitioners(id, display_name, photo_url, active, approved, commission_pct, commission_fixed_cents)")
    .eq("slug", slug).eq("country", c.code).eq("published", true).maybeSingle();
  // A clinic with several vets: the client chooses the vet first (Adriana, 28/12/2026), unless the link already names the vet,
  // a consultation that belongs to one vet, or a time slot.
  type Vet = { id: string; display_name: string; photo_url: string | null; active: boolean; approved: boolean };
  const allSvc = (p?.services ?? []) as { id: string; active: boolean; practitioner_id: string | null }[];
  const bookable = ((p?.practitioners ?? []) as Vet[]).filter((x) => x.active && x.approved && allSvc.some((sv) => sv.active && (!sv.practitioner_id || sv.practitioner_id === x.id)));
  const impliedVet = allSvc.find((sv) => sv.id === service)?.practitioner_id ?? null;
  if (p && !vet && !at && !impliedVet && bookable.length > 1) {
    const t = CHOOSE[lang] ?? CHOOSE.en, qs = service ? `&service=${encodeURIComponent(service)}` : "";
    return (
      <main className="wrap bk-page">
        <h1>{t}</h1>
        <p>{p.name}</p>
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 12, maxWidth: 520 }}>
          {[...bookable].sort((a, b) => a.display_name.localeCompare(b.display_name)).map((x) => (
            <li key={x.id}><a className="btn btn-ghost" style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "flex-start", width: "100%" }} href={`/${lang}/${country.toLowerCase()}/reserver/${slug}?vet=${x.id}${qs}`}>
              {x.photo_url ? <img src={x.photo_url} alt="" width={44} height={44} style={{ borderRadius: "50%", objectFit: "cover" }} /> : null}<span>{x.display_name}</span></a></li>))}
        </ul>
      </main>
    );
  }
  const pr = p?.practitioners?.find((x: { id: string; active: boolean; approved: boolean }) => x.active && x.approved && (vet ? x.id === vet : !impliedVet || x.id === impliedVet)) ?? p?.practitioners?.find((x: { active: boolean; approved: boolean }) => x.active && x.approved);
  const priceOf = p ? await clientPricer(db, p) : (x: number, _vet?: unknown, _currency?: string) => x;
  const services: SvcIn[] = (p?.services ?? []).filter((s: { active: boolean; practitioner_id: string | null }) => s.active && (!s.practitioner_id || s.practitioner_id === pr?.id)).map((s: { id: string; type: SvcIn["type"]; custom_name: string | null; catalog_code: string | null; duration_min: number; price_cents: number; currency: string; online_payment: boolean }) => ({ id: s.id, type: s.type, name: serviceTitle(s, lang, "") || null, duration: s.duration_min, price: s.online_payment ? priceOf(s.price_cents, pr, s.currency) : s.price_cents, currency: s.currency, onlinePayment: s.online_payment }));
  if (!p || !pr || services.length === 0) notFound();
  return (
    <main className="wrap bk-page">
      <h1 className="sr-only">{p.name}</h1>
      <BookingFlow lang={lang} country={c.code} slug={slug} practiceName={p.name} practitionerId={pr.id} timezone={p.timezone} mode={type} services={services} preselect={service} preslot={at} logo={p.logo_url} place={[p.postal_code, p.city].filter(Boolean).join(" ") || null} stripeKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY} />
    </main>
  );
}
