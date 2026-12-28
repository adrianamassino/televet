import { Bone, Brain, CalendarDays, Ellipsis, HeartPulse, PawPrint, Stethoscope, UserRoundPlus, Video } from "lucide-react";

const symbols = {
  compte: UserRoundPlus, calendrier: CalendarDays, visio: Video,
  consultation: Stethoscope, comportement: Brain, dermatologie: PawPrint,
  orthopedie: Bone, cardiologie: HeartPulse, autres: Ellipsis,
};

const outlines = {
  prevention: <><path d="M12 2C9 4 6 5 3.5 5v6c0 5 3.5 9 8.5 11 5-2 8.5-6 8.5-11V5C18 5 15 4 12 2Z" />
    <g stroke="none" fill="currentColor"><circle cx="8" cy="11" r="1.15"/><circle cx="10.6" cy="9" r="1.15"/><circle cx="13.4" cy="9" r="1.15"/><circle cx="16" cy="11" r="1.15"/><path d="M9 15Q12 8 15 15C16 18 13 16 12 16S8 18 9 15Z"/></g></>,
  nutrition: <><path d="M4 10Q12 13 20 10L23 19Q12 23 1 19ZM5 10Q4 6 8 6C9 3 12 3 13 5Q17 3 18 7Q20 7 19 10M9 8h.1m3-1h.1m3 1h.1" /></>,
  digestif: <path d="M10 2v3c0 5 5 4 4 8-1 3-4-1-8 0-3 1-4 4-4 8h3c0-4 2-5 5-3 6 5 13-1 11-8-1-4-5-3-7-5-1-1-1-2-1-3Z"/>,
  dentaire: <path d="M12 4C8 2 3 2 3 8c0 5 2 13 5 13 2 0 1-9 4-9s2 9 4 9c3 0 5-8 5-13 0-6-5-6-9-4Zm0 0 2 1"/>,
};

export type SymbolName = keyof typeof symbols | keyof typeof outlines;
export function CareSymbol({ name }: { name: SymbolName }) {
  if (name in symbols) {
    const Icon = symbols[name as keyof typeof symbols];
    return <Icon className={`care-symbol ${name}`} aria-hidden />;
  }
  return <svg className={`care-symbol ${name}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {outlines[name as keyof typeof outlines]}
  </svg>;
}

// Decorative, with the localized animal name provided by the surrounding link.
const pets = {
  dog: <g stroke="#ae4e0b" fill="#fff3db">
    <path d="M27 55H15C6 55 5 46 8 44q3-2 4 2c1 5 5 4 7 2 0-12 15-15 17-24C33 10 51 3 59 12l9-1c7-1 4 15-10 15l-5 1-2 11 3 13c6-1 8 6 3 6H27Z"/>
    <path d="M41 14c-14 3-9 15 0 15q8 0 4-14" fill="#ffd7a3"/>
    <path d="M23 49q5-13 13-6t0 9c6-1 7 3 6 5m1-14 4 9q5 0 5 5" fill="#ffe2b7"/>
    <path d="M50 17h.1m17-5 1 4 3-3" strokeWidth="3.5"/>
    <path d="M53 24q4 3 8 1" fill="none"/>
  </g>,
  cat: <g stroke="#424c82" fill="#fffbff">
    <path d="M20 40C3 32 8 11 14 12c6 2-8 13 9 22l6-3-2 10Z" fill="#deddf9"/>
    <path d="M21 45C14 21 41 35 44 26l-1-13q0-4 9 2l8-1q8-11 8-5l-1 11c8 10-1 16-8 16l-2 15q7 5 1 6h-6l-7-9-1 4q6 5 0 5h-6l-5-7-8 3q2 5-3 4H15c-5-1-2-8 6-12Z"/>
    <path d="M24 33q-1 12 5 7l4-9 4 8 4-9" fill="#e1dcf7" stroke="none"/>
    <path d="m47 17 2 2m14-3 1-2M46 42l-1 6M28 41l-3 7"/>
    <path d="M52 24h.1m11-2h.1" strokeWidth="3.5"/>
    <path d="M58 25h1m-2 3 2-1 2 1m5-2 8-2m-7 5 7 1m-25-3-8-1m8 4-7 2" strokeWidth="1.45" fill="none"/>
    <path d="M50 28h2m11-1h1" stroke="#fe97b2" strokeWidth="3"/>
  </g>,
  rabbit: <g stroke="#aa5016" fill="#fff5df">
    <path d="M18 48c-9-8-15 5-5 7l12 1M16 53c0-14 11-25 25-23l5-6C23 8 31 1 42 13l8 8C40 1 53-4 56 19c13 2 20 19 4 19l-4 1-2 12c11 4 5 7 2 6H23q-8 0-7-4Z"/>
    <path d="M25 47c2-13 20-7 14 5q9-1 8 5M46 45l5 11" fill="#ffe5bd"/>
    <path d="M36 10l10 11m4-13 3 10" stroke="#feaf90"/>
    <path d="M58 27h.1m10 3h.1" strokeWidth="3.5"/>
    <path d="M64 34h10m-9 2 7 3" strokeWidth="1.2"/>
  </g>,
  bird: <g stroke="#174abe" fill="#e7f6ff">
    <path d="M8 53c12-4 17-13 23-22C39 23 37 9 51 9q9 0 11 8l9 3-9 4C62 46 46 52 28 49c-12 7-22 8-20 4Z"/>
    <path d="M42 25Q32 24 22 45q21 0 26-15" fill="#b7e0ff" stroke="#548bea" strokeWidth="1.6"/>
    <path d="M53 17h.1" strokeWidth="4"/><path d="m36 50 3 5m7-6 4 5M55 24h1" />
  </g>,
  reptile: <g stroke="#24724c" fill="#fff8d8">
    <path d="M19 42c-9 12-1 16 7 4m26 0c1 12 12 10 7-3" fill="#cfeccc"/>
    <path d="M18 37C7 31 4 41 10 44c16 9 49 6 57-9 16-5 5-21-5-12l-8 12Z" fill="#e9fbdc"/>
    <path d="M15 38C21 9 50 11 60 36q-15 9-45 2Z" fill="#bde6c5"/>
    <path d="M25 23l12 5 13-6m-13 6-3 12m16-18 2 14" stroke="#77b887" strokeWidth="1.6" fill="none"/>
    <path d="M68 28h.1" strokeWidth="3.6"/>
  </g>,
  equine: <g stroke="#8e4124" fill="#fff1df">
    <path d="M70 55Q68 18 40 14C37 1 33 0 32 13L23 8l1 12-14 20q-6 10 5 12l17-9q7 0 9-5l5 18"/>
    <path d="M39 14C57 9 75 40 71 55Q58 48 52 32L53 42Q46 35 44 24" fill="#e9ae88"/>
    <path d="M39 17q-3 11-17 10l5-8-9 3q4-11 14-9" fill="#f3c299"/>
    <path d="M31 29h.1M15 44h.1" strokeWidth="4"/>
    <path d="M18 48q2 2 5-1m10-13 2 2" strokeWidth="1.6"/>
  </g>,
};

export function PetMark({ code }: { code: keyof typeof pets }) {
  return <svg className="pet-mark" viewBox="0 0 80 64" aria-hidden strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round">{pets[code]}</svg>;
}

export function HeartLine() {
  return <svg className="heart-line" viewBox="0 0 100 62" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" aria-hidden>
    <path d="M9 59c23-2 57-36 43-49-7-7-18-1-21 7C26 1 9 0 6 13-1 39 61 65 96 30"/>
  </svg>;
}

export function Stride({ cat = false }: { cat?: boolean }) {
  return <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M27 38 22 51l7 7h6q1-3-5-4l-2-5 10-9m18-3-2 14 4 7h7q1-3-5-5l1-15"/>
    <path d={cat
      ? "M21 32C4 31-4 6 1 4c4 0 3 19 21 21"
      : "M21 36C7 37-3 19 1 18c6 4 8 11 22 11"}/>
    <path d="M22 28c9-7 27 4 39-4l9-11 12 8-9 14-2 4 12 11 7 3q3 7-6 4L64 43Q48 48 36 42L18 53q3 6-2 6h-6l2-7 8-10q-3-9 2-14Z"/>
    {cat ? <>
      <path d="m65 21-1-11 9 5 7-1 6-7 1 12 6 6-4 5-11 2-5 6" />
      <path d="M85 22h1m4 5h6m-6 2 5 2"/>
    </> : <>
      <path d="M64 23C67 8 80 5 88 16l9-1q5 10-12 12l-10 9M76 14q-3 15-13 13t9-17" />
      <path d="M82 16h1m13 1h1" strokeWidth="3"/>
    </>}
  </g>;
}

export function PetTrail({ cat = false }: { cat?: boolean }) {
  return <div className="pet-trail" aria-hidden>
    <svg viewBox="0 0 460 66" fill="none">
      <path d="M2 42Q45 21 116 40T157 33Q153 46 180 38M275 41C340 14 333 70 458 28" stroke="#93b3eb" strokeWidth="1.7" strokeDasharray="4 5"/>
      <g transform="translate(184 0)" color={cat ? "#6d5f65" : "#b4550e"} fill={cat ? "#f5eeeb" : "#fff3db"}>
        <Stride cat={cat}/>
        {cat && <path d="M22 29c9-7 27 4 39-4q-3 9-9 8l-3 7-6-8-4 5-5-5-12 10Z" fill="#b3a5a2"/>}
      </g>
      <path d="M319 24q-20-11-11-15 5-1 8 4 5-10 9-3t-6 14Z" stroke="#f65c94" strokeWidth="2.5"/>
      {cat && <g color="#93b3eb"><PawPrint x="92" y="27" width="17" height="17" fill="currentColor"/><PawPrint x="346" y="32" width="17" height="17" fill="currentColor"/></g>}
    </svg>
  </div>;
}

export function HeroPair() {
  return <svg className="hero-pair" viewBox="0 0 118 140" aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="70" cy="93" rx="68" ry="48" fill="var(--care-ice)"/>
    <path d="M118 131Q92 117 44 140h74" fill="var(--care-blush)"/>
    <path d="M74 47C123 7 96-3 86 13 78-7 58-2 69 17Q85 43 118 49" stroke="var(--care-stroke)" strokeWidth="2.1"/>
    <g stroke="var(--care-video)" strokeWidth="1.85" fill="white">
      <path d="M29 130Q13 129 12 116Q8 124 17 130T37 134M25 134c-4-24 19-38 17-57Q31 54 54 55q7 0 13 8l12 3q1 10-16 11l-2 26 3 26q6 0 4 6H29Z"/>
      <path d="M45 60q-12 1-13 12 4 10 11 3l3-12M33 124q2-9 10-5t0 12q8-1 6 4m5-24 2 18q6 0 5 6" />
      <path d="M60 63h.1m17 4h.3" strokeWidth="3.3"/>
      <path d="M78 132q-15-3-7-25l-4-4q-5-5-4-17l9 5q6-3 12 0l8-5q1 11-2 14l-3 4q12 18 2 28ZM74 114l2 15m7-16-1 15m4 5c20-2 14-13 10-9q0 7-14 6Q66 130 69 135h13Z"/>
      <path d="M72 97h.1m11 0h.1m-6 3h1m-3 2 2-1 2 1" strokeWidth="2.5"/>
      <path d="M68 100l-8-1m8 4-7 1m26-4 8-1m-8 4 7 1" strokeWidth="1.25"/>
    </g>
  </svg>;
}
