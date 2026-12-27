import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { COUNTRIES } from "@/lib/countries";
import { importClinics, parseClinics } from "@/lib/clinic-import";

const MAX = 5000;

/**
 * POST { text, country, label?, tags?, toDirectory?, toCrm?, dry? } — a table of clinics (CSV with a header row).
 * New clinics go into the directory; the ones that come with an e-mail address also become CRM contacts.
 * With `dry: true` nothing is written: the answer says what the import would do, with the first rows as read.
 */
export const POST = handle(async (req) => {
  await requireStaff(req);
  const b = (await req.json()) as { text?: string; country?: string; label?: string; tags?: string[]; toDirectory?: boolean; toCrm?: boolean; dry?: boolean };
  const country = String(b.country ?? "").toUpperCase().slice(0, 2);
  if (!COUNTRIES[country]) throw new HttpError(400, "Scegli il paese delle cliniche");
  const p = parseClinics(String(b.text ?? ""));
  if (p.error === "no_name_column") throw new HttpError(400, "Manca la colonna con il nome della clinica (nome, name, nom, nombre…). La prima riga deve contenere i titoli delle colonne.");
  if (!p.rows.length) throw new HttpError(400, "Nessuna clinica trovata nel file");
  if (p.rows.length > MAX) throw new HttpError(400, `Massimo ${MAX} cliniche per caricamento: dividi il file`);
  const toDirectory = b.toDirectory !== false, toCrm = b.toCrm !== false;
  if (!toDirectory && !toCrm) throw new HttpError(400, "Scegli almeno una destinazione: annuario o contatti");
  const label = (b.label ?? "").trim().slice(0, 60) || "Caricamento admin";
  let r;
  try {
    r = await importClinics(adminClient(), p.rows, { country, label, tags: Array.isArray(b.tags) ? b.tags.map(String) : [], toDirectory, toCrm, dry: !!b.dry });
  } catch (e) { throw new HttpError(500, (e as Error).message); }
  return json({ dry: !!b.dry, country, read: p.rows.length, skipped: p.skipped, duplicates: p.duplicates, columns: p.columns, sample: p.rows.slice(0, 5), ...r });
});
