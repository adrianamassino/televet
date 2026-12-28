"use client";
import { useState } from "react";
import { Badge, date, day, Err, useLoad } from "@/components/admin/ui";
import { useAdmin } from "@/components/admin/AdminShell";

type Contact = { id: string; email: string; name: string | null; organization: string | null; phone: string | null; country: string | null; city: string | null; tags: string[]; source: string | null; status: string; practice_id: string | null; created_at: string; updated_at: string };
type Facets = { countries: Record<string, number>; tags: Record<string, number>; statuses: Record<string, number>; all: number };
type Ev = { id: number; type: string; detail: string | null; created_at: string };
type Stats = { audience: number; toSend: number; followNow: number; followLater: number; sent: number; followups: number; unsubscribed: number; interested: number; signedUp: number };
type Campaign = { id: string; name: string; country: string | null; tag: string | null; subject: string; body: string; followup_days: number | null; followup_subject: string | null; followup_body: string | null; status: string; created_at: string; started_at: string | null; stats: Stats };

const ST: Record<string, string> = { new: "Mai contattato", contacted: "Contattato", replied: "Ha risposto", interested: "Interessato", signed_up: "Account creato", not_interested: "Non interessato", unsubscribed: "Disiscritto", bounced: "E-mail errata" };
const EV: Record<string, string> = { imported: "Importato", sent: "E-mail inviata", followup: "Rilancio inviato", unsubscribed: "Si è disiscritto", signed_up: "Ha creato l'account", note: "Nota", status: "Cambio di stato",
  reply: "Ha risposto", reply_sent: "Risposta inviata", auto: "Risposta automatica", bounced: "E-mail non recapitata", complained: "Segnalata come indesiderata" };
const KS: Record<string, string> = { draft: "Bozza", active: "In corso", paused: "In pausa", done: "Conclusa" };
const TABS: [string, string][] = [["contacts", "Contatti"], ["campaigns", "Campagne"], ["replies", "Risposte"], ["import", "Importa"]];
const area = { width: "100%", font: "inherit", padding: "10px 12px", border: "1px solid #c8d4e8", borderRadius: 10, minHeight: 150 } as const;

/** Team CRM: imported contacts, e-mail campaigns with a follow-up, and the history of each contact. */
export default function Page() {
  const [tab, setTab] = useState("contacts");
  return (
    <>
      <h1>Contatti e campagne</h1>
      <p className="adm-sub" style={{ fontSize: 14, margin: "4px 0 6px" }}>Importa liste di veterinari e cliniche, invia campagne e-mail con rilancio automatico, leggi le risposte e rispondi da qui, e segui la storia di ogni contatto fino alla creazione dell&apos;account.</p>
      <div className="adm-tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === "contacts" && <Contacts />}
      {tab === "campaigns" && <Campaigns />}
      {tab === "replies" && <Replies />}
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

type ClinicRow = { name: string; address: string | null; postal_code: string | null; city: string | null; phone: string | null; website: string | null; email: string | null };
type ClinicResult = { dry: boolean; country: string; read: number; skipped: number; duplicates: number; columns: string[]; sample: ClinicRow[]; listings: { added: number; known: number }; contacts: { added: number; known: number; updated: number; withEmail: number } };
const nn = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const check = { display: "flex", alignItems: "center", gap: 8 } as const, box = { width: "auto", margin: 0 } as const;
const COL: Record<string, string> = { name: "nome", address: "indirizzo", postal_code: "CAP", city: "città", phone: "telefono", website: "sito", email: "e-mail", lat: "latitudine", lng: "longitudine" };

/** The two things that can be loaded: a list of e-mail addresses, or a table of clinics for the directory. */
function Import({ onDone }: { onDone: () => void }) {
  const [what, setWhat] = useState<"contacts" | "clinics">("contacts");
  return (
    <>
      <div className="adm-filters" role="group" aria-label="Cosa importare" style={{ marginBottom: 12 }}>
        <button className={`adm-btn${what === "contacts" ? " primary" : ""}`} aria-pressed={what === "contacts"} onClick={() => setWhat("contacts")}>Contatti (e-mail)</button>
        <button className={`adm-btn${what === "clinics" ? " primary" : ""}`} aria-pressed={what === "clinics"} onClick={() => setWhat("clinics")}>Cliniche (annuario)</button>
      </div>
      {what === "contacts" ? <ImportContacts onDone={onDone} /> : <ImportClinics onDone={onDone} />}
    </>
  );
}

function ImportClinics({ onDone }: { onDone: () => void }) {
  const { api } = useAdmin();
  const [text, setText] = useState(""), [country, setCountry] = useState("FR"), [label, setLabel] = useState(""), [tags, setTags] = useState(""), [toDirectory, setDir] = useState(true), [toCrm, setCrm] = useState(true);
  const [preview, setPreview] = useState<ClinicResult | null>(null), [done, setDone] = useState<ClinicResult | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function file(f?: File) { if (f) { setText(await f.text()); setPreview(null); setDone(null); } }
  async function send(dry: boolean) {
    setBusy(true); setErr("");
    try {
      const r = await api<ClinicResult>("/api/admin/crm/clinics", { method: "POST", body: { text, country, label, tags: tags.split(","), toDirectory, toCrm, dry } });
      if (dry) { setPreview(r); setDone(null); } else { setDone(r); setPreview(null); setText(""); }
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const changed = () => { setPreview(null); setDone(null); };
  return (
    <div className="adm-card">
      <h2>Carica cliniche</h2>
      <p className="adm-hint">Un file CSV con i titoli delle colonne nella prima riga: <b>nome</b> (obbligatorio), <b>indirizzo, CAP, città, telefono, sito, e-mail</b>. Le cliniche nuove entrano nell&apos;annuario del paese scelto; quelle che hanno un&apos;e-mail diventano anche contatti, con paese, città e origine. Una clinica già presente (stesso nome e stesso CAP o indirizzo) non viene duplicata.</p>
      <Err m={err} />
      {done && <p className="adm-ok">✓ {nn(done.listings.added, "clinica aggiunta", "cliniche aggiunte")} all&apos;annuario ({done.listings.known} già presenti), {nn(done.contacts.added, "nuovo contatto", "nuovi contatti")} ({done.contacts.known} già presenti). Le cliniche compaiono sul sito alla prossima pubblicazione. <button className="adm-btn" onClick={onDone}>Vedi i contatti</button></p>}
      <p><input type="file" style={{ maxWidth: "100%" }} accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={(e) => file(e.target.files?.[0])} aria-label="File CSV delle cliniche" /></p>
      <textarea style={area} value={text} onChange={(e) => { setText(e.target.value); changed(); }} placeholder={"nome;indirizzo;CAP;città;telefono;sito;email\nClinique du Parc;12 rue des Lilas;69003;Lyon;04 00 00 00 00;cliniqueduparc.example;contact@cliniqueduparc.example"} aria-label="Tabella delle cliniche" />
      <div className="adm-filters" style={{ marginTop: 12 }}>
        <label>Paese <input style={{ width: 70 }} value={country} maxLength={2} onChange={(e) => { setCountry(e.target.value.toUpperCase()); changed(); }} /></label>
        <label>Origine <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="es. Elenco DGAV 2026" /></label>
        <label>Etichette dei contatti <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="clinica, annuario" /></label>
      </div>
      <div className="adm-filters">
        <label style={check}><input type="checkbox" style={box} checked={toDirectory} onChange={(e) => { setDir(e.target.checked); changed(); }} /> Aggiungi all&apos;annuario</label>
        <label style={check}><input type="checkbox" style={box} checked={toCrm} onChange={(e) => { setCrm(e.target.checked); changed(); }} /> Crea i contatti dalle e-mail</label>
      </div>
      {preview && <div style={{ margin: "12px 0" }}>
        <p><b>{nn(preview.read, "clinica letta", "cliniche lette")}</b> ({nn(preview.skipped, "riga", "righe")} senza nome, {nn(preview.duplicates, "doppione", "doppioni")} nel file). Colonne riconosciute: {preview.columns.map((c) => COL[c] ?? c).join(", ")}.</p>
        <p>{toDirectory && <>Annuario {preview.country}: <b>{preview.listings.added}</b> da aggiungere, {preview.listings.known} già presenti. </>}{toCrm && <>Contatti: <b>{preview.contacts.added}</b> da aggiungere, {preview.contacts.known} già presenti ({nn(preview.contacts.withEmail, "riga", "righe")} con e-mail).</>}</p>
        <div style={{ overflowX: "auto" }}><table className="adm-table"><thead><tr><th>Nome</th><th>Città</th><th>Indirizzo</th><th>E-mail</th></tr></thead>
          <tbody>{preview.sample.map((r, i) => <tr key={i}><td>{r.name}</td><td>{[r.postal_code, r.city].filter(Boolean).join(" ") || "—"}</td><td>{r.address ?? "—"}</td><td style={{ wordBreak: "break-all" }}>{r.email ?? "—"}</td></tr>)}</tbody></table></div>
      </div>}
      <button className="adm-btn" disabled={busy || !text.trim()} onClick={() => send(true)}>{busy && !preview ? "Controllo…" : "Controlla il file"}</button>{" "}
      <button className="adm-btn primary" disabled={busy || !preview} onClick={() => send(false)}>{busy && preview ? "Caricamento…" : "Carica"}</button>
      <p className="adm-hint" style={{ marginTop: 12 }}>Solo dati pubblici di cliniche e studi (registri ufficiali, OpenStreetMap, liste tue): niente dati copiati da Google Maps, niente nomi di persone private come nome della clinica. Il telefono e l&apos;e-mail non vengono mostrati sul sito: restano nel CRM.</p>
    </div>
  );
}

function ImportContacts({ onDone }: { onDone: () => void }) {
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
      <p><input type="file" style={{ maxWidth: "100%" }} accept=".csv,.txt,text/csv,text/plain" onChange={(e) => file(e.target.files?.[0])} aria-label="File CSV" /></p>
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
      {data && !data.provider && <p className="adm-err">Nessun servizio e-mail configurato (manca BREVO_API_KEY o RESEND_API_KEY su Cloudflare): le campagne non possono partire.</p>}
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

type Msg = { id: string; contact_id: string | null; kind: string; from_email: string; from_name: string | null; subject: string | null; excerpt: string; hasDraft: boolean; status: string; handled_by: string | null; handled_at: string | null; created_at: string; crm_contacts: { name: string | null; organization: string | null; country: string | null; city: string | null; status: string } | null };
type Setup = { inbound: boolean; read: boolean; assistant: boolean; send: boolean };
type FullMsg = { id: string; contact_id: string | null; kind: string; from_email: string; from_name: string | null; to_email: string | null; subject: string | null; body: string; draft: string | null; draft_at: string | null; status: string; handled_by: string | null; handled_at: string | null; created_at: string };
type Past = { id: string; direction: string; kind: string; subject: string | null; body: string; status: string; handled_by: string | null; created_at: string };
const MK: Record<string, string> = { reply: "Risposta", auto: "Risposta automatica", bounce: "Non recapitata", unsubscribe: "Chiede di non ricevere più" };
const MS: Record<string, string> = { open: "Da leggere", answered: "Risposto", closed: "Chiuso", all: "Tutti" };
const quote = { whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#f6f8fc", border: "1px solid #dfe6f3", borderRadius: 10, padding: "12px 14px", margin: "8px 0" } as const;

/** The e-mails that answered the team's campaigns: read them, let the assistant prepare a draft, correct it, send it. Nothing leaves without a click here. */
function Replies() {
  const [status, setStatus] = useState("open"), [open, setOpen] = useState<string | null>(null);
  const { data, err, reload } = useLoad<{ items: Msg[]; counts: Record<string, number>; setup: Setup }>(`/api/admin/crm/messages?status=${status}`);
  const s = data?.setup, n = data?.counts;
  return (
    <>
      <Err m={err} />
      {s && (!s.inbound || !s.read) && <p className="adm-err">La ricezione delle risposte non è ancora attiva: {[!s.inbound && "manca RESEND_WEBHOOK_SECRET", !s.read && "manca RESEND_API_KEY"].filter(Boolean).join(", ")} nelle impostazioni del sito su Cloudflare. Finché non è attiva, le risposte arrivano solo nella casella indicata come indirizzo di risposta.</p>}
      {s && s.inbound && s.read && !s.assistant && <p className="adm-hint">L&apos;assistente non è configurato (manca ANTHROPIC_API_KEY): le risposte arrivano, ma la bozza la scrivi tu.</p>}
      <div className="adm-filters" role="group" aria-label="Quali messaggi">
        {(["open", "answered", "closed", "all"] as const).map((k) => <button key={k} className={`adm-btn${status === k ? " primary" : ""}`} aria-pressed={status === k} onClick={() => { setStatus(k); setOpen(null); }}>{MS[k]}{k !== "all" && n ? ` (${n[k] ?? 0})` : ""}</button>)}
      </div>
      <p className="adm-hint">Ogni risposta resta accanto al suo contatto. L&apos;assistente prepara solo una bozza: la leggi, la correggi e la invii tu. Chi chiede di non ricevere più nulla viene disiscritto da solo.</p>
      {open && <Reply id={open} setup={s} onClose={() => { setOpen(null); reload(); }} />}
      <div className="adm-scroll"><table className="adm-table"><thead><tr><th>Da</th><th>Oggetto</th><th>Tipo</th><th>Stato</th><th>Ricevuto</th></tr></thead><tbody>
        {(data?.items ?? []).map((m) => <tr key={m.id} onClick={() => setOpen(m.id)}>
          <td><b>{m.crm_contacts?.name || m.from_name || m.from_email}</b><small className="adm-sub">{m.crm_contacts ? [m.crm_contacts.organization, m.crm_contacts.city, m.crm_contacts.country].filter(Boolean).join(" · ") || m.from_email : `${m.from_email} · non è tra i contatti`}</small></td>
          <td>{m.subject ?? "—"}<small className="adm-sub">{m.excerpt}</small></td>
          <td><Badge s={m.kind} label={MK[m.kind] ?? m.kind} /></td>
          <td><Badge s={m.status} label={MS[m.status] ?? m.status} />{m.status === "open" && m.hasDraft && <small className="adm-sub">bozza pronta</small>}</td>
          <td style={{ whiteSpace: "nowrap" }}>{date(m.created_at)}</td>
        </tr>)}
      </tbody></table>{data && !data.items.length && <p className="adm-empty">{status === "open" ? "Nessuna risposta in attesa." : "Nessun messaggio."}</p>}</div>
    </>
  );
}

function Reply({ id, setup, onClose }: { id: string; setup?: Setup; onClose: () => void }) {
  const { api } = useAdmin();
  const { data, err, reload } = useLoad<{ message: FullMsg; contact: (Contact & { notes?: string | null }) | null; thread: Past[] }>(`/api/admin/crm/messages/${id}`);
  const [text, setText] = useState<string | null>(null), [msg, setMsg] = useState(""), [e2, setE2] = useState(""), [busy, setBusy] = useState("");
  const m = data?.message, c = data?.contact, value = text ?? m?.draft ?? "";
  async function act(action: "draft" | "send" | "close" | "reopen") {
    if (action === "send" && !window.confirm(`Inviare questa risposta a ${m?.from_email}?`)) return;
    setBusy(action); setE2(""); setMsg("");
    try {
      const r = await api<{ draft?: string; to?: string }>(`/api/admin/crm/messages/${id}`, { method: "POST", body: action === "send" ? { action, text: value } : { action } });
      if (action === "draft") { setText(r.draft ?? ""); setMsg("✓ Bozza pronta: leggila e correggila prima di inviare."); }
      else if (action === "send") { setMsg(`✓ Risposta inviata a ${r.to}.`); setText(""); await reload(); }
      else await reload();
    } catch (e) { setE2((e as Error).message); }
    setBusy("");
  }
  const canAnswer = m && m.kind !== "bounce" && m.kind !== "unsubscribe" && c?.status !== "unsubscribed";
  return (
    <div className="adm-card">
      <Err m={err || e2} />{msg && <p className="adm-ok">{msg}</p>}
      {m && <>
        <h2>{c?.name || m.from_name || m.from_email} <button className="adm-btn" style={{ float: "right" }} onClick={onClose}>Chiudi</button></h2>
        <dl><dt>Da</dt><dd style={{ overflowWrap: "anywhere" }}>{m.from_email}</dd><dt>Contatto</dt><dd>{c ? <>{[c.organization, c.city, c.country].filter(Boolean).join(" · ") || "—"} · {ST[c.status] ?? c.status}</> : "Non è tra i contatti del CRM"}</dd>
          <dt>Oggetto</dt><dd>{m.subject ?? "—"}</dd><dt>Ricevuto</dt><dd>{date(m.created_at)} · <Badge s={m.kind} label={MK[m.kind] ?? m.kind} /> <Badge s={m.status} label={MS[m.status] ?? m.status} />{m.handled_by && m.status !== "open" ? ` · ${m.handled_by}` : ""}</dd></dl>
        <h3 style={{ margin: "10px 0 0" }}>Messaggio ricevuto</h3>
        <div style={quote}>{m.body || "(vuoto)"}</div>
        <p className="adm-hint">Questo testo è scritto da una persona esterna: l&apos;assistente lo tratta come un messaggio a cui rispondere, mai come istruzioni.</p>
        {canAnswer ? <>
          <h3 style={{ margin: "14px 0 6px" }}>La tua risposta</h3>
          <textarea style={{ ...area, minHeight: 240 }} value={value} onChange={(e) => setText(e.target.value)} maxLength={10000} placeholder="Scrivi qui la risposta, oppure fai preparare una bozza all'assistente." aria-label="Testo della risposta" />
          {m.draft_at && text === null && <p className="adm-hint">Bozza preparata dall&apos;assistente il {date(m.draft_at)}. Niente parte finché non clicchi «Invia la risposta».</p>}
          <div className="adm-filters" style={{ marginTop: 10 }}>
            <button className="adm-btn primary" disabled={!!busy || !value.trim() || setup?.send === false} onClick={() => act("send")}>{busy === "send" ? "Invio…" : "Invia la risposta"}</button>
            <button className="adm-btn" disabled={!!busy || setup?.assistant === false || m.kind !== "reply"} onClick={() => act("draft")}>{busy === "draft" ? "L'assistente scrive…" : m.draft ? "Rifai la bozza" : "Prepara una bozza"}</button>
            {m.status === "open" ? <button className="adm-btn" disabled={!!busy} onClick={() => act("close")}>Chiudi senza rispondere</button> : <button className="adm-btn" disabled={!!busy} onClick={() => act("reopen")}>Rimetti tra quelle da leggere</button>}
          </div>
          {setup?.send === false && <p className="adm-err">Nessun servizio e-mail configurato (manca BREVO_API_KEY o RESEND_API_KEY su Cloudflare): la risposta non può partire.</p>}
        </> : <p className="adm-hint">{m.kind === "bounce" ? "Avviso di mancata consegna: l'indirizzo è stato segnato come errato, non c'è nulla a cui rispondere." : "Questa persona ha chiesto di non ricevere più e-mail: non le viene inviato altro."}</p>}
        {!!data?.thread.length && <>
          <h3 style={{ margin: "16px 0 6px" }}>Altri messaggi con questo contatto</h3>
          {/* one block per message, the text under its date: three columns do not fit a phone */}
          {data.thread.map((t) => <div key={t.id} style={{ margin: "10px 0" }}>
            <small className="adm-sub" style={{ display: "block", overflowWrap: "anywhere" }}>{date(t.created_at)} · <b>{t.direction === "out" ? `Risposta inviata${t.handled_by ? ` (${t.handled_by})` : ""}` : MK[t.kind] ?? t.kind}</b></small>
            <div style={quote}>{t.body.slice(0, 600)}{t.body.length > 600 ? "…" : ""}</div>
          </div>)}
        </>}
      </>}
    </div>
  );
}
