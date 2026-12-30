import { consultName } from "@/lib/consult-catalog";
/** Transactional e-mails (confirmation + reminders), in the 8 languages of the site. */
type Lang = "fr" | "it" | "en" | "es" | "pt" | "de" | "pl" | "nl";
const T: Record<Lang, Record<string, string>> = {
  fr: { confirmS: "Rendez-vous confirmé", remindS: "Rappel : votre rendez-vous", hello: "Bonjour", confirmed: "Votre rendez-vous est confirmé.", remind: "Petit rappel de votre rendez-vous.", when: "Quand", with: "Avec", where: "Adresse", join: "Rejoindre la visio", joinNote: "Le lien est actif 15 minutes avant le rendez-vous. Aucune application à installer.", manage: "Retrouvez ce rendez-vous dans votre espace Televet.", vetRemind: "Rappel : téléconsultation" },
  it: { confirmS: "Appuntamento confermato", remindS: "Promemoria: il tuo appuntamento", hello: "Buongiorno", confirmed: "Il tuo appuntamento è confermato.", remind: "Ti ricordiamo il tuo appuntamento.", when: "Quando", with: "Con", where: "Indirizzo", join: "Entra nel videoconsulto", joinNote: "Il link è attivo 15 minuti prima dell'appuntamento. Nessuna app da installare.", manage: "Trovi questo appuntamento nella tua area Televet.", vetRemind: "Promemoria: teleconsulto" },
  en: { confirmS: "Appointment confirmed", remindS: "Reminder: your appointment", hello: "Hello", confirmed: "Your appointment is confirmed.", remind: "A quick reminder of your appointment.", when: "When", with: "With", where: "Address", join: "Join the video call", joinNote: "The link opens 15 minutes before the appointment. No app to install.", manage: "Find this appointment in your Televet space.", vetRemind: "Reminder: video consultation" },
  es: { confirmS: "Turno confirmado", remindS: "Recordatorio: tu turno", hello: "Hola", confirmed: "Tu turno está confirmado.", remind: "Te recordamos tu turno.", when: "Cuándo", with: "Con", where: "Dirección", join: "Entrar a la videollamada", joinNote: "El enlace se activa 15 minutos antes del turno. No hace falta instalar nada.", manage: "Encuentra este turno en tu espacio Televet.", vetRemind: "Recordatorio: teleconsulta" },
  pt: { confirmS: "Consulta confirmada", remindS: "Lembrete: a sua consulta", hello: "Olá", confirmed: "A sua consulta está confirmada.", remind: "Lembramos a sua consulta.", when: "Quando", with: "Com", where: "Morada", join: "Entrar na videochamada", joinNote: "O link fica ativo 15 minutos antes da consulta. Não é preciso instalar nada.", manage: "Encontre esta consulta na sua área Televet.", vetRemind: "Lembrete: teleconsulta" },
  de: { confirmS: "Termin bestätigt", remindS: "Erinnerung: Ihr Termin", hello: "Hallo", confirmed: "Ihr Termin ist bestätigt.", remind: "Eine kurze Erinnerung an Ihren Termin.", when: "Wann", with: "Mit", where: "Adresse", join: "Videosprechstunde beitreten", joinNote: "Der Link ist 15 Minuten vor dem Termin aktiv. Keine App nötig.", manage: "Sie finden den Termin in Ihrem Televet-Bereich.", vetRemind: "Erinnerung: Videosprechstunde" },
  pl: { confirmS: "Wizyta potwierdzona", remindS: "Przypomnienie: Twoja wizyta", hello: "Dzień dobry", confirmed: "Twoja wizyta jest potwierdzona.", remind: "Przypominamy o Twojej wizycie.", when: "Kiedy", with: "Z", where: "Adres", join: "Dołącz do wideokonsultacji", joinNote: "Link działa od 15 minut przed wizytą. Bez instalowania aplikacji.", manage: "Wizytę znajdziesz w swoim koncie Televet.", vetRemind: "Przypomnienie: wideokonsultacja" },
  nl: { confirmS: "Afspraak bevestigd", remindS: "Herinnering: uw afspraak", hello: "Hallo", confirmed: "Uw afspraak is bevestigd.", remind: "Een korte herinnering aan uw afspraak.", when: "Wanneer", with: "Met", where: "Adres", join: "Deelnemen aan het videogesprek", joinNote: "De link werkt vanaf 15 minuten voor de afspraak. U hoeft geen app te installeren.", manage: "U vindt deze afspraak in uw Televet-account.", vetRemind: "Herinnering: videoconsult" },
};

export interface MailData {
  lang: string; name: string; when: string; withName: string; service: string;
  address?: string | null; joinUrl?: string | null; note?: string | null; appUrl: string;
  /** the owner's appointments page: shown as a "manage or cancel" button when given */
  manageUrl?: string | null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function layout(t: Record<string, string>, intro: string, d: MailData) {
  const rows = [[t.when, d.when], [t.with, `${d.withName} · ${d.service}`], ...(d.address ? [[t.where, d.address]] : [])];
  return `<!doctype html><html><body style="margin:0;background:#F6F8FB;font-family:Arial,Helvetica,sans-serif;color:#0F172A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border:1px solid #E3E8EF;border-radius:14px" cellpadding="0" cellspacing="0"><tr><td style="padding:24px">
<p style="margin:0 0 4px;font-size:20px;font-weight:bold;color:#053ABE">televet</p>
<p style="margin:16px 0 8px;font-size:16px">${esc(t.hello)}${d.name.trim() ? ` ${esc(d.name.trim())}` : ""},</p>
<p style="margin:0 0 16px;font-size:16px">${esc(intro)}</p>
<table role="presentation" width="100%" style="background:#F6F8FB;border-radius:10px" cellpadding="10">${rows.map(([k, v]) => `<tr><td style="font-size:13px;color:#526077;width:90px">${esc(k)}</td><td style="font-size:15px;font-weight:bold">${esc(v)}</td></tr>`).join("")}</table>
${d.note ? `<p style="margin:16px 0 0;font-size:14px;color:#344054">${esc(d.note)}</p>` : ""}
${d.joinUrl ? `<p style="margin:22px 0 8px"><a href="${esc(d.joinUrl)}" style="display:inline-block;background:#053ABE;color:#fff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:10px">${esc(t.join)}</a></p><p style="margin:0;font-size:13px;color:#526077">${esc(t.joinNote)}</p>` : ""}
${d.manageUrl ? `<p style="margin:22px 0 0"><a href="${esc(d.manageUrl)}" style="color:#053ABE;font-weight:bold;font-size:15px">${esc(MANAGE[langOf(d.lang)])} →</a></p><p style="margin:6px 0 0;font-size:13px;color:#526077">${esc(MANAGE_NOTE[langOf(d.lang)])}</p>` : ""}
<p style="margin:22px 0 0;font-size:13px;color:#526077">${esc(t.manage)} <a href="${esc(d.appUrl)}" style="color:#053ABE">${esc(d.appUrl.replace(/^https?:\/\//, ""))}</a></p>
</td></tr></table></td></tr></table></body></html>`;
}

const pick = (lang: string) => T[(lang in T ? lang : "en") as Lang];

const REP: Record<Lang, { s: string; i: string; k: string[] }> = {
  fr: { s: "Compte rendu de votre consultation", i: "Votre vétérinaire a validé le compte rendu de votre consultation.", k: ["Motif", "Observations", "Conseils", "Suivi", "Consulter en urgence si"] },
  it: { s: "Referto della tua visita", i: "Il tuo veterinario ha convalidato il referto della visita.", k: ["Motivo", "Osservazioni", "Consigli", "Follow-up", "Consultare d'urgenza se"] },
  en: { s: "Your consultation report", i: "Your vet has validated the report of your consultation.", k: ["Reason", "Observations", "Advice", "Follow-up", "Seek urgent care if"] },
  es: { s: "Informe de tu consulta", i: "Tu veterinario validó el informe de tu consulta.", k: ["Motivo", "Observaciones", "Consejos", "Seguimiento", "Consultar de urgencia si"] },
  pt: { s: "Relatório da sua consulta", i: "O seu veterinário validou o relatório da consulta.", k: ["Motivo", "Observações", "Conselhos", "Acompanhamento", "Procurar urgência se"] },
  de: { s: "Bericht Ihrer Konsultation", i: "Ihr Tierarzt hat den Bericht Ihrer Konsultation freigegeben.", k: ["Anlass", "Beobachtungen", "Empfehlungen", "Weiteres Vorgehen", "Sofort Tierarzt aufsuchen bei"] },
  pl: { s: "Raport z Twojej wizyty", i: "Twój weterynarz zatwierdził raport z wizyty.", k: ["Powód", "Obserwacje", "Zalecenia", "Dalsze kroki", "Pilnie do weterynarza, jeśli"] },
  nl: { s: "Verslag van uw consult", i: "Uw dierenarts heeft het verslag van uw consult goedgekeurd.", k: ["Reden", "Bevindingen", "Advies", "Vervolg", "Ga met spoed naar de dierenarts bij"] },
};

export function reportEmail(d: MailData, fields: { reason: string; observations: string; advice: string; follow_up: string; warning_signs: string }) {
  const t = pick(d.lang), r = REP[(d.lang in REP ? d.lang : "en") as Lang];
  const vals = [fields.reason, fields.observations, fields.advice, fields.follow_up, fields.warning_signs];
  const note = r.k.map((k, i) => (vals[i] ? `${k} : ${vals[i]}` : "")).filter(Boolean).join("\n\n");
  const html = layout(t, r.i, { ...d, note: null, joinUrl: null }).replace("</td></tr></table></td></tr></table>",
    `${r.k.map((k, i) => vals[i] ? `<p style="margin:16px 0 4px;font-size:12px;font-weight:bold;color:#526077;text-transform:uppercase">${esc(k)}</p><p style="margin:0;font-size:15px;line-height:1.55">${esc(vals[i]).replace(/\n/g, "<br>")}</p>` : "").join("")}</td></tr></table></td></tr></table>`);
  return { subject: `${r.s} · ${d.when}`, html, text: note };
}

export function confirmationEmail(d: MailData) {
  const t = pick(d.lang);
  return { subject: `${t.confirmS} · ${d.when}`, html: layout(t, t.confirmed, d) };
}

export function reminderEmail(d: MailData, forVet = false) {
  const t = pick(d.lang);
  return { subject: `${forVet ? t.vetRemind : t.remindS} · ${d.when}`, html: layout(t, t.remind, d) };
}

// ---------------------------------------------------------------------------------------------------------------------
// E-mail to the vet when a booking arrives (a request to answer, or an appointment already confirmed), and to the owner when a request is declined.

type L7 = Record<Lang, string>;
const V: Record<string, L7> = {
  reqS: { fr: "Nouvelle demande de rendez-vous", it: "Nuova richiesta di appuntamento", en: "New appointment request", es: "Nueva solicitud de cita", pt: "Novo pedido de consulta", de: "Neue Terminanfrage", pl: "Nowa prośba o wizytę", nl: "Nieuwe afspraakaanvraag" },
  bookedS: { fr: "Nouveau rendez-vous confirmé", it: "Nuovo appuntamento confermato", en: "New appointment booked", es: "Nueva cita confirmada", pt: "Nova consulta confirmada", de: "Neuer Termin bestätigt", pl: "Nowa wizyta potwierdzona", nl: "Nieuwe afspraak bevestigd" },
  reqI: { fr: "Un client demande un rendez-vous. Acceptez ou refusez la demande depuis votre espace Televet.", it: "Un cliente chiede un appuntamento. Accetta o rifiuta la richiesta dalla tua area Televet.", en: "A client is asking for an appointment. Accept or decline the request in your Televet space.", es: "Un cliente solicita una cita. Acepta o rechaza la solicitud desde tu espacio Televet.", pt: "Um cliente pede uma consulta. Aceite ou recuse o pedido na sua área Televet.", de: "Ein Kunde fragt einen Termin an. Nehmen Sie die Anfrage in Ihrem Televet-Bereich an oder lehnen Sie sie ab.", pl: "Klient prosi o wizytę. Przyjmij lub odrzuć prośbę w swoim koncie Televet.", nl: "Een klant vraagt een afspraak aan. Accepteer of weiger de aanvraag in uw Televet-omgeving." },
  bookedI: { fr: "Un rendez-vous vient d'être réservé et confirmé automatiquement.", it: "Un appuntamento è appena stato prenotato e confermato automaticamente.", en: "An appointment has just been booked and confirmed automatically.", es: "Se acaba de reservar una cita, confirmada automáticamente.", pt: "Uma consulta acabou de ser marcada e confirmada automaticamente.", de: "Ein Termin wurde soeben gebucht und automatisch bestätigt.", pl: "Właśnie zarezerwowano wizytę i potwierdzono ją automatycznie.", nl: "Er is zojuist een afspraak geboekt en automatisch bevestigd." },
  client: { fr: "Client", it: "Cliente", en: "Client", es: "Cliente", pt: "Cliente", de: "Kunde", pl: "Klient", nl: "Klant" },
  pet: { fr: "Animal", it: "Animale", en: "Pet", es: "Mascota", pt: "Animal", de: "Tier", pl: "Zwierzę", nl: "Dier" },
  service: { fr: "Consultation", it: "Visita", en: "Consultation", es: "Consulta", pt: "Consulta", de: "Leistung", pl: "Konsultacja", nl: "Consult" },
  motive: { fr: "Motif", it: "Motivo", en: "Reason", es: "Motivo", pt: "Motivo", de: "Anlass", pl: "Powód", nl: "Reden" },
  access: { fr: "Accès", it: "Accesso", en: "Access", es: "Acceso", pt: "Acesso", de: "Zugang", pl: "Dojście", nl: "Toegang" },
  travel: { fr: "Trajet réservé", it: "Tragitto riservato", en: "Travel time kept free", es: "Trayecto reservado", pt: "Trajeto reservado", de: "Fahrzeit reserviert", pl: "Zarezerwowany dojazd", nl: "Reistijd vrijgehouden" },
  travelV: { fr: "{n} min avant et après", it: "{n} min prima e dopo", en: "{n} min before and after", es: "{n} min antes y después", pt: "{n} min antes e depois", de: "{n} Min. davor und danach", pl: "{n} min przed i po", nl: "{n} min ervoor en erna" },
  price: { fr: "Prix", it: "Prezzo", en: "Price", es: "Precio", pt: "Preço", de: "Preis", pl: "Cena", nl: "Prijs" },
  maps: { fr: "Voir l'itinéraire dans Google Maps", it: "Apri l'itinerario in Google Maps", en: "Open directions in Google Maps", es: "Ver la ruta en Google Maps", pt: "Ver o percurso no Google Maps", de: "Route in Google Maps öffnen", pl: "Otwórz trasę w Mapach Google", nl: "Route openen in Google Maps" },
  reqCta: { fr: "Répondre à la demande", it: "Rispondi alla richiesta", en: "Answer the request", es: "Responder a la solicitud", pt: "Responder ao pedido", de: "Anfrage beantworten", pl: "Odpowiedz na prośbę", nl: "Aanvraag beantwoorden" },
  bookedCta: { fr: "Ouvrir mon agenda", it: "Apri la mia agenda", en: "Open my agenda", es: "Abrir mi agenda", pt: "Abrir a minha agenda", de: "Meinen Kalender öffnen", pl: "Otwórz kalendarz", nl: "Mijn agenda openen" },
  decS: { fr: "Votre demande de rendez-vous n'a pas pu être acceptée", it: "La tua richiesta di appuntamento non è stata accettata", en: "Your appointment request could not be accepted", es: "Tu solicitud de cita no pudo ser aceptada", pt: "O seu pedido de consulta não pôde ser aceite", de: "Ihre Terminanfrage konnte nicht angenommen werden", pl: "Twoja prośba o wizytę nie została przyjęta", nl: "Uw afspraakaanvraag kon niet worden geaccepteerd" },
  decI: { fr: "{practice} n'a pas pu accepter votre demande pour le {when}.", it: "{practice} non ha potuto accettare la tua richiesta per {when}.", en: "{practice} could not accept your request for {when}.", es: "{practice} no pudo aceptar tu solicitud para el {when}.", pt: "{practice} não pôde aceitar o seu pedido para {when}.", de: "{practice} konnte Ihre Anfrage für {when} nicht annehmen.", pl: "{practice} nie może przyjąć Twojej prośby na {when}.", nl: "{practice} kon uw aanvraag voor {when} niet accepteren." },
  decPay: { fr: "Vous n'êtes pas débité : le montant bloqué sur votre carte est libéré (ou remboursé).", it: "Non ti viene addebitato nulla: l'importo bloccato sulla carta viene liberato (o rimborsato).", en: "You are not charged: the amount held on your card is released (or refunded).", es: "No se te cobra nada: el importe retenido en tu tarjeta se libera (o se reembolsa).", pt: "Não lhe é cobrado nada: o valor retido no cartão é libertado (ou reembolsado).", de: "Ihnen wird nichts berechnet: Der auf Ihrer Karte reservierte Betrag wird freigegeben (oder erstattet).", pl: "Nic nie płacisz: kwota zablokowana na karcie zostaje zwolniona (lub zwrócona).", nl: "Er wordt niets afgeschreven: het bedrag dat op uw kaart was gereserveerd, komt vrij (of wordt terugbetaald)." },
  decReply: { fr: "Message du vétérinaire", it: "Messaggio del veterinario", en: "Message from the vet", es: "Mensaje del veterinario", pt: "Mensagem do veterinário", de: "Nachricht der Tierarztpraxis", pl: "Wiadomość od weterynarza", nl: "Bericht van de dierenarts" },
  decCta: { fr: "Choisir un autre horaire", it: "Scegli un altro orario", en: "Choose another time", es: "Elegir otro horario", pt: "Escolher outro horário", de: "Anderen Termin wählen", pl: "Wybierz inny termin", nl: "Een ander tijdstip kiezen" },
};
const langOf = (lang: string): Lang => ((lang in T ? lang : "en") as Lang);
const TYPE_NAMES: Record<string, L7> = {
  home: { fr: "Visite à domicile", it: "Visita a domicilio", en: "Home visit", es: "Visita a domicilio", pt: "Visita ao domicílio", de: "Hausbesuch", pl: "Wizyta domowa", nl: "Huisbezoek" },
  video: { fr: "Téléconsultation", it: "Videoconsulto", en: "Video consultation", es: "Videoconsulta", pt: "Videoconsulta", de: "Videosprechstunde", pl: "Wideokonsultacja", nl: "Videoconsult" },
  clinic: { fr: "Consultation à la clinique", it: "Visita in clinica", en: "Clinic appointment", es: "Consulta en clínica", pt: "Consulta na clínica", de: "Termin in der Praxis", pl: "Wizyta w klinice", nl: "Consult in de praktijk" },
  expertise: { fr: "Télé-expertise", it: "Tele-expertise", en: "Tele-expertise", es: "Teleexperticia", pt: "Tele-expertise", de: "Tele-Expertise", pl: "Teleekspertyza", nl: "Tele-expertise" },
};
/** Name of a consultation for an e-mail: the vet's own name for it, else the kind of appointment in the reader's language. */
export const serviceLabel = (customName: string | null | undefined, type: string, lang: string, catalogCode?: string | null) => customName?.trim() || consultName(catalogCode ?? "", lang) || TYPE_NAMES[type]?.[langOf(lang)] || type;
const BTN = "display:inline-block;background:#053ABE;color:#fff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:10px";

/** Shared look of the newer e-mails: logo, greeting, intro, a table of facts, then free HTML (buttons, notes). */
function frame(hello: string, intro: string, rows: [string, string][], after: string): string {
  return `<!doctype html><html><body style="margin:0;background:#F6F8FB;font-family:Arial,Helvetica,sans-serif;color:#0F172A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border:1px solid #E3E8EF;border-radius:14px" cellpadding="0" cellspacing="0"><tr><td style="padding:24px">
<p style="margin:0 0 4px;font-size:20px;font-weight:bold;color:#053ABE">televet</p>
<p style="margin:16px 0 8px;font-size:16px">${esc(hello)}</p>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${esc(intro)}</p>
${rows.length ? `<table role="presentation" width="100%" style="background:#F6F8FB;border-radius:10px" cellpadding="10">${rows.map(([k, v]) => `<tr><td style="font-size:13px;color:#526077;width:110px;vertical-align:top">${esc(k)}</td><td style="font-size:15px;font-weight:bold">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>` : ""}
${after}
</td></tr></table></td></tr></table></body></html>`;
}

/** Owner e-mails: the link to see or cancel the appointment, and what cancelling means. */
const MANAGE: L7 = { fr: "Gérer ou annuler mon rendez-vous", it: "Gestisci o annulla il mio appuntamento", en: "Manage or cancel my appointment", es: "Gestionar o cancelar mi cita", pt: "Gerir ou anular a minha consulta", de: "Meinen Termin verwalten oder absagen", pl: "Zarządzaj wizytą lub ją odwołaj", nl: "Mijn afspraak beheren of annuleren" };
const MANAGE_NOTE: L7 = {
  fr: "Un empêchement ? Prévenez le vétérinaire en annulant en un clic. Jusqu'à 24 h avant le rendez-vous, vous pouvez demander le remboursement d'un paiement en ligne : l'équipe Televet traite la demande. À moins de 24 h, le paiement n'est plus remboursable, mais vous pouvez demander à reprogrammer.",
  it: "Un imprevisto? Avvisa il veterinario annullando con un clic. Fino a 24 ore prima dell'appuntamento puoi chiedere il rimborso di un pagamento online: il team Televet gestisce la richiesta. A meno di 24 ore il pagamento non è più rimborsabile, ma puoi chiedere di riprogrammare.",
  en: "Something came up? Tell the vet by cancelling in one click. Up to 24 hours before the appointment you can ask for an online payment to be refunded: the Televet team handles the request. Less than 24 hours before, the payment can no longer be refunded, but you can ask to reschedule.",
  es: "¿Un imprevisto? Avisa al veterinario cancelando con un clic. Hasta 24 horas antes de la cita puedes pedir el reembolso de un pago online: el equipo de Televet gestiona la solicitud. Con menos de 24 horas el pago ya no es reembolsable, pero puedes pedir que se reprograme.",
  pt: "Um imprevisto? Avise o veterinário anulando com um clique. Até 24 horas antes da consulta pode pedir o reembolso de um pagamento online: a equipa da Televet trata do pedido. A menos de 24 horas o pagamento já não é reembolsável, mas pode pedir para reagendar.",
  de: "Etwas dazwischengekommen? Informieren Sie den Tierarzt, indem Sie mit einem Klick absagen. Bis 24 Stunden vor dem Termin können Sie die Erstattung einer Online-Zahlung anfragen: Das Televet-Team bearbeitet die Anfrage. Weniger als 24 Stunden vorher ist die Zahlung nicht mehr erstattbar, Sie können aber um eine Verlegung bitten.",
  pl: "Coś wypadło? Daj znać weterynarzowi, odwołując wizytę jednym kliknięciem. Do 24 godzin przed wizytą możesz poprosić o zwrot płatności online: prośbą zajmuje się zespół Televet. Później niż 24 godziny przed wizytą płatność nie podlega zwrotowi, ale możesz poprosić o zmianę terminu.",
  nl: "Komt er iets tussen? Verwittig de dierenarts door met één klik te annuleren. Tot 24 uur voor de afspraak kunt u de terugbetaling van een onlinebetaling aanvragen: het Televet-team behandelt het verzoek. Minder dan 24 uur vooraf is de betaling niet meer terugbetaalbaar, maar u kunt vragen om de afspraak te verplaatsen.",
};
const VR: Record<string, L7> = {
  s: { fr: "Demande de report d'un rendez-vous", it: "Richiesta di spostare un appuntamento", en: "Request to reschedule an appointment", es: "Solicitud para reprogramar una cita", pt: "Pedido para reagendar uma consulta", de: "Bitte um Terminverlegung", pl: "Prośba o zmianę terminu wizyty", nl: "Verzoek om een afspraak te verplaatsen" },
  i: { fr: "Le client souhaite déplacer ce rendez-vous. Contactez-le pour convenir d'un nouvel horaire. Tant que rien n'est décidé, le rendez-vous reste dans votre agenda.", it: "Il cliente vorrebbe spostare questo appuntamento. Contattalo per concordare un nuovo orario. Finché non decidete, l'appuntamento resta nella tua agenda.", en: "The client would like to move this appointment. Please contact them to agree on a new time. Until you decide, the appointment stays in your diary.", es: "El cliente quiere cambiar esta cita. Contacta con él para acordar un nuevo horario. Mientras no se decida, la cita sigue en tu agenda.", pt: "O cliente gostaria de mudar esta consulta. Contacte-o para combinar um novo horário. Enquanto nada for decidido, a consulta mantém-se na sua agenda.", de: "Der Kunde möchte diesen Termin verlegen. Bitte nehmen Sie Kontakt auf, um eine neue Uhrzeit zu vereinbaren. Bis zur Entscheidung bleibt der Termin in Ihrem Kalender.", pl: "Klient chciałby przenieść tę wizytę. Skontaktuj się z nim, aby ustalić nowy termin. Do tego czasu wizyta zostaje w Twoim kalendarzu.", nl: "De klant wil deze afspraak verplaatsen. Neem contact op om een nieuw tijdstip af te spreken. Tot er iets beslist is, blijft de afspraak in uw agenda." },
};
/** To the vet when the owner asks to move a confirmed appointment. */
export function vetRescheduleEmail(d: { lang: string; vetName: string; when: string; client: string; contact: string; pet?: string | null; service: string; dashboardUrl: string }) {
  const l = langOf(d.lang), t = T[l], v = (k: string) => V[k][l];
  const rows: [string, string][] = [[t.when, d.when], [v("client"), [d.client, d.contact].filter(Boolean).join(" · ")], ...(d.pet ? [[v("pet"), d.pet] as [string, string]] : []), [v("service"), d.service]];
  return { subject: `${VR.s[l]} · ${d.when}`, html: frame(`${t.hello} ${d.vetName},`, VR.i[l], rows, `<p style="margin:22px 0 0"><a href="${esc(d.dashboardUrl)}" style="${BTN}">${esc(v("bookedCta"))}</a></p>`) };
}
// Staff moved an appointment to another vet (the first one could not honour it): to the client, and to the vet who loses it.
const MV: Record<string, L7> = {
  s: { fr: "Votre rendez-vous est confié à un autre vétérinaire", it: "Il tuo appuntamento è affidato a un altro veterinario", en: "Your appointment is now with another vet", es: "Tu cita pasa a otro veterinario", pt: "A sua consulta passa para outro veterinário", de: "Ihr Termin wird von einem anderen Tierarzt übernommen", pl: "Twoją wizytę przejmuje inny weterynarz", nl: "Uw afspraak wordt door een andere dierenarts overgenomen" },
  i: { fr: "Nous sommes désolés : {old} ne peut pas assurer votre rendez-vous. Nous l'avons confié à {new}. Vous n'avez rien à payer de plus.", it: "Ci scusiamo: {old} non può garantire il tuo appuntamento. Lo abbiamo affidato a {new}. Non devi pagare nulla in più.", en: "We are sorry: {old} cannot honour your appointment. We have passed it to {new}. There is nothing more to pay.", es: "Lo sentimos: {old} no puede atender tu cita. La hemos pasado a {new}. No tienes que pagar nada más.", pt: "Pedimos desculpa: {old} não pode assegurar a sua consulta. Passámo-la para {new}. Não tem de pagar mais nada.", de: "Es tut uns leid: {old} kann Ihren Termin nicht wahrnehmen. Wir haben ihn an {new} übergeben. Sie müssen nichts zusätzlich bezahlen.", pl: "Przepraszamy: {old} nie może zrealizować Twojej wizyty. Przekazaliśmy ją {new}. Nie musisz nic dopłacać.", nl: "Onze excuses: {old} kan uw afspraak niet nakomen. Wij hebben die overgedragen aan {new}. U hoeft niets extra te betalen." },
  vs: { fr: "Rendez-vous confié à un autre vétérinaire", it: "Appuntamento affidato a un altro veterinario", en: "Appointment passed to another vet", es: "Cita pasada a otro veterinario", pt: "Consulta passada para outro veterinário", de: "Termin an einen anderen Tierarzt übergeben", pl: "Wizyta przekazana innemu weterynarzowi", nl: "Afspraak overgedragen aan een andere dierenarts" },
  vi: { fr: "L'équipe Televet a confié ce rendez-vous à un autre vétérinaire. Il ne figure plus dans votre agenda Televet et le montant correspondant ne vous est pas versé. Pensez à le retirer de votre agenda personnel.", it: "Il team Televet ha affidato questo appuntamento a un altro veterinario. Non è più nella tua agenda Televet e l'importo corrispondente non ti viene versato. Ricordati di toglierlo dalla tua agenda personale.", en: "The Televet team has passed this appointment to another vet. It is no longer in your Televet diary and the corresponding amount is not paid to you. Remember to remove it from your own calendar.", es: "El equipo de Televet ha pasado esta cita a otro veterinario. Ya no figura en tu agenda Televet y el importe correspondiente no se te abona. Recuerda quitarla de tu agenda personal.", pt: "A equipa Televet passou esta consulta para outro veterinário. Já não consta da sua agenda Televet e o montante correspondente não lhe é pago. Lembre-se de a retirar da sua agenda pessoal.", de: "Das Televet-Team hat diesen Termin an einen anderen Tierarzt übergeben. Er steht nicht mehr in Ihrem Televet-Kalender und der entsprechende Betrag wird Ihnen nicht ausgezahlt. Bitte entfernen Sie ihn auch aus Ihrem eigenen Kalender.", pl: "Zespół Televet przekazał tę wizytę innemu weterynarzowi. Nie ma jej już w Twoim kalendarzu Televet, a odpowiednia kwota nie zostanie Ci wypłacona. Pamiętaj, aby usunąć ją z własnego kalendarza.", nl: "Het Televet-team heeft deze afspraak aan een andere dierenarts overgedragen. Ze staat niet meer in uw Televet-agenda en het bijbehorende bedrag wordt niet aan u uitbetaald. Denk eraan haar uit uw eigen agenda te verwijderen." },
};
export function ownerMovedEmail(d: { lang: string; name: string; oldVet: string; newVet: string; when: string; service: string; url: string }) {
  const l = langOf(d.lang), t = T[l];
  return { subject: `${MV.s[l]} · ${d.when}`, html: frame(`${t.hello}${d.name.trim() ? ` ${d.name.trim()}` : ""},`, MV.i[l].replace("{old}", d.oldVet).replace("{new}", d.newVet), [[t.when, d.when], [t.with, `${d.newVet} · ${d.service}`]],
    `<p style="margin:22px 0 0"><a href="${esc(d.url)}" style="${BTN}">${esc(MANAGE[l])}</a></p>`) };
}
export function vetMovedAwayEmail(d: { lang: string; vetName: string; when: string; client: string; service: string }) {
  const l = langOf(d.lang), t = T[l], v = (k: string) => V[k][l];
  return { subject: `${MV.vs[l]} · ${d.when}`, html: frame(`${t.hello} ${d.vetName},`, MV.vi[l], [[t.when, d.when], [v("client"), d.client], [v("service"), d.service]], "") };
}
// The vet proposes another time: to the owner (answer in their account), then to the vet (what the owner answered).
const PR: Record<string, L7> = {
  s: { fr: "Nouvel horaire proposé pour votre rendez-vous", it: "Nuovo orario proposto per il tuo appuntamento", en: "A new time is proposed for your appointment", es: "Nuevo horario propuesto para tu cita", pt: "Novo horário proposto para a sua consulta", de: "Neuer Terminvorschlag für Ihren Termin", pl: "Propozycja nowego terminu wizyty", nl: "Nieuw tijdstip voorgesteld voor uw afspraak" },
  i: { fr: "{practice} n'est pas disponible à l'horaire prévu et vous en propose un autre. Acceptez-le, ou choisissez un autre horaire parmi ses disponibilités.", it: "{practice} non è disponibile all'orario previsto e te ne propone un altro. Accettalo, oppure scegli un altro orario tra le sue disponibilità.", en: "{practice} is not available at the planned time and proposes another one. Accept it, or choose another time among their free times.", es: "{practice} no está disponible en el horario previsto y te propone otro. Acéptalo, o elige otro horario entre sus disponibilidades.", pt: "{practice} não está disponível no horário previsto e propõe-lhe outro. Aceite-o, ou escolha outro horário entre as suas disponibilidades.", de: "{practice} ist zur geplanten Zeit nicht verfügbar und schlägt Ihnen eine andere vor. Nehmen Sie sie an oder wählen Sie eine andere freie Zeit.", pl: "{practice} nie jest dostępny w zaplanowanym terminie i proponuje inny. Zaakceptuj go albo wybierz inny spośród wolnych terminów.", nl: "{practice} is op het geplande tijdstip niet beschikbaar en stelt een ander voor. Accepteer het, of kies een ander vrij tijdstip." },
  now: { fr: "Horaire actuel", it: "Orario attuale", en: "Current time", es: "Horario actual", pt: "Horário atual", de: "Bisherige Zeit", pl: "Obecny termin", nl: "Huidig tijdstip" },
  next: { fr: "Horaire proposé", it: "Orario proposto", en: "Proposed time", es: "Horario propuesto", pt: "Horário proposto", de: "Vorgeschlagene Zeit", pl: "Proponowany termin", nl: "Voorgesteld tijdstip" },
  msg: { fr: "Message du vétérinaire", it: "Messaggio del veterinario", en: "Message from the vet", es: "Mensaje del veterinario", pt: "Mensagem do veterinário", de: "Nachricht des Tierarztes", pl: "Wiadomość od weterynarza", nl: "Bericht van de dierenarts" },
  cta: { fr: "Répondre à la proposition", it: "Rispondi alla proposta", en: "Answer the proposal", es: "Responder a la propuesta", pt: "Responder à proposta", de: "Auf den Vorschlag antworten", pl: "Odpowiedz na propozycję", nl: "Op het voorstel antwoorden" },
  yesS: { fr: "Nouvel horaire accepté par le client", it: "Nuovo orario accettato dal cliente", en: "New time accepted by the client", es: "Nuevo horario aceptado por el cliente", pt: "Novo horário aceite pelo cliente", de: "Neuer Termin vom Kunden angenommen", pl: "Klient zaakceptował nowy termin", nl: "Nieuw tijdstip door de klant geaccepteerd" },
  yesI: { fr: "Le client a accepté l'horaire que vous avez proposé. Le rendez-vous est déplacé dans votre agenda Televet.", it: "Il cliente ha accettato l'orario che hai proposto. L'appuntamento è spostato nella tua agenda Televet.", en: "The client accepted the time you proposed. The appointment has moved in your Televet diary.", es: "El cliente ha aceptado el horario que propusiste. La cita se ha movido en tu agenda Televet.", pt: "O cliente aceitou o horário que propôs. A consulta foi movida na sua agenda Televet.", de: "Der Kunde hat die von Ihnen vorgeschlagene Zeit angenommen. Der Termin wurde in Ihrem Televet-Kalender verschoben.", pl: "Klient zaakceptował zaproponowany przez Ciebie termin. Wizyta została przeniesiona w Twoim kalendarzu Televet.", nl: "De klant heeft het door u voorgestelde tijdstip geaccepteerd. De afspraak is verplaatst in uw Televet-agenda." },
  noS: { fr: "Le client a choisi un autre horaire", it: "Il cliente ha scelto un altro orario", en: "The client chose another time", es: "El cliente ha elegido otro horario", pt: "O cliente escolheu outro horário", de: "Der Kunde hat eine andere Uhrzeit gewählt", pl: "Klient wybrał inny termin", nl: "De klant heeft een ander tijdstip gekozen" },
  noI: { fr: "Le client a préféré un autre horaire parmi vos disponibilités. Le rendez-vous est déplacé à cet horaire dans votre agenda Televet.", it: "Il cliente ha preferito un altro orario tra le tue disponibilità. L'appuntamento è spostato a quell'orario nella tua agenda Televet.", en: "The client preferred another of your free times. The appointment has moved to that time in your Televet diary.", es: "El cliente ha preferido otro horario entre tus disponibilidades. La cita se ha movido a ese horario en tu agenda Televet.", pt: "O cliente preferiu outro horário entre as suas disponibilidades. A consulta foi movida para esse horário na sua agenda Televet.", de: "Der Kunde hat eine andere Ihrer freien Zeiten gewählt. Der Termin wurde in Ihrem Televet-Kalender auf diese Zeit verlegt.", pl: "Klient wybrał inny z Twoich wolnych terminów. Wizyta została przeniesiona na ten termin w Twoim kalendarzu Televet.", nl: "De klant koos liever een ander vrij tijdstip van u. De afspraak is naar dat tijdstip verplaatst in uw Televet-agenda." },
  other: { fr: "Cet horaire ne vous convient pas ? Proposez-en un autre au client depuis votre espace.", it: "Questo orario non ti va bene? Proponine un altro al cliente dalla tua area.", en: "Does this time not suit you? Propose another one to the client from your space.", es: "¿No te viene bien este horario? Propón otro al cliente desde tu espacio.", pt: "Este horário não lhe convém? Proponha outro ao cliente a partir da sua área.", de: "Passt Ihnen diese Zeit nicht? Schlagen Sie dem Kunden in Ihrem Bereich eine andere vor.", pl: "Ten termin Ci nie odpowiada? Zaproponuj klientowi inny w swoim panelu.", nl: "Komt dit tijdstip u niet uit? Stel de klant in uw omgeving een ander tijdstip voor." },
};
export function ownerProposalEmail(d: { lang: string; name: string; practice: string; now: string; next: string; note?: string | null; service: string; url: string }) {
  const l = langOf(d.lang), t = T[l];
  const rows: [string, string][] = [[PR.now[l], d.now], [PR.next[l], d.next], [V.service[l], d.service], ...(d.note ? [[PR.msg[l], d.note] as [string, string]] : [])];
  return { subject: `${PR.s[l]} · ${d.next}`, html: frame(`${t.hello}${d.name.trim() ? ` ${d.name.trim()}` : ""},`, PR.i[l].replace("{practice}", d.practice), rows, `<p style="margin:22px 0 0"><a href="${esc(d.url)}" style="${BTN}">${esc(PR.cta[l])}</a></p>`) };
}
export function vetProposalAnswerEmail(d: { lang: string; vetName: string; accepted: boolean; when: string; client: string; service: string; dashboardUrl: string }) {
  const l = langOf(d.lang), t = T[l], v = (k: string) => V[k][l];
  const rows: [string, string][] = [[t.when, d.when], [v("client"), d.client], [v("service"), d.service]];
  return { subject: `${PR[d.accepted ? "yesS" : "noS"][l]} · ${d.when}`, html: frame(`${t.hello} ${d.vetName},`, PR[d.accepted ? "yesI" : "noI"][l], rows, `<p style="margin:22px 0 0"><a href="${esc(d.dashboardUrl)}" style="${BTN}">${esc(v("bookedCta"))}</a></p>`) };
}
const VC: Record<string, L7> = {
  s: { fr: "Rendez-vous annulé par le client", it: "Appuntamento annullato dal cliente", en: "Appointment cancelled by the client", es: "Cita cancelada por el cliente", pt: "Consulta anulada pelo cliente", de: "Termin vom Kunden abgesagt", pl: "Wizyta odwołana przez klienta", nl: "Afspraak geannuleerd door de klant" },
  i: { fr: "Le client a annulé ce rendez-vous. Le créneau est de nouveau libre dans votre agenda Televet.", it: "Il cliente ha annullato questo appuntamento. L'orario è di nuovo libero nella tua agenda Televet.", en: "The client has cancelled this appointment. The slot is free again in your Televet diary.", es: "El cliente ha cancelado esta cita. El horario vuelve a estar libre en tu agenda de Televet.", pt: "O cliente anulou esta consulta. O horário está novamente livre na sua agenda Televet.", de: "Der Kunde hat diesen Termin abgesagt. Der Termin ist in Ihrem Televet-Kalender wieder frei.", pl: "Klient odwołał tę wizytę. Termin jest znów wolny w Twoim kalendarzu Televet.", nl: "De klant heeft deze afspraak geannuleerd. Het tijdstip is weer vrij in uw Televet-agenda." },
  pay: { fr: "Le paiement en ligne n'est pas remboursé automatiquement : l'équipe Televet traite la demande de remboursement.", it: "Il pagamento online non viene rimborsato automaticamente: il team Televet gestisce la richiesta di rimborso.", en: "The online payment is not refunded automatically: the Televet team handles the refund request.", es: "El pago online no se reembolsa automáticamente: el equipo de Televet gestiona la solicitud de reembolso.", pt: "O pagamento online não é reembolsado automaticamente: a equipa da Televet trata do pedido de reembolso.", de: "Die Online-Zahlung wird nicht automatisch erstattet: Das Televet-Team bearbeitet die Erstattungsanfrage.", pl: "Płatność online nie wraca automatycznie: prośbą o zwrot zajmuje się zespół Televet.", nl: "De onlinebetaling wordt niet automatisch terugbetaald: het Televet-team behandelt het terugbetalingsverzoek." },
};
/** To the vet when the owner cancels a confirmed appointment. */
export function vetCancelledEmail(d: { lang: string; vetName: string; when: string; client: string; pet?: string | null; service: string; paidOnline: boolean; dashboardUrl: string }) {
  const l = langOf(d.lang), t = T[l], v = (k: string) => V[k][l];
  const rows: [string, string][] = [[t.when, d.when], [v("client"), d.client], ...(d.pet ? [[v("pet"), d.pet] as [string, string]] : []), [v("service"), d.service]];
  const after = `${d.paidOnline ? `<p style="margin:16px 0 0;font-size:14px;color:#344054">${esc(VC.pay[l])}</p>` : ""}<p style="margin:22px 0 0"><a href="${esc(d.dashboardUrl)}" style="${BTN}">${esc(v("bookedCta"))}</a></p>`;
  return { subject: `${VC.s[l]} · ${d.when}`, html: frame(`${t.hello} ${d.vetName},`, VC.i[l], rows, after) };
}

export interface VetMailData {
  lang: string; kind: "request" | "booked"; vetName: string; when: string; client: string; phone?: string | null; pet?: string | null;
  service: string; motive?: string | null; price?: string | null;
  /** home visits only */
  address?: string | null; accessNotes?: string | null; mapsUrl?: string | null; travelMin?: number | null;
  dashboardUrl: string;
}

/** To the vet: a new request to accept or decline, or a new appointment confirmed automatically. Home visits carry the address and a directions link. */
export function vetBookingEmail(d: VetMailData) {
  const l = langOf(d.lang), t = T[l], v = (k: string) => V[k][l], request = d.kind === "request";
  const rows: [string, string][] = [
    [t.when, d.when], [v("client"), [d.client, d.phone].filter(Boolean).join(" · ")],
    ...(d.pet ? [[v("pet"), d.pet] as [string, string]] : []), [v("service"), d.service],
    ...(d.motive ? [[v("motive"), d.motive] as [string, string]] : []),
    ...(d.address ? [[t.where, d.address] as [string, string]] : []),
    ...(d.address && d.accessNotes ? [[v("access"), d.accessNotes] as [string, string]] : []),
    ...(d.address && d.travelMin ? [[v("travel"), v("travelV").replace("{n}", String(d.travelMin))] as [string, string]] : []),
    ...(d.price ? [[v("price"), d.price] as [string, string]] : []),
  ];
  const after = `${d.address && d.mapsUrl ? `<p style="margin:18px 0 0"><a href="${esc(d.mapsUrl)}" style="color:#053ABE;font-weight:bold;font-size:15px">${esc(v("maps"))} →</a></p>` : ""}
<p style="margin:22px 0 0"><a href="${esc(d.dashboardUrl)}" style="${BTN}">${esc(v(request ? "reqCta" : "bookedCta"))}</a></p>
<p style="margin:16px 0 0;font-size:14px;line-height:1.5;color:#475569">${esc(PR.other[l])}</p>`;
  return { subject: `${v(request ? "reqS" : "bookedS")} · ${d.when}`, html: frame(`${t.hello} ${d.vetName},`, v(request ? "reqI" : "bookedI"), rows, after) };
}

/** To the owner when the vet declines a request: what happened, the vet's message if any, and a way to pick another time. */
export function declinedEmail(d: { lang: string; name: string; practice: string; when: string; reply?: string | null; paidOnline: boolean; againUrl: string }) {
  const l = langOf(d.lang), t = T[l], v = (k: string) => V[k][l];
  const after = `${d.reply ? `<p style="margin:16px 0 4px;font-size:13px;color:#526077">${esc(v("decReply"))}</p><p style="margin:0;font-size:15px;line-height:1.5">${esc(d.reply).replace(/\n/g, "<br>")}</p>` : ""}
${d.paidOnline ? `<p style="margin:16px 0 0;font-size:14px;color:#344054">${esc(v("decPay"))}</p>` : ""}
<p style="margin:22px 0 0"><a href="${esc(d.againUrl)}" style="${BTN}">${esc(v("decCta"))}</a></p>`;
  return { subject: v("decS"), html: frame(`${t.hello} ${d.name},`, v("decI").replace("{practice}", d.practice).replace("{when}", d.when), [], after) };
}

