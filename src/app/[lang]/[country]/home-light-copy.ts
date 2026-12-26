import { voseo } from "@/lib/voseo";
import { brazilian } from "@/lib/brazilian";
/** Copy of the light home design (services cards, how it works, why Televet). */
export interface HL {
  svcEyebrow: string; svcH: string; svcP: string; explore: string; cards: [string, string, string, string];
  howEyebrow: string; howH: string; steps: [string, string, string]; seeHow: string;
  whyEyebrow: string; whyH: string; pts: [string, string, string, string, string]; more: string; avail: string; countries: string; menu: string;
}
export const HOME_LIGHT: Record<string, HL> = {
  en: { svcEyebrow: "Our services", svcH: "Comprehensive veterinary care, online.", svcP: "From routine advice to urgent concerns, our expert vets are here to help.", explore: "Explore all services", cards: ["General consultation", "Preventive care", "Skin & allergy advice", "Small pets"],
    howEyebrow: "How it works", howH: "Simple. Fast. Secure.", steps: ["Choose your veterinarian", "Book your appointment", "Connect by video or at home"], seeHow: "See how it works",
    whyEyebrow: "Why choose Televet", whyH: "Professional care, with a personal touch.", pts: ["Qualified veterinarians", "Instant online access", "International coverage", "Flexible consultations", "Easy booking"], more: "Learn more", avail: "Available in", countries: "countries", menu: "Menu" },
  fr: { svcEyebrow: "Nos services", svcH: "Des soins vétérinaires complets, en ligne.", svcP: "Du conseil de routine aux situations urgentes, nos vétérinaires sont là pour vous aider.", explore: "Voir tous les services", cards: ["Consultation générale", "Prévention", "Peau et allergies", "Petits animaux"],
    howEyebrow: "Comment ça marche", howH: "Simple. Rapide. Sécurisé.", steps: ["Choisissez votre vétérinaire", "Réservez votre rendez-vous", "Consultez en visio ou à domicile"], seeHow: "Voir comment ça marche",
    whyEyebrow: "Pourquoi choisir Televet", whyH: "Des soins professionnels, avec une attention personnelle.", pts: ["Vétérinaires diplômés", "Accès en ligne immédiat", "Présence internationale", "Consultations flexibles", "Réservation facile"], more: "En savoir plus", avail: "Disponible dans", countries: "pays", menu: "Menu" },
  it: { svcEyebrow: "I nostri servizi", svcH: "Cure veterinarie complete, online.", svcP: "Dai consigli di routine alle situazioni urgenti, i nostri veterinari sono qui per aiutarti.", explore: "Scopri tutti i servizi", cards: ["Visita generale", "Prevenzione", "Pelle e allergie", "Piccoli animali"],
    howEyebrow: "Come funziona", howH: "Semplice. Veloce. Sicuro.", steps: ["Scegli il tuo veterinario", "Prenota l'appuntamento", "Fai la visita in video o a domicilio"], seeHow: "Guarda come funziona",
    whyEyebrow: "Perché scegliere Televet", whyH: "Cure professionali, con un tocco personale.", pts: ["Veterinari qualificati", "Accesso online immediato", "Presenza internazionale", "Visite flessibili", "Prenotazione facile"], more: "Scopri di più", avail: "Disponibile in", countries: "paesi", menu: "Menu" },
  es: { svcEyebrow: "Nuestros servicios", svcH: "Atención veterinaria completa, en línea.", svcP: "Desde consejos de rutina hasta situaciones urgentes, nuestros veterinarios están para ayudarte.", explore: "Ver todos los servicios", cards: ["Consulta general", "Prevención", "Piel y alergias", "Pequeños animales"],
    howEyebrow: "Cómo funciona", howH: "Simple. Rápido. Seguro.", steps: ["Elige tu veterinario", "Reserva tu cita", "Consulta por video o a domicilio"], seeHow: "Ver cómo funciona",
    whyEyebrow: "Por qué elegir Televet", whyH: "Atención profesional, con un toque personal.", pts: ["Veterinarios titulados", "Acceso en línea inmediato", "Presencia internacional", "Consultas flexibles", "Reserva fácil"], more: "Saber más", avail: "Disponible en", countries: "países", menu: "Menú" },
  pt: { svcEyebrow: "Os nossos serviços", svcH: "Cuidados veterinários completos, online.", svcP: "Dos conselhos de rotina às situações urgentes, os nossos veterinários estão aqui para ajudar.", explore: "Ver todos os serviços", cards: ["Consulta geral", "Prevenção", "Pele e alergias", "Pequenos animais"],
    howEyebrow: "Como funciona", howH: "Simples. Rápido. Seguro.", steps: ["Escolha o seu veterinário", "Marque a sua consulta", "Consulte por vídeo ou ao domicílio"], seeHow: "Ver como funciona",
    whyEyebrow: "Porquê escolher a Televet", whyH: "Cuidados profissionais, com um toque pessoal.", pts: ["Veterinários qualificados", "Acesso online imediato", "Presença internacional", "Consultas flexíveis", "Marcação fácil"], more: "Saber mais", avail: "Disponível em", countries: "países", menu: "Menu" },
  de: { svcEyebrow: "Unsere Leistungen", svcH: "Umfassende tierärztliche Betreuung, online.", svcP: "Vom Routine-Rat bis zum dringenden Anliegen: Unsere Tierärzte sind für Sie da.", explore: "Alle Leistungen ansehen", cards: ["Allgemeine Sprechstunde", "Vorsorge", "Haut und Allergien", "Kleintiere"],
    howEyebrow: "So funktioniert es", howH: "Einfach. Schnell. Sicher.", steps: ["Tierarzt auswählen", "Termin buchen", "Per Video oder zu Hause beraten lassen"], seeHow: "So funktioniert es",
    whyEyebrow: "Warum Televet", whyH: "Professionelle Betreuung, mit persönlicher Note.", pts: ["Qualifizierte Tierärzte", "Sofortiger Online-Zugang", "International vertreten", "Flexible Sprechstunden", "Einfache Buchung"], more: "Mehr erfahren", avail: "Verfügbar in", countries: "Ländern", menu: "Menü" },
  pl: { svcEyebrow: "Nasze usługi", svcH: "Kompleksowa opieka weterynaryjna, online.", svcP: "Od rutynowych porad po pilne sprawy: nasi weterynarze są po to, by pomóc.", explore: "Zobacz wszystkie usługi", cards: ["Konsultacja ogólna", "Profilaktyka", "Skóra i alergie", "Małe zwierzęta"],
    howEyebrow: "Jak to działa", howH: "Prosto. Szybko. Bezpiecznie.", steps: ["Wybierz weterynarza", "Zarezerwuj wizytę", "Konsultacja wideo lub w domu"], seeHow: "Zobacz, jak to działa",
    whyEyebrow: "Dlaczego Televet", whyH: "Profesjonalna opieka, z osobistym podejściem.", pts: ["Wykwalifikowani weterynarze", "Natychmiastowy dostęp online", "Zasięg międzynarodowy", "Elastyczne konsultacje", "Łatwa rezerwacja"], more: "Dowiedz się więcej", avail: "Dostępne w", countries: "krajach", menu: "Menu" },
  nl: { svcEyebrow: "Onze diensten", svcH: "Complete diergeneeskundige zorg, online.", svcP: "Van routineadvies tot dringende vragen: onze dierenartsen staan voor u klaar.", explore: "Bekijk alle diensten", cards: ["Algemeen consult", "Preventie", "Huid en allergieën", "Kleine huisdieren"],
    howEyebrow: "Hoe het werkt", howH: "Eenvoudig. Snel. Veilig.", steps: ["Kies uw dierenarts", "Boek uw afspraak", "Consult via video of aan huis"], seeHow: "Bekijk hoe het werkt",
    whyEyebrow: "Waarom Televet", whyH: "Professionele zorg, met een persoonlijke aanpak.", pts: ["Gediplomeerde dierenartsen", "Direct online toegang", "Internationaal aanwezig", "Flexibele consulten", "Eenvoudig boeken"], more: "Meer weten", avail: "Beschikbaar in", countries: "landen", menu: "Menu" },
};
HOME_LIGHT["pt-BR"] = brazilian(HOME_LIGHT.pt);
HOME_LIGHT["es-AR"] = voseo(HOME_LIGHT.es);
