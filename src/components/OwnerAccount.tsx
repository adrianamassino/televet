"use client";
import { PetPortrait, portraitCode } from "./AnimalPortrait";
import { SpeciesSelect } from "@/components/SpeciesPicker";
import { categoryOf, speciesName } from "@/lib/species";
import JoinVideo from "@/components/JoinVideo";
import { brazilian } from "@/lib/brazilian";
import { voseo } from "@/lib/voseo";
import { useEffect, useState } from "react";
import { signInWithProvider, signOut, supabaseBrowser } from "@/lib/auth-client";
import { VI } from "@/components/VI";

const T = {
  fr: { title: "Mon compte", login: "Connectez-vous pour voir vos rendez-vous", google: "Continuer avec Google", apple: "Continuer avec Apple", bookings: "Mes rendez-vous", none: "Aucun rendez-vous pour le moment.", pets: "Mes animaux", noPets: "Aucun animal enregistré.", add: "Ajouter", name: "Nom", out: "Se déconnecter", st: { pending: "En attente", confirmed: "Confirmé", declined: "Refusé", cancelled: "Annulé" }, sp: { dog: "Chien", cat: "Chat", rabbit: "Lapin", ferret: "Furet", bird: "Oiseau", horse: "Cheval", other: "Autre" } },
  it: { title: "Il mio account", login: "Accedi per vedere i tuoi appuntamenti", google: "Continua con Google", apple: "Continua con Apple", bookings: "I miei appuntamenti", none: "Nessun appuntamento al momento.", pets: "I miei animali", noPets: "Nessun animale registrato.", add: "Aggiungi", name: "Nome", out: "Esci", st: { pending: "In attesa", confirmed: "Confermato", declined: "Rifiutato", cancelled: "Annullato" }, sp: { dog: "Cane", cat: "Gatto", rabbit: "Coniglio", ferret: "Furetto", bird: "Uccello", horse: "Cavallo", other: "Altro" } },
  en: { title: "My account", login: "Sign in to see your appointments", google: "Continue with Google", apple: "Continue with Apple", bookings: "My appointments", none: "No appointments yet.", pets: "My pets", noPets: "No pets saved.", add: "Add", name: "Name", out: "Sign out", st: { pending: "Pending", confirmed: "Confirmed", declined: "Declined", cancelled: "Cancelled" }, sp: { dog: "Dog", cat: "Cat", rabbit: "Rabbit", ferret: "Ferret", bird: "Bird", horse: "Horse", other: "Other" } },
  es: { title: "Mi cuenta", login: "Entra para ver tus citas", google: "Continuar con Google", apple: "Continuar con Apple", bookings: "Mis citas", none: "Aún no hay citas.", pets: "Mis mascotas", noPets: "No hay mascotas guardadas.", add: "Añadir", name: "Nombre", out: "Cerrar sesión", st: { pending: "Pendiente", confirmed: "Confirmada", declined: "Rechazada", cancelled: "Cancelada" }, sp: { dog: "Perro", cat: "Gato", rabbit: "Conejo", ferret: "Hurón", bird: "Ave", horse: "Caballo", other: "Otro" } },
  pl: { title: "Moje konto", login: "Zaloguj się, aby zobaczyć swoje wizyty", google: "Kontynuuj z Google", apple: "Kontynuuj z Apple", bookings: "Moje wizyty", none: "Nie masz jeszcze żadnych wizyt.", pets: "Moje zwierzęta", noPets: "Nie zapisano żadnych zwierząt.", add: "Dodaj", name: "Imię", out: "Wyloguj się", st: { pending: "Oczekuje", confirmed: "Potwierdzona", declined: "Odrzucona", cancelled: "Anulowana" }, sp: { dog: "Pies", cat: "Kot", rabbit: "Królik", ferret: "Fretka", bird: "Ptak", horse: "Koń", other: "Inne" } },
  pt: { title: "A minha conta", login: "Inicie sessão para ver as suas consultas", google: "Continuar com o Google", apple: "Continuar com a Apple", bookings: "As minhas consultas", none: "Ainda não tem consultas.", pets: "Os meus animais", noPets: "Ainda não tem animais guardados.", add: "Adicionar", name: "Nome", out: "Terminar sessão", st: { pending: "Pendente", confirmed: "Confirmada", declined: "Recusada", cancelled: "Cancelada" }, sp: { dog: "Cão", cat: "Gato", rabbit: "Coelho", ferret: "Furão", bird: "Ave", horse: "Cavalo", other: "Outro" } },
  de: { title: "Mein Konto", login: "Melden Sie sich an, um Ihre Termine zu sehen", google: "Weiter mit Google", apple: "Weiter mit Apple", bookings: "Meine Termine", none: "Noch keine Termine.", pets: "Meine Tiere", noPets: "Noch kein Tier gespeichert.", add: "Hinzufügen", name: "Name", out: "Abmelden", st: { pending: "Ausstehend", confirmed: "Bestätigt", declined: "Abgelehnt", cancelled: "Storniert" }, sp: { dog: "Hund", cat: "Katze", rabbit: "Kaninchen", ferret: "Frettchen", bird: "Vogel", horse: "Pferd", other: "Anderes" } },
  nl: { title: "Mijn account", login: "Log in om uw afspraken te zien", google: "Doorgaan met Google", apple: "Doorgaan met Apple", bookings: "Mijn afspraken", none: "Nog geen afspraken.", pets: "Mijn huisdieren", noPets: "Nog geen huisdieren opgeslagen.", add: "Toevoegen", name: "Naam", out: "Uitloggen", st: { pending: "In afwachting", confirmed: "Bevestigd", declined: "Geweigerd", cancelled: "Geannuleerd" }, sp: { dog: "Hond", cat: "Kat", rabbit: "Konijn", ferret: "Fret", bird: "Vogel", horse: "Paard", other: "Anders" } },
} as const;
type L = keyof typeof T;
const AR = voseo(T.es);
const BR = brazilian(T.pt); // Brazil reads the Portuguese texts in its own Portuguese
// Cancelling an appointment (pending or confirmed, until it starts). Rule set by Adriana (28/12/2026): a refund can be asked
// up to 24 hours before the start; later the client can only ask to reschedule (or cancel without a refund, so the vet knows).
// The vet proposed another time for an appointment: the client accepts it or keeps the current one.
type PXT = { title: string; now: string; msg: string; yes: string; no: string; moved: string; kept: string; taken: string; fail: string };
const PX: Record<string, PXT> = {
  fr: { title: "{who} vous propose un autre horaire", now: "Horaire actuel", msg: "Message", yes: "Accepter le nouvel horaire", no: "Garder l'horaire actuel", moved: "Rendez-vous déplacé au nouvel horaire.", kept: "Votre rendez-vous reste à l'horaire actuel. Le vétérinaire est prévenu.", taken: "Cet horaire vient d'être pris : le vétérinaire vous en proposera un autre.", fail: "La réponse n'a pas pu être enregistrée." },
  it: { title: "{who} ti propone un altro orario", now: "Orario attuale", msg: "Messaggio", yes: "Accetta il nuovo orario", no: "Mantieni l'orario attuale", moved: "Appuntamento spostato al nuovo orario.", kept: "Il tuo appuntamento resta all'orario attuale. Il veterinario è stato avvisato.", taken: "Questo orario è appena stato preso: il veterinario te ne proporrà un altro.", fail: "Non è stato possibile registrare la risposta." },
  en: { title: "{who} proposes another time", now: "Current time", msg: "Message", yes: "Accept the new time", no: "Keep the current time", moved: "Appointment moved to the new time.", kept: "Your appointment stays at its current time. The vet has been told.", taken: "This time has just been taken: the vet will propose another one.", fail: "Your answer could not be saved." },
  es: { title: "{who} te propone otro horario", now: "Horario actual", msg: "Mensaje", yes: "Aceptar el nuevo horario", no: "Mantener el horario actual", moved: "Cita movida al nuevo horario.", kept: "Tu cita sigue en el horario actual. El veterinario ha sido avisado.", taken: "Este horario acaba de ocuparse: el veterinario te propondrá otro.", fail: "No se pudo guardar la respuesta." },
  pl: { title: "{who} proponuje inny termin", now: "Obecny termin", msg: "Wiadomość", yes: "Zaakceptuj nowy termin", no: "Zostaw obecny termin", moved: "Wizyta przeniesiona na nowy termin.", kept: "Twoja wizyta pozostaje w obecnym terminie. Weterynarz został powiadomiony.", taken: "Ten termin został właśnie zajęty: weterynarz zaproponuje inny.", fail: "Nie udało się zapisać odpowiedzi." },
  pt: { title: "{who} propõe-lhe outro horário", now: "Horário atual", msg: "Mensagem", yes: "Aceitar o novo horário", no: "Manter o horário atual", moved: "Consulta movida para o novo horário.", kept: "A sua consulta mantém-se no horário atual. O veterinário foi avisado.", taken: "Este horário acabou de ser ocupado: o veterinário vai propor-lhe outro.", fail: "Não foi possível guardar a resposta." },
  de: { title: "{who} schlägt Ihnen eine andere Uhrzeit vor", now: "Bisherige Zeit", msg: "Nachricht", yes: "Neue Uhrzeit annehmen", no: "Bisherige Zeit behalten", moved: "Der Termin wurde auf die neue Uhrzeit verlegt.", kept: "Ihr Termin bleibt zur bisherigen Zeit bestehen. Der Tierarzt wurde informiert.", taken: "Diese Uhrzeit wurde soeben vergeben: Der Tierarzt schlägt Ihnen eine andere vor.", fail: "Ihre Antwort konnte nicht gespeichert werden." },
  nl: { title: "{who} stelt u een ander tijdstip voor", now: "Huidig tijdstip", msg: "Bericht", yes: "Nieuw tijdstip accepteren", no: "Huidig tijdstip houden", moved: "De afspraak is verplaatst naar het nieuwe tijdstip.", kept: "Uw afspraak blijft op het huidige tijdstip staan. De dierenarts is op de hoogte.", taken: "Dit tijdstip is zojuist bezet: de dierenarts stelt u een ander voor.", fail: "Uw antwoord kon niet worden opgeslagen." },
};
const CX: Record<string, { cancel: string; ask: string; note: string; late: string; resched: string; reschedDone: string; yes: string; keep: string; done: string; fail: string }> = {
  fr: { cancel: "Annuler", ask: "Annuler ce rendez-vous ?", note: "Jusqu'à 24 h avant le rendez-vous, vous pouvez demander le remboursement d'un paiement en ligne : l'équipe Televet traite la demande.", late: "À moins de 24 h du rendez-vous, un paiement en ligne n'est plus remboursable. Vous pouvez demander au vétérinaire de reprogrammer, ou annuler pour le prévenir.", resched: "Demander à reprogrammer", reschedDone: "Demande envoyée : le vétérinaire vous recontacte pour convenir d'un nouvel horaire.", yes: "Oui, annuler", keep: "Garder le rendez-vous", done: "Rendez-vous annulé.", fail: "L'opération n'a pas abouti. Réessayez ou écrivez-nous." },
  it: { cancel: "Annulla", ask: "Annullare questo appuntamento?", note: "Fino a 24 ore prima dell'appuntamento puoi chiedere il rimborso di un pagamento online: il team Televet gestisce la richiesta.", late: "A meno di 24 ore dall'appuntamento un pagamento online non è più rimborsabile. Puoi chiedere al veterinario di riprogrammare, oppure annullare per avvisarlo.", resched: "Chiedi di riprogrammare", reschedDone: "Richiesta inviata: il veterinario ti ricontatta per concordare un nuovo orario.", yes: "Sì, annulla", keep: "Tieni l'appuntamento", done: "Appuntamento annullato.", fail: "L'operazione non è riuscita. Riprova o scrivici." },
  en: { cancel: "Cancel", ask: "Cancel this appointment?", note: "Up to 24 hours before the appointment you can ask for an online payment to be refunded: the Televet team handles the request.", late: "Less than 24 hours before the appointment, an online payment can no longer be refunded. You can ask the vet to reschedule, or cancel to let them know.", resched: "Ask to reschedule", reschedDone: "Request sent: the vet will contact you to agree on a new time.", yes: "Yes, cancel", keep: "Keep the appointment", done: "Appointment cancelled.", fail: "That didn't go through. Try again or write to us." },
  es: { cancel: "Cancelar", ask: "¿Cancelar esta cita?", note: "Hasta 24 horas antes de la cita puedes pedir el reembolso de un pago online: el equipo de Televet gestiona la solicitud.", late: "Con menos de 24 horas para la cita, un pago online ya no es reembolsable. Puedes pedir al veterinario que la reprograme, o cancelar para avisarle.", resched: "Pedir que se reprograme", reschedDone: "Solicitud enviada: el veterinario te contactará para acordar un nuevo horario.", yes: "Sí, cancelar", keep: "Mantener la cita", done: "Cita cancelada.", fail: "No se pudo completar. Inténtalo de nuevo o escríbenos." },
  pl: { cancel: "Odwołaj", ask: "Odwołać tę wizytę?", note: "Do 24 godzin przed wizytą możesz poprosić o zwrot płatności online: prośbą zajmuje się zespół Televet.", late: "Mniej niż 24 godziny przed wizytą płatność online nie podlega już zwrotowi. Możesz poprosić weterynarza o zmianę terminu albo odwołać wizytę, żeby dać mu znać.", resched: "Poproś o zmianę terminu", reschedDone: "Prośba wysłana: weterynarz skontaktuje się z Tobą, aby ustalić nowy termin.", yes: "Tak, odwołaj", keep: "Zostaw wizytę", done: "Wizyta odwołana.", fail: "Nie udało się. Spróbuj ponownie lub napisz do nas." },
  pt: { cancel: "Anular", ask: "Anular esta consulta?", note: "Até 24 horas antes da consulta pode pedir o reembolso de um pagamento online: a equipa da Televet trata do pedido.", late: "A menos de 24 horas da consulta, um pagamento online já não é reembolsável. Pode pedir ao veterinário para reagendar, ou anular para o avisar.", resched: "Pedir para reagendar", reschedDone: "Pedido enviado: o veterinário contacta-o para combinar um novo horário.", yes: "Sim, anular", keep: "Manter a consulta", done: "Consulta anulada.", fail: "Não foi possível concluir. Tente de novo ou escreva-nos." },
  de: { cancel: "Absagen", ask: "Diesen Termin absagen?", note: "Bis 24 Stunden vor dem Termin können Sie die Erstattung einer Online-Zahlung anfragen: Das Televet-Team bearbeitet die Anfrage.", late: "Weniger als 24 Stunden vor dem Termin ist eine Online-Zahlung nicht mehr erstattbar. Sie können den Tierarzt um eine Verlegung bitten oder absagen, damit er Bescheid weiß.", resched: "Um Verlegung bitten", reschedDone: "Anfrage gesendet: Der Tierarzt meldet sich bei Ihnen, um eine neue Uhrzeit zu vereinbaren.", yes: "Ja, absagen", keep: "Termin behalten", done: "Termin abgesagt.", fail: "Das hat nicht geklappt. Versuchen Sie es erneut oder schreiben Sie uns." },
  nl: { cancel: "Annuleren", ask: "Deze afspraak annuleren?", note: "Tot 24 uur voor de afspraak kunt u de terugbetaling van een onlinebetaling aanvragen: het Televet-team behandelt het verzoek.", late: "Minder dan 24 uur voor de afspraak is een onlinebetaling niet meer terugbetaalbaar. U kunt de dierenarts vragen om de afspraak te verplaatsen, of annuleren om hem te verwittigen.", resched: "Vragen om te verplaatsen", reschedDone: "Verzoek verzonden: de dierenarts neemt contact met u op om een nieuw tijdstip af te spreken.", yes: "Ja, annuleren", keep: "Afspraak behouden", done: "Afspraak geannuleerd.", fail: "Dat is niet gelukt. Probeer het opnieuw of schrijf ons." },
};
const DAY_MS = 24 * 3600 * 1000;

interface B { proposed_start?: string | null; proposed_note?: string | null; id: string; starts_at: string; ends_at: string; type: string; status: keyof typeof T["fr"]["st"]; practices: { name: string } | null; pets: { name: string } | null }
interface P { id: string; name: string; species: string }
const CARNET: Record<string, string> = { fr: "Carnet de santé", it: "Libretto sanitario", en: "Health record", es: "Cartilla sanitaria", pl: "Książeczka zdrowia", pt: "Histórico de saúde", de: "Gesundheitsakte", nl: "Gezondheidsdossier" };
const ICON: Record<string, string> = { video: "monitor", home: "housePaw", clinic: "clinic", expertise: "stethoscope" };
const PET: Record<string, string> = { dog: "dog", cat: "cat", rabbit: "rabbit", bird: "bird", ferret: "paw", horse: "paw", other: "paw" };

export default function OwnerAccount({ lang, country }: { lang: string; country?: string }) {
  const ar = lang === "es" && country?.toUpperCase() === "AR"; // Argentina: rioplatense Spanish
  const t = ar ? AR : lang === "pt" && country?.toUpperCase() === "BR" ? BR : T[(lang in T ? lang : "en") as L];
  const [user, setUser] = useState<boolean | null>(null);
  const [bookings, setBookings] = useState<B[]>([]);
  const cx0 = CX[lang] ?? CX.en, cx = lang === "pt" && country?.toUpperCase() === "BR" ? (Object.fromEntries(Object.entries(cx0).map(([k, v]) => [k, brazilian(v)])) as typeof cx0) : ar ? voseo(cx0) : cx0;
  const [asking, setAsking] = useState(""), [cxBusy, setCxBusy] = useState(false), [cxMsg, setCxMsg] = useState("");
  const px0 = PX[lang] ?? PX.en, px = (lang === "pt" && country?.toUpperCase() === "BR" ? (Object.fromEntries(Object.entries(px0).map(([k, v]) => [k, brazilian(v)])) as PXT) : ar ? voseo(px0) : px0) as PXT;
  /** Answers the time proposed by the vet: the appointment moves, or stays where it is. */
  async function answerProposal(id: string, accept: boolean) {
    setCxBusy(true); setCxMsg("");
    try {
      const { data } = await supabaseBrowser().auth.getSession();
      const r = await fetch(`/api/bookings/${id}/proposal`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify({ accept }) });
      const j = await r.json();
      if (!r.ok) { setCxMsg(j.error === "slot_unavailable" || j.error === "proposal_expired" ? px.taken : px.fail); if (j.error === "proposal_expired") setBookings((list) => list.map((b) => (b.id === id ? { ...b, proposed_start: null } : b))); }
      else { setBookings((list) => list.map((b) => (b.id === id ? { ...b, proposed_start: null, proposed_note: null, ...(j.moved ? { starts_at: j.starts_at, ends_at: j.ends_at } : {}) } : b))); setCxMsg(j.moved ? px.moved : px.kept); }
    } catch { setCxMsg(px.fail); }
    setCxBusy(false);
  }
  async function askReschedule(id: string) {
    setCxBusy(true); setCxMsg("");
    try {
      const { data } = await supabaseBrowser().auth.getSession();
      const r = await fetch(`/api/bookings/${id}/reschedule-request`, { method: "POST", headers: { authorization: `Bearer ${data.session?.access_token ?? ""}` } });
      if (!r.ok) throw new Error(String(r.status));
      setCxMsg(cx.reschedDone);
    } catch { setCxMsg(cx.fail); }
    setCxBusy(false); setAsking("");
  }
  async function cancelBooking(id: string) {
    setCxBusy(true); setCxMsg("");
    try {
      const { data } = await supabaseBrowser().auth.getSession();
      const r = await fetch(`/api/bookings/${id}/cancel`, { method: "POST", headers: { authorization: `Bearer ${data.session?.access_token ?? ""}` } });
      if (!r.ok) throw new Error(String(r.status));
      setBookings((list) => list.map((b) => (b.id === id ? { ...b, status: "cancelled" as B["status"] } : b)));
      setCxMsg(cx.done);
    } catch { setCxMsg(cx.fail); }
    setCxBusy(false); setAsking("");
  }
  const [pets, setPets] = useState<P[]>([]);
  const [name, setName] = useState(""); const [species, setSpecies] = useState("dog");
  async function load() {
    const sb = supabaseBrowser();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return setUser(false);
    setUser(true);
    const [b, p] = await Promise.all([
      sb.from("bookings").select("id, starts_at, ends_at, type, status, proposed_start, proposed_note, practices(name), pets(name)").order("starts_at", { ascending: false }).limit(50),
      sb.from("pets").select("id, name, species").order("created_at"),
    ]);
    setBookings((b.data as unknown as B[]) ?? []); setPets(p.data ?? []);
  }
  useEffect(() => { load(); }, []);
  async function addPet() {
    const sb = supabaseBrowser(); const { data: u } = await sb.auth.getUser(); if (!u.user || !name.trim()) return;
    await sb.from("owners").upsert({ id: u.user.id, full_name: "", language: lang }, { onConflict: "id", ignoreDuplicates: true });
    await sb.from("pets").insert({ owner_id: u.user.id, name: name.trim(), species }); setName(""); load();
  }
  const fmt = (d: string) => new Date(d).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" });
  if (user === null) return <p>…</p>;
  if (!user) return <section><h2>{t.login}</h2><div className="oauth">
    <button className="btn btn-ghost oauth-btn" onClick={() => signInWithProvider("google", window.location.pathname)}>{t.google}</button>
    <button className="btn btn-ghost oauth-btn" onClick={() => signInWithProvider("apple", window.location.pathname)}>{t.apple}</button></div></section>;
  return <div>
    <section><h2>{t.bookings}</h2>
      {bookings.length === 0 ? <p>{t.none}</p> : <ul className="acct-list">{bookings.map((b) => <li key={b.id}>
        <span className="ico sm"><VI n={ICON[b.type] ?? "calendar"} size={30} /></span>
        <span><strong>{b.practices?.name}</strong><br /><small>{fmt(b.starts_at)}{b.pets?.name ? ` · ${b.pets.name}` : ""}</small></span>
        <span className={`pill st-${b.status}`}>{t.st[b.status]}</span>{b.status === "confirmed" && (b.type === "video" || b.type === "expertise") && new Date(b.ends_at).getTime() + 3600000 > Date.now() && <JoinVideo bookingId={b.id} lang={lang} />}
        {b.proposed_start && (b.status === "pending" || b.status === "confirmed") && <span role="group" className="acct-proposal" style={{ flexBasis: "100%", display: "grid", gap: 8, padding: "14px 16px", borderRadius: 16, background: "#eef3ff", border: "1px solid #d5defa" }}>
          <strong>{px.title.replace("{who}", b.practices?.name ?? "")}</strong>
          <span style={{ fontSize: "1.1rem", fontWeight: 800 }}>{fmt(b.proposed_start)}</span>
          <small>{px.now}: {fmt(b.starts_at)}{b.proposed_note ? ` · ${px.msg}: ${b.proposed_note}` : ""}</small>
          <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button className="btn" disabled={cxBusy} onClick={() => answerProposal(b.id, true)}>{px.yes}</button><button className="btn btn-ghost" disabled={cxBusy} onClick={() => answerProposal(b.id, false)}>{px.no}</button></span></span>}
        {(b.status === "pending" || b.status === "confirmed") && new Date(b.starts_at).getTime() > Date.now() && (() => {
          const late = b.status === "confirmed" && new Date(b.starts_at).getTime() - Date.now() < DAY_MS;
          return asking === b.id
            ? <span role="group" aria-label={cx.ask} style={{ flexBasis: "100%", display: "grid", gap: 8 }}><strong>{cx.ask}</strong><small>{late ? cx.late : cx.note}</small>
                <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{late && <button className="btn" disabled={cxBusy} onClick={() => askReschedule(b.id)}>{cx.resched}</button>}<button className={late ? "btn btn-ghost" : "btn"} disabled={cxBusy} onClick={() => cancelBooking(b.id)}>{cx.yes}</button><button className="btn btn-ghost" disabled={cxBusy} onClick={() => setAsking("")}>{cx.keep}</button></span></span>
            : <button className="btn btn-ghost" onClick={() => { setCxMsg(""); setAsking(b.id); }}>{cx.cancel}</button>;
        })()}</li>)}</ul>}
      {cxMsg && <p role="status">{cxMsg}</p>}
    </section>
    <section><h2>{t.pets}</h2>
      {pets.length === 0 ? <p className="pet-empty"><PetPortrait species="dog" />{t.noPets}</p> : <ul className="acct-list">{pets.map((p) => <li key={p.id}><span className="ico sm">{portraitCode(p.species) ? <PetPortrait species={p.species} /> : <VI n={PET[p.species] ?? PET[categoryOf(p.species) ?? ""] ?? (p.species === "rodent" ? "hamster" : "paw")} size={30} />}</span><span><strong>{p.name}</strong><br /><small>{speciesName(p.species, lang)}</small></span><a className="btn btn-ghost" style={{ marginLeft: "auto" }} href={`/${lang}/${typeof window !== "undefined" ? window.location.pathname.split("/")[2] || lang : lang}/compte/animal/${p.id}`}>{CARNET[lang] ?? CARNET.en}</a></li>)}</ul>}
      <div className="row" style={{ marginTop: 8 }}><input className="field" aria-label={t.name} placeholder={t.name} value={name} onChange={(e) => setName(e.target.value)} />
        <SpeciesSelect lang={lang} value={species} onChange={setSpecies} />
        <button className="btn" onClick={addPet} disabled={!name.trim()}>{t.add}</button></div>
    </section>
    <p><button className="btn btn-quiet" onClick={async () => { await signOut(); setUser(false); }}>{t.out}</button></p>
  </div>;
}
