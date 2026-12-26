"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/auth-client";

const T: Record<string, Record<string, string>> = {
  fr: { title: "Vous travaillez dans cette clinique ?", lead: "Activez la fiche gratuitement : vous pourrez la compléter et recevoir des rendez-vous en ligne. Notre équipe vérifie chaque demande.", signup: "Créer mon compte pro", login: "J'ai déjà un compte", as: "Demande envoyée avec le compte", order: "Numéro d'inscription à l'Ordre (facultatif)", send: "Demander l'activation", done: "Demande envoyée. Nous vérifions que vous êtes bien de cette clinique et vous écrivons par e-mail.", next: "Compléter mon profil en attendant", tip: "Un e-mail professionnel, visible sur le site de la clinique, accélère la vérification.", notify: "Prévenez-moi quand cette clinique prendra les rendez-vous en ligne", notifyBtn: "Me prévenir", notified: "C'est noté : nous vous écrirons.", yourEmail: "Votre e-mail" },
  en: { title: "Do you work at this clinic?", lead: "Activate the listing for free: complete it and receive online bookings. Our team checks every request.", signup: "Create my pro account", login: "I already have an account", as: "Request sent from the account", order: "Professional registration number (optional)", send: "Ask for activation", done: "Request sent. We check that you belong to this clinic and write to you by e-mail.", next: "Complete my profile meanwhile", tip: "A work e-mail shown on the clinic's website speeds up the check.", notify: "Tell me when this clinic takes online bookings", notifyBtn: "Notify me", notified: "Noted: we will write to you.", yourEmail: "Your e-mail" },
  it: { title: "Lavori in questa clinica?", lead: "Attiva la scheda gratis: potrai completarla e ricevere prenotazioni online. Il nostro team verifica ogni richiesta.", signup: "Crea il mio account pro", login: "Ho già un account", as: "Richiesta inviata con l'account", order: "Numero di iscrizione all'Ordine (facoltativo)", send: "Chiedi l'attivazione", done: "Richiesta inviata. Verifichiamo che tu sia di questa clinica e ti scriviamo via email.", next: "Intanto completo il mio profilo", tip: "Un'email di lavoro, visibile sul sito della clinica, velocizza la verifica.", notify: "Avvisami quando questa clinica accetterà prenotazioni online", notifyBtn: "Avvisami", notified: "Fatto: ti scriveremo.", yourEmail: "La tua email" },
  es: { title: "¿Trabajas en esta clínica?", lead: "Activa la ficha gratis: podrás completarla y recibir reservas online. Nuestro equipo verifica cada solicitud.", signup: "Crear mi cuenta pro", login: "Ya tengo una cuenta", as: "Solicitud enviada con la cuenta", order: "Número de colegiado (opcional)", send: "Solicitar la activación", done: "Solicitud enviada. Comprobamos que eres de esta clínica y te escribimos por correo.", next: "Completar mi perfil mientras tanto", tip: "Un correo profesional, visible en la web de la clínica, acelera la verificación.", notify: "Avísame cuando esta clínica acepte reservas online", notifyBtn: "Avisarme", notified: "Anotado: te escribiremos.", yourEmail: "Tu correo" },
};

/** Claim a directory listing (vet) or ask to be told when it opens online booking (pet owner). */
export function ClaimListing({ lang, country, listingId }: { lang: string; country: string; listingId: string }) {
  const t = T[lang.split("-")[0]] ?? T.en, rel = `/${lang}/${country}`;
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
  async function notify() { try { await fetch(`/api/directory/${listingId}/interest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: mail2 }) }); setNotified(true); } catch { /* ignore */ } }

  return <>
    <section className="panel" style={{ marginTop: 24 }}>
      <h2 style={{ fontSize: 20 }}>{t.title}</h2><p>{t.lead}</p>
      {done ? <p><strong>{t.done}</strong> <a className="btn" href={`${rel}/pro/inscription`}>{t.next}</a></p>
        : signed === false ? <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><a className="btn" href={`${rel}/pro/inscription`}>{t.signup}</a><a className="btn btn-ghost" href={`${rel}/pro/dashboard`}>{t.login}</a></p>
        : signed ? <>
          <p><small>{t.as} <b>{email}</b></small></p>
          <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><input className="field" style={{ maxWidth: 320 }} placeholder={t.order} aria-label={t.order} maxLength={60} value={order} onChange={(e) => setOrder(e.target.value)} /><button className="btn" disabled={busy} onClick={send}>{t.send}</button></p>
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
