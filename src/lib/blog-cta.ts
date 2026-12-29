import { SERVICE_SLUGS } from "@/lib/seo";

/**
 * Calls to action inside the articles (Adriana, 29/12/2026). The articles taken over from the old site carried buttons
 * ("Prendre rendez-vous", "Téléconseil vétérinaire"…). In the Markdown they survived as a bare line of text that leads
 * nowhere, as a link cut over several lines, or as a plain text link. Here each of them becomes a real booking block:
 * a question, one sentence, a button. The first and the last of an article are full blocks, those in between a button.
 * Nothing is written in the article files: the rule also covers the articles to come.
 * Health rules kept: no promise of a diagnosis or a prescription, no amount typed by hand (a price only comes from the
 * article's own {video}/{home} part, already filled with the real prices of the country).
 */
type Kind = "video" | "home";
type Copy = { h: string; p: string; b: string; n: string };
const COPY: Record<string, Record<Kind, Copy>> = {
  fr: { video: { h: "Un doute sur la santé de votre animal ?", p: "Parlez-en à un vétérinaire en vidéo, depuis chez vous, sans attendre.", b: "Prendre rendez-vous en vidéo", n: "Réservation en 2 minutes · Vétérinaires diplômés · Paiement sécurisé" },
    home: { h: "Votre animal a besoin d'être examiné ?", p: "Un vétérinaire se déplace chez vous : pas de transport, moins de stress.", b: "Réserver une visite à domicile", n: "Réservation en 2 minutes · Vétérinaires diplômés · Paiement sécurisé" } },
  it: { video: { h: "Un dubbio sulla salute del tuo animale?", p: "Parlane con un veterinario in video, da casa, senza aspettare.", b: "Prenota un videoconsulto", n: "Prenotazione in 2 minuti · Veterinari abilitati · Pagamento sicuro" },
    home: { h: "Il tuo animale ha bisogno di una visita?", p: "Un veterinario viene a casa tua: niente trasporto, meno stress.", b: "Prenota una visita a domicilio", n: "Prenotazione in 2 minuti · Veterinari abilitati · Pagamento sicuro" } },
  en: { video: { h: "Worried about your pet's health?", p: "Talk it through with a vet by video, from home, without waiting.", b: "Book a video appointment", n: "Booked in 2 minutes · Qualified vets · Secure payment" },
    home: { h: "Does your pet need to be examined?", p: "A vet comes to your home: no travel, less stress.", b: "Book a home visit", n: "Booked in 2 minutes · Qualified vets · Secure payment" } },
  es: { video: { h: "¿Tienes dudas sobre la salud de tu animal?", p: "Háblalo con un veterinario por vídeo, desde casa y sin esperar.", b: "Reservar una videoconsulta", n: "Reserva en 2 minutos · Veterinarios titulados · Pago seguro" },
    home: { h: "¿Tu animal necesita una revisión?", p: "Un veterinario va a tu casa: sin traslados y con menos estrés.", b: "Reservar una visita a domicilio", n: "Reserva en 2 minutos · Veterinarios titulados · Pago seguro" } },
  pl: { video: { h: "Martwisz się o zdrowie swojego zwierzęcia?", p: "Porozmawiaj z weterynarzem przez wideo, z domu, bez czekania.", b: "Umów wizytę wideo", n: "Rezerwacja w 2 minuty · Wykwalifikowani weterynarze · Bezpieczna płatność" },
    home: { h: "Twoje zwierzę wymaga badania?", p: "Weterynarz przyjedzie do Twojego domu: bez transportu, mniej stresu.", b: "Umów wizytę domową", n: "Rezerwacja w 2 minuty · Wykwalifikowani weterynarze · Bezpieczna płatność" } },
  pt: { video: { h: "Tem dúvidas sobre a saúde do seu animal?", p: "Fale com um veterinário por vídeo, a partir de casa e sem esperar.", b: "Marcar uma consulta por vídeo", n: "Marcação em 2 minutos · Veterinários habilitados · Pagamento seguro" },
    home: { h: "O seu animal precisa de ser examinado?", p: "Um veterinário vai a sua casa: sem transporte e com menos stress.", b: "Marcar uma visita ao domicílio", n: "Marcação em 2 minutos · Veterinários habilitados · Pagamento seguro" } },
  de: { video: { h: "Machen Sie sich Sorgen um die Gesundheit Ihres Tieres?", p: "Sprechen Sie per Video mit einem Tierarzt, von zu Hause aus und ohne Wartezeit.", b: "Videotermin buchen", n: "In 2 Minuten gebucht · Approbierte Tierärzte · Sichere Zahlung" },
    home: { h: "Muss Ihr Tier untersucht werden?", p: "Ein Tierarzt kommt zu Ihnen nach Hause: kein Transport, weniger Stress.", b: "Hausbesuch buchen", n: "In 2 Minuten gebucht · Approbierte Tierärzte · Sichere Zahlung" } },
  nl: { video: { h: "Maakt u zich zorgen over de gezondheid van uw dier?", p: "Bespreek het per video met een dierenarts, vanuit huis en zonder wachten.", b: "Videoafspraak maken", n: "In 2 minuten geboekt · Gediplomeerde dierenartsen · Veilig betalen" },
    home: { h: "Moet uw dier onderzocht worden?", p: "Een dierenarts komt bij u thuis: geen vervoer, minder stress.", b: "Huisbezoek boeken", n: "In 2 minuten geboekt · Gediplomeerde dierenartsen · Veilig betalen" } },
};

/** The labels of the old site's buttons, as they were left alone on a line. Lower case, without emphasis marks. */
const OLD_BUTTONS = new Set([
  "téléconseil vétérinaire", "discuter avec un vétérinaire", "téléconseil vétérinaire en-ligne", "téléconseil vétérinaire en ligne", "rdv vétérinaire", "téléconseil vétérinaire nac",
  "conseil vétérinaire en-ligne", "conseil vétérinaire en ligne", "parler avec un vétérinaire", "téléconeil vétérinaire", "téleconseil vétérinaire", "echanger avec un vétérinaire", "échanger avec un vétérinaire",
  "prendre rendez-vous", "prendre rdv", "prendre un rendez-vous",
  "veterinary appointment", "speak to a vet online", "speak with a vet now", "speak with a vet", "book an appointment",
  "teleconsulta veterinaria", "teleconsulto veterinario online", "cita veterinaria", "charla con un veterinario", "veterinario online", "teleconsulta online",
  "teleconsulto veterinario", "parla con un veterinario", "consulenza veterinaria online", "appuntamento veterinario", "prenota", "consulenza veterinaria telefonica",
  "telekonsultacja weterynaryjna", "wizyta u weterynarza", "teleporada weterynaryjna", "umów wizytę",
]);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Text without Markdown emphasis, arrows and pictograms. */
const plain = (s: string) => s.replace(/\\([*_])/g, "$1").replace(/[*_`]+/g, "").replace(/[\u2190-\u21ff\u27a1\u{1f000}-\u{1faff}\u2600-\u27bf\ufe0f\u25b6\u25ba]/gu, "").replace(/\s+/g, " ").trim();
const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/;
const isPage = (url: string) => /^\/[a-z]{2}\/[a-z]{2}(\/|$)/.test(url) && !/\/blog(\/|$)/.test(url);
const cellLike = (s: string) => !!s && s.length < 45 && !/^[#>|!\-[\]<]/.test(s) && !/[.:?!…]$/.test(s);

type Found = { kind: Kind; url: string; label: string | null; note: string | null; more?: { url: string; label: string }[] };
const MARK = (i: number) => `\n\n<!--tvcta:${i}-->\n\n`;

/** Markdown of an article → the same Markdown with its calls to action turned into booking blocks (raw HTML). */
export function withCtas(md: string, lang: string, base: string): string {
  const copy = COPY[lang] ?? COPY.en, found: Found[] = [];
  const page = (k: Kind) => `${base}/${SERVICE_SLUGS[k][lang] ?? SERVICE_SLUGS[k].en}`;
  const kindOf = (text: string, url = ""): Kind => (/domicil|home-visit|hausbesuch|dojazd|aan-huis|à domicile|a domicilio|home visit/i.test(`${url} ${text}`) ? "home" : "video");
  // 1) a link cut over several lines by the export:  [ ⏎ ⏎ label ⏎ ⏎ ](url)
  let s = md.replace(/\[[ \t]*\n(?:[ \t]*\n)*[ \t]*([^\n[\]]{2,90}?)[ \t]*\n(?:[ \t]*\n)*[ \t]*\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => `[${label}](${url})`);
  // …and a picture that was wrapped the same way: the picture stays, the two loose ends of the link go
  s = s.replace(/^[ \t]*\[[ \t]*$/gm, "").replace(/^[ \t]*\]\([^)\s]+\)[ \t]*$/gm, "");
  // 2) line by line: a link alone on its line to a page of the site, or the label of an old button left alone
  const lines = s.split("\n"), near = (i: number, step: number) => { for (let j = i + step; j >= 0 && j < lines.length; j += step) if (lines[j].trim()) return lines[j].trim(); return ""; };
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw || /^(#|\||>|!\[|<|-\s|\*\s|\d+\.\s)/.test(raw)) continue;
    const all = [...raw.matchAll(new RegExp(LINK.source, "g"))], m = all[0] ?? null;
    if (m && all.every((x) => isPage(x[2]))) {
      const rest = plain(all.reduce((t, x) => t.replace(x[0], " "), raw)).replace(/^[\s·|,-]+|[\s·|,-]+$/g, "").replace(/\s*·\s*(·\s*)+/g, " · ");
      const before = plain(raw.slice(0, m.index));
      if (before.length > 2 || rest.length > 140) continue;                        // a link inside a sentence stays a link (see linkButtons)
      const label = plain(m[1]);
      found.push({ kind: kindOf(label, m[2]), url: m[2], label: label.length > 3 ? label : null, note: rest.length > 3 ? rest : null,
        more: all.slice(1).map((x) => ({ url: x[2], label: plain(x[1]) })).filter((x) => x.label.length > 3 && x.url !== m[2]) });
      lines[i] = MARK(found.length - 1);
    } else if (!m && OLD_BUTTONS.has(plain(raw).toLowerCase()) && !(cellLike(near(i, -1)) && cellLike(near(i, 1)))) {   // not a cell of a table that lost its grid
      const kind = kindOf(raw);
      found.push({ kind, url: page(kind), label: null, note: null });
      lines[i] = MARK(found.length - 1);
    }
  }
  if (!found.length) {
    // an article that never asked for anything: one booking block closes it
    const c = copy.video;
    return `${lines.join("\n")}\n\n<aside class="post-cta" data-kind="video"><p class="post-cta-h">${esc(c.h)}</p><p class="post-cta-p">${esc(c.p)}</p><p class="post-cta-a"><a class="btn" data-cta="article_block" href="${esc(page("video"))}">${esc(c.b)}</a></p><p class="post-cta-n">${esc(c.n)}</p></aside>\n`;
  }
  s = lines.join("\n");
  // two calls with nothing between them: one is enough
  s = s.replace(/(<!--tvcta:\d+-->)(?:\s*<!--tvcta:\d+-->)+/g, "$1");
  const kept = [...s.matchAll(/<!--tvcta:(\d+)-->/g)].map((x) => Number(x[1]));
  return s.replace(/<!--tvcta:(\d+)-->/g, (_m, n: string) => {
    const i = Number(n), f = found[i], c = copy[f.kind], full = i === kept[0] || i === kept[kept.length - 1];
    const a = `<a class="btn" data-cta="${full ? "article_block" : "article_button"}" href="${esc(f.url)}">${esc(f.label ?? c.b)}</a>`;
    const b = (f.more ?? []).map((x) => ` <a class="btn btn-2" data-cta="article_second" href="${esc(x.url)}">${esc(x.label)}</a>`).join("");
    return full
      ? `<aside class="post-cta" data-kind="${f.kind}"><p class="post-cta-h">${esc(c.h)}</p><p class="post-cta-p">${esc(c.p)}</p><p class="post-cta-a">${a}${b}</p><p class="post-cta-n">${esc(f.note ?? c.n)}</p></aside>`
      : `<p class="post-cta-line">${a}${b}</p>`;
  });
}

/**
 * HTML of an article: a link to a page of the site that sits inside a sentence and was written as a call ("→ Téléconseil
 * vétérinaire", in bold) is shown as a small button, so it reads as something to press and not as a stray piece of text.
 */
export function linkButtons(html: string): string {
  return html.replace(/<a href="(\/[a-z]{2}\/[a-z]{2}(?:\/[^"]*)?)">((?:<(?:strong|em)>)+)\s*(?:→|➡️?|👉|📱|🏠)?\s*/g, (m, url: string, open: string) =>
    /\/blog(\/|$)/.test(url) ? m : `<a class="post-link-btn" data-cta="article_link" href="${url}">${open}`);
}
