"use client";
import { useState } from "react";
import { Err, useLoad } from "@/components/admin/ui";

type Row = { article: string; lang: string; views: number; clicks: number; starts: number; sent: number; paid: number };
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toLocaleString("it-IT", { maximumFractionDigits: 1 })} %` : "—");

/** Conversions from the articles: read → button → booking page → request sent → paid, per article and language. */
export default function Page() {
  const [days, setDays] = useState(30), [lang, setLang] = useState("");
  const { data, err, busy } = useLoad<{ rows: Row[] }>(`/api/admin/conversions?days=${days}`);
  const rows = (data?.rows ?? []).map((r) => ({ ...r, views: Number(r.views), clicks: Number(r.clicks), starts: Number(r.starts), sent: Number(r.sent), paid: Number(r.paid) })).filter((r) => !lang || r.lang === lang);
  const langs = [...new Set((data?.rows ?? []).map((r) => r.lang))].sort();
  const tot = rows.reduce((a, r) => ({ views: a.views + r.views, clicks: a.clicks + r.clicks, starts: a.starts + r.starts, sent: a.sent + r.sent, paid: a.paid + r.paid }), { views: 0, clicks: 0, starts: 0, sent: 0, paid: 0 });
  return (
    <>
      <h1>Conversioni dagli articoli</h1>
      <p className="adm-sub" style={{ fontSize: 14 }}>Letture, clic sui pulsanti, prenotazioni iniziate, richieste inviate e pagamenti, attribuiti all&apos;articolo da cui è partita la visita. Conteggio anonimo: nessun cookie, nessun dato personale.</p>
      <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <label>Periodo <select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 30, 90, 365].map((d) => <option key={d} value={d}>ultimi {d} giorni</option>)}</select></label>
        <label>Lingua <select value={lang} onChange={(e) => setLang(e.target.value)}><option value="">tutte</option>{langs.map((l) => <option key={l} value={l}>{l}</option>)}</select></label>
      </p>
      {err && <Err m={err} />}
      {busy && !data ? <p>Caricamento…</p> : (
        <div style={{ overflowX: "auto" }}><table className="adm-table">
          <thead><tr><th>Articolo</th><th>Lingua</th><th>Letture</th><th>Clic pulsanti</th><th>Prenotazioni iniziate</th><th>Richieste inviate</th><th>Pagate</th><th>Lettura → richiesta</th></tr></thead>
          <tbody>
            <tr style={{ fontWeight: 600 }}><td>Totale</td><td>{lang || "tutte"}</td><td>{tot.views}</td><td>{tot.clicks} ({pct(tot.clicks, tot.views)})</td><td>{tot.starts}</td><td>{tot.sent}</td><td>{tot.paid}</td><td>{pct(tot.sent, tot.views)}</td></tr>
            {rows.map((r) => <tr key={`${r.article}|${r.lang}`}><td style={{ maxWidth: 360, overflowWrap: "anywhere" }}>{r.article}</td><td>{r.lang}</td><td>{r.views}</td><td>{r.clicks} ({pct(r.clicks, r.views)})</td><td>{r.starts}</td><td>{r.sent}</td><td>{r.paid}</td><td>{pct(r.sent, r.views)}</td></tr>)}
            {!rows.length && <tr><td colSpan={8}>Ancora nessun dato: i conteggi partono dalla pubblicazione di questa versione.</td></tr>}
          </tbody></table></div>)}
    </>
  );
}
