import { kept } from "./kept";
import { adminClient } from "./supabase";
import type { Interval } from "./availability";
import { busyItems, travelMinOf } from "./busy";
import { withTravel, type BusyItem } from "./travel";

/**
 * What a vet's free times depend on (opening hours, notice needed, travel time, everything already in the agenda), read
 * together and shared for half a minute per server instance.
 *
 * Lists of vets (search results, home page, town pages) work out the next free time of every practice. They used to read
 * these six things again for each service of the same vet, one service after the other: about 25 reads and 13 round
 * trips to the database per practice, 300 reads for the search page of a country. When the database was busy
 * (27/12/2026, crawlers) that page took 25 seconds and people gave up. Now a vet's agenda is read once whatever the
 * number of services, and the services of a practice are worked out together: about 7 reads and 3 round trips.
 *
 * Booking itself does not use this: /api/availability and /api/bookings read the agenda afresh every time.
 *
 * The read under way is shared only inside ONE computation (the services of one practice, worked out together). It is
 * never shared between two requests: on Cloudflare Workers a request must not wait for a promise started by another
 * one, because if the first visitor leaves, its unfinished work is abandoned and the second would wait for ever. Two
 * requests arriving together on a cold instance therefore each read once; after that the finished result is shared.
 */
export type Agenda = { rules: { weekday: number; start_time: string; end_time: string; slot_min: number }[]; leadTimeMin: number; travelMin: number; items: BusyItem[] };

const TTL_MS = 30_000;

async function read(practitionerId: string, from: Date, to: Date): Promise<Agenda> {
  const db = adminClient();
  const [rules, prac, travelMin] = await Promise.all([
    db.from("opening_rules").select("weekday, start_time, end_time, slot_min").eq("practitioner_id", practitionerId),
    db.from("practitioners").select("lead_time_min").eq("id", practitionerId).single(),
    travelMinOf(practitionerId),
  ]);
  if (rules.error) throw new Error(rules.error.message);   // "the database did not answer" must not be taken for "this vet has no opening hours"
  const items = await busyItems(practitionerId, from, to, travelMin);
  return { rules: (rules.data ?? []) as Agenda["rules"], leadTimeMin: (prac.data as { lead_time_min: number | null } | null)?.lead_time_min ?? 120, travelMin, items };
}

/**
 * Returns the function that gives a vet's agenda for the coming days, for ONE computation: call it once per practice
 * worked out, then ask it for each service. Services of the same vet share the one read; nothing pending outlives the
 * computation (see above).
 */
export function agendaReader(from: Date, to: Date): (practitionerId: string) => Promise<Agenda> {
  const mine = new Map<string, Promise<Agenda>>();
  return (practitionerId) => {
    let p = mine.get(practitionerId);
    if (!p) { p = kept(`agenda:${practitionerId}`, TTL_MS, () => read(practitionerId, from, to)); mine.set(practitionerId, p); }
    return p;
  };
}

/** Busy intervals as seen by a new appointment of the given kind (a home visit needs the travel time around the others). */
export const busyIn = (a: Agenda, forHome: boolean): Interval[] => withTravel(a.items, forHome, a.travelMin);
