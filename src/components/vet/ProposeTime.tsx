"use client";
import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/auth-client";

/**
 * "Propose another time" under an appointment of the vet's diary (Adriana, 29/12/2026): the vet picks one of their own
 * free times, may add a word, and the client receives the proposal by e-mail and answers in their account.
 */
type Slot = { start: string; day: string };
type Txt = { open: string; title: string; day: string; none: string; note: string; send: string; sending: string; cancel: string; sent: string; waiting: string; withdraw: string; fail: string; taken: string; more: string };
const T: Record<string, Txt> = {
  fr: { open: "Proposer un autre horaire", title: "Quel horaire proposez-vous au client ?", day: "Jour", none: "Aucun créneau libre sur cette période.", note: "Un mot pour le client (facultatif)", send: "Envoyer la proposition", sending: "Un instant…", cancel: "Annuler", sent: "Proposition envoyée au client.", waiting: "Horaire proposé au client, en attente de sa réponse :", withdraw: "Retirer la proposition", fail: "La proposition n'a pas pu être envoyée.", taken: "Cet horaire n'est plus libre, choisissez-en un autre.", more: "Jours suivants" },
  it: { open: "Proponi un altro orario", title: "Quale orario proponi al cliente?", day: "Giorno", none: "Nessun orario libero in questo periodo.", note: "Due parole per il cliente (facoltativo)", send: "Invia la proposta", sending: "Un momento…", cancel: "Annulla", sent: "Proposta inviata al cliente.", waiting: "Orario proposto al cliente, in attesa della sua risposta:", withdraw: "Ritira la proposta", fail: "Non è stato possibile inviare la proposta.", taken: "Questo orario non è più libero, scegline un altro.", more: "Giorni successivi" },
  en: { open: "Propose another time", title: "Which time do you propose to the client?", day: "Day", none: "No free time in this period.", note: "A word for the client (optional)", send: "Send the proposal", sending: "One moment…", cancel: "Cancel", sent: "Proposal sent to the client.", waiting: "Time proposed to the client, waiting for their answer:", withdraw: "Withdraw the proposal", fail: "The proposal could not be sent.", taken: "This time is no longer free, choose another one.", more: "Following days" },
  es: { open: "Proponer otro horario", title: "¿Qué horario propones al cliente?", day: "Día", none: "No hay horarios libres en este periodo.", note: "Unas palabras para el cliente (opcional)", send: "Enviar la propuesta", sending: "Un momento…", cancel: "Cancelar", sent: "Propuesta enviada al cliente.", waiting: "Horario propuesto al cliente, a la espera de su respuesta:", withdraw: "Retirar la propuesta", fail: "No se pudo enviar la propuesta.", taken: "Este horario ya no está libre, elige otro.", more: "Días siguientes" },
  pl: { open: "Zaproponuj inny termin", title: "Jaki termin proponujesz klientowi?", day: "Dzień", none: "Brak wolnych terminów w tym okresie.", note: "Kilka słów dla klienta (opcjonalnie)", send: "Wyślij propozycję", sending: "Chwileczkę…", cancel: "Anuluj", sent: "Propozycja wysłana do klienta.", waiting: "Termin zaproponowany klientowi, czekamy na odpowiedź:", withdraw: "Wycofaj propozycję", fail: "Nie udało się wysłać propozycji.", taken: "Ten termin nie jest już wolny, wybierz inny.", more: "Kolejne dni" },
  pt: { open: "Propor outro horário", title: "Que horário propõe ao cliente?", day: "Dia", none: "Não há horários livres neste período.", note: "Uma palavra para o cliente (opcional)", send: "Enviar a proposta", sending: "Um momento…", cancel: "Cancelar", sent: "Proposta enviada ao cliente.", waiting: "Horário proposto ao cliente, a aguardar resposta:", withdraw: "Retirar a proposta", fail: "Não foi possível enviar a proposta.", taken: "Este horário já não está livre, escolha outro.", more: "Dias seguintes" },
  de: { open: "Andere Uhrzeit vorschlagen", title: "Welche Uhrzeit schlagen Sie dem Kunden vor?", day: "Tag", none: "In diesem Zeitraum ist kein Termin frei.", note: "Ein Wort an den Kunden (optional)", send: "Vorschlag senden", sending: "Einen Moment…", cancel: "Abbrechen", sent: "Vorschlag an den Kunden gesendet.", waiting: "Dem Kunden vorgeschlagene Zeit, Antwort steht aus:", withdraw: "Vorschlag zurückziehen", fail: "Der Vorschlag konnte nicht gesendet werden.", taken: "Diese Zeit ist nicht mehr frei, bitte wählen Sie eine andere.", more: "Folgende Tage" },
  nl: { open: "Ander tijdstip voorstellen", title: "Welk tijdstip stelt u de klant voor?", day: "Dag", none: "Geen vrij tijdstip in deze periode.", note: "Een woord voor de klant (optioneel)", send: "Voorstel versturen", sending: "Een ogenblik…", cancel: "Annuleren", sent: "Voorstel naar de klant gestuurd.", waiting: "Aan de klant voorgesteld tijdstip, in afwachting van antwoord:", withdraw: "Voorstel intrekken", fail: "Het voorstel kon niet worden verstuurd.", taken: "Dit tijdstip is niet meer vrij, kies een ander.", more: "Volgende dagen" },
};

export default function ProposeTime({ booking, lang, timezone, onChange }: { booking: { id: string; service_id?: string | null; practitioner_id?: string | null; proposed_start?: string | null; starts_at: string }; lang: string; timezone: string; onChange: (proposed: string | null) => void }) {
  const t = T[lang] ?? T.en;
  const [open, setOpen] = useState(false), [slots, setSlots] = useState<Slot[] | null>(null), [offset, setOffset] = useState(0), [day, setDay] = useState(""), [pick, setPick] = useState("");
  const [note, setNote] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const when = (iso: string) => new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(iso));
  const dayName = (iso: string) => new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", timeZone: timezone }).format(new Date(iso));
  const hour = (iso: string) => new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(iso));
  useEffect(() => {
    if (!open || !booking.service_id || !booking.practitioner_id) return;
    setSlots(null); setPick("");
    const from = new Date(Date.now() + offset * 14 * 86400000).toISOString().slice(0, 10);
    fetch(`/api/availability?service=${booking.service_id}&practitioner=${booking.practitioner_id}&from=${from}&days=14`).then((r) => r.json())
      .then((j: { slots?: Slot[] }) => { const list = (j.slots ?? []).filter((s) => s.start !== new Date(booking.starts_at).toISOString()); setSlots(list); setDay(list[0]?.day ?? ""); })
      .catch(() => setSlots([]));
  }, [open, offset, booking.service_id, booking.practitioner_id, booking.starts_at]);
  const days = useMemo(() => [...new Set((slots ?? []).map((s) => s.day))], [slots]);
  const auth = async () => `Bearer ${(await supabaseBrowser().auth.getSession()).data.session?.access_token ?? ""}`;
  async function send() {
    if (!pick) return;
    setBusy(true); setMsg("");
    try {
      const r = await fetch(`/api/bookings/${booking.id}/propose`, { method: "POST", headers: { "content-type": "application/json", authorization: await auth() }, body: JSON.stringify({ start: pick, note: note.trim() || undefined }) });
      const j = await r.json();
      if (!r.ok) setMsg(j.error === "slot_unavailable" ? t.taken : t.fail);
      else { onChange(pick); setOpen(false); setMsg(t.sent); }
    } catch { setMsg(t.fail); }
    setBusy(false);
  }
  async function withdraw() {
    setBusy(true);
    try { const r = await fetch(`/api/bookings/${booking.id}/propose`, { method: "DELETE", headers: { authorization: await auth() } }); if (r.ok) { onChange(null); setMsg(""); } } catch { /* stays as it is */ }
    setBusy(false);
  }
  if (!booking.service_id || !booking.practitioner_id) return null;   // list read before the database knew this feature
  return (
    <div className="propose">
      {booking.proposed_start && <p className="propose-wait">{t.waiting} <b>{when(booking.proposed_start)}</b> <button className="btn btn-quiet" disabled={busy} onClick={withdraw}>{t.withdraw}</button></p>}
      {!open && <button className="btn btn-ghost" onClick={() => { setOpen(true); setMsg(""); }}>{t.open}</button>}
      {open && <div className="propose-box">
        <p><b>{t.title}</b></p>
        {slots === null ? <p aria-busy="true">{t.sending}</p> : slots.length === 0 ? <p>{t.none}</p> : <>
          <label className="label">{t.day}</label>
          <select className="field" value={day} onChange={(e) => { setDay(e.target.value); setPick(""); }}>{days.map((d) => <option key={d} value={d}>{dayName(slots.find((s) => s.day === d)!.start)}</option>)}</select>
          <div className="propose-times">{slots.filter((s) => s.day === day).map((s) => <button key={s.start} type="button" className={`bk-t${pick === s.start ? " on" : ""}`} aria-pressed={pick === s.start} onClick={() => setPick(s.start)}>{hour(s.start)}</button>)}</div>
        </>}
        <p><button className="btn btn-quiet" onClick={() => setOffset(offset + 1)}>{t.more} →</button></p>
        <label className="label">{t.note}</label><input className="field" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        <p style={{ marginTop: 10 }}><button className="btn" disabled={busy || !pick} onClick={send}>{busy ? t.sending : t.send}</button> <button className="btn btn-ghost" onClick={() => setOpen(false)}>{t.cancel}</button></p>
      </div>}
      {msg && <p role="status" className="propose-msg">{msg}</p>}
    </div>
  );
}
