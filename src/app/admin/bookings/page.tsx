"use client";
import { useState } from "react";
import { Badge, CountrySelect, CsvButton, countryName, date, eur, Err, PAY, STATUS, TYPE, useCountry, useLoad } from "@/components/admin/ui";
import { useAdmin } from "@/components/admin/AdminShell";
import PickSlot from "@/components/PickSlot";

type B = { id: string; starts_at: string; type: string; status: string; payment_status: string; price_cents: number; commission_cents: number; currency: string; practice: string; country: string; vet: string; client: string; clientPhone: string; pet: string; species: string; motive: string | null };

type Cand = { practitionerId: string; vet: string; practice: string; serviceId: string; canBePaid: boolean };

/** Moves one appointment to another vet: who, at the same time or at one of the new vet's free times, and why. The payment follows. */
function Move({ b, onClose, onDone }: { b: B; onClose: () => void; onDone: (note: string) => void }) {
  const { api } = useAdmin();
  const { data, err } = useLoad<{ booking: { paidOnline: boolean }; candidates: Cand[] }>(`/api/admin/bookings/${b.id}/reassign`);
  const [to, setTo] = useState(""), [same, setSame] = useState(true), [picked, setPicked] = useState(""), [reason, setReason] = useState("Il veterinario non si è presentato"), [busy, setBusy] = useState(false), [fail, setFail] = useState("");
  const c = data?.candidates.find((x) => x.practitionerId === to), paid = !!data?.booking.paidOnline;
  async function go() {
    if (!c) return;
    setBusy(true); setFail("");
    try {
      const r = await api<{ vet: string; payment: string; paymentError: string }>(`/api/admin/bookings/${b.id}/reassign`, { method: "POST", body: JSON.stringify({ practitionerId: to, start: same ? undefined : picked, reason: reason.trim() || undefined }) });
      onDone(`Appuntamento di ${b.client} spostato a ${r.vet}. ${r.payment === "moved" ? "Il pagamento è stato trasferito al nuovo veterinario." : r.payment === "failed" ? `ATTENZIONE: il pagamento NON è stato trasferito (${r.paymentError}). Va sistemato su Stripe.` : "Nessun pagamento online da trasferire."} Cliente e veterinari sono stati avvisati.`);
    } catch (e) { setFail((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="adm-card" role="dialog" aria-label="Sposta appuntamento">
      <h2>Sposta l'appuntamento di {b.client}</h2>
      <p className="adm-hint">{date(b.starts_at)} · {TYPE[b.type]} · oggi con <b>{b.vet}</b> · {eur(b.price_cents, b.currency)}. Il cliente non paga nulla in più; riceve un'e-mail di scuse con il nuovo veterinario.</p>
      <Err m={err || fail} />
      {data && data.candidates.length === 0 && <p className="adm-empty">Nessun altro veterinario offre questo tipo di consulto nello stesso paese.</p>}
      {data && data.candidates.length > 0 && <>
        <p><label>Nuovo veterinario <select value={to} onChange={(e) => { setTo(e.target.value); setPicked(""); }}><option value="">Scegli…</option>{data.candidates.map((x) => <option key={x.practitionerId} value={x.practitionerId} disabled={paid && !x.canBePaid}>{x.vet} — {x.practice}{paid && !x.canBePaid ? " (pagamenti non attivi)" : ""}</option>)}</select></label></p>
        {c && <>
          <p style={{ display: "flex", gap: 16, flexWrap: "wrap" }}><label><input type="radio" checked={same} onChange={() => setSame(true)} /> Stesso orario ({date(b.starts_at)})</label><label><input type="radio" checked={!same} onChange={() => setSame(false)} /> Un altro orario del nuovo veterinario</label></p>
          {!same && <PickSlot serviceId={c.serviceId} practitionerId={c.practitionerId} lang="it" value={picked} onPick={setPicked} labels={{ day: "Giorno", none: "Nessun orario libero in questo periodo.", more: "Giorni successivi", wait: "Un momento…" }} />}
          <p><label>Motivo (resta nel registro) <input style={{ width: "min(100%, 420px)" }} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /></label></p>
          <p className="adm-hint">{paid ? `Il pagamento già incassato segue l'appuntamento: la quota di ${b.vet} torna a Televet e viene versata a ${c.vet}. Non si può annullare da qui.` : "Per questo appuntamento non c'è un pagamento online incassato da trasferire."}</p>
        </>}
      </>}
      <p style={{ display: "flex", gap: 8 }}><button className="adm-btn primary" disabled={busy || !c || (!same && !picked)} onClick={go}>{busy ? "Spostamento…" : "Sposta l'appuntamento"}</button><button className="adm-btn" disabled={busy} onClick={onClose}>Annulla</button></p>
    </div>
  );
}

export default function Page() {
  const [f, setF] = useState({ type: "", status: "", q: "", from: "", to: "" });
  const [country, setCountry] = useCountry();
  const p = new URLSearchParams(Object.entries({ ...f, country }).filter(([, v]) => v)).toString();
  const { data, err, busy, reload } = useLoad<{ items: B[] }>(`/api/admin/bookings?${p}`);
  const { api } = useAdmin();
  const [asking, setAsking] = useState(""), [working, setWorking] = useState(false), [note, setNote] = useState("");
  const [moving, setMoving] = useState<B | null>(null);
  // a cancelled (or declined) appointment whose online payment is still with us: the refund waits for a person's approval
  const waits = (b: B) => (b.status === "cancelled" || b.status === "declined") && (b.payment_status === "captured" || b.payment_status === "authorized");
  async function approveRefund(b: B) {
    setWorking(true); setNote("");
    try { await api(`/api/admin/bookings/${b.id}/refund`, { method: "POST" }); setNote(`Rimborso di ${eur(b.price_cents, b.currency)} a ${b.client} eseguito.`); await reload(); }
    catch (e) { setNote(`Rimborso non riuscito: ${(e as Error).message}`); }
    setWorking(false); setAsking("");
  }
  return (
    <>
      <h1>Appuntamenti</h1>
      <div className="adm-filters">
        <input placeholder="Cerca cliente, paziente, veterinario, clinica" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Cerca" />
        <CountrySelect value={country} onChange={setCountry} />
        <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Tipo"><option value="">Tutti i tipi</option>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Stato"><option value="">Tutti gli stati</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label className="adm-date">Dal<input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
        <label className="adm-date">Al<input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value ? `${e.target.value}T23:59:59` : "" })} /></label>
        <CsvButton name={`appuntamenti-${country || "tutti"}`} rows={[["Data", "Paese", "Tipo", "Paziente", "Specie", "Cliente", "Telefono", "Veterinario", "Clinica", "Stato", "Pagamento", "Importo", "Commissione"], ...(data?.items ?? []).map((b) => [date(b.starts_at), countryName(b.country), TYPE[b.type], b.pet, b.species, b.client, b.clientPhone, b.vet, b.practice, STATUS[b.status], PAY[b.payment_status], eur(b.price_cents, b.currency), b.payment_status === "captured" ? eur(b.commission_cents, b.currency) : ""])]} />
      </div>
      <Err m={err} />
      {moving && <Move b={moving} onClose={() => setMoving(null)} onDone={async (n) => { setMoving(null); setNote(n); await reload(); }} />}
      {note && <p role="status" className="adm-ok">{note}</p>}
      <div className="adm-scroll"><table className="adm-table nolink"><thead><tr><th>Data</th><th>Paese</th><th>Tipo</th><th>Paziente</th><th>Cliente</th><th>Veterinario</th><th>Clinica</th><th>Stato</th><th>Pagamento</th><th>Importo</th><th>Commissione</th><th>Rimborso</th><th>Sposta</th></tr></thead><tbody>
        {(data?.items ?? []).map((b) => <tr key={b.id}><td>{date(b.starts_at)}</td><td>{countryName(b.country)}</td><td>{TYPE[b.type]}</td><td>{b.pet || "—"}<small className="adm-sub">{b.species}</small></td><td>{b.client}<small className="adm-sub">{b.clientPhone}</small></td><td>{b.vet}</td><td>{b.practice}</td><td><Badge s={b.status} label={STATUS[b.status]} /></td><td>{PAY[b.payment_status]}</td><td>{eur(b.price_cents, b.currency)}</td><td>{b.payment_status === "captured" ? eur(b.commission_cents, b.currency) : "—"}</td>
          <td>{!waits(b) ? (b.payment_status === "refunded" ? "Fatto" : "—") : asking === b.id
            ? <span style={{ display: "grid", gap: 6 }}><small>Rimborsare {eur(b.price_cents, b.currency)} a {b.client}? Non si può annullare.</small><span style={{ display: "flex", gap: 6 }}><button disabled={working} onClick={() => approveRefund(b)}>Sì, rimborsa</button><button disabled={working} onClick={() => setAsking("")}>No</button></span></span>
            : <button onClick={() => { setNote(""); setAsking(b.id); }}>Approva rimborso</button>}</td>
          <td>{b.status === "pending" || b.status === "confirmed" ? <button onClick={() => { setNote(""); setMoving(b); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Sposta</button> : "—"}</td></tr>)}</tbody></table></div>
      {!busy && !data?.items.length && <p className="adm-empty">Nessun appuntamento.</p>}
      {data && data.items.length >= 500 && <p className="adm-hint">Mostrati i 500 più recenti: restringi i filtri per vedere gli altri.</p>}
    </>
  );
}
