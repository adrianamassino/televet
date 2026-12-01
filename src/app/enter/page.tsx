"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/auth-client";

/** Landing page of "enter as this clinic" (admin): swaps the browser session for the clinic owner's, then opens the pro area. */
export default function Enter() {
  const [msg, setMsg] = useState("Accesso alla clinica in corso…");
  useEffect(() => {
    const q = new URLSearchParams(window.location.hash.slice(1)), token = q.get("t"), next = q.get("next") ?? "/";
    window.history.replaceState(null, "", "/enter");
    if (!token || !next.startsWith("/") || next.startsWith("//")) { setMsg("Link non valido."); return; }
    const sb = supabaseBrowser();
    sb.auth.signOut({ scope: "local" }).then(() => sb.auth.verifyOtp({ token_hash: token, type: "magiclink" })).then(({ error }) => {
      if (error) setMsg("Il link è scaduto o è già stato usato. Torna nell'admin e clicca di nuovo \"Entra come questa clinica\"."); else window.location.replace(next);
    });
  }, []);
  return <main style={{ maxWidth: 520, margin: "18vh auto", padding: 24, fontFamily: "system-ui, sans-serif", textAlign: "center" }}><meta name="robots" content="noindex" /><p>{msg}</p></main>;
}
