import { serviceTitle } from "@/lib/consult-catalog";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BookingFlow, { type SvcIn } from "@/components/BookingFlow";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES } from "@/lib/countries";
import { clientPricer } from "@/lib/client-price";

export const metadata: Metadata = { robots: { index: false, follow: false } };
type P = { params: Promise<{ lang: string; country: string; slug: string }>; searchParams: Promise<{ type?: string; service?: string; vet?: string; at?: string }> };

export default async function Page({ params, searchParams }: P) {
  const { lang, country, slug } = await params;
  const { type, service, vet, at } = await searchParams;
  const c = COUNTRIES[country.toUpperCase()];
  if (!c || !c.languages.includes(lang)) notFound();
  const db = adminClient();
  const { data: p } = await db.from("practices")
    .select("id, name, timezone, country, logo_url, kind, postal_code, city, commission_pct, commission_fixed_cents, services(id, practitioner_id, type, custom_name, catalog_code, duration_min, price_cents, currency, online_payment, active), practitioners(id, active, approved, commission_pct, commission_fixed_cents)")
    .eq("slug", slug).eq("country", c.code).eq("published", true).maybeSingle();
  const preferred = p?.services?.find((s: {id:string; type:string; active:boolean; practitioner_id:string|null}) =>
    s.active && s.practitioner_id && (service ? s.id === service : s.type === type))?.practitioner_id;
  const pr = p?.practitioners?.find((x: { id: string; active: boolean; approved: boolean }) => x.active && x.approved && x.id === (vet || preferred)) ?? p?.practitioners?.find((x: { active: boolean; approved: boolean }) => x.active && x.approved);
  const priceOf = p ? await clientPricer(db, p) : (x: number) => x;
  const services: SvcIn[] = (p?.services ?? []).filter((s: { active: boolean; practitioner_id: string | null }) => s.active && (!s.practitioner_id || s.practitioner_id === pr?.id)).map((s: { id: string; type: SvcIn["type"]; custom_name: string | null; catalog_code: string | null; duration_min: number; price_cents: number; currency: string; online_payment: boolean }) => ({ id: s.id, type: s.type, name: serviceTitle(s, lang, "") || null, duration: s.duration_min, price: s.online_payment ? priceOf(s.price_cents, pr) : s.price_cents, currency: s.currency, onlinePayment: s.online_payment }));
  if (!p || !pr || services.length === 0) notFound();
  return (
    <main className="wrap bk-page">
      <h1 className="sr-only">{p.name}</h1>
      <BookingFlow lang={lang} country={c.code} slug={slug} practiceName={p.name} practitionerId={pr.id} timezone={p.timezone} mode={type} services={services} preselect={service} preslot={at} logo={p.logo_url} place={[p.postal_code, p.city].filter(Boolean).join(" ") || null} stripeKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY} />
    </main>
  );
}
