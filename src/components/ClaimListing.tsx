"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/auth-client";
import { brazilian } from "@/lib/brazilian";
import { voseo } from "@/lib/voseo";

const T: Record<string, Record<string, string>> = {
  fr: { claim: "Revendiquer ce profil", close: "Fermer", manage: "Gérez vos informations, services et disponibilités.", online: "Activez la prise de rendez-vous en ligne et améliorez votre visibilité.", report: "Signalement d’une erreur", remove: "Demande de suppression", title: "Vous travaillez dans cette clinique ?", lead: "Activez la fiche gratuitement : vous pourrez la compléter et recevoir des rendez-vous en ligne. Notre équipe vérifie chaque demande.", signup: "Créer mon compte pro", login: "J'ai déjà un compte", as: "Demande envoyée avec le compte", order: "Numéro d'inscription à l'Ordre (facultatif)", send: "Demander l'activation", done: "Demande envoyée. Nous vérifions que vous êtes bien de cette clinique et vous écrivons par e-mail.", next: "Compléter mon profil en attendant", tip: "Un e-mail professionnel, visible sur le site de la clinique, accélère la vérification.", notify: "Prévenez-moi quand cette clinique prendra les rendez-vous en ligne", notifyBtn: "Me prévenir", notified: "C'est noté : nous vous écrirons.", yourEmail: "Votre e-mail" },
  en: { claim: "Claim this profile", close: "Close", manage: "Manage information, services and availability.", online: "Enable online booking and improve visibility.", report: "Report incorrect information", remove: "Request removal", title: "Do you work at this clinic?", lead: "Activate the listing for free: complete it and receive online bookings. Our team checks every request.", signup: "Create my pro account", login: "I already have an account", as: "Request sent from the account", order: "Professional registration number (optional)", send: "Ask for activation", done: "Request sent. We check that you belong to this clinic and write to you by e-mail.", next: "Complete my profile meanwhile", tip: "A work e-mail shown on the clinic's website speeds up the check.", notify: "Tell me when this clinic takes online bookings", notifyBtn: "Notify me", notified: "Noted: we will write to you.", yourEmail: "Your e-mail" },
  it: { claim: "Rivendica questo profilo", close: "Chiudi", manage: "Gestisci informazioni, servizi e disponibilità.", online: "Attiva le prenotazioni online e migliora la visibilità.", report: "Segnala un errore", remove: "Richiedi la rimozione", title: "Lavori in questa clinica?", lead: "Attiva la scheda gratis: potrai completarla e ricevere prenotazioni online. Il nostro team verifica ogni richiesta.", signup: "Crea il mio account pro", login: "Ho già un account", as: "Richiesta inviata con l'account", order: "Numero di iscrizione all'Ordine (facoltativo)", send: "Chiedi l'attivazione", done: "Richiesta inviata. Verifichiamo che tu sia di questa clinica e ti scriviamo via email.", next: "Intanto completo il mio profilo", tip: "Un'email di lavoro, visibile sul sito della clinica, velocizza la verifica.", notify: "Avvisami quando questa clinica accetterà prenotazioni online", notifyBtn: "Avvisami", notified: "Fatto: ti scriveremo.", yourEmail: "La tua email" },
  es: { claim: "Reclamar este perfil", close: "Cerrar", manage: "Gestiona información, servicios y disponibilidad.", online: "Activa las reservas en línea y mejora tu visibilidad.", report: "Informar de un error", remove: "Solicitar la eliminación", title: "¿Trabajas en esta clínica?", lead: "Activa la ficha gratis: podrás completarla y recibir reservas online. Nuestro equipo verifica cada solicitud.", signup: "Crear mi cuenta pro", login: "Ya tengo una cuenta", as: "Solicitud enviada con la cuenta", order: "Número de colegiado (opcional)", send: "Solicitar la activación", done: "Solicitud enviada. Comprobamos que eres de esta clínica y te escribimos por correo.", next: "Completar mi perfil mientras tanto", tip: "Un correo profesional, visible en la web de la clínica, acelera la verificación.", notify: "Avísame cuando esta clínica acepte reservas online", notifyBtn: "Avisarme", notified: "Anotado: te escribiremos.", yourEmail: "Tu correo" },
  pl: { claim: "Przejmij profil", close: "Zamknij", manage: "Zarządzaj informacjami, usługami i dostępnością.", online: "Włącz rezerwacje online i zwiększ widoczność.", report: "Zgłoś błąd", remove: "Poproś o usunięcie", title: "Pracujesz w tej klinice?", lead: "Aktywuj profil bezpłatnie: uzupełnisz go i zaczniesz przyjmować rezerwacje online. Nasz zespół sprawdza każde zgłoszenie.", signup: "Utwórz konto dla weterynarza", login: "Mam już konto", as: "Zgłoszenie wysłane z konta", order: "Numer prawa wykonywania zawodu (opcjonalnie)", send: "Poproś o aktywację", done: "Zgłoszenie wysłane. Sprawdzimy, czy pracujesz w tej klinice, i napiszemy do Ciebie e-mailem.", next: "W międzyczasie uzupełnię profil", tip: "Służbowy adres e-mail widoczny na stronie kliniki przyspiesza weryfikację.", notify: "Powiadom mnie, gdy ta klinika zacznie przyjmować rezerwacje online", notifyBtn: "Powiadom mnie", notified: "Zapisane: napiszemy do Ciebie.", yourEmail: "Twój e-mail" },
  pt: { claim: "Reivindicar este perfil", close: "Fechar", manage: "Faça a gestão dos dados, serviços e horários.", online: "Ative as marcações online e melhore a visibilidade.", report: "Comunicar um erro", remove: "Pedir remoção", title: "Trabalha nesta clínica?", lead: "Ative a ficha gratuitamente: pode completá-la e receber marcações online. A nossa equipa verifica cada pedido.", signup: "Criar a minha conta profissional", login: "Já tenho conta", as: "Pedido enviado com a conta", order: "Número de cédula profissional (opcional)", send: "Pedir a ativação", done: "Pedido enviado. Vamos verificar que trabalha nesta clínica e responder por e-mail.", next: "Completar o meu perfil enquanto espero", tip: "Um e-mail profissional, visível no site da clínica, acelera a verificação.", notify: "Avisem-me quando esta clínica aceitar marcações online", notifyBtn: "Receber aviso", notified: "Anotado: entraremos em contacto.", yourEmail: "O seu e-mail" },
  de: { claim: "Profil beanspruchen", close: "Schließen", manage: "Verwalten Sie Ihr Profil, Ihre Leistungen und Termine.", online: "Aktivieren Sie Online-Buchungen und erhöhen Sie Ihre Sichtbarkeit.", report: "Fehler melden", remove: "Entfernung beantragen", title: "Arbeiten Sie in dieser Praxis?", lead: "Aktivieren Sie den Eintrag kostenlos: Sie können ihn vervollständigen und Online-Buchungen erhalten. Unser Team prüft jede Anfrage.", signup: "Profi-Konto erstellen", login: "Ich habe bereits ein Konto", as: "Anfrage gesendet mit dem Konto", order: "Kammer- oder Registrierungsnummer (freiwillig)", send: "Aktivierung anfragen", done: "Anfrage gesendet. Wir prüfen, ob Sie zu dieser Praxis gehören, und schreiben Ihnen per E-Mail.", next: "In der Zwischenzeit mein Profil vervollständigen", tip: "Eine berufliche E-Mail-Adresse, die auf der Website der Praxis steht, beschleunigt die Prüfung.", notify: "Benachrichtigen Sie mich, sobald diese Praxis Online-Buchungen annimmt", notifyBtn: "Benachrichtigen", notified: "Notiert: Wir schreiben Ihnen.", yourEmail: "Ihre E-Mail-Adresse" },
  nl: { claim: "Profiel claimen", close: "Sluiten", manage: "Beheer uw gegevens, diensten en beschikbaarheid.", online: "Activeer online afspraken en vergroot uw zichtbaarheid.", report: "Fout melden", remove: "Verwijdering aanvragen", title: "Werkt u in deze praktijk?", lead: "Activeer de vermelding gratis: daarna vult u de gegevens aan en ontvangt u online boekingen. Ons team controleert elke aanvraag.", signup: "Mijn pro-account aanmaken", login: "Ik heb al een account", as: "Aanvraag verzonden met het account", order: "Registratienummer (optioneel)", send: "Activering aanvragen", done: "Aanvraag verzonden. We controleren of u bij deze praktijk hoort en schrijven u per e-mail.", next: "Intussen mijn profiel aanvullen", tip: "Een zakelijk e-mailadres dat op de website van de praktijk staat, versnelt de controle.", notify: "Laat het me weten wanneer deze praktijk online boekingen aanneemt", notifyBtn: "Houd me op de hoogte", notified: "Genoteerd: u hoort van ons.", yourEmail: "Uw e-mailadres" },
};
T["pt-BR"] = brazilian(T.pt); // Brazil reads the Portuguese texts in its own Portuguese
T["es-AR"] = voseo(T.es); // Argentina reads the Spanish texts in rioplatense Spanish

/** Claim a directory listing (vet) or ask to be told when it opens online booking (pet owner). */
export function ClaimListing({ lang, country, listingId, name }: { name: string; lang: string; country: string; listingId: string }) {
  const t = T[`${lang.split("-")[0]}-${country.toUpperCase()}`] ?? T[lang.split("-")[0]] ?? T.en, rel = `/${lang}/${country}`;
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(document.getElementById("claim-profile")!);
    return () => observer.disconnect();
  }, []);
  const [dismissed, dismiss] = useState(false);
  const [signed, setSigned] = useState<boolean | null>(null), [email, setEmail] = useState(""), [order, setOrder] = useState("");
  const [msg, setMsg] = useState<{ m: string; bad?: boolean } | null>(null), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const [mail2, setMail2] = useState(""), [notified, setNotified] = useState(false);
  useEffect(() => { supabaseBrowser().auth.getSession().then(({ data }) => { setSigned(!!data.session); setEmail(data.session?.user.email ?? ""); }); }, []);

  async function call(path: string, body: object) {
    const { data } = await supabaseBrowser().auth.getSession();
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? String(r.status));
    return j;
  }
  async function send() { setBusy(true); setMsg(null); try { await call(`/api/directory/${listingId}/claim`, { method: "manual", orderNumber: order || undefined }); setDone(true); } catch (e) { const m = (e as Error).message; if (m.includes("already open")) setDone(true); else setMsg({ m, bad: true }); } setBusy(false); }
  async function notify() { try { const response = await fetch(`/api/directory/${listingId}/interest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: mail2 }) }); if (response.ok) setNotified(true); } catch { /* ignore */ } }

  return <>
    <p className="link-row">{[t.report,t.remove].map(label =>
      <a key={label} href={`mailto:contact@televet.co?subject=${encodeURIComponent(label + " · " + name + " (" + listingId + ")")}`}>{label}</a>)}</p>
    {!done && !dismissed && !visible && <div className="claim-dock">
      <a href="#claim-profile">{t.claim}</a>
      <button onClick={() => dismiss(true)} aria-label={t.close}>×</button>
    </div>}
    <section id="claim-profile" className="panel">
      <img src="/illus/tech-soft-pastel/vet.webp" loading="lazy" alt="" width="140" />
      <strong>{name}</strong>
      <ul><li>{t.manage}</li><li>{t.online}</li></ul>
      <h2 style={{ fontSize: 20 }}>{t.title}</h2><p>{t.lead}</p>
      {done ? <p><strong>{t.done}</strong> <a className="btn" href={`${rel}/pro/inscription`}>{t.next}</a></p>
        : signed === false ? <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><a className="btn" href={`${rel}/pro/inscription`}>{t.signup}</a><a className="btn btn-ghost" href={`${rel}/pro/dashboard`}>{t.login}</a></p>
        : signed ? <>
          <p><small>{t.as} <b>{email}</b></small></p>
          <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><input className="field" style={{ maxWidth: 320 }} placeholder={t.order} aria-label={t.order} maxLength={60} value={order} onChange={(e) => setOrder(e.target.value)} /><button className="btn" disabled={busy} onClick={send}>{t.claim}</button></p>
        </>
        : null}
      {msg && <p className={msg.bad ? "alert" : ""}>{msg.m}</p>}
      {!done && <p><small>{t.tip}</small></p>}
    </section>
    <section className="panel" style={{ marginTop: 16 }}>
      <p>{t.notify}</p>
      {notified ? <p className="ok-p">{t.notified}</p> : <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><input className="field" style={{ maxWidth: 320 }} type="email" placeholder={t.yourEmail} aria-label={t.yourEmail} value={mail2} onChange={(e) => setMail2(e.target.value)} /><button className="btn btn-ghost" disabled={!mail2.includes("@")} onClick={notify}>{t.notifyBtn}</button></p>}
    </section>
  </>;
}
