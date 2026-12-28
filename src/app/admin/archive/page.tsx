"use client";
import { useEffect, useState } from "react";
import { CsvButton, day, Err, useLoad } from "@/components/admin/ui";
import { useAdmin } from "@/components/admin/AdminShell";

type O = { email: string; name: string | null; phone: string | null; pets: string | null; clinics: string | null; appointments: number; cancelled: number; payments: number; first_at: string | null; last_at: string | null };
const YEARS = [2026, 2025, 2024, 2023, 2022, 2021];
const PAGE = 300;
const csvRows = (items: O[]) => [["E-mail", "Nome", "Telefono", "Animali", "Clinica / veterinario", "Appuntamenti", "Annullati", "Pagamenti online", "Primo appuntamento", "Ultimo appuntamento"],
  ...items.map((o) => [o.email, o.name, o.phone, o.pets, o.clinics, o.appointments, o.cancelled, o.payments, day(o.first_at), day(o.last_at)])];

/** Pet owners of the old Televet (private archive, read-only): who booked from 2021 to 2026, with their pets, clinics and counts. */
export default function Page() {
  const { api } = useAdmin();
  const [text, setText] = useState(""), [q, setQ] = useState(""), [year, setYear] = useState(""), [page, setPage] = useState(0);
  useEffect(() => { const t = setTimeout(() => { setQ(text.trim()); setPage(0); }, 400); return () => clearTimeout(t); }, [text]); // search after typing stops
  const p = new URLSearchParams(Object.entries({ q, year, limit: String(PAGE), offset: String(page * PAGE) }).filter(([, v]) => v)).toString();
  const { data, err, busy } = useLoad<{ items: O[]; total: number }>(`/api/admin/legacy-owners?${p}`);
  const [all, setAll] = useState<O[] | null>(null), [loadingAll, setLoadingAll] = useState(false);
  useEffect(() => { setAll(null); }, [q, year]);
  async function loadAll() {
    setLoadingAll(true);
    try { const a = new URLSearchParams(Object.entries({ q, year, limit: "10000" }).filter(([, v]) => v)).toString(); setAll((await api<{ items: O[] }>(`/api/admin/legacy-owners?${a}`)).items); } catch { setAll(null); }
    setLoadingAll(false);
  }
  const total = data?.total ?? 0, pages = Math.ceil(total / PAGE);
  return (
    <>
      <h1>Proprietari storici {data && <small>({total.toLocaleString("it-IT")})</small>}</h1>
      <p className="adm-sub" style={{ fontSize: 14 }}>Chi ha preso un appuntamento o pagato online sul vecchio Televet, dal 2021 al 2026: una riga per indirizzo e-mail. Archivio in sola lettura; queste persone non hanno un account sulla nuova piattaforma. Per inviare loro e-mail promozionali serve prima la verifica legale.</p>
      <div className="adm-filters">
        <input placeholder="Cerca e-mail, nome, telefono, animale, clinica" value={text} onChange={(e) => setText(e.target.value)} aria-label="Cerca" />
        <select value={year} onChange={(e) => { setYear(e.target.value); setPage(0); }} aria-label="Anno"><option value="">Tutti gli anni</option>{YEARS.map((y) => <option key={y} value={y}>Con un appuntamento nel {y}</option>)}</select>
        {all ? <CsvButton name={`proprietari-storici${year ? `-${year}` : ""}`} rows={csvRows(all)} /> : <button type="button" className="adm-btn" onClick={loadAll} disabled={loadingAll || !total}>{loadingAll ? "Preparo…" : `Prepara l'esportazione (${total.toLocaleString("it-IT")})`}</button>}
      </div>
      <Err m={err} />
      <div className="adm-scroll"><table className="adm-table nolink"><thead><tr><th>E-mail</th><th>Nome e telefono</th><th>Animali</th><th>Clinica / veterinario</th><th>Appuntamenti</th><th>Pagamenti online</th><th>Primo</th><th>Ultimo</th></tr></thead><tbody>
        {(data?.items ?? []).map((o) => <tr key={o.email}><td style={{ overflowWrap: "anywhere" }}>{o.email}</td><td>{o.name || "—"}<small className="adm-sub">{o.phone}</small></td><td>{o.pets || "—"}</td><td>{o.clinics || "—"}</td>
          <td>{o.appointments}{o.cancelled > 0 && <small className="adm-sub">{o.cancelled} annullati</small>}</td><td>{o.payments || "—"}</td><td>{day(o.first_at)}</td><td>{day(o.last_at)}</td></tr>)}</tbody></table></div>
      {!busy && !data?.items.length && <p className="adm-empty">Nessun proprietario trovato.</p>}
      {pages > 1 && <p style={{ display: "flex", gap: 10, alignItems: "center" }}><button type="button" className="adm-btn" disabled={page === 0 || busy} onClick={() => setPage(page - 1)}>← Precedenti</button><span>Pagina {page + 1} di {pages}</span><button type="button" className="adm-btn" disabled={page + 1 >= pages || busy} onClick={() => setPage(page + 1)}>Successivi →</button></p>}
    </>
  );
}
