"use client";
import { useState } from "react";
import { Badge, date, day, Err, useLoad } from "@/components/admin/ui";
import { useAdmin } from "@/components/admin/AdminShell";

type Contact = { id: string; email: string; name: string | null; organization: string | null; phone: string | null; country: string | null; city: string | null; tags: string[]; source: string | null; status: string; practice_id: string | null; created_at: string; updated_at: string };
type Facets = { countries: Record<string, number>; tags: Record<string, number>; statuses: Record<string, number>; all: number };
type Ev = { id: number; type: string; detail: string | null; created_at: string };
type Stats = { audience: number; toSend: number; followNow: number; followLater: number; sent: number; followups: number; unsubscribed: number; interested: number; signedUp: number };
type Campaign = { id: string; name: string; country: string | null; tag: string | null; subject: string; body: string; followup_days: number | null; followup_subject: string | null; followup_body: string | null; status: string; created_at: string; started_at: string | null; stats: Stats };

const ST: Record<string, string> = { new: "Mai contattato", contacted: "Contattato", interested: "Interessato", signed_up: "Account creato", not_interested: "Non interessato", unsubscribed: "Disiscritto", bounced: "E-mail errata" };
const EV: Record<string, string> = { imported: "Importato", sent: "E-mail inviata", followup: "Rilancio inviato", unsubscribed: "Si è disiscritto", signed_up: "Ha creato l'account", note: "Nota", status: "Cambio di stato" };
const KS: Record<string, string> = { draft: "Bozza", active: "In corso", paused: "In pausa", done: "Conclusa" };
const TABS: [string, string][] = [["contacts", "Contatti"], ["campaigns", "Campagne"], ["import", "Importa"]];
const area = { width: "100%", font: "inherit", padding: "10px 12px", border: "1px solid #c8d4e8", borderRadius: 10, minHeight: 150 } as const;

/** Team CRM: imported contacts, e-mail campaigns with a follow-up, and the history of each contact. */
export default function Page() {
  const [tab, setTab] = useState("contacts");
  return (
    <>
      <h1>Contatti e campagne</h1>
      <p className="adm-sub" style={{ fontSize: 14, margin: "4px 0 6px" }}>Importa liste di veterinari e cliniche, invia campagne e-mail con rilancio automatico, e segui la storia di ogni contatto fino alla creazione dell&apos;account.</p>
      <div className="adm-tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === "contacts" && <Contacts />}
      {tab === "campaigns" && <Campaigns />}
      {tab === "import" && <Import onDone={() => setTab("contacts")} />}
    </>
  );
}

function Contacts() {
  const [q, setQ] = useState(""), [country, setCountry] = useState(""), [tag, setTag] = useState(""), [status, setStatus] = useState(""), [open, setOpen] = useState<string | null>(null);
  const { data, err, reload } = useLoad<{ items: Contact[]; total: number; facets: Facets }>(`/api/admin/crm/contacts?q=${encodeURIComponent(q)}&country=${country}&tag=${encodeURIComponent(tag)}&status=${status}`);
  const f = data?.facets;
  return (
    <>
      <Err m={err} />
      <div className="adm-filters">
        <input placeholder="Cerca e-mail, nome, clinica, città" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Paese"><option value="">Tutti i paesi</option>{Object.entries(f?.countries ?? {}).sort().map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}</select>
        <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Etichetta"><option value="">Tutte le etichette</option>{Object.entries(f?.tags ?? {}).sort().map(([t, n]) => <option key={t} value={t}>{t} ({n})</option>)}</select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Stato"><option value="">Tutti gli stati</option>{Object.entries(ST).map(([k, l]) => <option key={k} value={k}>{l} ({f?.statuses[k] ?? 0})</option>)}</select>
      </div>
      <p className="adm-hint">{data ? `${data.total} contatti trovati su ${f?.all ?? 0} in totale${data.total > data.items.length ? ` (mostrati i primi ${data.items.length})` : ""}.` : "Caricamento…"}</p>
      {open && <Detail id={open} onClose={() => { setOpen(null); reload(); }} />}
      <div className="adm-scroll"><table className="adm-table"><thead><tr><th>Contatto</th><th>Clinica</th><th>Paese</th><th>Etichette</th><th>Stato</th><th>Ultimo movimento</th></tr></thead><tbody>
        {(data?.items ?? []).map((c) => <tr key={c.id} onClick={() => setOpen(c.id)}><td><b>{c.name || c.email}</b>{c.name && <small className="adm-sub">{c.email}</small>}</td><td>{c.organization ?? "—"}<small className="adm-sub">{c.city}</small></td><td>{c.country ?? "—"}</td><td><small>{c.tags.join(", ") || "—"}</small></td><td><Badge s={c.status} label={ST[c.status] ?? c.status} /></td><td>{day(c.updated_at)}</td></tr>)}
      </tbody></table>{data && !data.items.length && <p className="adm-empty">Nessun contatto. Usa la scheda «Importa» per caricare una lista.</p>}</div>
    </>
  );
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const { api } = useAdmin();
  const { data, err, reload } = useLoad<{ contact: Contact & { notes: string | null }; events: Ev[]; practice: { id: string; name: string; review_status: string; created_at: string } | null }>(`/api/admin/crm/contacts/${id}`);
  const [note, setNote] = useState(""), [msg, setMsg] = useState("");
  const c = data?.contact;
  const patch = async (b: object) => { setMsg(""); try { await api(`/api/admin/crm/contacts/${id}`, { method: "PATCH", body: b }); setNote(""); await reload(); } catch (e) { setMsg((e as Error).message); } };
  return (
    <div className="adm-card">
      <Err m={err || msg} />
      {c && <>
        <h2>{c.name || c.email} <button className="adm-btn" style={{ float: "right" }} onClick={onClose}>Chiudi</button></h2>
        <dl><dt>E-mail</dt><dd>{c.email}</dd><dt>Clinica</dt><dd>{c.organization ?? "—"}</dd><dt>Telefono</dt><dd>{c.phone ?? "—"}</dd><dt>Luogo</dt><dd>{[c.city, c.country].filter(Boolean).join(", ") || "—"}</dd><dt>Etichette</dt><dd>{c.tags.join(", ") || "—"}</dd><dt>Origine</dt><dd>{c.source ?? "—"} · {day(c.created_at)}</dd>
          <dt>Account Televet</dt><dd>{data?.practice ? <a href={`/admin/practices/${data.practice.id}`}>{data.practice.name} (creato il {day(data.practice.created_at)})</a> : "Non ancora"}</dd>
          <dt>Stato</dt><dd><select value={c.status} onChange={(e) => patch({ status: e.target.value })} aria-label="Stato del contatto">{Object.entries(ST).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></dd></dl>
        <div style={{ display: "flex", gap: 8, margin: "14px 0" }}><input style={{ flex: 1 }} placeholder="Aggiungi una nota (es. ha risposto, richiamare martedì)" value={note} onChange={(e) => setNote(e.target.value)} /><button className="adm-btn primary" disabled={!note.trim()} onClick={() => patch({ note })}>Salva nota</button></div>
        <h3 style={{ margin: "8px 0" }}>Storico</h3>
        <table className="adm-table nolink"><tbody>{(data?.events ?? []).map((e) => <tr key={e.id}><td style={{ whiteSpace: "nowrap" }}>{date(e.created_at)}</td><td><b>{EV[e.type] ?? e.type}</b></td><td>{e.detail}</td></tr>)}</tbody></table>
      </>}
    </div>
  );
}

function Import({ onDone }: { onDone: () => void }) {
  const { api } = useAdmin();
  const [text, setText] = useState(""), [country, setCountry] = useState("FR"), [tags, setTags] = useState(""), [source, setSource] = useState(""), [msg, setMsg] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function file(f?: File) { if (f) setText(await f.text()); }
  async function go() {
    setBusy(true); setErr(""); setMsg("");
    try { const r = await api<{ added: number; updated: number; known: number; invalid: number }>("/api/admin/crm/contacts", { method: "POST", body: { text, country, tags: tags.split(","), source } }); setMsg(`✓ ${r.added} nuovi contatti, ${r.known} già presenti (${r.updated} aggiornati), ${r.invalid} righe senza e-mail valida.`); setText(""); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="adm-card">
      <h2>Importa una lista</h2>
      <p className="adm-hint">Incolla le e-mail (una per riga) oppure un file CSV con intestazioni: <b>email, nome, clinica, telefono, città, paese, tags</b>. Chi è già in elenco non viene duplicato e mantiene la sua storia.</p>
      <Err m={err} />{msg && <p className="adm-ok">{msg} <button className="adm-btn" onClick={onDone}>Vedi i contatti</button></p>}
      <p><input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => file(e.target.files?.[0])} aria-label="File CSV" /></p>
      <textarea style={area} value={text} onChange={(e) => setText(e.target.value)} placeholder={"email;nome;clinica;città\ndr.martin@exemple.fr;Dr Martin;Clinique du Parc;Lyon"} aria-label="Lista da importare" />
      <div className="adm-filters" style={{ marginTop: 12 }}>
        <label>Paese <input style={{ width: 70 }} value={country} maxLength={2} onChange={(e) => setCountry(e.target.value.toUpperCase())} /></label>
        <label>Etichette <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="domicilio, clinica" /></label>
        <label>Origine <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="es. Ordine veterinari 2026" /></label>
      </div>
      <button className="adm-btn primary" disabled={busy || !text.trim()} onClick={go}>{busy ? "Importazione…" : "Importa"}</button>
      <p className="adm-hint" style={{ marginTop: 12 }}>Usa solo indirizzi professionali di veterinari e cliniche. Ogni e-mail inviata contiene il link per disiscriversi.</p>
    </div>
  );
}

const EMPTY = { name: "", country: "FR", tag: "", subject: "", body: "", followup_days: "", followup_subject: "", followup_body: "" };
function Campaigns() {
  const { api } = useAdmin();
  const { data, err, reload } = useLoad<{ items: Campaign[]; sentToday: number; dailyCap: number; provider: boolean }>("/api/admin/crm/campaigns");
  const [f, setF] = useState(EMPTY), [edit, setEdit] = useState<string | null>(null), [show, setShow] = useState(false), [msg, setMsg] = useState(""), [e2, setE2] = useState(""), [busy, setBusy] = useState("");
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setE2(""); setMsg("");
    try { await api(edit ? `/api/admin/crm/campaigns/${edit}` : "/api/admin/crm/campaigns", { method: edit ? "PATCH" : "POST", body: f }); setF(EMPTY); setEdit(null); setShow(false); setMsg("✓ Campagna salvata come bozza. Niente parte finché non clicchi «Avvia»."); await reload(); } catch (e) { setE2((e as Error).message); }
  }
  async function act(k: Campaign, action: string) {
    if (action === "start" && !window.confirm(`Avviare «${k.name}»? Verrà inviata a ${k.stats.toSend} contatti, pochi alla volta (massimo ${data?.dailyCap} al giorno).`)) return;
    if (action === "delete" && !window.confirm(`Eliminare «${k.name}»? Lo storico dei contatti resta.`)) return;
    setBusy(k.id + action); setE2(""); setMsg("");
    try {
      if (action === "delete") await api(`/api/admin/crm/campaigns/${k.id}`, { method: "DELETE" });
      else { const r = await api<{ to?: string; sent?: number; followups?: number; stopped?: string }>(`/api/admin/crm/campaigns/${k.id}`, { method: "POST", body: { action } }); setMsg(action === "test" ? `✓ Prova inviata a ${r.to}` : action === "run" ? `✓ Inviate ${r.sent} e-mail e ${r.followups} rilanci${r.stopped === "daily_cap" ? " — raggiunto il massimo di oggi" : r.stopped === "provider" ? " — il servizio e-mail ha rifiutato: riprova più tardi" : ""}` : "✓ Fatto"); }
      await reload();
    } catch (e) { setE2((e as Error).message); }
    setBusy("");
  }
  return (
    <>
      <Err m={err || e2} />{msg && <p className="adm-ok">{msg}</p>}
      {data && !data.provider && <p className="adm-err">Nessun servizio e-mail configurato (manca BREVO_API_KEY o RESEND_API_KEY su Netlify): le campagne non possono partire.</p>}
      <p className="adm-hint">Oggi: {data?.sentToday ?? 0} e-mail di campagna inviate su un massimo di {data?.dailyCap ?? "…"} al giorno. Gli invii partono da soli nei giorni feriali, 8–18 (ora di Parigi), pochi ogni 15 minuti.</p>
      <p><button className="adm-btn primary" onClick={() => { setF(EMPTY); setEdit(null); setShow(!show); }}>{show ? "Chiudi" : "Nuova campagna"}</button></p>
      {show && <div className="adm-card">
        <h2>{edit ? "Modifica campagna" : "Nuova campagna"}</h2>
        <div className="adm-filters"><label>Nome interno <input value={f.name} onChange={set("name")} placeholder="Vet a domicilio Francia – dicembre" /></label><label>Paese <input style={{ width: 70 }} maxLength={2} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value.toUpperCase() })} /></label><label>Etichetta <input value={f.tag} onChange={set("tag")} placeholder="vuoto = tutti" /></label></div>
        <p><label>Oggetto<br /><input style={{ width: "100%" }} value={f.subject} onChange={set("subject")} /></label></p>
        <p><label>Testo (puoi usare {"{{nome}}"} e {"{{clinica}}"})<br /><textarea style={area} value={f.body} onChange={set("body")} /></label></p>
        <div className="adm-filters"><label>Rilancio dopo <input style={{ width: 70 }} type="number" min={1} max={90} value={f.followup_days} onChange={set("followup_days")} /> giorni (vuoto = nessun rilancio)</label></div>
        {f.followup_days && <><p><label>Oggetto del rilancio (vuoto = «Re: oggetto»)<br /><input style={{ width: "100%" }} value={f.followup_subject} onChange={set("followup_subject")} /></label></p>
          <p><label>Testo del rilancio<br /><textarea style={area} value={f.followup_body} onChange={set("followup_body")} /></label></p></>}
        <p className="adm-hint">Il rilancio va solo a chi è ancora «Contattato»: chi si è disiscritto, ha creato l&apos;account o è stato segnato come interessato non lo riceve.</p>
        <button className="adm-btn primary" onClick={save}>Salva bozza</button>
      </div>}
      {(data?.items ?? []).map((k) => <div className="adm-card" key={k.id}>
        <h2>{k.name} <Badge s={k.status} label={KS[k.status]} /></h2>
        <p className="adm-hint">Destinatari: {k.country ?? "tutti i paesi"}{k.tag ? `, etichetta «${k.tag}»` : ""} · Oggetto: «{k.subject}» · {k.followup_days ? `rilancio dopo ${k.followup_days} giorni` : "senza rilancio"}</p>
        <div className="adm-tiles">
          <div className="adm-tile"><b>{k.stats.sent}</b><span>Inviate</span><small>{k.stats.toSend} ancora da inviare</small></div>
          <div className="adm-tile"><b>{k.stats.followups}</b><span>Rilanci</span><small>{k.stats.followNow} pronti, {k.stats.followLater} in attesa</small></div>
          <div className="adm-tile"><b>{k.stats.interested}</b><span>Interessati</span><small>{k.stats.unsubscribed} disiscritti</small></div>
          <div className="adm-tile"><b>{k.stats.signedUp}</b><span>Account creati</span></div>
        </div>
        <div className="adm-filters">
          <button className="adm-btn" disabled={!!busy} onClick={() => act(k, "test")}>Invia prova a me</button>
          {k.status !== "active" && k.status !== "done" && <button className="adm-btn ok" disabled={!!busy} onClick={() => act(k, "start")}>Avvia</button>}
          {k.status === "active" && <><button className="adm-btn" disabled={!!busy} onClick={() => act(k, "pause")}>Pausa</button><button className="adm-btn" disabled={!!busy} onClick={() => act(k, "run")}>Invia ora il prossimo gruppo (20)</button></>}
          {k.status !== "active" && <><button className="adm-btn" onClick={() => { setEdit(k.id); setShow(true); setF({ name: k.name, country: k.country ?? "", tag: k.tag ?? "", subject: k.subject, body: k.body, followup_days: k.followup_days ? String(k.followup_days) : "", followup_subject: k.followup_subject ?? "", followup_body: k.followup_body ?? "" }); window.scrollTo(0, 0); }}>Modifica</button><button className="adm-btn danger" disabled={!!busy} onClick={() => act(k, "delete")}>Elimina</button></>}
        </div>
      </div>)}
      {data && !data.items.length && <p className="adm-empty">Ancora nessuna campagna.</p>}
    </>
  );
}
