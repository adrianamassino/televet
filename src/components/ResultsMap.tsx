"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export type MapPoint = { id: string; n: number; name: string; lat: number; lng: number; href: string; sub?: string };

/**
 * Map of the clinics in the search results (OpenStreetMap tiles). Numbered pins match the numbers on the cards;
 * a tap on a pin brings its card into view. Only clinics are shown: a home-visit vet's own address is not a place to go.
 */
export default function ResultsMap({ points, label }: { points: MapPoint[]; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("leaflet").Map | undefined, gone = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (gone || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
      const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
      const marks = points.map((p) => {
        const m = L.marker([p.lat, p.lng], { title: p.name, keyboard: true, icon: L.divIcon({ className: "sr-pin", html: `<span><b>${p.n}</b></span>`, iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30] }) }).addTo(map!);
        m.bindPopup(`<b>${esc(p.name)}</b>${p.sub ? `<br>${esc(p.sub)}` : ""}<br><a href="${esc(p.href)}">→</a>`);
        m.on("click", () => { const card = document.getElementById(p.id); document.querySelectorAll(".rs-card.lit").forEach((c) => c.classList.remove("lit")); card?.classList.add("lit"); if (window.matchMedia("(min-width: 901px)").matches) card?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
        return m;
      });
      if (marks.length === 1) map.setView(marks[0].getLatLng(), 14); else map.fitBounds(L.featureGroup(marks).getBounds().pad(0.2), { maxZoom: 15 });
    })();
    return () => { gone = true; map?.remove(); };
  }, [points]);
  return <div ref={el} className="sr-map" role="region" aria-label={label} />;
}
