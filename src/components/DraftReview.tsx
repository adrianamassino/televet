"use client";
import { useCallback, useEffect, useState } from "react";
import { signInWithEmail, signInWithProvider, supabaseBrowser } from "@/lib/auth-client";
import { REVIEW_COPY } from "@/lib/draft-review-copy";
import { pick } from "@/lib/pick";

type Review = { status: "approved" | "changes"; note: string | null; reviewer_name: string; created_at: string; content_hash?: string };
type Me = { can: boolean; name: string | null };
const box = { background: "var(--mist)", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 18px", color: "var(--ink)", margin: "28px 0" } as const;

/**
 * The review box under a blog draft: what was decided so far and, for a vet signed in with their Televet account, the
 * two decisions (approve, ask for a correction). Approving publishes nothing here: the draft is moved to the blog by the
 * repository's job at the next publication, and the box says so.
 * `hash` is the fingerprint of the text shown: an approval given to another text is shown as needing a new review.
 * `held`: the draft quotes an amount by hand, so it cannot be approved yet (a correction can be asked).
 */
export default function DraftReview({ lang, country, slug, hash, held }: { lang: string; country: string; slug: string; hash: string; held: boolean }) {
  const C = pick(REVIEW_COPY, lang, country);
  const [review, setReview] = useState<Review | null>(null), [me, setMe] = useState<Me | null>(null), [token, setToken] = useState<string | null>(null), [ready, setReady] = useState(false);
  const [note, setNote] = useState(""), [email, setEmail] = useState(""), [pass, setPass] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [err, setErr] = useState("");
  const at = `/api/blog-reviews?lang=${encodeURIComponent(lang)}&slug=${encodeURIComponent(slug)}`;

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().auth.getSession();
    const t = data.session?.access_token ?? null;
    setToken(t);
    try {
      const r = await fetch(at, { headers: t ? { authorization: `Bearer ${t}` } : {} });
      if (r.ok) { const j = (await r.json()) as { review: Review | null; me: Me | null }; setReview(j.review); setMe(j.me); }
    } catch { /* the state of the draft is shown when it can be read; the text above stays readable either way */ }
    setReady(true);
  }, [at]);
  useEffect(() => { load(); }, [load]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await signInWithEmail(email.trim(), pass);
    if (error) setErr(C.wrong); else { setPass(""); await load(); }
    setBusy(false);
  }
  async function decide(status: "approved" | "changes") {
    setErr(""); setMsg("");
    if (status === "changes" && !note.trim()) { setErr(C.needNote); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/blog-reviews", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token ?? ""}` }, body: JSON.stringify({ lang, slug, status, note }) });
      if (!r.ok) throw new Error(String(r.status));
      setReview(((await r.json()) as { review: Review }).review); setNote(""); setMsg(C.sent);
    } catch { setErr(C.err); }
    setBusy(false);
  }
  const day = (s: string) => new Date(s).toLocaleDateString(`${lang}-${country.toUpperCase()}`, { day: "numeric", month: "long", year: "numeric" });

  return (
    <section style={box} aria-labelledby="draft-review-h">
      <h2 id="draft-review-h" style={{ marginTop: 0 }}>{C.h}</h2>
      {!ready ? null : !review ? <p>{C.none}</p>
        : review.status === "approved" ? <p><strong>{C.approvedBy(review.reviewer_name, day(review.created_at))}</strong> {review.content_hash === hash ? C.willPublish : C.outdated}</p>
        : <><p><strong>{C.changesBy(review.reviewer_name, day(review.created_at))}</strong></p>{review.note && <blockquote style={{ whiteSpace: "pre-wrap" }}>{review.note}</blockquote>}</>}
      {ready && !token && (
        <>
          <p>{C.signin}</p>
          <p><button type="button" className="btn btn-ghost" onClick={() => signInWithProvider("google", window.location.pathname)}>{C.google}</button></p>
          <form onSubmit={signIn} style={{ display: "grid", gap: 10, maxWidth: 420 }}>
            <label>{C.email}<input className="field" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>{C.password}<input className="field" type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} /></label>
            <button className="btn" disabled={busy}>{C.login}</button>
          </form>
        </>
      )}
      {ready && token && me && !me.can && <p>{C.notVet}</p>}
      {ready && token && me?.can && (
        <>
          <p>{C.as(me.name ?? "")}</p>
          <label>{C.note}<textarea className="field" rows={4} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 96 }} /></label>
          {held && <p>{C.held}</p>}
          <p style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
            {!held && <button type="button" className="btn" disabled={busy} onClick={() => decide("approved")}>{C.approve}</button>}
            <button type="button" className={held ? "btn" : "btn btn-ghost"} disabled={busy} onClick={() => decide("changes")}>{C.change}</button>
          </p>
          {!held && <p><small>{C.consent}</small></p>}
        </>
      )}
      {msg && <p role="status"><strong>{msg}</strong></p>}
      {err && <p role="alert" className="alert">{err}</p>}
    </section>
  );
}
