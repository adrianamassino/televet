"use client";
import { bookingCopy as T, bookingFrame as X } from "@/lib/booking-copy";
import { BookingDialog } from "./BookingDialog";
import { Video, House, Hospital, Stethoscope, ChevronRight } from "lucide-react";
import { SpeciesSelect } from "@/components/SpeciesPicker";
import { useEffect, useMemo, useState } from "react";
import { type Stripe, type StripeElements, loadStripe } from "@stripe/stripe-js";
import { VI } from "@/components/VI";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { errText, signInWithEmail, signInWithProvider, signUpWithEmail, supabaseBrowser } from "@/lib/auth-client";
import { getCountry, ZERO_DECIMAL } from "@/lib/countries";
import { track } from "@/lib/track";
import { brazilian } from "@/lib/brazilian";
import { voseo } from "@/lib/voseo";
import { clearDraft, loadDraft, petChoice, saveDraft, tabStore } from "@/lib/booking-draft";

/**
 * Collect visit details before sign-in. Validate payment before creating a pet or booking.
 * Authentication never submits a booking. The API requires a pet ID before payment.
 */
export interface SvcIn { id: string; type: "video" | "home" | "clinic" | "expertise"; name: string | null; duration: number; price: number; currency: string; onlinePayment: boolean }
interface Props { lang: string; country: string; slug: string; practiceName: string; practitionerId: string; timezone: string; services: SvcIn[]; mode?: string; preselect?: string; stripeKey?: string; preslot?: string; logo?: string | null; place?: string | null }
type Slot = { start: string; end: string; day: string };
type Pet = { id: string; name: string; species: string };
/** Everything a request needs, as filled in by the owner. */
// Shown at the end when the appointment is confirmed at once (automatic confirmation), instead of "request sent".
const CONFIRMED: Record<string, { t: string; d: string; see: string }> = {
  fr: { t: "Rendez-vous confirmé", d: "Votre rendez-vous est confirmé. Vous recevez un e-mail avec tous les détails.", see: "Voir mes rendez-vous" },
  it: { t: "Appuntamento confermato", d: "Il tuo appuntamento è confermato. Ricevi un'e-mail con tutti i dettagli.", see: "Vedi i miei appuntamenti" },
  en: { t: "Appointment confirmed", d: "Your appointment is confirmed. You'll get an e-mail with all the details.", see: "See my appointments" },
  es: { t: "Cita confirmada", d: "Tu cita está confirmada. Recibirás un e-mail con todos los detalles.", see: "Ver mis citas" },
  pl: { t: "Wizyta potwierdzona", d: "Twoja wizyta jest potwierdzona. Otrzymasz e-mail ze wszystkimi szczegółami.", see: "Zobacz moje wizyty" },
  pt: { t: "Consulta confirmada", d: "A sua consulta está confirmada. Vai receber um e-mail com todos os detalhes.", see: "Ver as minhas consultas" },
  de: { t: "Termin bestätigt", d: "Ihr Termin ist bestätigt. Sie erhalten eine E-Mail mit allen Details.", see: "Meine Termine ansehen" },
  nl: { t: "Afspraak bevestigd", d: "Uw afspraak is bevestigd. U ontvangt een e-mail met alle details.", see: "Mijn afspraken bekijken" },
};

type Filled = { svc: SvcIn; slot: Slot; petId: string; petName: string; species: string; motive: string; address: string; access: string; consent: boolean };

const T_BR = brazilian(T.pt), X_BR = brazilian(X.pt);
const T_AR = voseo(T.es), X_AR = voseo(X.es); // Argentina: rioplatense Spanish
function DeferredCheckout({ t, busy, valid, submit, children, back }: {
  t: typeof T.en; busy: boolean; valid: boolean; children: React.ReactNode; back: React.ReactNode;
  submit: (payment: { stripe: Stripe; elements: StripeElements }) => Promise<void>;
}) {
  const stripe = useStripe(), elements = useElements();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  return <>
    <PaymentElement onReady={() => setReady(true)} onLoadError={e => setError(e.error.message ?? t.err)} />
    {error && <p role="alert">{error}</p>}
    {children}
    <p>{back} <button className="btn" disabled={busy || !valid || !ready || !stripe || !elements}
      onClick={() => stripe && elements && submit({ stripe, elements })}>{busy ? t.paying : t.pay}</button></p>
  </>;
}

function PayForm({ t, onDone, onErr }: { t: (typeof T)["en"]; onDone: () => void; onErr: (m: string) => void }) {
  const stripe = useStripe(), elements = useElements(); const [busy, setBusy] = useState(false);
  return <form onSubmit={async (e) => { e.preventDefault(); if (!stripe || !elements) return; setBusy(true);
    const { error, paymentIntent } = await stripe.confirmPayment({ elements, redirect: "if_required", confirmParams: { return_url: window.location.href } });
    setBusy(false); if (error) onErr(error.message ?? t.retry);
    else if (paymentIntent && ["succeeded", "requires_capture"].includes(paymentIntent.status)) onDone();
    else onErr(t.retry); }}>
    <PaymentElement />
    <button className="btn" disabled={busy || !stripe}>{busy ? t.paying : t.pay}</button></form>;
}

export default function BookingFlow({ lang, country, slug, practiceName, practitionerId, timezone, services, mode, preselect, stripeKey, preslot, logo, place }: Props) {
  const br = lang === "pt" && country.toUpperCase() === "BR";
  const ar = lang === "es" && country.toUpperCase() === "AR";
  const t = (ar ? T_AR : br ? T_BR : T[lang as keyof typeof T] ?? T.en) as (typeof T)["en"];
  const conf0 = CONFIRMED[lang] ?? CONFIRMED.en, conf = br ? { t: brazilian(conf0.t), d: brazilian(conf0.d), see: brazilian(conf0.see) } : ar ? voseo(conf0) : conf0;
  const x = br ? X_BR : ar ? X_AR : X[lang] ?? X.en;
  const [allModes, setAllModes] = useState(false);
  const matching = services.filter(s => s.type === mode);
  const choices = !allModes && matching.length ? matching : services;
  const svc0 = services.length === 1 ? services[0] : services.find((s) => s.id === preselect);
  // a time picked on the results page: the slot step is skipped (the server checks again that it is still free)
  const slot0: Slot | null = svc0 && preslot && !Number.isNaN(Date.parse(preslot)) && Date.parse(preslot) > Date.now()
    ? { start: new Date(preslot).toISOString(), end: new Date(Date.parse(preslot) + svc0.duration * 60000).toISOString(), day: new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(preslot)) } : null;
  useEffect(() => { track("booking_start", { service: svc0?.type }); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once per booking page
  const [step, setStep] = useState<"svc" | "slot" | "visit" | "details" | "auth" | "pay" | "done">(slot0 ? "visit" : svc0 ? "slot" : "svc");
  const [svc, setSvc] = useState<SvcIn | undefined>(svc0);
  const [confirmedNow, setConfirmedNow] = useState(false);
  const [slots, setSlots] = useState<Slot[] | null>(null), [slot, setSlot] = useState<Slot | null>(slot0), [offset, setOffset] = useState(0), [allTimes, setAllTimes] = useState(false);
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [signedIn, setSignedIn] = useState(false);
  const [usePassword, setUsePassword] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [login, setLogin] = useState(true), [name, setName] = useState(""), [email, setEmail] = useState(""), [pass, setPass] = useState("");
  const [pets, setPets] = useState<Pet[]>([]), [petId, setPetId] = useState(""), [petName, setPetName] = useState(""), [species, setSpecies] = useState("dog");
  const [motive, setMotive] = useState(""), [address, setAddress] = useState(""), [access, setAccess] = useState(""), [consent, setConsent] = useState(false);
  const [secret, setSecret] = useState(""), [price, setPrice] = useState(0);
  const stripePromise = useMemo(() => (stripeKey ? loadStripe(stripeKey) : null), [stripeKey]);
  const err = (m: string) => setMsg(m.includes("internal_error") ? t.retry : t.err + m);
  const here = typeof window === "undefined" ? "" : window.location.pathname + window.location.search;

  // Restore the selection after OAuth without automatically making a request.
  useEffect(() => { (async () => {
    const { data } = await supabaseBrowser().auth.getSession();
    const user = data.session?.user;
    setSignedIn(!!user);
    const d = loadDraft(tabStore(), practitionerId), s = d ? services.find((v) => v.id === d.serviceId) : undefined;
    clearDraft(tabStore());
    const known = user ? await ensureOwnerAndPets(user.id, undefined, d?.petName) : [];
    if (!d || !s) {
      if (user) setStep(current => current === "auth" ? "details" : current);
      return;
    }
    setSvc(s); setSlot(d.slot); setPetName(d.petName); setSpecies(d.species); setMotive(d.motive); setAddress(d.address); setAccess(d.access); setConsent(d.consent);
    if (known.some((p) => p.id === d.petId)) setPetId(d.petId);
    setStep(user ? "details" : "auth");
  })(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (step !== "slot" || !svc) return;
    setSlots(null);
    const from = new Date(Date.now() + offset * 7 * 86400000).toISOString().slice(0, 10);
    fetch(`/api/availability?service=${svc.id}&practitioner=${practitionerId}&from=${from}&days=7`).then((r) => r.json()).then((j) => setSlots(j.slots ?? [])).catch(() => setSlots([]));
  }, [step, svc, offset, practitionerId]);

  const money = (c: number, cur: string) => new Intl.NumberFormat(lang, { style: "currency", currency: cur }).format(ZERO_DECIMAL.has(cur) ? c : c / 100);
  const dayShort = (iso: string) => { const d = new Date(iso); return [new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: timezone }).format(d).replace(".", ""), new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", timeZone: timezone }).format(d)]; };
  const dayLabel = (iso: string) => new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", timeZone: timezone }).format(new Date(iso));
  const hour = (iso: string) => new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(iso));
  const grouped = useMemo(() => { const m = new Map<string, Slot[]>(); (slots ?? []).forEach((s) => m.set(s.day, [...(m.get(s.day) ?? []), s])); return [...m.entries()]; }, [slots]);

  /** The owner's row and animals. `typed`: the name written before signing in, kept selected instead of the first animal of the list. */
  async function ensureOwnerAndPets(userId: string, fullName?: string, typed?: string): Promise<Pet[]> {
    const sb = supabaseBrowser();
    await sb.from("owners").upsert({ id: userId, full_name: fullName ?? "", country, language: lang }, { onConflict: "id", ignoreDuplicates: true });
    const { data } = await sb.from("pets").select("id, name, species").order("created_at");
    const list: Pet[] = data ?? [], choice = typed ? petChoice(list, "", typed) : null;
    setPets(list); setPetId(choice ? ("id" in choice ? choice.id : "new") : list[0]?.id ?? "");
    return list;
  }
  const filled = (): Filled | null => (svc && slot ? { svc, slot, petId, petName, species, motive, address, access, consent } : null);
  /** Leaving for Google or Apple: the form waits in this tab until the owner returns. */
  function park() {
    const v = filled(); if (!v) return;
    saveDraft(tabStore(), { key: practitionerId, send: false, serviceId: v.svc.id, slot: v.slot, petId: v.petId, petName: v.petName, species: v.species, motive: v.motive, address: v.address, access: v.access, consent: v.consent });
  }
  // Only resume after Supabase validates the linked session in this browser.
  async function emailLink() {
    setBusy(true);
    setMsg("");
    const address = email.trim();
    try {
      const client = supabaseBrowser();
      if (!linkSent) {
        const { error } = await client.auth.signInWithOtp({
          email: address,
          options: { emailRedirectTo: `${location.origin}/${lang}/${country.toLowerCase()}/compte` },
        });
        if (error) throw error;
        setLinkSent(true);
        return;
      }
      const { data: { user } } = await client.auth.getUser();
      if (!user?.email_confirmed_at || user.email?.toLowerCase() !== address.toLowerCase()) {
        setMsg(t.checkMail);
        return;
      }
      await ensureOwnerAndPets(user.id, undefined, petName);
      setSignedIn(true);
      setStep("details");
    } catch { setMsg(t.authError); }
    finally { setBusy(false); }
  }
  async function auth() {
    const v = filled(); if (!v) return;
    setBusy(true); setMsg("");
    try {
      let userId: string | undefined, fullName: string | undefined;
      if (login) { const { data, error } = await signInWithEmail(email, pass); if (error) throw error; userId = data.user?.id; }
      else {
        if (pass.length < 8) throw new Error(t.pass);
        const { data, error } = await signUpWithEmail(email, pass, name); if (error) throw error;
        if (!data.session) { setMsg(t.checkMail); setLogin(true); setBusy(false); return; } // the link is confirmed elsewhere: back here, they sign in
        userId = data.user?.id; fullName = name;
      }
      if (userId) { await ensureOwnerAndPets(userId, fullName, v.petName); setSignedIn(true); setStep("details"); }
    } catch (e) { err(errText(e)); }
    setBusy(false);
  }
  /** Sends the request for a signed-in owner (creating the animal if it is new), then payment or the final screen. */
  async function send(v: Filled, payment?: { stripe: Stripe; elements: StripeElements }) {
    setBusy(true); setMsg("");
    try {
      const sb = supabaseBrowser();
      const { data: s } = await sb.auth.getSession();
      if (!s.session) { setBusy(false); setStep("auth"); return; }
      if (payment) {
        const { error } = await payment.elements.submit();
        if (error) throw error;
      }
      const pet = petChoice(pets, v.petId, v.petName);
      if (!pet) { setBusy(false); setStep("details"); return; }
      let pid: string;
      if ("id" in pet) pid = pet.id;
      else {
        const { data: p, error } = await sb.from("pets").insert({ owner_id: s.session.user.id, name: pet.create, species: v.species }).select("id").single(); if (error) throw error;
        pid = p.id; setPets([...pets, { id: pid, name: pet.create, species: v.species }]); setPetId(pid); // a second try reuses it
      }
      const r = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${s.session.access_token}` },
        body: JSON.stringify({ serviceId: v.svc.id, practitionerId, start: v.slot.start, petId: pid, motive: v.motive || undefined, address: v.svc.type === "home" ? v.address : undefined, accessNotes: v.access || undefined, transcriptConsent: v.svc.type === "video" ? v.consent : undefined }) });
      const j = await r.json();
      if (!r.ok) { setBusy(false); setStep("details"); return setMsg(j.error === "slot_unavailable" ? t.taken : j.error === "out_of_zone" ? t.zone : j.error === "payments_not_enabled" ? t.nopay : t.retry); }
      track("booking_sent", { service: v.svc.type }); // request created (the payment, if any, comes next)
      setConfirmedNow(j.status === "confirmed" || j.autoConfirm === true);
      if (!j.bookingId) setMsg(t.retry);
      else if (!j.payment) setStep("done");
      else if (j.payment.provider === "stripe") {
        const total = typeof j.total === "number" ? j.total : v.svc.price;
        setSecret(j.payment.clientSecret);
        setPrice(total);
        // Reuse the server intent for retries and show any revised quote before authorisation.
        if (!payment || total !== v.svc.price) setStep("pay");
        else {
          try {
            const result = await payment.stripe.confirmPayment({
              elements: payment.elements, clientSecret: j.payment.clientSecret,
              redirect: "if_required", confirmParams: { return_url: window.location.href },
            });
            if (result.error) throw result.error;
            if (["succeeded", "requires_capture"].includes(result.paymentIntent.status)) {
              track("booking_paid", { service: v.svc.type });
              setStep("done");
            } else { setStep("pay"); setMsg(t.retry); }
          } catch (e) { setStep("pay"); err(errText(e)); }
        }
      }
      else window.location.href = j.payment.redirectUrl;
    } catch (e) { err(errText(e)); setStep("details"); }
    setBusy(false);
  }
  const needsPay = !!svc?.onlinePayment;
  const card = needsPay && getCountry(country).provider === "stripe";
  const visitOk = !!svc && (svc.type !== "home" || address.trim().length > 5);
  const detailsOk = visitOk && !!petChoice(pets, petId, petName);
  const selection = filled();
  const back = <button className="btn btn-ghost" disabled={busy} onClick={() => { setMsg(""); setStep("visit"); }}>{t.back}</button>;
  const animal = <>
<h2>{t.pet}</h2>
        {pets.length > 0 && <select aria-label={t.pet} className="field" value={petId || "new"} onChange={(e) => setPetId(e.target.value)}>{pets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="new">{t.newPet}</option></select>}
        {(petId === "new" || pets.length === 0) && <div className="row" style={{ marginTop: 8 }}><input className="field" aria-label={t.petName} placeholder={t.petName} value={petName} onChange={(e) => setPetName(e.target.value)} />
          <SpeciesSelect lang={lang} value={species} onChange={setSpecies} /></div>}
  </>;
  const priority = { video: 0, home: 1, clinic: 2, expertise: 3 };
  return (
    <BookingDialog name={practiceName} back={t.back} profile={`/${lang}/${country.toLowerCase()}/veterinaire/${slug}`}>
    <div className="bk">
      <div className="bk-main">
      {step !== "done" && <ol className="bk-steps" aria-label={x.sum}>{x.steps.map((label, i) => { const at = ({ svc: 0, slot: 0, visit: 1, auth: 2, details: 3, pay: 3, done: 4 } as const)[step]; return <li key={label} className={i < at ? "done" : i === at ? "on" : ""} aria-current={i === at ? "step" : undefined}><i aria-hidden>{i < at ? "✓" : i + 1}</i><span>{label}</span></li>; })}</ol>}
      {step === "svc" && <section>
        <h2>{t.svc}</h2>
        {choices.length < services.length && <button className="btn btn-quiet" onClick={() => setAllModes(true)}>{t.change}</button>}
        <div className="bk-options">
          {[...choices].sort((a, b) => priority[a.type] - priority[b.type]).map(s => {
            const Icon = { video: Video, home: House, clinic: Hospital, expertise: Stethoscope }[s.type];
            return <button type="button" key={s.id} data-service={s.type} onClick={() => { setSvc(s); setStep("slot"); }}>
              <Icon aria-hidden />
              <span>
                <strong>{s.name ?? t.types[s.type]}</strong>
                <small>{s.name && s.name !== t.types[s.type] && <>{t.types[s.type]} · </>}{s.duration} min · {money(s.price, s.currency)}</small>
              </span>
              <ChevronRight aria-hidden />
            </button>;
          })}
        </div>
      </section>}
      {step === "slot" && <section><h2>{t.slot}</h2>
        {slots === null ? <div className="bk-week loading" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="bk-col"><span className="bk-dayh" /><span className="bk-t ghost" /><span className="bk-t ghost" /></div>)}</div>
          : grouped.length === 0 ? <p className="bk-none">{t.none}</p>
          : <div className="bk-week">{grouped.map(([day, list]) => { const [wd, dm] = dayShort(list[0].start); return <div key={day} className="bk-col">
            <span className="bk-dayh"><b>{wd}</b><small>{dm}</small></span>
            {(allTimes ? list : list.slice(0, 5)).map((s) => <button key={s.start} className="bk-t" aria-label={`${dayLabel(s.start)} ${hour(s.start)}`} onClick={() => { setSlot(s); setStep("visit"); }}>{hour(s.start)}</button>)}</div>; })}</div>}
        {!allTimes && grouped.some(([, l]) => l.length > 5) && <button className="bk-all" onClick={() => setAllTimes(true)}>{x.all} ↓</button>}
        <p className="bk-nav">{offset > 0 && <button className="btn btn-ghost" onClick={() => setOffset(offset - 1)}>← {x.week}</button>} <button className="btn btn-ghost" onClick={() => setOffset(offset + 1)}>{t.more} →</button>
          {services.length > 1 && <> <button className="btn btn-quiet" onClick={() => { setSvc(undefined); setStep("svc"); }}>{t.svc}</button></>}</p></section>}
      {step === "auth" && <section><h2>{t.account}</h2>
        <div className="oauth"><button className="btn btn-ghost oauth-btn" onClick={() => { park(); signInWithProvider("google", here); }}><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>{t.google}</button>
          <button className="btn btn-ghost oauth-btn" onClick={() => { park(); signInWithProvider("apple", here); }}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.5 2.1-3.6-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9s-1.9-.9-3.2-.8c-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.400 1.200 9.800.8 1.200 1.800 2.500 3 2.400 1.200 0 1.700-.8 3.100-.8s1.900.8 3.200.8 2.100-1.200 2.900-2.400c.9-1.300 1.300-2.700 1.300-2.700s-2.500-1-2.400-3.700zM14 5.500c.7-.8 1.100-1.900 1-3-.9 0-2.100.6-2.800 1.400-.6.700-1.200 1.800-1 2.900 1.100.1 2.100-.5 2.800-1.300z"/></svg>{t.apple}</button></div>
        <p className="oauth-or"><span>{t.or}</span></p>
        <form onSubmit={event => {event.preventDefault(); if (!busy && !usePassword) void emailLink();}}>
          <label className="label" htmlFor="booking-email">{t.email}</label>
          <input id="booking-email" autoComplete="email" required disabled={busy} className="field" type="email" value={email}
            onChange={event => { setEmail(event.target.value); setLinkSent(false); setMsg(""); }} />
          {!usePassword && <>
            {linkSent && <p role="status">{t.linkInstructions}</p>}
            <p><button className="btn" disabled={busy || !email.trim()}>{busy ? t.paying : linkSent ? t.go : t.emailAction}</button></p>
          </>}
        </form>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => {setUsePassword(!usePassword); setMsg("");}}>
          {usePassword ? t.emailAction : t.passwordAction}
        </button>
        {usePassword && <>
        {!login && <><label className="label" htmlFor="booking-name">{t.name}</label><input id="booking-name" className="field" value={name} onChange={(e) => setName(e.target.value)} /></>}
        <label className="label" htmlFor="booking-pass">{t.pass}</label><input id="booking-pass" className="field" type="password" value={pass} onChange={(e) => setPass(e.target.value)} />
        <p><button className="btn" disabled={busy || !email || !pass || (!login && !name)} onClick={auth}>{busy ? t.paying : login ? t.login : t.create}</button> <button className="btn btn-quiet" onClick={() => setLogin(!login)}>{login ? t.create : t.have}</button></p>
        </>}
        <p>{back}</p></section>}
      {step === "visit" && svc && <section><h2>{x.steps[1]}</h2>
        <label className="label" htmlFor="booking-message">{t.motive}</label><textarea id="booking-message" placeholder={t.hint} className="field" style={{ minHeight: 80 }} maxLength={1000} value={motive} onChange={(e) => setMotive(e.target.value)} />
        {svc.type === "home" && <><label className="label" htmlFor="booking-address">{t.address}</label><input id="booking-address" className="field" value={address} onChange={(e) => setAddress(e.target.value)} /><label className="label" htmlFor="booking-access">{t.access}</label><input id="booking-access" className="field" maxLength={300} value={access} onChange={(e) => setAccess(e.target.value)} /></>}
        {svc.type === "video" && <label style={{ display: "block", margin: "14px 0" }}><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> {t.consent}</label>}

        <p><button className="btn btn-ghost" onClick={() => setStep("slot")}>{t.back}</button> <button className="btn" disabled={busy || !visitOk} onClick={() => setStep(signedIn ? "details" : "auth")}>{t.go}</button></p></section>}
      {step === "details" && svc && selection && <section>
        <h2>{t.total} · {money(svc.price, svc.currency)}</h2>
        {motive && <p>{motive}</p>}
        {svc.type === "home" && <p>{address} {access}</p>}
        {card && stripePromise ? (
          <Elements stripe={stripePromise} options={{ mode: "payment", captureMethod: "manual", amount: svc.price, currency: svc.currency.toLowerCase(), locale: lang as "fr" }}>
            <DeferredCheckout t={t} busy={busy} valid={detailsOk} submit={payment => send(selection, payment)} back={back}>
              {animal}
            </DeferredCheckout>
          </Elements>
        ) : <>
          {card && <p role="alert">{t.retry}</p>}
          {animal}
          <p>{back} <button className="btn" disabled={busy || !detailsOk || card} onClick={() => send(selection)}>{busy ? t.paying : needsPay ? t.go : t.send}</button></p>
        </>}
      </section>}
      {step === "pay" && stripePromise && secret && <section><h2>{t.total}: {money(price, svc!.currency)}</h2>
        <Elements stripe={stripePromise} options={{ clientSecret: secret, locale: lang as "fr" }}><PayForm t={t} onDone={() => { track("booking_paid", { service: svc?.type }); setStep("done"); }} onErr={err} /></Elements></section>}
      {step === "pay" && !stripePromise && <p role="alert">{t.retry}</p>}
      {step === "done" && <section><h2>{confirmedNow ? conf.t : t.doneT}</h2>{confirmedNow && <p>{conf.d}</p>}<p>{practiceName} · {pets.find(p => p.id === petId)?.name ?? petName}</p>
        {slot && <time dateTime={slot.start}>{new Date(slot.start).toLocaleString(lang, {timeZone: timezone})}</time>}
        <p><a className="btn" href={`/${lang}/${country.toLowerCase()}/compte`}>{t.appointments}</a></p><p><a href={`/${lang}/${country.toLowerCase()}/`}>{t.home}</a></p></section>}
      {msg && <p role="alert" className="alert">{msg}</p>}
      </div>
      {step !== "done" && <aside className="bk-sum" data-step={step} aria-label={x.sum}>
        <div className="bk-who">{logo ? <img src={logo} alt="" /> : <span className="bk-mono" aria-hidden>{practiceName.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}<div><b>{practiceName}</b>{place && <small>{place}</small>}</div></div>
        <h2>{x.sum}</h2>
        {svc ? <dl>
          <div><dt><VI n={({ video: "monitor", home: "housePaw", clinic: "clinic", expertise: "stethoscope" } as const)[svc.type]} size={20} /></dt><dd><b>{svc.name ?? t.types[svc.type]}</b><small>{svc.duration} min</small></dd></div>
          <div><dt><VI n="calendar" size={20} /></dt><dd>{slot ? <><b className="bk-cap">{dayLabel(slot.start)}</b><small>{hour(slot.start)}</small></> : <small>{x.pick}</small>}</dd></div>
          <div className="bk-total"><dt>{t.total}</dt><dd><b>{money(svc.price, svc.currency)}</b></dd></div>
        </dl> : <p><small>{t.svc}</small></p>}
        {slot && step !== "pay" && step !== "slot" && <button className="bk-change" onClick={() => { setSlot(null); setStep("slot"); }}>{x.change}</button>}

      </aside>}
    </div>
    </BookingDialog>
  );
}
