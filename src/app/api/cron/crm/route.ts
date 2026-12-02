import { isCronRequest } from "@/lib/cron-auth";
import { adminClient } from "@/lib/supabase";
import { runCampaigns } from "@/lib/crm";

/** Every 15 minutes: sends the next few campaign e-mails. Working hours only (Mon–Fri, 8:00–18:00 Paris time) so they arrive when vets read their mail. */
export async function GET(req: Request) {
  if (!(await isCronRequest(req))) return new Response("unauthorized", { status: 401 });
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  if ([0, 6].includes(now.getDay()) || now.getHours() < 8 || now.getHours() >= 18) return Response.json({ skipped: "outside working hours" });
  return Response.json(await runCampaigns(adminClient(), 15));
}
