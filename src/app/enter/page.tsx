"use client";
import { useEffect, useState } from "react";
import { AS_CLINIC, supabaseBrowser } from "@/lib/auth-client";

/**
 * Landing page of "enter as this clinic" (admin). Opened in its own tab: the clinic's session is kept in this tab only,
 * the staff member's own session in the other tabs is left untouched.
 */
export default function Enter() {
  const [msg, setMsg] = useState("Accesso alla clinica in corso…");
  useEffect(() => {
    const q = new URLSearchParams(window.location.hash.slice(1)), token = q.get("t"), next = q.get("next") ?? "/", name = q.get("n") ?? "clinica";
    window.history.replaceState(null, "", "/enter");
    if (!token || !next.startsWith("/") || next.startsWith("//")) { setMsg("Link non valido."); return; }
    window.sessionStorage.setItem(AS_CLINIC, name);
    supabaseBrowser().auth.verifyOtp({ token_hash: token, type: "magiclink" }).then(({ error }) => {
      if (error) { window.sessionStorage.removeItem(AS_CLINIC); setMsg("Il link è scaduto o è già stato usato. Chiudi questa scheda, torna nell'admin e clicca di nuovo \"Entra come questa clinica\"."); }
      else window.location.replace(next);
    });
  }, []);
  return <main style={{ maxWidth: 520, margin: "18vh auto", padding: 24, fontFamily: "system-ui, sans-serif", textAlign: "center" }}><meta name="robots" content="noindex" /><p>{msg}</p></main>;
}
