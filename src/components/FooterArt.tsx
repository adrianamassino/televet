import { PawPrint } from "lucide-react";
import { HeartLine, PetMark, Stride } from "./CareArt";

export function FooterCompanions() {
  return <div className="foot-companions" aria-hidden>
    <svg className="foot-hill" viewBox="0 0 400 72" preserveAspectRatio="none">
      <path d="M0 72C84 49 75 13 169 39S323 49 400 8V72" fill="var(--foot-light)" />
      <path d="M90 72C174 43 245 84 295 49S366 17 400 2V72" fill="var(--care-blush)" />
    </svg>
    <div className="foot-pair"><PetMark code="rabbit"/><PetMark code="cat"/><HeartLine /></div>
    <svg className="foot-bird" viewBox="0 0 135 100" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id="plumage" x2=".95" y2=".5">
          <stop stopColor="#b2f3ff"/><stop offset=".58" stopColor="#40bcf4"/><stop offset="1" stopColor="#1473ba"/>
        </linearGradient>
        <linearGradient id="crown" x1="0" x2=".8" y2="1">
          <stop stopColor="#fff8d0"/><stop offset=".45" stopColor="#ffe17b"/><stop offset="1" stopColor="#fffde9"/>
        </linearGradient>
      </defs>
      <path d="M13 44 3 45m16-12L5 27m23-2-8-12" stroke="#fd8aba" strokeWidth="5"/>
      <path d="m93 58 16 31-22-20 13 29-34-30" fill="#287bbb" stroke="#0a4688" strokeWidth="2"/>
      <path d="M43 32C32 52 54 77 72 77c18 0 27-9 22-24L77 22Z" fill="url(#plumage)" stroke="#184777" strokeWidth="1.6"/>
      <path d="M51 46C34 39 34 8 55 5c20-4 31 12 30 31l-7-5-7 11-2-6q-8 12-18 10Z" fill="url(#crown)" stroke="#184777" strokeWidth="1.6"/>
      <path d="M40 23q-12 6-2 17l7-12Z" fill="#eca03f" stroke="#945036" strokeWidth="1.4"/>
      <path d="M40 25q3-4 6 0" stroke="#609ece" strokeWidth="4"/>
      <circle cx="53" cy="21" r="5.6" fill="white"/><circle cx="53" cy="21" r="4.3" fill="#102d60"/><circle cx="54" cy="19.6" r="1.45" fill="white"/>
      <path d="m50 33 4-2" stroke="#5777c8" strokeWidth="5"/>
      <path d="m56 39 1 1m5-4 1 1m-15 2h.5" stroke="#103e73" strokeWidth="2.8"/>
      <path d="M64 9q13 5 15 14M64 14q9 4 11 11m-10-5q4 2 6 7" stroke="#897654" strokeWidth="1.5"/>
      <path d="M72 29C58 52 83 65 105 74 98 57 98 29 72 29Z" fill="#acddf5" stroke="#184777" strokeWidth="1.8"/>
      <path d="M72 36q1 7 9 2 0 6 7 5M71 44q1 6 10 2 3 8 10 4m-15 3 18 12m-7-11 11 13" stroke="#27609b" strokeWidth="2.7"/>
      <path d="m60 73-3 7-7 2m7-2 1 4m18-9-3 7-7 3m7-3 1 4" stroke="#aa6638" strokeWidth="2.6"/>
    </svg>
  </div>;
}

export function FooterTrail() {
  return <div className="foot-trail" aria-hidden>
    <div className="foot-sleep"><HeartLine /></div>
    <svg className="foot-paw" viewBox="0 0 150 66" fill="none">
      <path d="M5 59Q27 21 86 31T107 29" stroke="white" strokeWidth="2.1" strokeLinecap="round" strokeDasharray="6 7" />
      <PawPrint x="108" y="2" width="36" height="36" strokeWidth="1.3" fill="white" color="white" transform="rotate(18 126 22)" />
    </svg>
    <svg className="foot-walk" viewBox="0 0 208 66" fill="white" color="white">
      <Stride cat />
      <path d="M105 41q5 1 12-2m6-1 6-2" stroke="white" strokeDasharray="5 6" fill="none"/>
      <path d="M130 36c13-8 4 12 21 9 26-4 45-30 30-30-5 0-9 5-9 5-9-24-25-3-7 12q14 11 34 0" fill="none" stroke="var(--care-stroke)" strokeWidth="3.3" strokeLinecap="round" />
    </svg>
  </div>;
}
