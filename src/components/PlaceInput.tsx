"use client";
import { useEffect, useId, useRef, useState } from "react";

type Opt = { label: string; value: string };
const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * The place field of the search bars, with suggestions while typing (Adriana, 29/12/2026): first the towns of the directory of
 * this country (given by the page, no request), then, from three letters on, places from /api/places (streets, districts, post codes).
 * Without JavaScript it is a plain field: the form works the same.
 */
export default function PlaceInput({ name = "q", defaultValue = "", placeholder, country, lang, towns }: { name?: string; defaultValue?: string; placeholder: string; country: string; lang: string; towns: string[] }) {
  const [text, setText] = useState(defaultValue), [remote, setRemote] = useState<Opt[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(-1);
  const input = useRef<HTMLInputElement>(null), id = useId(), typed = useRef(false);
  const q = norm(text.trim());
  const local: Opt[] = q.length >= 2 ? towns.filter((t) => norm(t).startsWith(q)).concat(towns.filter((t) => !norm(t).startsWith(q) && norm(t).includes(q))).slice(0, 5).map((t) => ({ label: t, value: t })) : [];
  useEffect(() => {
    if (!typed.current || q.length < 3) { setRemote([]); return; }
    const ctl = new AbortController();
    const h = setTimeout(() => {
      fetch(`/api/places?q=${encodeURIComponent(text.trim())}&country=${country.toUpperCase()}&lang=${lang}`, { signal: ctl.signal }).then((r) => r.json())
        .then((j: { places?: { label: string; city?: string; postcode?: string }[] }) => setRemote((j.places ?? []).map((p) => ({ label: p.label, value: p.label })).filter((o) => o.label)))
        .catch(() => { /* typing went on, or the place service did not answer: the towns of the directory are still offered */ });
    }, 350);
    return () => { clearTimeout(h); ctl.abort(); };
  }, [text, q, country, lang]);
  const seen = new Set<string>(), opts = [...local, ...remote].filter((o) => { const k = norm(o.label); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 7);
  const show = open && opts.length > 0;
  const choose = (o: Opt) => { setText(o.value); setOpen(false); setAt(-1); const el = input.current; if (el) { el.value = o.value; el.form?.requestSubmit(); } };
  return (
    <span className="pl-wrap">
      <input ref={input} name={name} type="search" value={text} maxLength={80} aria-label={placeholder} placeholder={placeholder} autoComplete="off" role="combobox" aria-expanded={show} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={show && at >= 0 ? `${id}-${at}` : undefined}
        onChange={(e) => { typed.current = true; setText(e.target.value); setOpen(true); setAt(-1); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % opts.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setAt((at - 1 + opts.length) % opts.length); }
          else if (e.key === "Enter" && at >= 0) { e.preventDefault(); choose(opts[at]); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      {show && <ul className="pl-list" id={`${id}-list`} role="listbox">
        {opts.map((o, i) => <li key={o.label} id={`${id}-${i}`} role="option" aria-selected={i === at} className={i === at ? "on" : undefined} onMouseDown={(e) => { e.preventDefault(); choose(o); }}>{o.label}</li>)}
      </ul>}
    </span>
  );
}
