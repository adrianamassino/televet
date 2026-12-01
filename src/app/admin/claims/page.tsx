"use client";
import { useState } from "react";
import { date, Err, useLoad } from "@/components/admin/ui";
import { useAdmin } from "@/components/admin/AdminShell";

type L = { name: string; address: string | null; postal_code: string | null; city: string | null; country: string; phone: string | null; website: string | null; slug: string | null };
type C = { id: string; email: string | null; order_number: string | null; method: string; status: string; note: string | null; created_at: string; listing: L | null; sameDomain: boolean; freeMail: boolean };
const TABS: [string, string][] = [["pending", "Da approvare"], ["verified", "Approvate"], ["rejected", "Rifiutate"]];
const site = (w: string) => (w.startsWith("http") ? w : `https://${w}`);

/** Activation requests: a vet asks to take over a clinic listing; the team checks the e-mail and approves. */
export default function Page() {
  const [status, setStatus] = useState("pending"), [busy, setBusy] = useState(""), [msg, setMsg] = useState("");
  const { api } = useAdmin();
  const { data, err, reload } = useLoad<{ items: C[] }>(`/api/admin/claims?status=${status}`);
  async function decide(c: C, approve: boolean) {
    let note: string | undefined;
    if (!approve) { note = window.prompt("Motivo del rifiuto (facoltativo, resta interno)") ?? undefined; }
    else if (!window.confirm(`Approvare ${c.email} per "${c.listing?.name}"? Potrà gestire la scheda e ricevere prenotazioni.`)) return;
    setBusy(c.id); setMsg("");
    try { await api(`/api/admin/claims/${c.id}`, { method: "POST", body: { approve, note } }); await reload(); } catch (e) { setMsg((e as Error).message); }
    setBusy("");
  }
  return (
    <>
      <h1>Attivazioni delle schede</h1>
      <p className="adm-sub" style={{ fontSize: 14, margin: "4px 0 14px" }}>Un veterinario chiede di gestire la scheda della sua clinica. Controlla che l&apos;email sia quella della clinica (sito, elenchi pubblici, Ordine) e approva.</p>
      <Err m={err || msg} />
      <div className="adm-filters">{TABS.map(([k, l]) => <button key={k} className={`adm-btn${status === k ? " primary" : ""}`} onClick={() => setStatus(k)}>{l}</button>)}</div>
      <div className="adm-scroll"><table className="adm-table nolink"><thead><tr><th>Data</th><th>Clinica</th><th>Contatti pubblici</th><th>Chi chiede</th><th>Indizi</th><th>N. Ordine</th>{status === "pending" && <th>Decisione</th>}{status === "rejected" && <th>Motivo</th>}</tr></thead><tbody>
        {(data?.items ?? []).map((c) => { const l = c.listing; const q = encodeURIComponent(`${l?.name ?? ""} ${l?.city ?? ""} ${c.email ?? ""}`); return (
          <tr key={c.id}>
            <td>{date(c.created_at)}</td>
            <td><b>{l?.name ?? "—"}</b><br /><small>{[l?.address, l?.postal_code, l?.city, l?.country].filter(Boolean).join(", ")}</small></td>
            <td><small>{l?.phone ?? "—"}<br />{l?.website ? <a href={site(l.website)} target="_blank" rel="noreferrer">{l.website.replace(/^https?:\/\//, "")}</a> : "nessun sito"}</small></td>
            <td>{c.email ?? "—"}<br /><small><a href={`https://www.google.com/search?q=${q}`} target="_blank" rel="noreferrer">Cerca su Google</a></small></td>
            <td><small>{c.sameDomain ? "✔ Email sul dominio del sito della clinica" : c.freeMail ? "Email generica (gmail, orange…): da controllare a mano" : l?.website ? "✖ Dominio diverso dal sito della clinica" : "Nessun sito con cui confrontare"}</small></td>
            <td>{c.order_number ?? "—"}</td>
            {status === "pending" && <td style={{ whiteSpace: "nowrap" }}><button className="adm-btn ok" disabled={busy === c.id} onClick={() => decide(c, true)}>Approva</button> <button className="adm-btn" disabled={busy === c.id} onClick={() => decide(c, false)}>Rifiuta</button></td>}
            {status === "rejected" && <td><small>{c.note ?? "—"}</small></td>}
          </tr>); })}</tbody></table></div>
      {data && !data.items.length && <p className="adm-empty">Nessuna richiesta in questo stato.</p>}
    </>
  );
}
