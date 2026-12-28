import { isCronRequest } from "@/lib/cron-auth";
import { adminClient } from "@/lib/supabase";
import { approvedDrafts } from "@/lib/draft-reviews";

export const dynamic = "force-dynamic";

/**
 * GET /api/cron/approved-drafts — the drafts whose latest decision is a vet's approval, for the repository's job
 * "Publish approved drafts" (scripts/publish-approved.mjs), which moves their files to the blog. Only that job can call it.
 */
export async function GET(req: Request) {
  if (!(await isCronRequest(req))) return new Response("unauthorized", { status: 401 });
  try {
    const list = await approvedDrafts(adminClient());
    return Response.json({ drafts: list.map((r) => ({ lang: r.lang, slug: r.slug, reviewer: r.reviewer_name, approved_at: r.created_at, hash: r.content_hash })) });
  } catch (e) { return Response.json({ error: (e as Error).message.slice(0, 200) }, { status: 500 }); }
}
