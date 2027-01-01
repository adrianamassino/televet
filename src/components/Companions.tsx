/** Decorative only. A practice's own photos stay in its identity block. */
export function HeartTrail() {
  return <svg className="heart-trail" viewBox="0 0 74 52" fill="none" aria-hidden="true">
    <path d="M3 43C21 42 57 21 45 12C38 6 32 17 31 19C30 3 14 2 15 15C16 26 43 50 71 36"
      stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export function SearchCompanions({ mode }: { mode: string }) {
  return <span aria-hidden="true" className="find-companions" data-art={mode}>
    <span className="companion-picture" />
    <HeartTrail />
  </span>;
}

/** The dog and its shadow fit in the unused space below the booking controls. */
export function BookingCompanion() {
  return <div className="booking-companion" aria-hidden="true">
    <svg className="booking-puppy" viewBox="0 0 240 102" width="240" height="102" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="130" cy="88" rx="63" ry="5" fill="#c6d6f7" />
      <path d="M6 80Q24 62 37 74T71 73" stroke="#748ed4" strokeDasharray="3 6" strokeWidth="2" />
      <g stroke="#325496" strokeWidth="2.4" fill="#ffdfb5">
        <path d="M99 62L113 79Q120 83 115 86H108L91 74M156 58L172 72Q177 72 177 77Q168 83 166 81L147 73" />
        <path className="puppy-tail" d="M92 57Q72 55 69 36Q68 30 73 35Q80 48 98 47" />
        <path fill="#fff3de" d="M161 44Q167 61 153 72L154 81Q161 82 159 87H147Q144 87 143 84L139 73Q124 70 106 73L98 84Q96 88 92 87H84Q80 85 85 81L89 79C81 66 83 43 105 45L132 46Q141 46 145 35" />
        <path fill="#ffadc7" d="M143 37L164 47L162 53Q150 51 140 43Z" />
        <circle cx="158" cy="55" r="3" fill="#ffd47f" strokeWidth="1.6" />
        <path fill="#fff3de" d="M148 36Q142 17 157 12Q174 7 181 27L192 26Q197 26 194 34Q189 48 168 47Q151 46 148 36Z" />
        <path className="puppy-ear" d="M154 16C146 11 133 26 130 38Q129 45 141 44Q155 42 155 26" />
        <path d="M181 38Q186 41 191 39" strokeWidth="1.6" />
        <path fill="#19376a" stroke="none" d="M189 27Q189 23 196 25Q200 27 195 32Q191 33 189 27" />
        <circle cx="173" cy="25" r="2.4" stroke="none" fill="#19376a" />
        <ellipse cx="171" cy="33" rx="4" ry="2.4" fill="#ffaeb9" stroke="none" />
      </g>
      <path className="puppy-heart" d="M207 24C206 21 196 9 203 6Q208 4 210 11C218 1 227 12 207 24Z" fill="#ffbad3" stroke="#e35a94" strokeWidth="2" />
      <path d="M82 32L76 23M90 29L89 21" stroke="#f382ac" strokeWidth="3" />
    </svg>
  </div>;
}
