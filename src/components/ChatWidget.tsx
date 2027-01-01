"use client";
import { voseo } from "@/lib/voseo";
import { MessageCircle, PawPrint } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

type Cta = { key: string; label: string; url: string };
type Msg = { role: "user" | "assistant"; text: string; ctas?: Cta[] };

const T: Record<string, Record<string, string | string[]>> = {
  fr: { title: "Televet", notice: "Ce chat est automatisé et ne remplace pas un vétérinaire. Televet garde la conversation pour mieux vous aider et améliorer le service : évitez de partager des données personnelles sensibles.", welcome: "Bonjour, moi c'est l'assistant de Televet 🐾 Dites-moi ce qui se passe : un souci avec votre animal, une question sur le site, ou vous êtes vétérinaire ? On regarde ça ensemble, tranquillement.", chips: ["Mon animal ne va pas bien", "Je voudrais parler à un vétérinaire", "Je suis vétérinaire"], emergency: "Urgence vitale ? Contactez immédiatement un vétérinaire d'urgence.", ph: "Écrivez votre message…", send: "Envoyer", open: "Ouvrir le chat", close: "Fermer", err: "Une erreur est survenue. Réessayez dans un instant.", rate: "Trop de messages, réessayez plus tard ou écrivez à contact@televet.co.", fab: "Besoin d’aide ? Comment puis-je vous aider ?" },
  it: { title: "Televet", notice: "Questa chat è automatizzata e non sostituisce un veterinario. Televet conserva la conversazione per aiutarti meglio e migliorare il servizio: evita di condividere dati personali sensibili.", welcome: "Ciao, sono l'assistente di Televet 🐾 Raccontami cosa sta succedendo: un problema con il tuo animale, una domanda sul sito, oppure sei un veterinario? Vediamo insieme, con calma.", chips: ["Il mio animale non sta bene", "Vorrei parlare con un veterinario", "Sono un veterinario"], emergency: "Emergenza? Contatta subito un veterinario di pronto soccorso.", ph: "Scrivi il tuo messaggio…", send: "Invia", open: "Apri la chat", close: "Chiudi", err: "Si è verificato un errore. Riprova tra poco.", rate: "Troppi messaggi, riprova più tardi o scrivi a contact@televet.co.", fab: "Ti serve aiuto? Come ti posso aiutare?" },
  en: { title: "Televet", notice: "This automated chat cannot replace a veterinarian. Televet keeps this chat to help you better and improve the service, so please avoid sharing sensitive personal details.", welcome: "Hi, I'm the Televet assistant 🐾 Tell me what's going on: something with your pet, a question about the site, or are you a vet? Let's figure it out together, no rush.", chips: ["My pet isn't doing well", "I'd like to talk to a vet", "I'm a vet"], emergency: "Life-threatening emergency? Contact an emergency vet immediately.", ph: "Type your message…", send: "Send", open: "Open chat", close: "Close", err: "Something went wrong. Please try again in a moment.", rate: "Too many messages, please try later or write to contact@televet.co.", fab: "Need help? How can I help you?" },
  es: { title: "Televet", notice: "Este chat automatizado no sustituye a un veterinario. Televet guarda la conversación para ayudarte mejor y mejorar el servicio: evita compartir datos personales sensibles.", welcome: "Hola, soy el asistente de Televet 🐾 Cuéntame qué pasa: algo con tu mascota, una duda sobre el sitio, o ¿eres veterinario? Lo vemos juntos, con calma.", chips: ["Mi mascota no está bien", "Quiero hablar con un veterinario", "Soy veterinario"], emergency: "¿Emergencia vital? Contacta de inmediato con un veterinario de urgencias.", ph: "Escribe tu mensaje…", send: "Enviar", open: "Abrir el chat", close: "Cerrar", err: "Ha ocurrido un error. Inténtalo de nuevo en un momento.", rate: "Demasiados mensajes, inténtalo más tarde o escribe a contact@televet.co.", fab: "¿Necesitas ayuda? ¿Cómo te puedo ayudar?" },
  pt: { title: "Televet", notice: "Este chat automático não substitui um médico veterinário. A Televet guarda a conversa para o ajudar melhor e melhorar o serviço: evite partilhar dados pessoais sensíveis.", welcome: "Olá, sou o assistente da Televet 🐾 Conte-me o que se passa: um problema com o seu animal, uma dúvida sobre o site, ou é veterinário? Vemos isto juntos, com calma.", chips: ["O meu animal não está bem", "Gostava de falar com um veterinário", "Sou veterinário"], emergency: "Emergência com risco de vida? Contacte de imediato um veterinário de urgência.", ph: "Escreva a sua mensagem…", send: "Enviar", open: "Abrir o chat", close: "Fechar", err: "Ocorreu um erro. Tente novamente daqui a pouco.", rate: "Demasiadas mensagens, tente mais tarde ou escreva para contact@televet.co.", fab: "Precisa de ajuda? Como posso ajudar?" },
  de: { title: "Televet", notice: "Dieser automatische Chat ersetzt keine tierärztliche Beratung. Televet speichert das Gespräch, um Ihnen besser zu helfen und den Service zu verbessern – bitte teilen Sie keine sensiblen persönlichen Daten.", welcome: "Hallo, ich bin der Assistent von Televet 🐾 Erzählen Sie mir, was los ist: ein Problem mit Ihrem Tier, eine Frage zur Website – oder sind Sie Tierarzt? Wir schauen uns das gemeinsam an, ganz in Ruhe.", chips: ["Meinem Tier geht es nicht gut", "Ich möchte mit einem Tierarzt sprechen", "Ich bin Tierarzt"], emergency: "Lebensgefahr? Wenden Sie sich sofort an einen tierärztlichen Notdienst.", ph: "Schreiben Sie Ihre Nachricht…", send: "Senden", open: "Chat öffnen", close: "Schließen", err: "Etwas ist schiefgelaufen. Versuchen Sie es gleich noch einmal.", rate: "Zu viele Nachrichten, versuchen Sie es später noch einmal oder schreiben Sie an contact@televet.co.", fab: "Brauchen Sie Hilfe? Wie kann ich helfen?" },
  pl: { title: "Televet", notice: "Ten automatyczny czat nie zastępuje konsultacji z weterynarzem. Televet zachowuje tę rozmowę, aby lepiej Ci pomagać i ulepszać usługę – nie podawaj wrażliwych danych osobowych.", welcome: "Cześć, jestem asystentem Televet 🐾 Opowiedz, co się dzieje: problem ze zwierzakiem, pytanie o stronę, a może jesteś weterynarzem? Spokojnie wszystko razem sprawdzimy.", chips: ["Mojemu zwierzakowi coś dolega", "Chcę porozmawiać z weterynarzem", "Jestem weterynarzem"], emergency: "Zagrożone życie? Natychmiast skontaktuj się z weterynarzem dyżurnym.", ph: "Napisz wiadomość…", send: "Wyślij", open: "Otwórz czat", close: "Zamknij", err: "Coś poszło nie tak. Spróbuj za chwilę.", rate: "Zbyt wiele wiadomości – spróbuj później lub napisz na contact@televet.co.", fab: "Potrzebujesz pomocy? Jak mogę pomóc?" },
  nl: { title: "Televet", notice: "Deze automatische chat vervangt geen dierenarts. Televet bewaart dit gesprek om u beter te helpen en de dienst te verbeteren; deel liever geen gevoelige persoonsgegevens.", welcome: "Hallo, ik ben de assistent van Televet 🐾 Vertel me wat er aan de hand is: iets met uw dier, een vraag over de site, of bent u dierenarts? We kijken er samen rustig naar.", chips: ["Mijn dier voelt zich niet goed", "Ik wil met een dierenarts praten", "Ik ben dierenarts"], emergency: "Levensbedreigend? Neem meteen contact op met een spoeddierenarts.", ph: "Typ uw bericht…", send: "Verstuur", open: "Chat openen", close: "Sluiten", err: "Er ging iets mis. Probeer het zo nog eens.", rate: "Te veel berichten, probeer het later of mail contact@televet.co.", fab: "Hulp nodig? Hoe kan ik u helpen?" },
};
const KEY = "televet_chat_v1";
const HIDDEN = /^\/(admin|visio|auth|api|m|booking)(\/|$)/; // "m" and "booking": payment pages opened from the mobile apps

const CSS = `
.tvc-fab{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:flex;align-items:center;gap:8px;border:0;border-radius:999px;background:var(--care-blue);color:#fff;font:600 15px system-ui,sans-serif;padding:13px 18px;cursor:pointer;box-shadow:0 6px 24px rgba(58,47,168,.4)}
.tvc-fab:focus-visible,.tvc-send:focus-visible,.tvc-x:focus-visible,.tvc-chip:focus-visible,.tvc-cta:focus-visible{outline:3px solid #ffb703;outline-offset:2px}
.tvc-panel{position:fixed;right:16px;bottom:16px;z-index:2147483001;width:380px;max-width:calc(100vw - 32px);height:min(640px,calc(100dvh - 32px));display:flex;flex-direction:column;background:#fff;color:#14213d;border-radius:16px;overflow:hidden;box-shadow:0 12px 48px rgba(0,0,0,.28);font:15px/1.45 var(--body)}
/* phones: a sheet that slides up from the bottom and leaves the top of the page visible; when the keyboard opens it follows the visible area (--tvc-h / --tvc-top, set from visualViewport) */
@media(max-width:520px){.tvc-panel{left:0;right:0;bottom:0;top:var(--tvc-top,auto);width:100%;max-width:100%;height:var(--tvc-h,min(78dvh,640px));border-radius:18px 18px 0 0;box-shadow:0 -8px 40px rgba(16,43,70,.28)}
.tvc-panel[data-kb="1"]{bottom:auto;border-radius:0}
.tvc-form input{font-size:16px}/* under 16px iOS zooms the whole page when the field is focused */
.tvc-back{position:fixed;inset:0;z-index:2147483000;background:rgba(16,43,70,.32);border:0;padding:0;margin:0}}
@media(min-width:521px){.tvc-back{display:none}}
@media(prefers-reduced-motion:no-preference){.tvc-panel{animation:tvcin .26s cubic-bezier(.2,.8,.2,1)}.tvc-back{animation:tvcfade .2s ease-out}
@keyframes tvcin{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}@keyframes tvcfade{from{opacity:0}to{opacity:1}}}
.tvc-head{display:flex;align-items:center;gap:8px;background:var(--care-blue);color:#fff;padding:12px 14px}
.tvc-head b{font-size:16px}
.tvc-x{margin-left:auto;background:transparent;border:0;color:#fff;font-size:24px;line-height:1;cursor:pointer;padding:4px 8px}
.tvc-notice{font-size:12px;color:#4a5568;background:#f1f4fb;padding:8px 14px;border-bottom:1px solid #e3e8f4}
.tvc-sos{background:#b00020;color:#fff;font-weight:600;font-size:13px;padding:8px 14px}
.tvc-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#fafbff}
.tvc-m{max-width:86%;padding:9px 12px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word}
.tvc-m.a{align-self:flex-start;background:#fff;border:1px solid #e3e8f4}.tvc-m.u{align-self:flex-end;background:var(--care-blue);color:#fff}
.tvc-ctas{display:flex;flex-direction:column;gap:6px;align-self:flex-start;max-width:86%}
.tvc-cta{display:block;text-align:center;text-decoration:none;background:#ffb703;color:#14213d;font-weight:700;border-radius:10px;padding:10px 12px}
.tvc-cta.s{background:#fff;border:1px solid #0b3bbf;color:#0b3bbf}
.tvc-chips{display:flex;flex-wrap:wrap;gap:6px}.tvc-chip{border:1px solid #0b3bbf;color:#0b3bbf;background:#fff;border-radius:999px;padding:7px 12px;cursor:pointer;font:inherit;font-size:14px}
.tvc-form{display:flex;gap:8px;padding:10px;border-top:1px solid #e3e8f4;background:#fff}
.tvc-form input{flex:1;min-width:0;border:1px solid #c5cde0;border-radius:10px;padding:10px 12px;font:inherit}
.tvc-send{border:0;background:var(--care-blue);color:#fff;border-radius:10px;padding:0 16px;font-weight:700;cursor:pointer}.tvc-send:disabled{opacity:.5;cursor:default}
.tvc-dots{align-self:flex-start;color:#6b7690;padding:4px 8px}
@media(prefers-reduced-motion:no-preference){.tvc-dots{animation:tvcp 1s infinite}@keyframes tvcp{50%{opacity:.35}}}
`;

// The results stream in a separate Suspense boundary. Register its target only after
// React has hydrated it, and release that exact target on filter changes/navigation.
let helpSlot: HTMLLIElement | null = null;
const listeners = new Set<() => void>();
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}
function setSlot(node: HTMLLIElement | null) {
  if (node === helpSlot) return;
  helpSlot = node;
  listeners.forEach(notify => notify());
}

export function ResultHelpSlot() {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const node = ref.current;
    const mobile = window.matchMedia("(max-width: 760px)");
    const place = () => setSlot(mobile.matches ? node : null);
    place();
    mobile.addEventListener("change", place);
    return () => {
      mobile.removeEventListener("change", place);
      if (helpSlot === node) setSlot(null);
    };
  }, []);
  return <li id="result-help" ref={ref} role="presentation" />;
}

export default function ChatWidget() {
  const path = usePathname() || "/";
  const m = path.match(/^\/([a-z]{2})\/([a-z]{2})(\/|$)/i);
  // pages without /{lang}/{country}/ (home): interface language from the browser, country decided by the server (IP)
  const [nav, setNav] = useState("");
  useEffect(() => { setNav((navigator.language || "").slice(0, 2).toLowerCase()); }, []);
  const lang = m ? m[1].toLowerCase() : T[nav] ? nav : "en", country = m ? m[2].toUpperCase() : "";
  const t = lang === "es" && country === "AR" ? voseo(T.es) : T[lang] ?? T.en; // Argentina: rioplatense Spanish

  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [obstructsAction, setObstructsAction] = useState(false);
  // Narrow result cards leave no safe fixed corner. Keep one launcher in the list instead.
  const resultHelp = useSyncExternalStore(subscribe, () => helpSlot, () => null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    if (resultHelp) {
      setObstructsAction(false);
      return;
    }
    // Check nearby controls on scroll and resize, including fixed mobile navigation.
    let frame = 0;
    const avoidActions = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const fab = document.querySelector(".tvc-fab");
        if (!fab) return;
        const rect = fab.getBoundingClientRect();
        const targets = ".profile a, .profile #about h2, .directory-profile a, .directory-profile button, .directory-profile input, .directory-map summary, .foot-group button, .rs a, .rs-who, .rs-info, .find-tools summary, .care-location button, .care-location input, .care summary, .sticky-cta, .claim-dock, .fab, .care a, .care button";
        // Hit testing keeps the cost independent of the number of provider cards.
        setObstructsAction([rect.top - 6, rect.top + rect.height / 2, rect.bottom - 1].some(y =>
          [rect.left, rect.left + rect.width / 2, rect.right - 1].some(x =>
            document.elementsFromPoint(x, y).some(el => el.closest(targets)))));
      });
    };
    avoidActions();
    const resize = new ResizeObserver(avoidActions);
    resize.observe(document.body);
    window.addEventListener("scroll", avoidActions, { passive: true });
    window.addEventListener("resize", avoidActions);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", avoidActions);
      window.removeEventListener("resize", avoidActions);
      cancelAnimationFrame(frame);
    };
  }, [path, covered, open, resultHelp]);
  useEffect(() => {
    const timeout = window.setTimeout(() => setCompact(true), 5000);
    const collapse = () => setCompact(true);
    window.addEventListener("scroll", collapse, {once:true});
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      setCovered(visible.size > 0);
    });
    setCovered(false);
    document.querySelectorAll(".care-hero, .care-pets, .tv-footer").forEach(el => observer.observe(el));
    return () => { observer.disconnect(); clearTimeout(timeout); window.removeEventListener("scroll",collapse); };
  }, [path]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sos, setSos] = useState(false);
  const convId = useRef<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => { try { convId.current = localStorage.getItem(KEY); } catch { /* storage unavailable */ } }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);
  // On a phone the field is not focused on opening: the keyboard would cover the sheet before the visitor has read anything.
  useEffect(() => {
    if (!open) {
      // The launcher is hidden while the panel is open. Focus it only once it is visible again.
      if (!returnFocus.current) return;
      const frame = requestAnimationFrame(() => {
        launcherRef.current?.focus({ preventScroll: true });
        returnFocus.current = false;
      });
      return () => cancelAnimationFrame(frame);
    }
    returnFocus.current = true;
    if (!window.matchMedia("(pointer: coarse)").matches) input.current?.focus();
    else panel.current?.querySelector<HTMLButtonElement>(".tvc-x")?.focus({ preventScroll: true });
  }, [open]);
  // Keyboard open on a phone: the sheet takes exactly the visible area, so the header and the field stay on screen.
  useEffect(() => {
    const vv = window.visualViewport, el = panel.current;
    if (!open || !vv || !el) return;
    const fit = () => {
      const kb = window.innerWidth <= 520 && window.innerHeight - vv.height > 120;
      el.dataset.kb = kb ? "1" : "0";
      if (kb) { el.style.setProperty("--tvc-h", `${Math.round(vv.height)}px`); el.style.setProperty("--tvc-top", `${Math.round(vv.offsetTop)}px`); }
      else { el.style.removeProperty("--tvc-h"); el.style.removeProperty("--tvc-top"); }
      end.current?.scrollIntoView({ block: "end" });
    };
    fit(); vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc);
  }, [open]);
  if (HIDDEN.test(path)) return null;

  async function send(raw: string) {
    const message = raw.trim();
    if (!message || busy) return;
    setText(""); setBusy(true);
    setMsgs((x) => [...x, { role: "user", text: message }]);
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId: convId.current ?? undefined, message, lang, country, page: path, localized: !!m }) });
      if (r.status === 429) { setMsgs((x) => [...x, { role: "assistant", text: String(t.rate) }]); return; }
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { conversationId: string; reply: string; ctas: Cta[]; urgency: string };
      convId.current = d.conversationId;
      try { localStorage.setItem(KEY, d.conversationId); } catch { /* ignore */ }
      if (d.urgency === "emergency") setSos(true);
      setMsgs((x) => [...x, { role: "assistant", text: d.reply, ctas: d.ctas }]);
    } catch { setMsgs((x) => [...x, { role: "assistant", text: String(t.err) }]); }
    finally { setBusy(false); }
  }
  const clicked = (key: string) => {
    if (!convId.current) return;
    fetch("/api/chat/event", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId: convId.current, key }), keepalive: true }).catch(() => {});
  };

  const launcher = <button ref={launcherRef} type="button" className="tvc-fab" aria-haspopup="dialog" inert={open} style={open ? {opacity:0} : !resultHelp && obstructsAction ? {visibility:"hidden"} : undefined} aria-label={String(t.open)} onClick={() => setOpen(true)}><MessageCircle aria-hidden size={29} fill="white" /><PawPrint className="chat-paw" aria-hidden size={22} fill="currentColor" />
    {(resultHelp || !compact) && !path.includes("/veterinaire/") && !path.includes("/reserver/") && !msgs.length && <span>{t.fab}</span>}</button>;
  return (
    <>
      <style>{CSS}</style>
      {resultHelp ? createPortal(<div id="chat-entry">{launcher}</div>, resultHelp) : !covered && <div id="chat-entry">{launcher}</div>}
      {open && (
        <><button className="tvc-back" aria-label={String(t.close)} tabIndex={-1} onClick={() => setOpen(false)} />
        <section ref={panel} className="tvc-panel" role="dialog" aria-label={String(t.title)}>
          <div className="tvc-head"><b>{t.title}</b><button className="tvc-x" aria-label={String(t.close)} onClick={() => setOpen(false)}>×</button></div>
          <div className="tvc-notice">{t.notice}</div>
          {sos && <div className="tvc-sos" role="alert">{t.emergency}</div>}
          <div className="tvc-msgs" aria-live="polite">
            <div className="tvc-m a">{t.fab}</div>
            {msgs.length === 0 && <div className="tvc-chips">{(t.chips as string[]).map((c) => <button key={c} className="tvc-chip" onClick={() => send(c)}>{c}</button>)}</div>}
            {msgs.map((x, i) => (
              <div key={i} style={{ display: "contents" }}>
                <div className={`tvc-m ${x.role === "user" ? "u" : "a"}`}>{x.text}</div>
                {x.ctas && x.ctas.length > 0 && (
                  <div className="tvc-ctas">{x.ctas.map((c, j) => (
                    <a key={c.key} className={`tvc-cta${j ? " s" : ""}`} href={c.url} onClick={() => clicked(c.key)}>{c.label}</a>
                  ))}</div>
                )}
              </div>
            ))}
            {busy && <div className="tvc-dots" aria-hidden>…</div>}
            <div ref={end} />
          </div>
          <form className="tvc-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder={String(t.ph)} maxLength={1000} aria-label={String(t.ph)} />
            <button className="tvc-send" disabled={busy || !text.trim()}>{t.send}</button>
          </form>
        </section></>
      )}
    </>
  );
}
