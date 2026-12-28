"use client";
import { PetPortrait, portraitCode } from "./AnimalPortrait";
import { SpeciesSelect } from "@/components/SpeciesPicker";
import { categoryOf, speciesName } from "@/lib/species";
import JoinVideo from "@/components/JoinVideo";
import { brazilian } from "@/lib/brazilian";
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
const BR = brazilian(T.pt); // Brazil reads the Portuguese texts in its own Portuguese
// Cancelling an appointment (pending or confirmed, until it starts). Changing the time = cancel, then book again.
const CX: Record<string, { cancel: string; ask: string; note: string; yes: string; keep: string; done: string; fail: string }> = {
  fr: { cancel: "Annuler", ask: "Annuler ce rendez-vous ?", note: "Le vétérinaire est prévenu. Si vous avez payé en ligne, votre demande de remboursement est transmise à l'équipe Televet, qui vous répond. Pour changer d'horaire, annulez puis réservez un nouveau créneau.", yes: "Oui, annuler", keep: "Garder le rendez-vous", done: "Rendez-vous annulé.", fail: "L'annulation n'a pas abouti. Réessayez ou écrivez-nous." },
  it: { cancel: "Annulla", ask: "Annullare questo appuntamento?", note: "Il veterinario viene avvisato. Se hai pagato online, la richiesta di rimborso arriva al team Televet, che ti risponde. Per cambiare orario, annulla e prenota un nuovo orario.", yes: "Sì, annulla", keep: "Tieni l'appuntamento", done: "Appuntamento annullato.", fail: "L'annullamento non è riuscito. Riprova o scrivici." },
  en: { cancel: "Cancel", ask: "Cancel this appointment?", note: "The vet is told. If you paid online, your refund request goes to the Televet team, who will get back to you. To change the time, cancel and book a new slot.", yes: "Yes, cancel", keep: "Keep the appointment", done: "Appointment cancelled.", fail: "The cancellation didn't go through. Try again or write to us." },
  es: { cancel: "Cancelar", ask: "¿Cancelar esta cita?", note: "Se avisa al veterinario. Si pagaste online, tu solicitud de reembolso llega al equipo de Televet, que te responderá. Para cambiar la hora, cancela y reserva otro horario.", yes: "Sí, cancelar", keep: "Mantener la cita", done: "Cita cancelada.", fail: "No se pudo cancelar. Inténtalo de nuevo o escríbenos." },
  pl: { cancel: "Odwołaj", ask: "Odwołać tę wizytę?", note: "Weterynarz dostanie informację. Jeśli płatność była online, prośba o zwrot trafi do zespołu Televet, który się odezwie. Aby zmienić godzinę, odwołaj wizytę i zarezerwuj nowy termin.", yes: "Tak, odwołaj", keep: "Zostaw wizytę", done: "Wizyta odwołana.", fail: "Nie udało się odwołać wizyty. Spróbuj ponownie lub napisz do nas." },
  pt: { cancel: "Anular", ask: "Anular esta consulta?", note: "O veterinário é avisado. Se pagou online, o pedido de reembolso chega à equipa da Televet, que lhe responde. Para mudar a hora, anule e marque um novo horário.", yes: "Sim, anular", keep: "Manter a consulta", done: "Consulta anulada.", fail: "Não foi possível anular. Tente de novo ou escreva-nos." },
  de: { cancel: "Absagen", ask: "Diesen Termin absagen?", note: "Der Tierarzt wird informiert. Bei einer Online-Zahlung geht Ihre Erstattungsanfrage an das Televet-Team, das sich bei Ihnen meldet. Für eine andere Uhrzeit sagen Sie ab und buchen einen neuen Termin.", yes: "Ja, absagen", keep: "Termin behalten", done: "Termin abgesagt.", fail: "Die Absage hat nicht geklappt. Versuchen Sie es erneut oder schreiben Sie uns." },
  nl: { cancel: "Annuleren", ask: "Deze afspraak annuleren?", note: "De dierenarts wordt verwittigd. Bij een onlinebetaling gaat uw terugbetalingsverzoek naar het Televet-team, dat contact met u opneemt. Voor een ander tijdstip annuleert u en boekt u een nieuw moment.", yes: "Ja, annuleren", keep: "Afspraak behouden", done: "Afspraak geannuleerd.", fail: "Het annuleren is niet gelukt. Probeer het opnieuw of schrijf ons." },
};

interface B { id: string; starts_at: string; ends_at: string; type: string; status: keyof typeof T["fr"]["st"]; practices: { name: string } | null; pets: { name: string } | null }
interface P { id: string; name: string; species: string }
const CARNET: Record<string, string> = { fr: "Carnet de santé", it: "Libretto sanitario", en: "Health record", es: "Cartilla sanitaria", pl: "Książeczka zdrowia", pt: "Histórico de saúde", de: "Gesundheitsakte", nl: "Gezondheidsdossier" };
const ICON: Record<string, string> = { video: "monitor", home: "housePaw", clinic: "clinic", expertise: "stethoscope" };
const PET: Record<string, string> = { dog: "dog", cat: "cat", rabbit: "rabbit", bird: "bird", ferret: "paw", horse: "paw", other: "paw" };

export default function OwnerAccount({ lang, country }: { lang: string; country?: string }) {
  const t = lang === "pt" && country?.toUpperCase() === "BR" ? BR : T[(lang in T ? lang : "en") as L];
  const [user, setUser] = useState<boolean | null>(null);
  const [bookings, setBookings] = useState<B[]>([]);
  const cx0 = CX[lang] ?? CX.en, cx = lang === "pt" && country?.toUpperCase() === "BR" ? (Object.fromEntries(Object.entries(cx0).map(([k, v]) => [k, brazilian(v)])) as typeof cx0) : cx0;
  const [asking, setAsking] = useState(""), [cxBusy, setCxBusy] = useState(false), [cxMsg, setCxMsg] = useState("");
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
      sb.from("bookings").select("id, starts_at, ends_at, type, status, practices(name), pets(name)").order("starts_at", { ascending: false }).limit(50),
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
        {(b.status === "pending" || b.status === "confirmed") && new Date(b.starts_at).getTime() > Date.now() && (asking === b.id
          ? <span role="group" aria-label={cx.ask} style={{ flexBasis: "100%", display: "grid", gap: 8 }}><strong>{cx.ask}</strong><small>{cx.note}</small>
              <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button className="btn" disabled={cxBusy} onClick={() => cancelBooking(b.id)}>{cx.yes}</button><button className="btn btn-ghost" disabled={cxBusy} onClick={() => setAsking("")}>{cx.keep}</button></span></span>
          : <button className="btn btn-ghost" onClick={() => { setCxMsg(""); setAsking(b.id); }}>{cx.cancel}</button>)}</li>)}</ul>}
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
