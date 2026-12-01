"use client";
import { useEffect, useState } from "react";
import { AS_CLINIC, actingAsClinic } from "@/lib/auth-client";

/** Shown only in the tab opened by "enter as this clinic": makes it obvious whose account is on screen, and how to leave. */
export function AsClinicBanner() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => setName(actingAsClinic()), []);
  if (!name) return null;
  const leave = () => { try { window.sessionStorage.removeItem(AS_CLINIC); window.sessionStorage.removeItem("tv-as-clinic-session"); } catch { /* ignore */ } window.close(); window.location.replace("/admin"); };
  return (
    <div role="status" style={{ position: "sticky", top: 0, zIndex: 1000, background: "#7a1f1f", color: "#fff", padding: "8px 14px", font: "600 14px system-ui, sans-serif", display: "flex", gap: 12, alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
      <span>Admin Televet · stai vedendo il sito come «{name}». Ogni modifica è reale.</span>
      <button onClick={leave} style={{ font: "inherit", background: "#fff", color: "#7a1f1f", border: 0, borderRadius: 8, padding: "5px 12px", cursor: "pointer" }}>Esci dalla clinica</button>
    </div>
  );
}
