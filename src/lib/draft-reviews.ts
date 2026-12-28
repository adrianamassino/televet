/**
 * Review of the blog drafts by Televet vets: who may decide, what was decided.
 * A vet approves a draft or asks for a correction (table blog_reviews: one line per decision, the latest one is the
 * draft's state). Approved drafts are published by the repository's job "Publish approved drafts"
 * (scripts/publish-approved.mjs), which moves their file to content/blog: the site never publishes by itself.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { kept } from "./kept";
import { adminClient } from "./supabase";

export type ReviewStatus = "approved" | "changes";
/** content_hash: the fingerprint of the draft's file when the decision was taken (an approval only holds for that text). */
export type Review = { lang: string; slug: string; status: ReviewStatus; note: string | null; reviewer_name: string; created_at: string; content_hash: string };
const COLS = "lang, slug, status, note, reviewer_name, created_at, content_hash";
/** What of a decision leaves this file: these fields and no other (never the account behind the decision), whatever the database answers. */
const shown = (r: Review): Review => ({ lang: r.lang, slug: r.slug, status: r.status, note: r.note ?? null, reviewer_name: r.reviewer_name, created_at: r.created_at, content_hash: r.content_hash });
export type Reviewer = { name: string; practitioner_id: string | null; practice_id: string | null };
type Vet = { id: string; display_name: string; title?: string | null; approved: boolean; active: boolean };
const named = (v: Pick<Vet, "display_name" | "title">) => (v.title && !v.display_name.toLowerCase().startsWith(v.title.toLowerCase()) ? `${v.title} ${v.display_name}` : v.display_name).trim().slice(0, 120);

/**
 * Who may review: the account of a vet approved by the team and active on Televet, who signs with their own name; or
 * the account that owns a practice the team has approved and that has at least one such vet, which signs with the
 * practice's name — never with the name of a vet whose own account it is not (a review is not attributed to a person
 * who may not have read the text). Anyone else — a pet owner, a practice still waiting for approval — may not.
 */
export async function reviewerOf(db: SupabaseClient, userId: string): Promise<Reviewer | null> {
  const { data: own } = await db.from("practitioners").select("id, display_name, title, practice_id, approved, active").eq("user_id", userId).eq("approved", true).eq("active", true).limit(1);
  if (own?.length) return { name: named(own[0]), practitioner_id: own[0].id, practice_id: own[0].practice_id };
  const { data: practices } = await db.from("practices").select("id, name, practitioners(id, display_name, title, approved, active)").eq("owner_user_id", userId).eq("review_status", "approved").order("created_at").limit(5);
  for (const p of practices ?? []) {
    const vets = ((p.practitioners ?? []) as Vet[]).filter((v) => v.approved && v.active);
    if (vets.length > 0 && String(p.name ?? "").trim()) return { name: String(p.name).trim().slice(0, 120), practitioner_id: null, practice_id: p.id };
  }
  return null;
}

/** The state of each draft from its decisions, newest first in `rows`: the first one met for a draft is the one that counts. */
export function latestOf(rows: Review[]): Map<string, Review> {
  const out = new Map<string, Review>();
  for (const r of rows) { const k = `${r.lang}/${r.slug}`; if (!out.has(k)) out.set(k, r); }
  return out;
}
async function read(db: SupabaseClient, lang?: string): Promise<Review[]> {
  let q = db.from("blog_reviews").select(COLS).order("created_at", { ascending: false }).limit(5000);
  if (lang) q = q.eq("lang", lang);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return ((data ?? []) as Review[]).map(shown);
}
/** The state of the drafts of a language ("slug" → latest decision). One read a minute per language; none kept on a failure. */
export async function reviewsOf(lang: string): Promise<Map<string, Review>> {
  try { return await kept(`draft-reviews:${lang}`, 60_000, async () => new Map([...latestOf(await read(adminClient(), lang))].map(([, r]) => [r.slug, r]))); }
  catch { return new Map(); }
}
/** The latest decision on one draft, read now (one indexed row): what a signed-in vet sees, so a decision just taken shows at once. */
export async function latestFor(db: SupabaseClient, lang: string, slug: string): Promise<Review | null> {
  const { data, error } = await db.from("blog_reviews").select(COLS).eq("lang", lang).eq("slug", slug).order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  const row = (data ?? [])[0] as Review | undefined;
  return row ? shown(row) : null;
}
/** An approval holds for the text that was read: once the draft's file has another fingerprint, it is to be reviewed again. */
export const stillHolds = (r: Pick<Review, "status" | "content_hash"> | null | undefined, hash: string) => !!r && r.status === "approved" && !!hash && r.content_hash === hash;
/** Every draft whose latest decision is an approval (for the job that publishes them). */
export async function approvedDrafts(db: SupabaseClient): Promise<Review[]> {
  return [...latestOf(await read(db)).values()].filter((r) => r.status === "approved");
}

export const cleanNote = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, 4000) : null);
export async function addReview(db: SupabaseClient, r: { lang: string; slug: string; status: ReviewStatus; note: string | null; hash: string; userId: string; reviewer: Reviewer }): Promise<Review> {
  const { data, error } = await db.from("blog_reviews").insert({ lang: r.lang, slug: r.slug, status: r.status, note: r.note, content_hash: r.hash, reviewer_user: r.userId, reviewer_name: r.reviewer.name, practitioner_id: r.reviewer.practitioner_id, practice_id: r.reviewer.practice_id })
    .select(COLS).single();
  if (error) throw new Error(error.message);
  return shown(data as Review);
}
