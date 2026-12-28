"use client";
import { useEffect, useMemo, useState } from "react";
import { brazilian } from "@/lib/brazilian";
import { voseo } from "@/lib/voseo";
import { supabaseBrowser } from "@/lib/auth-client";

/**
 * "Choose a new password" page: where the link of the password-reset e-mail lands (asked from the mobile apps' sign-in screen).
 * Supabase adds the recovery session to the address; the page then saves the new password.
 * Set-up: this address must be allowed in Supabase → Authentication → URL configuration → Redirect URLs.
 */
const T: Record<string, Record<string, string>> = {
  fr: { title: "Nouveau mot de passe", p: "Choisissez un nouveau mot de passe pour votre compte Televet.", pass: "Nouveau mot de passe (8 caractères minimum)", again: "Répétez le mot de passe", save: "Enregistrer", saving: "Un instant…", short: "Le mot de passe doit contenir au moins 8 caractères.", diff: "Les deux mots de passe ne sont pas identiques.", done: "Mot de passe modifié", doneP: "Vous pouvez revenir à l'application et vous connecter avec votre nouveau mot de passe.", bad: "Ce lien n'est plus valable. Demandez-en un nouveau depuis l'écran de connexion (« Mot de passe oublié ? »).", err: "Un problème est survenu : " },
  it: { title: "Nuova password", p: "Scegli una nuova password per il tuo account Televet.", pass: "Nuova password (minimo 8 caratteri)", again: "Ripeti la password", save: "Salva", saving: "Un momento…", short: "La password deve avere almeno 8 caratteri.", diff: "Le due password non coincidono.", done: "Password modificata", doneP: "Puoi tornare all'app e accedere con la nuova password.", bad: "Questo link non è più valido. Chiedine uno nuovo dalla schermata di accesso («Password dimenticata?»).", err: "Si è verificato un problema: " },
  en: { title: "New password", p: "Choose a new password for your Televet account.", pass: "New password (8 characters minimum)", again: "Repeat the password", save: "Save", saving: "One moment…", short: "The password must be at least 8 characters long.", diff: "The two passwords don't match.", done: "Password changed", doneP: "You can go back to the app and sign in with your new password.", bad: "This link is no longer valid. Ask for a new one from the sign-in screen (\"Forgot your password?\").", err: "Something went wrong: " },
  es: { title: "Nueva contraseña", p: "Elige una nueva contraseña para tu cuenta de Televet.", pass: "Nueva contraseña (mínimo 8 caracteres)", again: "Repite la contraseña", save: "Guardar", saving: "Un momento…", short: "La contraseña debe tener al menos 8 caracteres.", diff: "Las dos contraseñas no coinciden.", done: "Contraseña cambiada", doneP: "Puedes volver a la app y entrar con tu nueva contraseña.", bad: "Este enlace ya no es válido. Pide uno nuevo desde la pantalla de acceso («¿Olvidaste tu contraseña?»).", err: "Hubo un problema: " },
  pl: { title: "Nowe hasło", p: "Wybierz nowe hasło do swojego konta Televet.", pass: "Nowe hasło (minimum 8 znaków)", again: "Powtórz hasło", save: "Zapisz", saving: "Chwileczkę…", short: "Hasło musi mieć co najmniej 8 znaków.", diff: "Hasła nie są takie same.", done: "Hasło zmienione", doneP: "Możesz wrócić do aplikacji i zalogować się nowym hasłem.", bad: "Ten link jest już nieważny. Poproś o nowy na ekranie logowania („Nie pamiętasz hasła?”).", err: "Coś poszło nie tak: " },
  pt: { title: "Nova palavra-passe", p: "Escolha uma nova palavra-passe para a sua conta Televet.", pass: "Nova palavra-passe (mínimo de 8 caracteres)", again: "Repita a palavra-passe", save: "Guardar", saving: "Um momento…", short: "A palavra-passe deve ter pelo menos 8 caracteres.", diff: "As duas palavras-passe não coincidem.", done: "Palavra-passe alterada", doneP: "Pode voltar à aplicação e iniciar sessão com a nova palavra-passe.", bad: "Este link expirou. Peça um novo no ecrã de início de sessão («Esqueceu-se da palavra-passe?»).", err: "Ocorreu um erro: " },
  de: { title: "Neues Passwort", p: "Wählen Sie ein neues Passwort für Ihr Televet-Konto.", pass: "Neues Passwort (mindestens 8 Zeichen)", again: "Passwort wiederholen", save: "Speichern", saving: "Einen Moment…", short: "Das Passwort muss mindestens 8 Zeichen lang sein.", diff: "Die beiden Passwörter stimmen nicht überein.", done: "Passwort geändert", doneP: "Sie können zur App zurückkehren und sich mit Ihrem neuen Passwort anmelden.", bad: "Dieser Link ist nicht mehr gültig. Fordern Sie auf dem Anmeldebildschirm einen neuen an („Passwort vergessen?“).", err: "Etwas ist schiefgelaufen: " },
  nl: { title: "Nieuw wachtwoord", p: "Kies een nieuw wachtwoord voor uw Televet-account.", pass: "Nieuw wachtwoord (minimaal 8 tekens)", again: "Herhaal het wachtwoord", save: "Opslaan", saving: "Een ogenblik…", short: "Het wachtwoord moet minstens 8 tekens lang zijn.", diff: "De twee wachtwoorden komen niet overeen.", done: "Wachtwoord gewijzigd", doneP: "U kunt terug naar de app en inloggen met uw nieuwe wachtwoord.", bad: "Deze link is niet meer geldig. Vraag een nieuwe aan via het inlogscherm (‘Wachtwoord vergeten?’).", err: "Er ging iets mis: " },
};
T["pt-BR"] = brazilian(T.pt); // a phone set to Brazilian Portuguese reads "senha", not "palavra-passe"
T["es-AR"] = voseo(T.es); // Argentina reads the Spanish texts in rioplatense Spanish
const field: React.CSSProperties = { width: "100%", minHeight: 50, borderRadius: 14, border: "1.5px solid #dce8fb", padding: "0 14px", font: "16px var(--body)", color: "#16275f", boxSizing: "border-box" };
const label: React.CSSProperties = { display: "block", margin: "14px 0 6px", font: "500 14px var(--body)", color: "#16275f" };

export default function ResetPassword() {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [lang, setLang] = useState("en"), [state, setState] = useState<"wait" | "form" | "bad" | "done">("wait");
  const [a, setA] = useState(""), [b, setB] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search), h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const l = (q.get("lang") ?? navigator.language ?? "en").slice(0, 2).toLowerCase(); setLang(l === "pt" && /^pt-br/i.test(navigator.language ?? "") ? "pt-BR" : T[l] ? l : "en");
    if (h.get("error") || q.get("error")) { setState("bad"); return; }
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => { if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "INITIAL_SESSION")) setState((s) => (s === "done" ? s : "form")); });
    // the recovery session is read from the address a moment after the page opens; with no session after a while the link is not usable
    const timer = setTimeout(() => sb.auth.getSession().then(({ data }) => setState((s) => (s !== "wait" ? s : data.session ? "form" : "bad"))), 2500);
    return () => { sub.subscription.unsubscribe(); clearTimeout(timer); };
  }, [sb]);
  const t = T[lang];
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    if (a.length < 8) return setMsg(t.short);
    if (a !== b) return setMsg(t.diff);
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: a });
    setBusy(false);
    if (error) return setMsg(t.err + error.message);
    await sb.auth.signOut().catch(() => {}); // the recovery session has done its job
    setState("done");
  }
  return (
    <main style={{ minHeight: "100vh", background: "var(--care-wash)", padding: "28px 16px 40px", fontFamily: "var(--body)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <p style={{ textAlign: "center", margin: 0 }}><img src="/logo.svg" alt="Televet" style={{ height: 34, width: "auto" }} /></p>
      <section style={{ maxWidth: 460, margin: "22px auto 0", background: "#fff", borderRadius: 18, padding: 24, border: "1px solid var(--tp-line)", boxShadow: "var(--tp-shadow)" }}>
        <h1 style={{ margin: "0 0 10px", color: "#0b1f5c", font: "700 24px/1.2 var(--display)" }}>{state === "done" ? t.done : t.title}</h1>
        {state === "wait" && <p role="status" style={{ color: "#4a5a8a" }}>…</p>}
        {state === "bad" && <p role="alert" style={{ color: "#b3261e", maxWidth: "none" }}>{t.bad}</p>}
        {state === "done" && <p style={{ color: "#4a5a8a", maxWidth: "none" }}>{t.doneP}</p>}
        {state === "form" && (
          <form onSubmit={save}>
            <p style={{ color: "#4a5a8a", margin: 0, maxWidth: "none" }}>{t.p}</p>
            <label style={label} htmlFor="np1">{t.pass}</label><input id="np1" style={field} type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} />
            <label style={label} htmlFor="np2">{t.again}</label><input id="np2" style={field} type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} />
            {msg && <p role="alert" style={{ color: "#b3261e", fontSize: 15, margin: "12px 0 0", maxWidth: "none" }}>{msg}</p>}
            <button disabled={busy} style={{ width: "100%", minHeight: 52, marginTop: 18, border: 0, borderRadius: 14, background: "var(--tp-cobalt)", color: "#fff", font: "600 17px var(--body)", cursor: "pointer", opacity: busy ? 0.6 : 1 }}>{busy ? t.saving : t.save}</button>
          </form>
        )}
      </section>
    </main>
  );
}
