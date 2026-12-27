import { kept } from "./kept";
import { adminClient } from "./supabase";
import { computeSlots, filterWeekdays, type Slot } from "./availability";
import { busyFor } from "./busy";

export type SlotPreview = { serviceId: string; first: string; days: { day: string; slots: string[] }[] };

/**
 * Free slots of the next days for the search results: the bookable service that has the earliest free time, with its slots grouped by day
 * (every day of the window is returned, empty days included, so the columns line up between cards). Best-effort: errors → null.
 */
export async function slotPreview(practiceId: string, tz: string, type?: string, days = 5): Promise<SlotPreview | null> {
  // Computed at most once a minute per practice (some twenty database reads each time): a results page asked a hundred
  // times in a minute costs one computation, and the last known times are shown if the database does not answer.
  try { return await kept(`slot-preview:${practiceId}:${type ?? ""}:${days}:${tz}`, 60_000, () => computeSlotPreview(practiceId, tz, type, days), { staleMs: 10 * 60_000 }); }
  catch { return null; }
}

async function computeSlotPreview(practiceId: string, tz: string, type: string | undefined, days: number): Promise<SlotPreview | null> {
  {
    const db = adminClient();
    let sq = db.from("services").select("id, practitioner_id, duration_min, weekdays, type").eq("practice_id", practiceId).eq("active", true).not("practitioner_id", "is", null);
    if (type) sq = sq.eq("type", type);
    const { data: svcs, error } = await sq.limit(4);
    if (error) throw new Error(error.message);   // "the database did not answer" must not be kept as "no free time"
    const from = new Date(), to = new Date(from.getTime() + 8 * 86400000);
    let best: { id: string; slots: Slot[] } | null = null;
    for (const s of svcs ?? []) {
      const [{ data: rules }, { data: prac }] = await Promise.all([
        db.from("opening_rules").select("weekday, start_time, end_time, slot_min").eq("practitioner_id", s.practitioner_id!),
        db.from("practitioners").select("lead_time_min").eq("id", s.practitioner_id!).single(),
      ]);
      const slots = filterWeekdays(computeSlots({ rules: rules ?? [], timeZone: tz, durationMin: s.duration_min, from, days: 7, busy: await busyFor(s.practitioner_id!, from, to, s.type === "home"), leadTimeMin: prac?.lead_time_min ?? 120 }), s.weekdays);
      if (slots[0] && (!best || slots[0].start < best.slots[0].start)) best = { id: s.id, slots };
    }
    if (!best) return null;
    return { serviceId: best.id, first: best.slots[0].start, days: dayWindow(tz, days).map((day) => ({ day, slots: best!.slots.filter((x) => x.day === day).map((x) => x.start) })) };
  }
}

/** The next `n` calendar days (YYYY-MM-DD) in a time zone, starting today. */
export function dayWindow(tz: string, n: number, now = new Date()): string[] {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  const out: string[] = [];
  for (let i = 0; out.length < n && i < n + 2; i++) { const d = f.format(new Date(now.getTime() + i * 86400000)); if (!out.includes(d)) out.push(d); }
  return out;
}
