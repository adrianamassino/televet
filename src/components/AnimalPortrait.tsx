export const PORTRAITS = ["dog", "cat", "rabbit", "rodent", "bird", "reptile", "equine"] as const;

const shapes = {
  dog: <><path fill="#edb479" d="M12 43Q9 11 36 11T60 43Q58 63 36 63T12 43"/><path fill="#995941" d="M25 14Q8 7 3 35Q2 54 15 45ZM47 14Q64 7 69 35Q70 54 57 45Z"/><path fill="white" d="M33 12L29 41Q14 57 36 62Q58 57 43 41L39 12Z"/></>,
  cat: <><path fill="#f3b16d" d="M11 40L10 6L28 19H44L62 6L61 40Q61 62 36 62T11 40"/><path fill="#ce784d" d="M27 19l4 10 2-10h2l2 13 3-13M11 41l12 4-11 2M61 41l-12 4 11 2"/><path stroke="currentColor" d="M20 49L4 46M20 52L6 55M52 49L68 46M52 52L66 55"/></>,
  rabbit: <><g fill="#fffaf7" stroke="#dacad3"><ellipse cx="24" cy="21" rx="8" ry="20"/><ellipse cx="48" cy="21" rx="8" ry="20"/><ellipse cx="36" cy="44" rx="23" ry="19"/></g><path stroke="#f6afbf" strokeWidth="6" strokeLinecap="round" d="M24 10v13M48 10v13"/></>,
  rodent: <><circle fill="#be8569" cx="16" cy="22" r="13"/><circle fill="#be8569" cx="56" cy="22" r="13"/><ellipse fill="#eac099" cx="36" cy="40" rx="29" ry="23"/><ellipse fill="white" cx="36" cy="52" rx="16" ry="11"/></>,
  bird: <><path fill="#58b9b8" d="M12 60V33Q12 10 36 10T60 33V60Z"/><circle fill="#fff4ce" cx="36" cy="40" r="22"/><path fill="#ed924c" d="M28 45Q36 35 44 45L36 56Z"/></>,
  reptile: <><path fill="#80c497" d="M9 35Q10 10 36 10T63 35Q75 60 36 60T9 35"/><path fill="#e1efac" d="M10 45Q36 56 62 45Q55 61 36 61T10 45"/></>,
  equine: <><path fill="#b27551" d="M19 30L15 5L30 17H42L57 5L53 30L50 57H22Z"/><ellipse fill="#ffdbbb" cx="36" cy="54" rx="16" ry="12"/><path fill="#754632" d="M19 26Q25 6 50 14Q39 29 19 26"/></>,
};

export function AnimalPortrait({ code }: { code: typeof PORTRAITS[number] }) {
  return <svg className="animal-art" viewBox="0 0 72 72" width="72" height="72" aria-hidden>
    {shapes[code]}
    <g fill="currentColor">
      <circle cx="26" cy="37" r="3"/><circle cx="46" cy="37" r="3"/>
      {!["bird", "reptile", "equine"].includes(code) && <path d="M31 45Q36 42 41 45Q36 55 31 45"/>}
    </g>
    <path stroke="#f690a3" strokeWidth="4" strokeLinecap="round" d="M19 43h3M50 43h3"/>
  </svg>;
}
