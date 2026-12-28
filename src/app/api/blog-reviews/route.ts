import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { DRAFT_LANGS, readDraft } from "@/lib/drafts";
import { addReview, cleanNote, latestFor, reviewerOf, reviewsOf } from "@/lib/draft-reviews";

export const dynamic = "force-dynamic";
const SLUG = /^[a-z0-9-]{1,160}$/;
const target = (lang: unknown, slug: unknown) => {
  if (typeof lang !== "string" || typeof slug !== "string" || !DRAFT_LANGS.includes(lang) || !SLUG.test(slug)) throw new HttpError(400, "bad draft");
  return { lang, slug };
};

/**
 * GET /api/blog-reviews?lang=fr&slug=… — the state of a draft (latest decision, by whom) and, when the caller is
 * signed in, whether their account may review (a vet approved on Televet) and under which name.
 */
export const GET = handle(async (req) => {
  const q = new URL(req.url).searchParams, { lang, slug } = target(q.get("lang"), q.get("slug"));
  const user = req.headers.get("authorization") ? await userFromRequest(req) : null;
  // a visitor gets the state kept for a minute (no read of the database per view); a signed-in account, the state as it is now
  const review = user ? await latestFor(adminClient(), lang, slug) : (await reviewsOf(lang)).get(slug) ?? null;
  const reviewer = user ? await reviewerOf(adminClient(), user.id) : null;
  return json({ review, me: user ? { can: !!reviewer, name: reviewer?.name ?? null } : null });
});

/**
 * POST /api/blog-reviews { lang, slug, status: "approved" | "changes", note? } — a Televet vet approves a draft or asks
 * for a correction (a note is then required). Nothing is published here: approved drafts are moved to the blog by the
 * repository's job, at the next publication, and only while their text is still the one that was approved.
 */
export const POST = handle(async (req) => {
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in");
  const b = (await req.json().catch(() => ({}))) as { lang?: unknown; slug?: unknown; status?: unknown; note?: unknown };
  const { lang, slug } = target(b.lang, b.slug);
  if (b.status !== "approved" && b.status !== "changes") throw new HttpError(400, "bad status");
  const note = cleanNote(b.note);
  if (b.status === "changes" && !note) throw new HttpError(400, "note required");
  const db = adminClient(), reviewer = await reviewerOf(db, user.id);
  if (!reviewer) throw new HttpError(403, "not a vet");
  const draft = await readDraft(lang, slug);
  if (!draft) throw new HttpError(404, "no such draft");
  if (!/^[0-9a-f]{32}$/.test(draft.hash ?? "")) throw new HttpError(503, "drafts not rebuilt yet");
  // a draft that quotes an amount by hand is never published as it is: no approval for it, a correction can be asked
  if (b.status === "approved" && draft.held) throw new HttpError(409, "held");
  // the decision is tied to the text the site shows now (the fingerprint comes from the server, never from the caller)
  return json({ review: await addReview(db, { lang, slug, status: b.status, note, hash: draft.hash, userId: user.id, reviewer }) });
});
