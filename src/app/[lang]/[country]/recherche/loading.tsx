/**
 * Shown at once while the results are being prepared: the page answers the click immediately, the vets and their free
 * times arrive a moment later (Adriana, 29/12/2026). No text: it is the same in every language.
 */
export default function Loading() {
  return (
    <main className="rs rs-wait" aria-busy="true">
      <span className="rs-sk rs-sk-h1" /><span className="rs-sk rs-sk-p" />
      <span className="rs-sk rs-sk-bar" />
      {[0, 1, 2].map((i) => <div key={i} className="rs-sk-card"><span className="rs-sk rs-sk-av" /><div><span className="rs-sk rs-sk-l1" /><span className="rs-sk rs-sk-l2" /><span className="rs-sk rs-sk-l3" /></div></div>)}
    </main>
  );
}
