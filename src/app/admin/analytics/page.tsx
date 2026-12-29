"use client";
import { useState } from "react";
import { countryName, CsvButton, Err, useLoad } from "@/components/admin/ui";

type Row = { key: string; views: number; visits: number; clicks: number; starts: number; sent: number; paid: number };
type Data = { totals?: Omit<Row, "key">; by_day?: { day: string; views: number; visits: number; sent: number }[]; groups?: Record<string, Row[]> };
const nf = (n: number) => (n ?? 0).toLocaleString("it-IT");
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toLocaleString("it-IT", { maximumFractionDigits: 1 })} %` : "—");
const CHANNEL: Record<string, string> = { search: "Motori di ricerca", ai: "Assistenti AI", social: "Social", email: "E-mail", campaign: "Campagne", referral: "Altri siti", direct: "Accesso diretto", "?": "Non rilevato" };
const TYPE: Record<string, string> = { home: "Home", article: "Articoli del blog", blog: "Indice del blog", search: "Ricerca", profile: "Schede veterinari e cliniche", booking: "Prenotazione", directory: "Annuario", service: "Pagine servizi e città", account: "Area cliente", pro: "Area veterinari", other: "Altro", "?": "Non rilevato" };
const DEVICE: Record<string, string> = { mobile: "Telefono", tablet: "Tablet", desktop: "Computer", "?": "Non rilevato" };

/** One table of the page: a dimension, pages seen, visits, and what those visits did. */
function Table({ title, note, rows, label, unit = "views", name }: { title: string; note?: string; rows?: Row[]; label?: (k: string) => string; unit?: "views" | "visits"; name: string }) {
  const list = rows ?? [], max = Math.max(1, ...list.map((r) => r[unit]));
  return (
    <section className="adm-card">
      <h2 style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>{title}
        {list.length > 0 && <CsvButton name={name} rows={[["Voce", "Pagine viste", "Visite", "Clic pulsanti", "Prenotazioni iniziate", "Richieste inviate", "Pagate"], ...list.map((r) => [label ? label(r.key) : r.key, r.views, r.visits, r.clicks, r.starts, r.sent, r.paid])]} />}</h2>
      {note && <p className="adm-sub" style={{ fontSize: 13, marginTop: -6 }}>{note}</p>}
      {list.length === 0 ? <p className="adm-empty">Ancora nessun dato.</p> :
        <div className="adm-scroll" style={{ overflowX: "auto" }}><table className="adm-table nolink">
          <thead><tr><th>Voce</th><th>{unit === "visits" ? "Visite" : "Pagine viste"}</th><th>{unit === "visits" ? "Pagine viste" : "Visite iniziate qui"}</th><th>Clic pulsanti</th><th>Prenotazioni iniziate</th><th>Richieste inviate</th><th>Pagate</th></tr></thead>
          <tbody>{list.map((r) => <tr key={r.key}>
            <td style={{ maxWidth: 380, overflowWrap: "anywhere" }}>{label ? label(r.key) : r.key}
              <span aria-hidden style={{ display: "block", height: 4, marginTop: 5, borderRadius: 2, background: "#2141b8", width: `${Math.max(2, (r[unit] / max) * 100)}%` }} /></td>
            <td>{nf(r[unit])}</td><td>{nf(unit === "visits" ? r.views : r.visits)}</td><td>{nf(r.clicks)}</td><td>{nf(r.starts)}</td>
            <td>{nf(r.sent)}{unit === "visits" && r.visits > 0 ? ` (${pct(r.sent, r.visits)})` : ""}</td><td>{nf(r.paid)}</td></tr>)}</tbody>
        </table></div>}
    </section>
  );
}

/** Internal analytics: how many visits, from which countries and origins, which pages, and who goes on to book. */
export default function Page() {
  const [days, setDays] = useState(30), [site, setSite] = useState("");
  const { data, err, busy } = useLoad<Data>(`/api/admin/analytics?days=${days}${site ? `&site=${site}` : ""}`);
  const t = data?.totals, g = data?.groups ?? {}, daysRows = data?.by_day ?? [], maxDay = Math.max(1, ...daysRows.map((d) => d.views));
  const sites = [...new Set((g.site ?? []).map((r) => r.key.split(" · ")[0]).filter((c) => /^[A-Z]{2}$/.test(c)))].sort();
  const steps: [string, number][] = t ? [["Visite", t.visits], ["Clic su un pulsante", t.clicks], ["Prenotazione iniziata", t.starts], ["Richiesta inviata", t.sent], ["Pagata online", t.paid]] : [];
  return (
    <>
      <h1>Analytics</h1>
      <p className="adm-sub" style={{ fontSize: 14 }}>Visite al sito, paesi dei visitatori, origine, pagine e conversioni. Conteggio interno e anonimo: nessun cookie, nessun indirizzo IP, nessun dato personale. I robot non vengono contati.</p>
      <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <label>Periodo <select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[1, 7, 30, 90, 365].map((d) => <option key={d} value={d}>{d === 1 ? "ultime 24 ore" : `ultimi ${d} giorni`}</option>)}</select></label>
        <label>Sito <select value={site} onChange={(e) => setSite(e.target.value)}><option value="">tutti i paesi</option>{[...new Set([...sites, ...(site ? [site] : [])])].map((c) => <option key={c} value={c}>{countryName(c)}</option>)}</select></label>
      </p>
      <Err m={err} />
      {busy && !data && <p>Caricamento…</p>}
      {t && <>
        <div className="adm-tiles">
          {([["Visite", t.visits, "sessioni di navigazione"], ["Pagine viste", t.views, t.visits ? `${(t.views / t.visits).toLocaleString("it-IT", { maximumFractionDigits: 1 })} per visita` : ""], ["Richieste di appuntamento", t.sent, `${pct(t.sent, t.visits)} delle visite`], ["Pagate online", t.paid, `${pct(t.paid, t.sent)} delle richieste`]] as [string, number, string][])
            .map(([l, n, sub]) => <div key={l} className="adm-tile"><b>{nf(n)}</b><span>{l}</span>{sub && <small>{sub}</small>}</div>)}
        </div>
        <section className="adm-card"><h2>Percorso: chi si ferma dove</h2>
          <table className="adm-table nolink"><thead><tr><th>Tappa</th><th>Quante</th><th>Rispetto alle visite</th><th>Rispetto alla tappa prima</th></tr></thead>
            <tbody>{steps.map(([l, n], i) => <tr key={l}><td>{l}<span aria-hidden style={{ display: "block", height: 6, marginTop: 5, borderRadius: 3, background: "#2141b8", width: `${Math.max(1, steps[0][1] ? Math.min(100, (n / steps[0][1]) * 100) : 0)}%` }} /></td><td>{nf(n)}</td><td>{i ? pct(n, steps[0][1]) : "—"}</td><td>{i ? pct(n, steps[i - 1][1]) : "—"}</td></tr>)}</tbody></table>
        </section>
        <section className="adm-card"><h2>Giorno per giorno</h2>
          {daysRows.length === 0 ? <p className="adm-empty">Ancora nessun dato: il conteggio parte dalla pubblicazione di questa pagina.</p> :
            <div style={{ overflowX: "auto" }}><table className="adm-table nolink"><thead><tr><th>Giorno</th><th>Pagine viste</th><th>Visite</th><th>Richieste inviate</th></tr></thead>
              <tbody>{[...daysRows].reverse().slice(0, 60).map((d) => <tr key={d.day}><td>{d.day.split("-").reverse().join("/")}<span aria-hidden style={{ display: "block", height: 4, marginTop: 5, borderRadius: 2, background: "#2141b8", width: `${Math.max(2, (d.views / maxDay) * 100)}%` }} /></td><td>{nf(d.views)}</td><td>{nf(d.visits)}</td><td>{nf(d.sent)}</td></tr>)}</tbody></table></div>}
        </section>
        <Table name="analytics-paesi-visitatori" title="Da che paesi arrivano i visitatori" note="Il paese in cui si trova chi visita, qualunque versione del sito stia guardando." rows={g.visitor} label={(k) => (k === "?" ? "Non rilevato" : countryName(k))} />
        <Table name="analytics-canali" unit="visits" title="Da dove arrivano: canali" note="Le conversioni sono attribuite al canale da cui è partita la visita." rows={(g.channel ?? []).slice().sort((a, b) => b.visits - a.visits)} label={(k) => CHANNEL[k] ?? k} />
        <Table name="analytics-origini" unit="visits" title="Da dove arrivano: siti e assistenti" note="Google, ChatGPT, Claude, Instagram, altri siti…" rows={(g.source ?? []).slice().sort((a, b) => b.visits - a.visits)} label={(k) => (k === "?" ? "Non rilevato" : k)} />
        <Table name="analytics-pagine-ingresso" unit="visits" title="Pagine di ingresso: chi converte" note="La prima pagina della visita. Le richieste e i pagamenti sono quelli delle visite cominciate da quella pagina." rows={g.landing} />
        <Table name="analytics-pagine" title="Pagine più viste" note="I clic e le prenotazioni sono quelli avvenuti su quella pagina." rows={g.page} />
        <Table name="analytics-tipi-pagina" title="Tipi di pagina" rows={g.type} label={(k) => TYPE[k] ?? k} />
        <Table name="analytics-siti" title="Versioni del sito (paese · lingua)" rows={g.site} />
        <Table name="analytics-dispositivi" title="Dispositivi" rows={g.device} label={(k) => DEVICE[k] ?? k} />
        {(g.campaign ?? []).length > 0 && <Table name="analytics-campagne" unit="visits" title="Campagne" note="Dai link con etichetta di campagna (utm_campaign)." rows={g.campaign} />}
      </>}
    </>
  );
}
