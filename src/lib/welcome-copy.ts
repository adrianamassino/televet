import { voseo } from "./voseo";
import { brazilian } from "./brazilian";
// Hero, two consultation paths, trust points, four steps and navigation.
type Welcome = {
  mobile: { intro: string; videoTitle: string; videoText: string; videoAction: string; homeText: string; homeAction: string; clinic: string };
  title: [string, string]; intro: string; video: [string, string]; home: [string, string];
  clinic: string; unknownArea: string;
  trust: [string, string, string]; steps: [string, string][]; animals: string;
  specialties: string; vets: string;
  menu: [string, string, string, string];
};
export const welcome: Record<string, Welcome> = {
  it: {
    specialties: "Specialità", vets: "Veterinari",
    mobile: {"intro": "Cure veterinarie semplici e rapide, quando e dove ti servono.", "videoTitle": "Teleconsulto veterinario", "videoText": "Parla con un veterinario online, ovunque tu sia.", "videoAction": "Consulta online", "homeText": "Un veterinario viene a casa tua, senza stress.", "homeAction": "Richiedi la visita", "clinic": "Oppure visita in clinica"},
    title: ["La salute del tuo animale,", "sempre vicina."],
    intro: "Teleconsulto veterinario e visite a domicilio con professionisti qualificati, quando e dove ne hai bisogno.",
    video: ["Teleconsulto", "Parla con un veterinario online"], home: ["Veterinario a domicilio", "Richiedi una visita a casa"],
    trust: ["Veterinari verificati", "Prenotazione facile", "Pagamenti sicuri"],
    clinic: "Oppure prenota in clinica", unknownArea: "Zona da confermare",
    steps: [["Prenota in pochi clic","Scegli servizio, data e orario."],["Parla online","Consulenze rapide e sicure."],["Ricevi la visita a casa","Un veterinario da te, senza stress."],["Gestisci la salute","Cartella sanitaria sempre con te."]],
    animals: "Per quali animali?", menu: ["Trova un veterinario","Come funziona","Accedi","Registrati"]
  },
  fr: {
    specialties: "Spécialités", vets: "Vétérinaires",
    mobile: {"intro": "Téléconsultation vétérinaire et vétérinaire à domicile : des soins simples et rapides, où et quand vous en avez besoin.", "videoTitle": "Téléconsultation vétérinaire", "videoText": "Téléconseil en ligne avec un vétérinaire.", "videoAction": "Consulter en ligne", "homeText": "Un vétérinaire se déplace chez vous, en toute sérénité.", "homeAction": "Demander une visite", "clinic": "Ou consultation en clinique"},
    title: ["La santé de votre animal,", "toujours à vos côtés."],
    intro: "Téléconseil vétérinaire et visites à domicile avec des professionnels qualifiés, où et quand vous en avez besoin.",
    video: ["Téléconseil", "Parlez à un vétérinaire en ligne"], home: ["Vétérinaire à domicile", "Demandez une visite chez vous"],
    trust: ["Vétérinaires vérifiés","Réservation facile","Paiements sécurisés"],
    clinic: "Ou prendre rendez-vous en clinique", unknownArea: "Zone à confirmer",
    steps: [["Réservez en quelques clics","Choisissez le service et le créneau."],["Échangez en ligne","Des conseils rapides et sécurisés."],["Recevez une visite","Un vétérinaire chez vous, sans stress."],["Suivez sa santé","Son carnet toujours à portée de main."]],
    animals: "Pour quels animaux ?", menu: ["Trouver un vétérinaire","Comment ça marche","Se connecter","Inscription"]
  },
  en: {
    specialties: "Specialties", vets: "Vets",
    mobile: {"intro": "Simple, quick veterinary care when and where you need it.", "videoTitle": "Online vet consultation", "videoText": "Talk to a vet online wherever you are.", "videoAction": "Consult online", "homeText": "A vet comes to your home for a stress-free visit.", "homeAction": "Request a visit", "clinic": "Or visit a clinic"},
    title: ["Care for your pet,", "always close by."],
    intro: "Online consultations and home visits with qualified vets, whenever and wherever you need them.",
    video: ["Online consultation","Talk to a vet online"], home: ["Vet home visit","Request a visit at home"],
    trust: ["Verified vets","Easy booking","Secure payments"],
    clinic: "Or book a clinic visit", unknownArea: "Area to be confirmed",
    steps: [["Book in a few clicks","Choose a service, date and time."],["Talk online","Get prompt, secure advice."],["Get a home visit","A vet at your door, stress-free."],["Manage pet health","Keep records at your fingertips."]],
    animals: "Which pets?", menu: ["Find a vet","How it works","Sign in","Sign up"]
  },
  es: {
    specialties: "Especialidades", vets: "Veterinarios",
    mobile: {"intro": "Atención veterinaria sencilla y rápida, donde y cuando la necesites.", "videoTitle": "Teleconsulta veterinaria", "videoText": "Habla con un veterinario estés donde estés.", "videoAction": "Consultar online", "homeText": "Un veterinario te visita en casa, sin estrés.", "homeAction": "Pedir visita", "clinic": "O consulta en clínica"},
    title: ["La salud de tu mascota,", "siempre cerca."], intro: "Teleconsultas y visitas a domicilio con veterinarios cualificados, cuando y donde los necesites.",
    video: ["Teleconsulta","Habla con un veterinario online"], home: ["Veterinario a domicilio","Pide una visita en casa"],
    trust: ["Veterinarios verificados","Reserva fácil","Pagos seguros"],
    clinic: "O pide cita en la clínica", unknownArea: "Zona por confirmar",
    steps: [["Reserva en pocos clics","Elige servicio, fecha y hora."],["Habla en línea","Consultas rápidas y seguras."],["Recibe una visita","Un veterinario en casa, sin estrés."],["Cuida su salud","Su historial siempre contigo."]],
    animals: "¿Para qué animales?", menu: ["Buscar veterinario","Cómo funciona","Acceder","Registrarse"]
  },
  pt: {
    specialties: "Especialidades", vets: "Veterinários",
    mobile: {"intro": "Cuidados veterinários simples e rápidos, onde e quando precisar.", "videoTitle": "Teleconsulta veterinária", "videoText": "Fale com um veterinário onde estiver.", "videoAction": "Consultar online", "homeText": "Um veterinário vai a sua casa, sem stress.", "homeAction": "Pedir visita", "clinic": "Ou consulta na clínica"},
    title: ["A saúde do seu animal,", "sempre perto."], intro: "Teleconsultas e visitas ao domicílio com veterinários qualificados, quando e onde precisar.",
    video: ["Teleconsulta","Fale com um veterinário online"], home: ["Veterinário ao domicílio","Peça uma visita em casa"],
    trust: ["Veterinários verificados","Marcação fácil","Pagamentos seguros"],
    clinic: "Ou marque uma consulta na clínica", unknownArea: "Zona a confirmar",
    steps: [["Marque em poucos cliques","Escolha serviço, data e hora."],["Fale online","Consultas rápidas e seguras."],["Receba uma visita","Um veterinário em casa, sem stress."],["Acompanhe a saúde","Histórico sempre à mão."]],
    animals: "Para que animais?", menu: ["Encontrar veterinário","Como funciona","Entrar","Registar"]
  },
  de: {
    specialties: "Fachgebiete", vets: "Tierärzte",
    mobile: {"intro": "Tierärztliche Hilfe, wann und wo Sie sie brauchen.", "videoTitle": "Tierarzt per Video", "videoText": "Sprechen Sie online mit einem Tierarzt, wo immer Sie sind.", "videoAction": "Video buchen", "homeText": "Ein Tierarzt kommt ganz entspannt zu Ihnen nach Hause.", "homeAction": "Besuch anfragen", "clinic": "Oder Termin in der Praxis"},
    title: ["Die Gesundheit Ihres Tiers,", "immer ganz nah."], intro: "Online-Beratung und Hausbesuche von qualifizierten Tierärzten, wann und wo Sie sie brauchen.",
    video: ["Videosprechstunde","Online mit einem Tierarzt sprechen"], home: ["Hausbesuch","Besuch zu Hause anfragen"],
    trust: ["Geprüfte Tierärzte","Einfach buchen","Sicher bezahlen"],
    clinic: "Oder Termin in der Praxis buchen", unknownArea: "Gebiet noch zu bestätigen",
    steps: [["Mit wenigen Klicks buchen","Leistung, Datum und Uhrzeit wählen."],["Online sprechen","Schnelle, sichere Beratung."],["Hausbesuch erhalten","Stressfrei zu Hause."],["Gesundheit im Blick","Die Tierakte immer dabei."]],
    animals: "Für welche Tiere?", menu: ["Tierarzt finden","So geht’s","Anmelden","Registrieren"]
  },
  pl: {
    specialties: "Specjalizacje", vets: "Weterynarze",
    mobile: {"intro": "Prosta i szybka pomoc weterynaryjna, gdy jej potrzebujesz.", "videoTitle": "Porada online", "videoText": "Porozmawiaj z weterynarzem przez internet.", "videoAction": "Umów poradę", "homeText": "Weterynarz odwiedzi Cię w domu, bez stresu.", "homeAction": "Umów wizytę", "clinic": "Lub wizyta w klinice"},
    title: ["Zdrowie Twojego pupila,", "zawsze blisko."], intro: "Konsultacje online i wizyty domowe wykwalifikowanych weterynarzy, kiedy i gdzie potrzebujesz.",
    video: ["Teleporada","Porozmawiaj z weterynarzem online"], home: ["Wizyta domowa","Zamów wizytę w domu"],
    trust: ["Sprawdzeni weterynarze","Łatwa rezerwacja","Bezpieczne płatności"],
    clinic: "Lub umów wizytę w klinice", unknownArea: "Obszar do potwierdzenia",
    steps: [["Zarezerwuj wizytę","Wybierz usługę, datę i godzinę."],["Porozmawiaj online","Szybkie i bezpieczne porady."],["Wizyta domowa","Weterynarz w domu, bez stresu."],["Dbaj o zdrowie","Karta zdrowia zawsze pod ręką."]],
    animals: "Dla jakich zwierząt?", menu: ["Znajdź weterynarza","Jak to działa","Zaloguj się","Zarejestruj się"]
  },
  nl: {
    specialties: "Specialismen", vets: "Dierenartsen",
    mobile: {"intro": "Snel en eenvoudig dierenartsadvies, waar en wanneer u het nodig hebt.", "videoTitle": "Online consult", "videoText": "Spreek online een dierenarts, waar u ook bent.", "videoAction": "Online consult", "homeText": "Een dierenarts komt bij u thuis, zonder stress.", "homeAction": "Bezoek aanvragen", "clinic": "Of een afspraak in de kliniek"},
    title: ["Zorg voor uw huisdier,", "altijd dichtbij."], intro: "Online advies en huisbezoeken van gekwalificeerde dierenartsen, waar en wanneer u ze nodig hebt.",
    video: ["Videoconsult","Spreek online met een dierenarts"], home: ["Dierenarts aan huis","Vraag een huisbezoek aan"],
    trust: ["Erkende dierenartsen","Eenvoudig boeken","Veilig betalen"],
    clinic: "Of maak een afspraak in de praktijk", unknownArea: "Regio te bevestigen",
    steps: [["Boek in een paar klikken","Kies een dienst, datum en tijd."],["Praat online","Snel en veilig advies."],["Krijg een huisbezoek","Een dierenarts thuis, zonder stress."],["Volg de gezondheid","Het dossier altijd bij de hand."]],
    animals: "Voor welke dieren?", menu: ["Dierenarts zoeken","Zo werkt het","Inloggen","Registreren"]
  }
};
welcome["pt-BR"] = brazilian(welcome.pt);
welcome["es-AR"] = voseo(welcome.es);
