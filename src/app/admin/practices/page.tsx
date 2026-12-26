"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Badge, CountrySelect, CsvButton, Err, KIND, Moneys, REVIEW, Types, countryName, useCountry, useLoad, day, type Stat } from "@/components/admin/ui";
import { useAdmin } from "@/components/admin/AdminShell";

type P = { id: string; name: string; kind: string; country: string; city: string | null; address: string | null; postal_code: string | null; email: string | null; phone: string | null; review_status: string; stripe_status: string; mp_status: string; commission_pct: number | null; commission_fixed_cents: number | null; countryCommission: number; countryFixed: number | null; created_at: string; missing: string[]; onboarding_reminders: number; vets: number; vetsPending: number; stats: Stat | null };

const MISS: Record<string, string> = { profile: "dati", services: "servizi", hours: "orari", payments: "pagamenti" };
function List() {
  const sp = useSearchParams(), { api } = useAdmin();
  const [f, setF] = useState({ status: sp.get("status") ?? "", kind: "", q: "", incomplete: "" }), [msg, setMsg] = useState("");
  const [country, setCountry] = useCountry(sp.get("country"));
  const { incomplete, ...server } = f;
  const qs = new URLSearchParams(Object.entries({ ...server, country }).filter(([, v]) => v)).toString();
  const { data, err, busy, reload } = useLoad<{ items: P[] }>(`/api/admin/practices?${qs}`);
  async function act(id: string, action: string) { try { await api(`/api/admin/practices/${id}`, { method: "PATCH", body: { action } }); reload(); } catch (e) { setMsg((e as Error).message); } }
  return (
    <>
      <h1>Cliniche e veterinari {data && <small>({data.items.length}{country ? ` · ${countryName(country)}` : ""})</small>}</h1>
      <LegacyStripe />
      <Calendars />
      <div className="adm-filters">
        <input placeholder="Cerca nome, città, e-mail" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Cerca" />
        <CountrySelect value={country} onChange={setCountry} />
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Stato"><option value="">Tutti gli stati</option>{Object.entries(REVIEW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={f.incomplete} onChange={(e) => setF({ ...f, incomplete: e.target.value })} aria-label="Profilo"><option value="">Tutti i profili</option><option value="1">Solo profili incompleti</option></select>
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} aria-label="Tipo"><option value="">Tutti i tipi</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <CsvButton name={`cliniche-${country || "tutti"}`} rows={[["Nome", "Tipo", "Paese", "Città", "Indirizzo", "CAP", "E-mail", "Telefono", "Stato", "Veterinari", "Appuntamenti", "Pazienti", "Commissione %", "Iscritta il"], ...(data?.items ?? []).map((p) => [p.name, KIND[p.kind], countryName(p.country), p.city, p.address, p.postal_code, p.email, p.phone, REVIEW[p.review_status], p.vets, p.stats?.total ?? 0, p.stats?.patients ?? 0, p.commission_fixed_cents != null ? `${p.commission_fixed_cents / 100} € fissi` : (p.commission_pct ?? p.countryCommission), day(p.created_at)])]} />
      </div>
      <Err m={err || msg} />
      <div className="adm-scroll"><table className="adm-table"><thead><tr><th>Nome</th><th>Tipo</th><th>Paese e città</th><th>Contatti</th><th>Stato</th><th>Vet</th><th>Appuntamenti</th><th>Pazienti</th><th>Incassato</th><th>Commissione</th><th>Pagamenti</th><th>Iscritta</th></tr></thead>
        <tbody>{(data?.items ?? []).filter((p) => !f.incomplete || p.missing.length > 0).map((p) => (
          <tr key={p.id} onClick={() => (location.href = `/admin/practices/${p.id}`)}>
            <td><a href={`/admin/practices/${p.id}`}>{p.name}</a></td><td>{KIND[p.kind]}</td><td>{countryName(p.country)}<small className="adm-sub">{[p.city, p.postal_code].filter(Boolean).join(" ")}</small></td><td>{p.email ?? "—"}<small className="adm-sub">{p.phone}</small></td>
            <td><Badge s={p.review_status} label={REVIEW[p.review_status]} />{p.missing.length > 0 && <small className="adm-sub" title="Cosa manca">Incompleto: {p.missing.map((m) => MISS[m] ?? m).join(", ")}{p.onboarding_reminders > 0 ? ` · ${p.onboarding_reminders} solleciti` : ""}</small>}{p.review_status === "pending" && <div className="adm-rowact" style={{ marginTop: 6 }} onClick={(e) => e.stopPropagation()}><button className="adm-btn ok" onClick={() => act(p.id, "approve")}>Approva</button><button className="adm-btn" onClick={() => act(p.id, "reject")}>Rifiuta</button></div>}</td>
            <td>{p.vets}{p.vetsPending > 0 && <span className="adm-dot" title="Veterinari da approvare"> ●{p.vetsPending}</span>}</td>
            <td>{p.stats?.total ?? 0}<small className="adm-sub"><Types s={p.stats} /></small></td><td>{p.stats?.patients ?? 0}</td>
            <td><Moneys m={p.stats?.revenue} /></td>
            <td>{p.commission_fixed_cents != null ? `${p.commission_fixed_cents / 100} € fissi` : p.commission_pct != null ? `${p.commission_pct}%` : p.countryFixed != null ? `${p.countryFixed / 100} € fissi` : `${p.countryCommission}%`}<small className="adm-sub">{p.commission_pct === null && p.commission_fixed_cents === null ? "standard paese" : "propria"}</small></td>
            <td>{p.stripe_status === "active" ? "Stripe ✓" : p.mp_status === "active" ? "Mercado Pago ✓" : "—"}</td><td>{day(p.created_at)}</td>
          </tr>))}
        </tbody></table></div>
      {!busy && !data?.items.length && <p className="adm-empty">Nessun risultato.</p>}
    </>
  );
}
export default function Page() { return <Suspense><List /></Suspense>; }

const ST: Record<string, string> = { active: "attivo, può incassare", verifying: "in verifica da Stripe", restricted: "limitato: Stripe chiede documenti", onboarding: "iscrizione Stripe non completata" };
/** Clinics imported from the old site: reconnect the Stripe account they already had (Stripe is only read). */
function LegacyStripe() {
  const { api } = useAdmin();
  const { data, reload } = useLoad<{ waiting: number; linked: number; key: boolean; live: boolean }>("/api/admin/stripe/legacy");
  const [busy, setBusy] = useState(false), [res, setRes] = useState<{ name: string; ok: boolean; status?: string; error?: string }[] | null>(null), [err, setErr] = useState("");
  if (!data || (!data.waiting && !res)) return null;
  async function go() { setBusy(true); setErr(""); try { const r = await api<{ results: NonNullable<typeof res> }>("/api/admin/stripe/legacy", { method: "POST", body: {} }); setRes(r.results); await reload(); } catch (e) { setErr((e as Error).message); } setBusy(false); }
  return (
    <div className="adm-alert" style={{ display: "block" }}>
      <strong>Stripe dal vecchio sito:</strong> {data.waiting} {data.waiting === 1 ? "clinica importata ha" : "cliniche importate hanno"} un conto Stripe già collegato sul vecchio sito, da ricollegare qui.{" "}
      {!data.key ? <em>Manca la chiave Stripe su Netlify.</em> : <button className="adm-btn primary" disabled={busy || !data.waiting} onClick={go}>{busy ? "Controllo con Stripe…" : "Ricollega i conti Stripe"}</button>}
      {data.key && !data.live && <div><small>Attenzione: la chiave Stripe su Netlify è di prova (test). I conti veri delle cliniche si ricollegano solo con la chiave reale.</small></div>}
      {err && <div><small style={{ color: "#b42323" }}>{err}</small></div>}
      {res && <ul style={{ margin: "8px 0 0 18px" }}>{res.map((r) => <li key={r.name}><b>{r.name}</b>: {r.ok ? `✓ ricollegato (${ST[r.status ?? ""] ?? r.status})` : `✖ non ricollegato — ${r.error}`}</li>)}</ul>}
    </div>
  );
}

/** Connected calendars (Google…): state and a button to run the sync now. */
function Calendars() {
  const { api } = useAdmin();
  type S = { total: number; ok: number; never: number; errors: { vet: string; clinic: string; provider: string; error: string }[] };
  const { data, reload } = useLoad<S>("/api/admin/calendars");
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState(false);
  if (!data || !data.total) return null;
  async function go() { setBusy(true); setErr(""); try { await api("/api/admin/calendars", { method: "POST", body: {} }); setDone(true); await reload(); } catch (e) { setErr((e as Error).message); } setBusy(false); }
  if (!data.never && !data.errors.length && !done) return null;
  return (
    <div className="adm-alert" style={{ display: "block" }}>
      <strong>Calendari collegati:</strong> {data.total} in tutto · {data.ok} sincronizzati{data.never > 0 && ` · ${data.never} mai sincronizzati`}{data.errors.length > 0 && ` · ${data.errors.length} con errore`}.{" "}
      <button className="adm-btn primary" disabled={busy} onClick={go}>{busy ? "Sincronizzazione…" : "Sincronizza adesso"}</button>
      {err && <div><small style={{ color: "#b42323" }}>{err}</small></div>}
      {data.errors.length > 0 && <ul style={{ margin: "8px 0 0 18px" }}>{data.errors.map((e, i) => <li key={i}><b>{e.clinic}</b> · {e.vet}: {e.error}</li>)}</ul>}
    </div>
  );
}
