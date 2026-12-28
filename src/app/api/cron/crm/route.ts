import { isCronRequest } from "@/lib/cron-auth";
import { adminClient } from "@/lib/supabase";
import { runCampaigns } from "@/lib/crm";
import { prepareDrafts } from "@/lib/crm-replies";

/**
 * Every 15 minutes: sends the next few campaign e-mails. Working hours only (Mon–Fri, 8:00–18:00 Paris time) so they arrive when vets read their mail.
 * At any hour: prepares the drafts of the replies that wait without one (a draft is not an e-mail: a person sends it from the admin).
 */
export async function GET(req: Request) {
  if (!(await isCronRequest(req))) return new Response("unauthorized", { status: 401 });
  const db = adminClient();
  let drafts = 0;
  if (process.env.ANTHROPIC_API_KEY) { try { drafts = await prepareDrafts(db, 5); } catch { drafts = 0; } }   // the table may not exist yet, or the assistant may be down: campaigns go on
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  if ([0, 6].includes(now.getDay()) || now.getHours() < 8 || now.getHours() >= 18) return Response.json({ skipped: "outside working hours", drafts });
  return Response.json({ ...(await runCampaigns(db, 15)), drafts });
}
