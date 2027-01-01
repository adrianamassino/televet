import { PetMark } from "./CareArt";
import { PetPortrait, portraitCode } from "./AnimalPortrait";
import { VI } from "@/components/VI";
import { CATEGORIES, COMMON, categoryOf, speciesName } from "@/lib/species";
import { hoursByDay, type PC } from "@/lib/profile-copy";

/** Small server components shared by the clinic and vet pages. */
export function Hours({ t, rules }: { t: PC; rules: { weekday: number; start_time: string; end_time: string }[] }) {
  const rows = hoursByDay(rules); const today = new Date().getDay();
  return <table className="hours"><tbody>{rows.map((r) => <tr key={r.day} className={r.day === today ? "today" : ""}><th scope="row">{t.days[r.day]}</th><td>{r.ranges || <span className="muted">{t.closed}</span>}</td></tr>)}</tbody></table>;
}

export function Chips({ items, map, icon }: { items: string[]; map?: Record<string, string>; icon?: string }) {
  return <ul className="chips">{items.map((k) => <li key={k}>{icon && <VI n={icon} size={22} />}{map?.[k] ?? k}</li>)}</ul>;
}

export const SPECIES_ICON: Record<string, string> = { dog: "dog", cat: "cat", rabbit: "rabbit", bird: "bird", ferret: "paw", horse: "paw", reptile: "turtle", rodent: "hamster", other: "paw" };
/** Icon of an animal, or of its category for animals added later (guinea pig → rodent…). */
export const speciesIcon = (k: string) => SPECIES_ICON[k] ?? SPECIES_ICON[categoryOf(k) ?? ""] ?? "paw";
/** Animals treated: common ones first, categories ("Rodents") or the chosen members ("Rodents (guinea pigs, hamsters)"). */
export function Animals({ lang, items }: { lang: string; items: string[] }) {
  const order = [...COMMON, ...CATEGORIES.flatMap((c) => [c.code, ...c.members]), "other"];
  const shown = items.filter((k) => !categoryOf(k) || !items.includes(categoryOf(k)!)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return <ul className="animal-tiles">{shown.map((k) => {
    const code = portraitCode(k);
    return <li key={k} data-pet={code}>
      {code === "rodent" ? <PetPortrait species={k} /> : code ? <PetMark code={code} /> : <span className="ico"><VI n={speciesIcon(k)} size={40} /></span>}
      {speciesName(k, lang, true)}
    </li>;
  })}</ul>;
}

const modeIcons = { video: "monitor", home: "housePaw", clinic: "clinic", expertise: "stethoscope" };

/** Let the practice pick the right practitioner for a mode. A personal profile keeps its own vet. */
export function ProfileModes({ services, t, mode, booking }: {
  services: { type: string }[]; t: PC; mode: string; booking?: string;
}) {
  const available = Object.entries(modeIcons).filter(([type]) => services.some(s => s.type === type));
  if (!available.length) return null;
  return <ul className="profile-modes">{available.map(([type, icon]) => {
    const label = <><VI n={icon} size={22} />{t.types[type]}</>;
    return <li key={type} data-mode={type}>
      {booking ? <a href={booking + type} data-selected={mode === type} aria-label={t.book + " · " + t.types[type]}>{label}</a> : <span>{label}</span>}
    </li>;
  })}</ul>;
}

export function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={id} className="profile-section"><h2>{title}</h2>{children}</section>;
}

export { Avatar } from "./ProfileAvatar";

export const mapsUrl = (q: string) => `https://www.openstreetmap.org/search?query=${encodeURIComponent(q)}`;
