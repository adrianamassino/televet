import { kept } from "./kept";
import { adminClient } from "./supabase";
import { computeSlots, filterWeekdays } from "./availability";
import { agendaReader, busyIn } from "./agenda-reads";

/** First free slot (next 7 days) of a practice for a service type; null when none or booking disabled. Best-effort: errors → null. */
export async function nextSlot(practiceId: string, tz: string, type?: string): Promise<{ start: string; serviceId: string } | null> {
  // at most one computation a minute per practice (see slot-preview.ts): lists of vets are asked far more often than agendas change
  try { return await kept(`next-slot:${practiceId}:${type ?? ""}:${tz}`, 60_000, () => computeNextSlot(practiceId, tz, type), { staleMs: 10 * 60_000, shared: true }); }
  catch { return null; }
}

async function computeNextSlot(practiceId: string, tz: string, type?: string): Promise<{ start: string; serviceId: string } | null> {
  {
    const db = adminClient();
    let sq = db.from("services").select("id, practitioner_id, duration_min, weekdays, type").eq("practice_id", practiceId).eq("active", true).not("practitioner_id", "is", null);
    if (type) sq = sq.eq("type", type);
    const { data: svcs, error } = await sq.limit(4);
    if (error) throw new Error(error.message);
    const from = new Date(), to = new Date(from.getTime() + 8 * 86400000);
    let best: { start: string; serviceId: string } | null = null;
    // the services are worked out together, and a vet's agenda is read once for all of them (agenda-reads.ts)
    const agendaOf = agendaReader(from, to);
    const firsts = await Promise.all((svcs ?? []).map(async (s) => {
      const a = await agendaOf(s.practitioner_id!);
      return { serviceId: s.id, start: filterWeekdays(computeSlots({ rules: a.rules, timeZone: tz, durationMin: s.duration_min, from, days: 7, busy: busyIn(a, s.type === "home"), leadTimeMin: a.leadTimeMin }), s.weekdays)[0]?.start };
    }));
    for (const f of firsts) if (f.start && (!best || f.start < best.start)) best = { start: f.start, serviceId: f.serviceId };
    return best;
  }
}
