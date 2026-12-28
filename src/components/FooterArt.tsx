/** Decorative crops from the approved footer. CSS loads only the artwork for this viewport. */
export function FooterCompanions() {
  return <div className="foot-companions" aria-hidden>
    <span className="foot-pair" />
    <span className="foot-bird" />
  </div>;
}

export function FooterTrail() {
  return <div className="foot-trail" aria-hidden>
    <span className="foot-sleep" />
    <span className="foot-paw" />
    <svg className="foot-wave" viewBox="0 0 430 44" preserveAspectRatio="none" fill="var(--foot-light)">
      <path d="M0 16C78-10 110 12 156 28S235 36 266 31C316 23 347-9 430 8V44H0Z" />
    </svg>
    <span className="foot-walk" />
  </div>;
}
