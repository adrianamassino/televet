export const PORTRAITS = ["dog", "cat", "rabbit", "rodent", "bird", "reptile", "equine"] as const;

export function portraitCode(code: string) {
  const key = code === "horse" ? "equine" : code;
  return PORTRAITS.find(item => item === key);
}

export function PetPortrait({ species }: { species: string }) {
  const code = portraitCode(species);
  return code ? <AnimalPortrait code={code} /> : null;
}

export function AnimalPortrait({ code }: { code: typeof PORTRAITS[number] }) {
  if (code !== "rodent") return <img className="animal-art" src={`/illus/tech-soft-pastel/${code}.webp`} alt="" width={72} height={58} loading="lazy" />;
  return <svg className="animal-art" viewBox="0 0 72 72" width="72" height="72" aria-hidden>
    <><circle fill="#be8569" cx="16" cy="22" r="13"/><circle fill="#be8569" cx="56" cy="22" r="13"/><ellipse fill="#eac099" cx="36" cy="40" rx="29" ry="23"/><ellipse fill="white" cx="36" cy="52" rx="16" ry="11"/></>
    <g fill="currentColor">
      <circle cx="26" cy="37" r="3"/><circle cx="46" cy="37" r="3"/>
      <path d="M31 45Q36 42 41 45Q36 55 31 45"/>
    </g>
    <path stroke="#f690a3" strokeWidth="4" strokeLinecap="round" d="M19 43h3M50 43h3"/>
  </svg>;
}
