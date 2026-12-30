"use client";
import { useEffect, useMemo, useState } from "react";

type Slot = { start: string; day: string };
/** The free times of a vet for one consultation, two weeks at a time: a day, then a time. `skip`: times not to offer. */
export default function PickSlot({ serviceId, practitionerId, lang, timezone, skip = [], labels, value, onPick }: { serviceId: string; practitionerId: string; lang: string; timezone?: string; skip?: string[]; labels: { day: string; none: string; more: string; wait: string }; value: string; onPick: (start: string) => void }) {
  const [slots, setSlots] = useState<Slot[] | null>(null), [offset, setOffset] = useState(0), [day, setDay] = useState("");
  const dayName = (iso: string) => new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", timeZone: timezone }).format(new Date(iso));
  const hour = (iso: string) => new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(iso));
  const skipKey = skip.map((x) => new Date(x).toISOString()).join("|");
  useEffect(() => {
    setSlots(null); onPick("");
    const from = new Date(Date.now() + offset * 14 * 86400000).toISOString().slice(0, 10), out = new Set(skipKey.split("|"));
    fetch(`/api/availability?service=${serviceId}&practitioner=${practitionerId}&from=${from}&days=14`).then((r) => r.json())
      .then((j: { slots?: Slot[] }) => { const list = (j.slots ?? []).filter((s) => !out.has(s.start)); setSlots(list); setDay(list[0]?.day ?? ""); })
      .catch(() => setSlots([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onPick is the caller's setter
  }, [offset, serviceId, practitionerId, skipKey]);
  const days = useMemo(() => [...new Set((slots ?? []).map((s) => s.day))], [slots]);
  return (
    <div className="pickslot">
      {slots === null ? <p aria-busy="true">{labels.wait}</p> : slots.length === 0 ? <p>{labels.none}</p> : <>
        <label className="label">{labels.day}</label>
        <select className="field" value={day} onChange={(e) => { setDay(e.target.value); onPick(""); }}>{days.map((d) => <option key={d} value={d}>{dayName(slots.find((s) => s.day === d)!.start)}</option>)}</select>
        <div className="propose-times">{slots.filter((s) => s.day === day).map((s) => <button key={s.start} type="button" className={`bk-t${value === s.start ? " on" : ""}`} aria-pressed={value === s.start} onClick={() => onPick(s.start)}>{hour(s.start)}</button>)}</div>
      </>}
      <p><button type="button" className="btn btn-quiet" onClick={() => setOffset(offset + 1)}>{labels.more} →</button></p>
    </div>
  );
}
