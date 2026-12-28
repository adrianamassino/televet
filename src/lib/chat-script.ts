/**
 * Scripted site assistant: fixed answers, no AI call, no cost per message.
 * It recognises what the visitor is after (emergency, home visit, video, clinic, price, account, vet sign-up, a health
 * question) from keywords, answers with a prepared text in the visitor's language and points to booking pages and to
 * the matching articles of the blog. It never assesses an animal: health questions go to an article and to a vet.
 */
import type { Audience, BotTurn, CtaKey } from "./chat";
import { looksLikeEmergency } from "./chat";

export type Intent = "emergency" | "vet" | "home" | "video" | "clinic" | "price" | "account" | "hello" | "health";
export type ArticleRef = { slug: string; title: string };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const RX: Record<Exclude<Intent, "emergency" | "health">, RegExp> = {
  vet: /\b(je suis veterinaire|suis (un |une )?(veto|veterinaire)|sono (un |una )?veterinari|i am a vet|i'm a vet|soy veterinari|sou veterinari|ich bin tierarzt|ik ben dierenarts|jestem weterynarz|inscri\w* (ma |mon )?(clinique|cabinet)|iscriver\w* (la mia )?clinica|register my (clinic|practice)|televet pro|compte pro|account pro|logiciel|gestionale|agenda (en ligne|online)|commission)/,
  home: /(domicile|domicilio|a casa|home visit|at home|house call|hausbesuch|zu hause|aan huis|thuis|wizyt\w* domow|w domu|chez moi|chez nous)/,
  video: /(teleconsult|teleconseil|telemed|visio|video|en ligne|online|a distance|a distanza|videochiamata|videollamada|remote|per video|na odleglosc)/,
  clinic: /(clinique|cabinet|clinica|ambulatorio|clinic\b|practice|praxis|klinik|praktijk|kliniek|przychodni|gabinet|pres de|vicino|near me|cerca de|perto de|in der nahe|in de buurt|w poblizu)/,
  price: /(prix|tarif|combien|cout|coute|quanto costa|costo|prezzo|tariff|price|how much|cost|cuanto|precio|cuesta|preco|custa|quanto custa|kosten|preis|wie viel|prijs|hoeveel|cena|ile kosztuje|koszt)/,
  account: /(annul|rembours|mon compte|mot de passe|rendez-vous|facture|cancel|refund|my account|password|appointment|invoice|disdir|rimbors|il mio account|appuntament|fattura|cancelar|reembols|mi cuenta|contrasena|cita\b|factura|minha conta|senha|consulta marcada|stornier|erstatt|mein konto|passwort|termin|rechnung|annuler|terugbetal|mijn account|wachtwoord|afspraak|anulow|zwrot|moje konto|haslo|wizyt\w* umowion)/,
  hello: /^\s*(bonjour|salut|bonsoir|coucou|ciao|buongiorno|buonasera|salve|hello|hi|hey|hola|buenas|buenos dias|ola|bom dia|boa tarde|hallo|guten tag|goedendag|dag|czesc|dzien dobry|merci|grazie|thanks|thank you|gracias|obrigad\w*|danke|dank u|dziekuje)\b[\s!.,]*$/,
};

/** What the message is about. Emergencies win over everything; a vet stays a vet for the whole conversation. */
export function detectIntent(text: string, prevAudience: Audience = "unknown"): Intent {
  if (looksLikeEmergency(text)) return "emergency";
  const t = norm(text);
  if (RX.vet.test(t) || (prevAudience === "vet" && !RX.hello.test(t))) return "vet";
  if (RX.hello.test(t)) return "hello";
  if (RX.account.test(t)) return "account";
  if (RX.price.test(t)) return "price";
  if (RX.home.test(t)) return "home";
  if (RX.video.test(t)) return "video";
  if (RX.clinic.test(t)) return "clinic";
  return "health";
}

type Texts = Record<Intent | "healthNoArticle", string>;
const T: Record<string, Texts> = {
  fr: {
    emergency: "Ce que vous décrivez peut être une urgence. N'attendez pas : contactez tout de suite un vétérinaire ou la clinique d'urgence la plus proche. Si vous ne pouvez pas vous déplacer, un vétérinaire Televet peut vous orienter en visio.",
    vet: "Televet aide les vétérinaires et les cliniques à recevoir des rendez-vous en ligne : téléconseil en visio, visites à domicile et consultations en clinique, avec agenda et paiement intégrés. L'inscription prend quelques minutes, puis notre équipe valide votre profil.",
    home: "Oui : sur Televet, vous pouvez demander la visite d'un vétérinaire chez vous. Choisissez votre ville, le créneau qui vous convient et décrivez votre animal ; le vétérinaire confirme le rendez-vous.",
    video: "Vous pouvez parler à un vétérinaire en visio, depuis chez vous : vous choisissez le vétérinaire et l'horaire, puis vous recevez le lien de la visio. Le vétérinaire vous conseille et vous dit s'il faut un examen en clinique.",
    clinic: "Vous pouvez chercher une clinique ou un vétérinaire près de chez vous et réserver directement en ligne quand le rendez-vous est proposé.",
    price: "Chaque vétérinaire fixe ses propres tarifs. Le prix est affiché sur son profil et rappelé avant le paiement : vous le voyez toujours avant de réserver.",
    account: "Vos rendez-vous sont dans votre compte : vous pouvez y retrouver le lien de la visio et annuler une demande encore en attente. Pour un remboursement, une facture ou un problème de connexion, écrivez à l'équipe : elle vous répond par e-mail.",
    hello: "Bonjour ! Je suis l'assistant automatique de Televet. Dites-moi ce que vous cherchez : parler à un vétérinaire en visio, une visite à domicile, une clinique, ou un guide sur la santé de votre animal.",
    health: "Je suis un assistant automatique : je ne peux pas évaluer l'état de votre animal. Voici des guides qui peuvent vous aider ; et si vous êtes inquiet, le plus sûr est d'en parler à un vétérinaire.",
    healthNoArticle: "Je suis un assistant automatique : je ne peux pas évaluer l'état de votre animal. Le plus sûr est d'en parler à un vétérinaire ; vous trouverez aussi nos guides santé rédigés pour les propriétaires.",
  },
  it: {
    emergency: "Quello che descrivi può essere un'emergenza. Non aspettare: contatta subito un veterinario o la clinica di pronto soccorso più vicina. Se non puoi spostarti, un veterinario Televet può orientarti in video.",
    vet: "Televet aiuta veterinari e cliniche a ricevere appuntamenti online: teleconsulti in video, visite a domicilio e visite in clinica, con agenda e pagamento integrati. L'iscrizione richiede pochi minuti, poi il nostro team approva il profilo.",
    home: "Sì: su Televet puoi chiedere la visita di un veterinario a casa tua. Scegli la città, l'orario che preferisci e descrivi il tuo animale; il veterinario conferma l'appuntamento.",
    video: "Puoi parlare con un veterinario in video, da casa: scegli il veterinario e l'orario, poi ricevi il link della videochiamata. Il veterinario ti consiglia e ti dice se serve una visita in clinica.",
    clinic: "Puoi cercare una clinica o un veterinario vicino a te e prenotare direttamente online quando l'appuntamento è disponibile.",
    price: "Ogni veterinario stabilisce le proprie tariffe. Il prezzo è indicato sul suo profilo e ripetuto prima del pagamento: lo vedi sempre prima di prenotare.",
    account: "I tuoi appuntamenti sono nel tuo account: lì trovi il link della videochiamata e puoi annullare una richiesta ancora in attesa. Per un rimborso, una fattura o un problema di accesso scrivi al team: ti risponde per e-mail.",
    hello: "Ciao! Sono l'assistente automatico di Televet. Dimmi cosa cerchi: parlare con un veterinario in video, una visita a domicilio, una clinica o una guida sulla salute del tuo animale.",
    health: "Sono un assistente automatico: non posso valutare le condizioni del tuo animale. Ecco alcune guide che possono aiutarti; se sei preoccupato, la cosa più sicura è parlarne con un veterinario.",
    healthNoArticle: "Sono un assistente automatico: non posso valutare le condizioni del tuo animale. La cosa più sicura è parlarne con un veterinario; trovi anche le nostre guide sulla salute scritte per i proprietari.",
  },
  en: {
    emergency: "What you describe may be an emergency. Don't wait: contact a vet or the nearest emergency clinic right away. If you can't travel, a Televet vet can guide you by video.",
    vet: "Televet helps vets and clinics receive bookings online: video consultations, home visits and clinic appointments, with a built-in diary and payment. Signing up takes a few minutes, then our team approves your profile.",
    home: "Yes: on Televet you can ask for a vet to visit you at home. Choose your town and a time that suits you and describe your pet; the vet confirms the appointment.",
    video: "You can talk to a vet by video from home: pick the vet and the time, then you receive the video link. The vet advises you and tells you whether an examination at a clinic is needed.",
    clinic: "You can look for a clinic or a vet near you and book online whenever the appointment is offered.",
    price: "Each vet sets their own fees. The amount is shown on the vet's profile and again before payment, so you always see it before booking.",
    account: "Your appointments are in your account: you'll find the video link there and can withdraw a request that is still pending. For a refund, an invoice or a sign-in problem, write to the team and they will reply by email.",
    hello: "Hello! I'm Televet's automatic assistant. Tell me what you're looking for: a video call with a vet, a home visit, a clinic, or a guide about your pet's health.",
    health: "I'm an automatic assistant, so I can't assess your pet. Here are some guides that may help; if you're worried, the safest thing is to talk to a vet.",
    healthNoArticle: "I'm an automatic assistant, so I can't assess your pet. The safest thing is to talk to a vet; you can also read our health guides written for owners.",
  },
  es: {
    emergency: "Lo que describes puede ser una urgencia. No esperes: contacta ya con un veterinario o con la clínica de urgencias más cercana. Si no puedes desplazarte, un veterinario de Televet puede orientarte por vídeo.",
    vet: "Televet ayuda a veterinarios y clínicas a recibir citas online: consultas por vídeo, visitas a domicilio y citas en clínica, con agenda y pago integrados. El registro lleva unos minutos y después nuestro equipo aprueba el perfil.",
    home: "Sí: en Televet puedes pedir que un veterinario vaya a tu casa. Elige tu ciudad y el horario que te convenga y describe a tu mascota; el veterinario confirma la cita.",
    video: "Puedes hablar con un veterinario por vídeo desde casa: eliges el veterinario y la hora y recibes el enlace de la videollamada. El veterinario te aconseja y te dice si hace falta una exploración en clínica.",
    clinic: "Puedes buscar una clínica o un veterinario cerca de ti y reservar online cuando la cita esté disponible.",
    price: "Cada veterinario fija sus propios honorarios. El importe aparece en su perfil y de nuevo antes del pago: siempre lo ves antes de reservar.",
    account: "Tus citas están en tu cuenta: ahí encuentras el enlace de la videollamada y puedes anular una solicitud que siga pendiente. Para un reembolso, una factura o un problema de acceso, escribe al equipo y te responderán por correo.",
    hello: "¡Hola! Soy el asistente automático de Televet. Dime qué buscas: hablar con un veterinario por vídeo, una visita a domicilio, una clínica o una guía sobre la salud de tu mascota.",
    health: "Soy un asistente automático: no puedo valorar el estado de tu mascota. Aquí tienes guías que pueden ayudarte; si estás preocupado, lo más seguro es hablar con un veterinario.",
    healthNoArticle: "Soy un asistente automático: no puedo valorar el estado de tu mascota. Lo más seguro es hablar con un veterinario; también tienes nuestras guías de salud para propietarios.",
  },
  pt: {
    emergency: "O que descreve pode ser uma urgência. Não espere: contacte já um veterinário ou a clínica de urgência mais próxima. Se não puder deslocar-se, um veterinário da Televet pode orientar por vídeo.",
    vet: "A Televet ajuda veterinários e clínicas a receber marcações online: consultas por vídeo, visitas ao domicílio e consultas na clínica, com agenda e pagamento integrados. O registo leva poucos minutos e depois a nossa equipa aprova o perfil.",
    home: "Sim: na Televet pode pedir a visita de um veterinário a sua casa. Escolha a cidade e o horário que lhe convém e descreva o seu animal; o veterinário confirma a marcação.",
    video: "Pode falar com um veterinário por vídeo, a partir de casa: escolhe o veterinário e a hora e recebe a ligação da videochamada. O veterinário aconselha e diz se é preciso um exame na clínica.",
    clinic: "Pode procurar uma clínica ou um veterinário perto de si e marcar online quando a consulta estiver disponível.",
    price: "Cada veterinário define os seus honorários. O valor aparece no perfil e de novo antes do pagamento: vê-o sempre antes de marcar.",
    account: "As suas marcações estão na sua conta: aí encontra a ligação da videochamada e pode anular um pedido ainda pendente. Para um reembolso, uma fatura ou um problema de acesso, escreva à equipa, que responde por e-mail.",
    hello: "Olá! Sou o assistente automático da Televet. Diga-me o que procura: falar com um veterinário por vídeo, uma visita ao domicílio, uma clínica ou um guia sobre a saúde do seu animal.",
    health: "Sou um assistente automático: não posso avaliar o estado do seu animal. Aqui estão guias que podem ajudar; se estiver preocupado, o mais seguro é falar com um veterinário.",
    healthNoArticle: "Sou um assistente automático: não posso avaliar o estado do seu animal. O mais seguro é falar com um veterinário; tem também os nossos guias de saúde para tutores.",
  },
  de: {
    emergency: "Was Sie beschreiben, kann ein Notfall sein. Warten Sie nicht: Wenden Sie sich sofort an eine Tierarztpraxis oder die nächste Notfallklinik. Wenn Sie nicht fahren können, kann ein Televet-Tierarzt Sie per Video beraten.",
    vet: "Televet hilft Tierärzten und Praxen, Termine online zu erhalten: Videosprechstunde, Hausbesuche und Termine in der Praxis, mit Kalender und Zahlung. Die Anmeldung dauert wenige Minuten, danach gibt unser Team Ihr Profil frei.",
    home: "Ja: Bei Televet können Sie einen Hausbesuch anfragen. Wählen Sie Ihren Ort und eine passende Zeit und beschreiben Sie Ihr Tier; der Tierarzt bestätigt den Termin.",
    video: "Sie können von zu Hause aus per Video mit einem Tierarzt sprechen: Tierarzt und Uhrzeit wählen, dann erhalten Sie den Videolink. Der Tierarzt berät Sie und sagt, ob eine Untersuchung in der Praxis nötig ist.",
    clinic: "Sie können eine Praxis oder einen Tierarzt in Ihrer Nähe suchen und online buchen, sobald der Termin angeboten wird.",
    price: "Jeder Tierarzt legt sein Honorar selbst fest. Der Betrag steht im Profil und noch einmal vor der Zahlung: Sie sehen ihn immer vor der Buchung.",
    account: "Ihre Termine finden Sie in Ihrem Konto: dort steht der Videolink, und eine noch offene Anfrage können Sie zurückziehen. Bei Erstattung, Rechnung oder Problemen mit der Anmeldung schreiben Sie dem Team; es antwortet per E-Mail.",
    hello: "Hallo! Ich bin der automatische Assistent von Televet. Sagen Sie mir, was Sie suchen: ein Videogespräch mit einem Tierarzt, einen Hausbesuch, eine Praxis oder einen Ratgeber zur Gesundheit Ihres Tieres.",
    health: "Ich bin ein automatischer Assistent und kann den Zustand Ihres Tieres nicht beurteilen. Diese Ratgeber können helfen; wenn Sie sich Sorgen machen, sprechen Sie am besten mit einem Tierarzt.",
    healthNoArticle: "Ich bin ein automatischer Assistent und kann den Zustand Ihres Tieres nicht beurteilen. Am sichersten ist ein Gespräch mit einem Tierarzt; außerdem finden Sie unsere Gesundheitsratgeber für Halter.",
  },
  nl: {
    emergency: "Wat u beschrijft kan een noodgeval zijn. Wacht niet: neem meteen contact op met een dierenarts of de dichtstbijzijnde spoedkliniek. Kunt u niet weg, dan kan een Televet-dierenarts u via video verder helpen.",
    vet: "Televet helpt dierenartsen en praktijken om online afspraken te ontvangen: videoconsulten, huisbezoeken en afspraken in de praktijk, met agenda en betaling. Aanmelden duurt enkele minuten, daarna keurt ons team uw profiel goed.",
    home: "Ja: bij Televet kunt u een huisbezoek van een dierenarts aanvragen. Kies uw plaats en een geschikt tijdstip en beschrijf uw dier; de dierenarts bevestigt de afspraak.",
    video: "U kunt vanuit huis via video met een dierenarts spreken: u kiest de dierenarts en het tijdstip en ontvangt de videolink. De dierenarts adviseert u en zegt of een onderzoek in de praktijk nodig is.",
    clinic: "U kunt een praktijk of dierenarts bij u in de buurt zoeken en online boeken wanneer de afspraak wordt aangeboden.",
    price: "Elke dierenarts bepaalt zijn eigen honorarium. Het bedrag staat op het profiel en nogmaals vóór de betaling: u ziet het altijd voordat u boekt.",
    account: "Uw afspraken staan in uw account: daar vindt u de videolink en kunt u een aanvraag die nog openstaat intrekken. Voor een terugbetaling, een factuur of een inlogprobleem schrijft u het team; u krijgt per e-mail antwoord.",
    hello: "Hallo! Ik ben de automatische assistent van Televet. Zeg me wat u zoekt: een videogesprek met een dierenarts, een huisbezoek, een praktijk of een gids over de gezondheid van uw dier.",
    health: "Ik ben een automatische assistent en kan de toestand van uw dier niet beoordelen. Deze gidsen kunnen helpen; maakt u zich zorgen, dan is praten met een dierenarts het veiligst.",
    healthNoArticle: "Ik ben een automatische assistent en kan de toestand van uw dier niet beoordelen. Het veiligst is praten met een dierenarts; u vindt ook onze gezondheidsgidsen voor eigenaren.",
  },
  pl: {
    emergency: "To, co opisujesz, może być nagłym przypadkiem. Nie czekaj: od razu skontaktuj się z weterynarzem lub najbliższą kliniką dyżurną. Jeśli nie możesz dojechać, weterynarz Televet może pokierować Cię przez wideo.",
    vet: "Televet pomaga weterynarzom i klinikom przyjmować rezerwacje online: konsultacje wideo, wizyty domowe i wizyty w klinice, z kalendarzem i płatnością. Rejestracja zajmuje kilka minut, potem nasz zespół zatwierdza profil.",
    home: "Tak: w Televet możesz poprosić o wizytę weterynarza w domu. Wybierz miejscowość i dogodny termin oraz opisz zwierzaka; weterynarz potwierdza wizytę.",
    video: "Możesz porozmawiać z weterynarzem przez wideo, z domu: wybierasz weterynarza i godzinę, a potem dostajesz link do rozmowy. Weterynarz doradzi i powie, czy potrzebne jest badanie w klinice.",
    clinic: "Możesz poszukać kliniki lub weterynarza w pobliżu i zarezerwować online, gdy termin jest dostępny.",
    price: "Każdy weterynarz ustala własne honorarium. Kwota jest podana na profilu i jeszcze raz przed płatnością: zawsze widzisz ją przed rezerwacją.",
    account: "Twoje wizyty są na Twoim koncie: znajdziesz tam link do rozmowy wideo i możesz wycofać prośbę, która jeszcze czeka. W sprawie zwrotu, faktury lub problemu z logowaniem napisz do zespołu; odpowie e-mailem.",
    hello: "Dzień dobry! Jestem automatycznym asystentem Televet. Napisz, czego szukasz: rozmowy wideo z weterynarzem, wizyty domowej, kliniki czy poradnika o zdrowiu zwierzaka.",
    health: "Jestem automatycznym asystentem i nie mogę ocenić stanu Twojego zwierzaka. Oto poradniki, które mogą pomóc; jeśli się martwisz, najbezpieczniej porozmawiać z weterynarzem.",
    healthNoArticle: "Jestem automatycznym asystentem i nie mogę ocenić stanu Twojego zwierzaka. Najbezpieczniej porozmawiać z weterynarzem; znajdziesz też nasze poradniki zdrowotne dla opiekunów.",
  },
};

const CTAS: Record<Intent, CtaKey[]> = {
  emergency: ["book_video", "find_clinic"], vet: ["vet_signup", "contact"], home: ["book_home", "book_video"], video: ["book_video", "book_home"],
  clinic: ["find_clinic", "book_home"], price: ["book_video", "book_home", "faq"], account: ["contact", "faq"], hello: ["book_video", "book_home", "find_clinic"], health: ["book_video", "blog"],
};

// words too common to tell one article from another
const COMMON = new Set(("chien chiens chat chats animal animaux veterinaire veterinaires pourquoi comment quand quoi faire avec pour dans sans cane cani gatto gatti animale animali veterinario perche come quando cosa fare " +
  "dogs cats pets vets what when should does have with your from about that this perro perros gato gatos mascota mascotas porque como cuando hacer para caes animais hund hunde katze katzen tier warum wann " +
  "hond honden katten dier waarom wanneer pies koty zwierze dlaczego kiedy mon ma mes notre votre mio mia tuo tua bonjour merci depuis jours beaucoup tres plus").split(" "));
const words = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !COMMON.has(w));

/** Up to two articles whose title or address shares a meaningful word with the question (longest shared words first). */
export function matchArticles(text: string, posts: ArticleRef[], max = 2): ArticleRef[] {
  const q = [...new Set(words(text))];
  if (!q.length) return [];
  const stem = (w: string) => (w.length > 6 ? w.slice(0, 6) : w);
  const qs = new Set(q.map(stem));
  return posts
    .map((p) => { const hit = [...new Set(words(`${p.title} ${p.slug}`).map(stem))].filter((w) => qs.has(w)); return { p, score: hit.reduce((a, w) => a + w.length, 0), n: hit.length }; })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || b.score - a.score || a.p.title.length - b.p.title.length)
    .slice(0, max).map((x) => x.p);
}

/** The prepared answer for one visitor message, plus the articles to link under it. */
export function scriptedTurn(text: string, lang: string, prevAudience: Audience, posts: ArticleRef[]): { turn: BotTurn; articles: ArticleRef[] } {
  const intent = detectIntent(text, prevAudience);
  const t = T[lang] ?? T.en;
  const articles = intent === "health" || intent === "emergency" ? matchArticles(text, posts) : [];
  const reply = intent === "health" && !articles.length ? t.healthNoArticle : t[intent];
  const audience: Audience = intent === "vet" ? "vet" : intent === "hello" ? prevAudience : prevAudience === "vet" ? "vet" : "owner";
  const cta = intent === "health" && articles.length ? (["book_video"] as CtaKey[]) : CTAS[intent];
  return { turn: { reply, audience, urgency: intent === "emergency" ? "emergency" : "none", cta: [...cta], topic: intent, needs_human: intent === "account" }, articles };
}
