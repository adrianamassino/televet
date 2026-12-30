"use client";
import { bookingCopy } from "@/lib/booking-copy";
import { Video, House, Hospital, Stethoscope, ChevronRight } from "lucide-react";
import { SpeciesSelect } from "@/components/SpeciesPicker";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { VI } from "@/components/VI";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { errText, signInWithEmail, signInWithProvider, supabaseBrowser } from "@/lib/auth-client";
import { ZERO_DECIMAL } from "@/lib/countries";
import { track } from "@/lib/track";
import { brazilian } from "@/lib/brazilian";
import { voseo } from "@/lib/voseo";
import { clearDraft, loadDraft, saveDraft, tabStore } from "@/lib/booking-draft";

/**
 * Owner booking (order set by Adriana, 29/12/2026): service → time → (address, for a home visit) → account → payment →
 * animal & reason. The account comes before the payment and asks as little as possible: Google, or an e-mail address
 * alone (POST /api/auth/quick-signup). The password, the name and the check that the address is right come AFTER the
 * payment, with the animal: someone who already has an account finds their animals there, picks another or adds one.
 * The form survives the trip to Google or Apple (booking-draft.ts). Server re-checks availability, zone and payment.
 */
export interface SvcIn { id: string; type: "video" | "home" | "clinic" | "expertise"; name: string | null; duration: number; price: number; currency: string; onlinePayment: boolean }
interface Props { mode?: string; lang: string; country: string; slug: string; practiceName: string; practitionerId: string; timezone: string; services: SvcIn[]; preselect?: string; stripeKey?: string; preslot?: string; logo?: string | null; place?: string | null }
type Slot = { start: string; end: string; day: string };
type Pet = { id: string; name: string; species: string };
/** Everything a request needs, as filled in by the owner. */
// Shown at the end when the appointment is confirmed at once (automatic confirmation), instead of "request sent".
const CONFIRMED: Record<string, { t: string; d: string; see: string }> = {
  fr: { t: "Rendez-vous confirmé", d: "Votre rendez-vous est confirmé. Vous recevez un e-mail avec tous les détails.", see: "Voir mes rendez-vous" },
  it: { t: "Appuntamento confermato", d: "Il tuo appuntamento è confermato. Ricevi un'e-mail con tutti i dettagli.", see: "Vedi i miei appuntamenti" },
  en: { t: "Appointment confirmed", d: "Your appointment is confirmed. You'll get an e-mail with all the details.", see: "See my appointments" },
  es: { t: "Cita confirmada", d: "Tu cita está confirmada. Recibirás un e-mail con todos los detalles.", see: "Ver mis citas" },
  pl: { t: "Wizyta potwierdzona", d: "Twoja wizyta jest potwierdzona. Otrzymasz e-mail ze wszystkimi szczegółami.", see: "Zobacz moje wizyty" },
  pt: { t: "Consulta confirmada", d: "A sua consulta está confirmada. Vai receber um e-mail com todos os detalhes.", see: "Ver as minhas consultas" },
  de: { t: "Termin bestätigt", d: "Ihr Termin ist bestätigt. Sie erhalten eine E-Mail mit allen Details.", see: "Meine Termine ansehen" },
  nl: { t: "Afspraak bevestigd", d: "Uw afspraak is bevestigd. U ontvangt een e-mail met alle details.", see: "Mijn afspraken bekijken" },
};

type Filled = { svc: SvcIn; slot: Slot; address: string; access: string };

const T = {
  fr: { svc: "Choisissez la consultation", slot: "Choisissez un horaire", none: "Aucun créneau disponible pour le moment.", more: "Jours suivants", account: "Connectez-vous pour réserver", name: "Votre nom", email: "E-mail", pass: "Mot de passe (8 caractères minimum)", create: "Créer mon compte", login: "Me connecter", have: "J'ai déjà un compte", google: "Continuer avec Google", apple: "Continuer avec Apple", or: "ou avec votre e-mail", checkMail: "E-mail de confirmation envoyé : cliquez sur le lien puis revenez ici.",
    pet: "Votre animal", newPet: "Nouvel animal", petName: "Nom", species: { dog: "Chien", cat: "Chat", rabbit: "Lapin", ferret: "Furet", bird: "Oiseau", horse: "Cheval", other: "Autre" }, motive: "Motif de la consultation", address: "Adresse de la visite", access: "Code, étage, indications d'accès", consent: "J'accepte que l'échange soit enregistré et transcrit pour préparer le compte rendu (facultatif).",
    go: "Continuer", back: "Retour", pay: "Payer et confirmer", send: "Confirmer le rendez-vous", paying: "Un instant…", total: "Total", notCharged: "Votre rendez-vous est confirmé dès le paiement.",
    doneT: "Demande envoyée", done: "Le vétérinaire va confirmer votre rendez-vous. Vous recevrez un e-mail de confirmation.", err: "Un problème est survenu : ", taken: "Ce créneau vient d'être pris, choisissez-en un autre.", zone: "Ce vétérinaire ne se déplace pas à cette adresse.", nopay: "Ce vétérinaire n'a pas encore activé les paiements en ligne.", home: "Retour à l'accueil", types: { video: "En visio", home: "À domicile", clinic: "En clinique", expertise: "Avis d'expert" } },
  it: { svc: "Scegli la visita", slot: "Scegli un orario", none: "Nessun orario disponibile al momento.", more: "Giorni successivi", account: "Accedi per prenotare", name: "Il tuo nome", email: "E-mail", pass: "Password (minimo 8 caratteri)", create: "Crea il mio account", login: "Accedi", have: "Ho già un account", google: "Continua con Google", apple: "Continua con Apple", or: "oppure con la tua e-mail", checkMail: "E-mail di conferma inviata: clicca il link e torna qui.",
    pet: "Il tuo animale", newPet: "Nuovo animale", petName: "Nome", species: { dog: "Cane", cat: "Gatto", rabbit: "Coniglio", ferret: "Furetto", bird: "Uccello", horse: "Cavallo", other: "Altro" }, motive: "Motivo della visita", address: "Indirizzo della visita", access: "Citofono, piano, indicazioni", consent: "Accetto che la conversazione sia registrata e trascritta per preparare il referto (facoltativo).",
    go: "Continua", back: "Indietro", pay: "Paga e conferma", send: "Conferma l'appuntamento", paying: "Un momento…", total: "Totale", notCharged: "Il tuo appuntamento è confermato appena effettuato il pagamento.",
    doneT: "Richiesta inviata", done: "Il veterinario confermerà il tuo appuntamento. Riceverai un'e-mail di conferma.", err: "Si è verificato un problema: ", taken: "Questo orario è appena stato preso, sceglierne un altro.", zone: "Questo veterinario non si sposta a questo indirizzo.", nopay: "Questo veterinario non ha ancora attivato i pagamenti online.", home: "Torna alla home", types: { video: "In video", home: "A domicilio", clinic: "In clinica", expertise: "Parere esperto" } },
  en: { svc: "Choose the consultation", slot: "Choose a time", none: "No time slots available right now.", more: "Next days", account: "Sign in to book", name: "Your name", email: "E-mail", pass: "Password (8 characters minimum)", create: "Create my account", login: "Sign in", have: "I already have an account", google: "Continue with Google", apple: "Continue with Apple", or: "or with your e-mail", checkMail: "Confirmation e-mail sent: click the link, then come back here.",
    pet: "Your pet", newPet: "New pet", petName: "Name", species: { dog: "Dog", cat: "Cat", rabbit: "Rabbit", ferret: "Ferret", bird: "Bird", horse: "Horse", other: "Other" }, motive: "Reason for the visit", address: "Visit address", access: "Door code, floor, access notes", consent: "I agree to the conversation being recorded and transcribed to prepare the report (optional).",
    go: "Continue", back: "Back", pay: "Pay and confirm", send: "Confirm the appointment", paying: "One moment…", total: "Total", notCharged: "Your appointment is confirmed as soon as the payment goes through.",
    doneT: "Request sent", done: "The vet will confirm your appointment. You'll get a confirmation e-mail.", err: "Something went wrong: ", taken: "That slot was just taken, please pick another one.", zone: "This vet doesn't visit that address.", nopay: "This vet hasn't enabled online payments yet.", home: "Back to home", types: { video: "By video", home: "At home", clinic: "At the clinic", expertise: "Expert opinion" } },
  es: { svc: "Elige la consulta", slot: "Elige un horario", none: "No hay horarios disponibles por ahora.", more: "Días siguientes", account: "Entra para reservar", name: "Tu nombre", email: "E-mail", pass: "Contraseña (mínimo 8 caracteres)", create: "Crear mi cuenta", login: "Entrar", have: "Ya tengo cuenta", google: "Continuar con Google", apple: "Continuar con Apple", or: "o con tu e-mail", checkMail: "E-mail de confirmación enviado: haz clic en el enlace y vuelve aquí.",
    pet: "Tu mascota", newPet: "Nueva mascota", petName: "Nombre", species: { dog: "Perro", cat: "Gato", rabbit: "Conejo", ferret: "Hurón", bird: "Ave", horse: "Caballo", other: "Otro" }, motive: "Motivo de la consulta", address: "Dirección de la visita", access: "Portero, piso, indicaciones", consent: "Acepto que la conversación se grabe y transcriba para preparar el informe (opcional).",
    go: "Continuar", back: "Atrás", pay: "Pagar y confirmar", send: "Confirmar la cita", paying: "Un momento…", total: "Total", notCharged: "Tu cita queda confirmada en cuanto se realiza el pago.",
    doneT: "Solicitud enviada", done: "El veterinario confirmará tu cita. Recibirás un e-mail de confirmación.", err: "Hubo un problema: ", taken: "Ese horario acaba de ocuparse, elige otro.", zone: "Este veterinario no atiende en esa dirección.", nopay: "Este veterinario aún no activó los pagos online.", home: "Volver al inicio", types: { video: "Por video", home: "A domicilio", clinic: "En clínica", expertise: "Opinión experta" } },
  pl: { svc: "Wybierz konsultację", slot: "Wybierz godzinę", none: "Obecnie brak wolnych terminów.", more: "Kolejne dni", account: "Zaloguj się, aby zarezerwować", name: "Imię i nazwisko", email: "E-mail", pass: "Hasło (min. 8 znaków)", create: "Utwórz konto", login: "Zaloguj się", have: "Mam już konto", google: "Kontynuuj z Google", apple: "Kontynuuj z Apple", or: "lub e-mailem", checkMail: "Wysłaliśmy e-mail z potwierdzeniem: kliknij link i wróć tutaj.",
    pet: "Twoje zwierzę", newPet: "Nowe zwierzę", petName: "Imię", species: { dog: "Pies", cat: "Kot", rabbit: "Królik", ferret: "Fretka", bird: "Ptak", horse: "Koń", other: "Inne" }, motive: "Powód wizyty", address: "Adres wizyty", access: "Kod do domofonu, piętro, wskazówki", consent: "Zgadzam się na nagranie i transkrypcję rozmowy w celu przygotowania raportu (opcjonalnie).",
    go: "Dalej", back: "Wstecz", pay: "Zapłać i potwierdź", send: "Potwierdź wizytę", paying: "Chwileczkę…", total: "Razem", notCharged: "Twoja wizyta jest potwierdzona od razu po płatności.",
    doneT: "Prośba wysłana", done: "Weterynarz potwierdzi Twoją wizytę. Otrzymasz e-mail z potwierdzeniem.", err: "Wystąpił problem: ", taken: "Ten termin został właśnie zajęty, wybierz inny.", zone: "Ten weterynarz nie dojeżdża pod ten adres.", nopay: "Ten weterynarz nie włączył jeszcze płatności online.", home: "Wróć na stronę główną", types: { video: "Wideo", home: "W domu", clinic: "W klinice", expertise: "Opinia eksperta" } },
  pt: { svc: "Escolha a consulta", slot: "Escolha um horário", none: "De momento não há horários disponíveis.", more: "Dias seguintes", account: "Inicie sessão para marcar", name: "O seu nome", email: "E-mail", pass: "Palavra-passe (mínimo de 8 caracteres)", create: "Criar a minha conta", login: "Iniciar sessão", have: "Já tenho conta", google: "Continuar com o Google", apple: "Continuar com a Apple", or: "ou com o seu e-mail", checkMail: "Enviámos um e-mail de confirmação: clique no link e volte aqui.", pet: "O seu animal", newPet: "Novo animal", petName: "Nome", species: { dog: "Cão", cat: "Gato", rabbit: "Coelho", ferret: "Furão", bird: "Ave", horse: "Cavalo", other: "Outro" }, motive: "Motivo da consulta", address: "Morada da visita", access: "Código da porta, andar, indicações de acesso", consent: "Aceito que a conversa seja gravada e transcrita para preparar o relatório (opcional).", go: "Continuar", back: "Voltar", pay: "Pagar e confirmar", send: "Confirmar a consulta", paying: "Um momento…", total: "Total", notCharged: "A sua consulta fica confirmada logo após o pagamento.", doneT: "Pedido enviado", done: "O veterinário vai confirmar a sua consulta. Receberá um e-mail de confirmação.", err: "Ocorreu um erro: ", taken: "Esse horário acabou de ser ocupado, escolha outro.", zone: "Essa morada fica fora da zona deste veterinário.", nopay: "Este veterinário ainda não ativou os pagamentos online.", home: "Voltar ao início", types: { video: "Por vídeo", home: "Ao domicílio", clinic: "Na clínica", expertise: "Parecer de especialista" } },
  de: { svc: "Wählen Sie die Leistung", slot: "Wählen Sie eine Uhrzeit", none: "Derzeit sind keine Termine frei.", more: "Nächste Tage", account: "Melden Sie sich an, um zu buchen", name: "Ihr Name", email: "E-Mail", pass: "Passwort (mindestens 8 Zeichen)", create: "Konto erstellen", login: "Anmelden", have: "Ich habe bereits ein Konto", google: "Weiter mit Google", apple: "Weiter mit Apple", or: "oder mit Ihrer E-Mail-Adresse", checkMail: "Bestätigungs-E-Mail gesendet: Klicken Sie auf den Link und kommen Sie dann hierher zurück.", pet: "Ihr Tier", newPet: "Neues Tier", petName: "Name", species: { dog: "Hund", cat: "Katze", rabbit: "Kaninchen", ferret: "Frettchen", bird: "Vogel", horse: "Pferd", other: "Anderes" }, motive: "Grund des Termins", address: "Adresse für den Hausbesuch", access: "Türcode, Stockwerk, Hinweise zum Zugang", consent: "Ich bin damit einverstanden, dass das Gespräch aufgezeichnet und transkribiert wird, um den Bericht vorzubereiten (freiwillig).", go: "Weiter", back: "Zurück", pay: "Bezahlen und bestätigen", send: "Termin bestätigen", paying: "Einen Moment…", total: "Gesamt", notCharged: "Ihr Termin ist bestätigt, sobald die Zahlung erfolgt ist.", doneT: "Anfrage gesendet", done: "Der Tierarzt bestätigt Ihren Termin. Sie erhalten eine Bestätigung per E-Mail.", err: "Etwas ist schiefgelaufen: ", taken: "Dieser Termin wurde gerade vergeben, bitte wählen Sie einen anderen.", zone: "Dieser Tierarzt kommt nicht zu dieser Adresse.", nopay: "Dieser Tierarzt hat die Online-Zahlung noch nicht aktiviert.", home: "Zur Startseite", types: { video: "Per Video", home: "Zu Hause", clinic: "In der Praxis", expertise: "Expertenmeinung" } },
  nl: { svc: "Kies het consult", slot: "Kies een tijdstip", none: "Er zijn op dit moment geen tijden beschikbaar.", more: "Volgende dagen", account: "Log in om te boeken", name: "Uw naam", email: "E-mail", pass: "Wachtwoord (minimaal 8 tekens)", create: "Account aanmaken", login: "Inloggen", have: "Ik heb al een account", google: "Doorgaan met Google", apple: "Doorgaan met Apple", or: "of met uw e-mailadres", checkMail: "Bevestigingsmail verzonden: klik op de link en kom daarna hier terug.", pet: "Uw huisdier", newPet: "Nieuw huisdier", petName: "Naam", species: { dog: "Hond", cat: "Kat", rabbit: "Konijn", ferret: "Fret", bird: "Vogel", horse: "Paard", other: "Anders" }, motive: "Reden van het consult", address: "Adres van het huisbezoek", access: "Deurcode, verdieping, aanwijzingen", consent: "Ik ga ermee akkoord dat het gesprek wordt opgenomen en uitgeschreven om het verslag voor te bereiden (optioneel).", go: "Verder", back: "Terug", pay: "Betalen en bevestigen", send: "Afspraak bevestigen", paying: "Een ogenblik…", total: "Totaal", notCharged: "Uw afspraak is bevestigd zodra de betaling is gelukt.", doneT: "Aanvraag verzonden", done: "De dierenarts bevestigt uw afspraak. U ontvangt een bevestiging per e-mail.", err: "Er ging iets mis: ", taken: "Dit tijdstip is net bezet, kies een ander.", zone: "Deze dierenarts komt niet op dit adres.", nopay: "Deze dierenarts heeft online betalen nog niet ingeschakeld.", home: "Terug naar de startpagina", types: { video: "Via video", home: "Aan huis", clinic: "In de praktijk", expertise: "Deskundig advies" } },
} as const;


/** Texts of the page frame (steps and summary); the form texts are in T. */
// Texts of the pay-first order: account with an e-mail alone, then payment, then the animal and the account details.
type PF = { where: string; mailOnly: string; cont: string; exists: string; forgot: string; forgotSent: string; asWho: string; toPay: string; paidT: string; heldT: string; paidD: string; acct: string; checkMail: string; choosePass: string; taken: string; finish: string; petNeeded: string };
const PAYFIRST: Record<string, PF> = {
  fr: { where: "Où a lieu la visite ?", mailOnly: "Votre e-mail suffit pour réserver : le mot de passe se choisit après le paiement.", cont: "Continuer", exists: "Un compte existe déjà avec cette adresse : saisissez votre mot de passe, ou continuez avec Google.", forgot: "Mot de passe oublié ?", forgotSent: "E-mail envoyé : suivez le lien pour choisir un nouveau mot de passe, puis revenez ici.", asWho: "Vous êtes connecté :", toPay: "Continuer vers le paiement", paidT: "Paiement enregistré", heldT: "Horaire réservé", paidD: "Dernière étape : pour quel animal est ce rendez-vous ?", acct: "Votre compte", checkMail: "Vérifiez votre adresse e-mail : la confirmation du rendez-vous y est envoyée.", choosePass: "Choisissez un mot de passe (8 caractères minimum)", taken: "Cette adresse est déjà utilisée par un autre compte.", finish: "Terminer", petNeeded: "Indiquez le nom de votre animal." },
  it: { where: "Dove si svolge la visita?", mailOnly: "Per prenotare basta la tua e-mail: la password si sceglie dopo il pagamento.", cont: "Continua", exists: "Esiste già un account con questo indirizzo: inserisci la password, oppure continua con Google.", forgot: "Password dimenticata?", forgotSent: "E-mail inviata: segui il link per scegliere una nuova password, poi torna qui.", asWho: "Hai effettuato l'accesso:", toPay: "Continua verso il pagamento", paidT: "Pagamento registrato", heldT: "Orario riservato", paidD: "Ultimo passaggio: per quale animale è questo appuntamento?", acct: "Il tuo account", checkMail: "Controlla il tuo indirizzo e-mail: la conferma dell'appuntamento viene inviata lì.", choosePass: "Scegli una password (almeno 8 caratteri)", taken: "Questo indirizzo è già usato da un altro account.", finish: "Termina", petNeeded: "Indica il nome del tuo animale." },
  en: { where: "Where does the visit take place?", mailOnly: "Your e-mail is enough to book: you choose a password after the payment.", cont: "Continue", exists: "An account already exists with this address: enter your password, or continue with Google.", forgot: "Forgot your password?", forgotSent: "E-mail sent: follow the link to choose a new password, then come back here.", asWho: "You are signed in:", toPay: "Continue to payment", paidT: "Payment recorded", heldT: "Time reserved", paidD: "Last step: which animal is this appointment for?", acct: "Your account", checkMail: "Check your e-mail address: the appointment confirmation is sent there.", choosePass: "Choose a password (8 characters minimum)", taken: "This address is already used by another account.", finish: "Finish", petNeeded: "Enter your animal's name." },
  es: { where: "¿Dónde es la visita?", mailOnly: "Para reservar basta con tu e-mail: la contraseña se elige después del pago.", cont: "Continuar", exists: "Ya existe una cuenta con esta dirección: escribe tu contraseña, o continúa con Google.", forgot: "¿Olvidaste tu contraseña?", forgotSent: "E-mail enviado: sigue el enlace para elegir una nueva contraseña y vuelve aquí.", asWho: "Has iniciado sesión:", toPay: "Continuar al pago", paidT: "Pago registrado", heldT: "Horario reservado", paidD: "Último paso: ¿para qué animal es esta cita?", acct: "Tu cuenta", checkMail: "Comprueba tu dirección de e-mail: la confirmación de la cita se envía allí.", choosePass: "Elige una contraseña (mínimo 8 caracteres)", taken: "Esta dirección ya la usa otra cuenta.", finish: "Terminar", petNeeded: "Indica el nombre de tu animal." },
  pl: { where: "Gdzie odbędzie się wizyta?", mailOnly: "Do rezerwacji wystarczy Twój e-mail: hasło wybierzesz po płatności.", cont: "Dalej", exists: "Konto z tym adresem już istnieje: wpisz hasło albo kontynuuj z Google.", forgot: "Nie pamiętasz hasła?", forgotSent: "E-mail wysłany: kliknij link, aby wybrać nowe hasło, a potem wróć tutaj.", asWho: "Jesteś zalogowany:", toPay: "Przejdź do płatności", paidT: "Płatność zapisana", heldT: "Termin zarezerwowany", paidD: "Ostatni krok: dla którego zwierzęcia jest ta wizyta?", acct: "Twoje konto", checkMail: "Sprawdź swój adres e-mail: tam wyślemy potwierdzenie wizyty.", choosePass: "Wybierz hasło (co najmniej 8 znaków)", taken: "Ten adres jest już używany przez inne konto.", finish: "Zakończ", petNeeded: "Podaj imię swojego zwierzęcia." },
  pt: { where: "Onde decorre a visita?", mailOnly: "Para marcar basta o seu e-mail: a palavra-passe escolhe-se depois do pagamento.", cont: "Continuar", exists: "Já existe uma conta com este endereço: introduza a palavra-passe, ou continue com o Google.", forgot: "Esqueceu-se da palavra-passe?", forgotSent: "E-mail enviado: siga a ligação para escolher uma nova palavra-passe e volte aqui.", asWho: "Tem sessão iniciada:", toPay: "Continuar para o pagamento", paidT: "Pagamento registado", heldT: "Horário reservado", paidD: "Último passo: para que animal é esta consulta?", acct: "A sua conta", checkMail: "Verifique o seu endereço de e-mail: a confirmação da consulta é enviada para lá.", choosePass: "Escolha uma palavra-passe (mínimo 8 caracteres)", taken: "Este endereço já é usado por outra conta.", finish: "Terminar", petNeeded: "Indique o nome do seu animal." },
  de: { where: "Wo findet der Besuch statt?", mailOnly: "Zum Buchen genügt Ihre E-Mail-Adresse: Das Passwort wählen Sie nach der Zahlung.", cont: "Weiter", exists: "Mit dieser Adresse gibt es bereits ein Konto: Geben Sie Ihr Passwort ein oder fahren Sie mit Google fort.", forgot: "Passwort vergessen?", forgotSent: "E-Mail gesendet: Folgen Sie dem Link, um ein neues Passwort zu wählen, und kommen Sie dann hierher zurück.", asWho: "Sie sind angemeldet:", toPay: "Weiter zur Zahlung", paidT: "Zahlung erfasst", heldT: "Termin reserviert", paidD: "Letzter Schritt: Für welches Tier ist dieser Termin?", acct: "Ihr Konto", checkMail: "Prüfen Sie Ihre E-Mail-Adresse: Die Terminbestätigung wird dorthin gesendet.", choosePass: "Wählen Sie ein Passwort (mindestens 8 Zeichen)", taken: "Diese Adresse wird bereits von einem anderen Konto verwendet.", finish: "Abschließen", petNeeded: "Geben Sie den Namen Ihres Tieres an." },
  nl: { where: "Waar vindt het bezoek plaats?", mailOnly: "Uw e-mailadres is genoeg om te boeken: het wachtwoord kiest u na de betaling.", cont: "Verder", exists: "Er bestaat al een account met dit adres: vul uw wachtwoord in, of ga verder met Google.", forgot: "Wachtwoord vergeten?", forgotSent: "E-mail verzonden: volg de link om een nieuw wachtwoord te kiezen en kom daarna hier terug.", asWho: "U bent ingelogd:", toPay: "Verder naar de betaling", paidT: "Betaling geregistreerd", heldT: "Tijdstip gereserveerd", paidD: "Laatste stap: voor welk dier is deze afspraak?", acct: "Uw account", checkMail: "Controleer uw e-mailadres: de bevestiging van de afspraak wordt daarheen gestuurd.", choosePass: "Kies een wachtwoord (minimaal 8 tekens)", taken: "Dit adres wordt al door een ander account gebruikt.", finish: "Afronden", petNeeded: "Vul de naam van uw dier in." },
};
const PF_STEPS: Record<string, [string, string, string, string]> = { fr: ["Horaire", "Compte", "Paiement", "Votre animal"], it: ["Orario", "Account", "Pagamento", "Il tuo animale"], en: ["Time", "Account", "Payment", "Your animal"], es: ["Horario", "Cuenta", "Pago", "Tu animal"], pl: ["Termin", "Konto", "Płatność", "Twoje zwierzę"], pt: ["Horário", "Conta", "Pagamento", "O seu animal"], de: ["Termin", "Konto", "Zahlung", "Ihr Tier"], nl: ["Tijdstip", "Account", "Betaling", "Uw dier"] };
const X: Record<string, { steps: [string, string, string, string]; sum: string; change: string; pick: string; week: string; all: string }> = {
  fr: { steps: ["Horaire", "Votre animal", "Compte", "Confirmation"], sum: "Votre rendez-vous", change: "Changer d'horaire", pick: "Choisissez un horaire pour continuer", week: "Semaine précédente", all: "Voir plus d'horaires" },
  it: { steps: ["Orario", "Il tuo animale", "Account", "Conferma"], sum: "Il tuo appuntamento", change: "Cambia orario", pick: "Scegli un orario per continuare", week: "Settimana precedente", all: "Vedi altri orari" },
  en: { steps: ["Time", "Your pet", "Account", "Confirmation"], sum: "Your appointment", change: "Change time", pick: "Pick a time to continue", week: "Previous week", all: "See more times" },
  es: { steps: ["Horario", "Tu mascota", "Cuenta", "Confirmación"], sum: "Tu cita", change: "Cambiar horario", pick: "Elige un horario para continuar", week: "Semana anterior", all: "Ver más horarios" },
  pl: { steps: ["Termin", "Twoje zwierzę", "Konto", "Potwierdzenie"], sum: "Twoja wizyta", change: "Zmień termin", pick: "Wybierz termin, aby kontynuować", week: "Poprzedni tydzień", all: "Pokaż więcej godzin" },
  pt: { steps: ["Horário", "O seu animal", "Conta", "Confirmação"], sum: "A sua consulta", change: "Mudar de horário", pick: "Escolha um horário para continuar", week: "Semana anterior", all: "Ver mais horários" },
  de: { steps: ["Uhrzeit", "Ihr Tier", "Konto", "Bestätigung"], sum: "Ihr Termin", change: "Uhrzeit ändern", pick: "Wählen Sie eine Uhrzeit, um fortzufahren", week: "Vorherige Woche", all: "Weitere Zeiten anzeigen" },
  nl: { steps: ["Tijdstip", "Uw huisdier", "Account", "Bevestiging"], sum: "Uw afspraak", change: "Tijdstip wijzigen", pick: "Kies een tijdstip om verder te gaan", week: "Vorige week", all: "Meer tijden bekijken" },
};
// Brazil reads the Portuguese texts in its own Portuguese
const T_BR = brazilian(T.pt), X_BR = brazilian(X.pt);
const T_AR = voseo(T.es), X_AR = voseo(X.es); // Argentina: rioplatense Spanish

function PayForm({ t, onDone, onErr }: { t: (typeof T)["en"]; onDone: () => void | Promise<void>; onErr: (m: string) => void }) {
  const stripe = useStripe(), elements = useElements(); const [busy, setBusy] = useState(false);
  return <form onSubmit={async (e) => { e.preventDefault(); if (!stripe || !elements) return; setBusy(true);
    const { error } = await stripe.confirmPayment({ elements, redirect: "if_required", confirmParams: { return_url: window.location.href } });
    if (error) { setBusy(false); onErr(error.message ?? "payment"); } else { await onDone(); setBusy(false); } }}>
    <PaymentElement /><p style={{ fontSize: 14 }}>{t.notCharged}</p>
    <button className="btn" disabled={busy || !stripe}>{busy ? t.paying : t.pay}</button></form>;
}

export default function BookingFlow({ mode, lang, country, practiceName, practitionerId, timezone, services, preselect, stripeKey, preslot, logo, place }: Props) {
  const br = lang === "pt" && country.toUpperCase() === "BR";
  const ar = lang === "es" && country.toUpperCase() === "AR";
  const t = (ar ? T_AR : br ? T_BR : T[lang as keyof typeof T] ?? T.en) as (typeof T)["en"];
  const conf0 = CONFIRMED[lang] ?? CONFIRMED.en, conf = br ? { t: brazilian(conf0.t), d: brazilian(conf0.d), see: brazilian(conf0.see) } : ar ? voseo(conf0) : conf0;
  const x = br ? X_BR : ar ? X_AR : X[lang] ?? X.en;
  // Only the visible list is filtered. Keep the complete service list for drafts and preselected slots.
  const [allModes, setAllModes] = useState(false);
  const matching = services.filter(s => s.type === mode);
  const choices = !allModes && matching.length ? matching : services;
  const copy = bookingCopy[lang as keyof typeof bookingCopy] ?? bookingCopy.en;
  const ui = br ? brazilian(copy) : ar ? voseo(copy) : copy;
  const svc0 = services.length === 1 ? services[0] : services.find((s) => s.id === preselect);
  // a time picked on the results page: the slot step is skipped (the server checks again that it is still free)
  const slot0: Slot | null = svc0 && preslot && !Number.isNaN(Date.parse(preslot)) && Date.parse(preslot) > Date.now()
    ? { start: new Date(preslot).toISOString(), end: new Date(Date.parse(preslot) + svc0.duration * 60000).toISOString(), day: new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(preslot)) } : null;
  useEffect(() => { track("booking_start", { service: svc0?.type }); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once per booking page
  const pf0 = PAYFIRST[lang] ?? PAYFIRST.en, pf = (br ? brazilian(pf0) : ar ? voseo(pf0) : pf0) as PF;
  const steps = PF_STEPS[lang] ?? PF_STEPS.en;
  const [step, setStep] = useState<"svc" | "slot" | "where" | "auth" | "pay" | "details" | "done">(slot0 ? (svc0?.type === "home" ? "where" : "auth") : svc0 ? "slot" : "svc");
  // quick: the account was opened a moment ago with an e-mail alone, its password is chosen with the animal. later: where to go once the details are in (Mercado Pago pays on its own page)
  const [quick, setQuick] = useState(false), [who, setWho] = useState(""), [later, setLater] = useState(""), [mail2, setMail2] = useState(""), [paid, setPaid] = useState(false), [ready, setReady] = useState(false);
  const [svc, setSvc] = useState<SvcIn | undefined>(svc0);
  const [confirmedNow, setConfirmedNow] = useState(false);
  const [bookingId, setBookingId] = useState("");
  const [slots, setSlots] = useState<Slot[] | null>(null), [slot, setSlot] = useState<Slot | null>(slot0), [win, setWin] = useState("") /* first day of the week shown; "" = the first days with a free time */, [allTimes, setAllTimes] = useState(false), [dayOn, setDayOn] = useState("");
  const firstWin = useRef("");
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [signedIn, setSignedIn] = useState(false);
  const [login, setLogin] = useState(false), [name, setName] = useState(""), [email, setEmail] = useState(""), [pass, setPass] = useState("");
  const [pets, setPets] = useState<Pet[]>([]), [petId, setPetId] = useState(""), [petName, setPetName] = useState(""), [species, setSpecies] = useState("dog");
  const [motive, setMotive] = useState(""), [address, setAddress] = useState(""), [access, setAccess] = useState(""), [consent, setConsent] = useState(false);
  const [secret, setSecret] = useState(""), [price, setPrice] = useState(0);
  const stripePromise = useMemo(() => (stripeKey ? loadStripe(stripeKey) : null), [stripeKey]);
  const err = (m: string) => setMsg(t.err + m);
  const here = typeof window === "undefined" ? "" : window.location.pathname + window.location.search;

  // once, on arrival: who is signed in, and the choice parked before a trip to Google or Apple (sent at once on return)
  useEffect(() => { (async () => {
    const { data } = await supabaseBrowser().auth.getSession();
    const user = data.session?.user;
    setSignedIn(!!user); setWho(user?.email ?? ""); setMail2(user?.email ?? "");
    setQuick((user?.user_metadata as { quick?: boolean } | undefined)?.quick === true);
    const d = loadDraft(tabStore(), practitionerId), s = d ? services.find((v) => v.id === d.serviceId) : undefined;
    clearDraft(tabStore());
    if (user) await ensureOwnerAndPets(user.id);
    setReady(true);   // from here the account step knows whether somebody is signed in
    if (!d || !s) return;
    setSvc(s); setSlot(d.slot); setAddress(d.address); setAccess(d.access);
    setStep("auth");
    if (user && d.send) await send({ svc: s, slot: d.slot, address: d.address, access: d.access });
  })(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const today = () => new Date().toISOString().slice(0, 10), plusDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  useEffect(() => {
    if (step !== "slot" || !svc) return;
    setSlots(null);
    // on arrival the server gives the first days that have a free time, even weeks ahead: never an empty table to page through
    fetch(`/api/availability?service=${svc.id}&practitioner=${practitionerId}&from=${win || today()}&days=7${win ? "" : "&first=1"}`).then((r) => r.json())
      .then((j: { slots?: Slot[]; from?: string }) => { if (!win && j.from) firstWin.current = j.from; const list = j.slots ?? []; setSlots(list); setDayOn(list[0]?.day ?? ""); setAllTimes(false); })
      .catch(() => setSlots([]));
  }, [step, svc, win, practitionerId]);
  const shown = win || firstWin.current || today();   // first day of the days on screen

  const money = (c: number, cur: string) => new Intl.NumberFormat(lang, { style: "currency", currency: cur }).format(ZERO_DECIMAL.has(cur) ? c : c / 100);
  const dayShort = (iso: string) => { const d = new Date(iso); return [new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: timezone }).format(d).replace(".", ""), new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", timeZone: timezone }).format(d)]; };
  const dayLabel = (iso: string) => new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", timeZone: timezone }).format(new Date(iso));
  const hour = (iso: string) => new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(iso));
  const grouped = useMemo(() => { const m = new Map<string, Slot[]>(); (slots ?? []).forEach((s) => m.set(s.day, [...(m.get(s.day) ?? []), s])); return [...m.entries()]; }, [slots]);

  /** The owner's row and animals: the first animal is selected, so someone with an account has nothing to type. */
  async function ensureOwnerAndPets(userId: string, fullName?: string): Promise<Pet[]> {
    const sb = supabaseBrowser();
    await sb.from("owners").upsert({ id: userId, full_name: fullName ?? "", country, language: lang }, { onConflict: "id", ignoreDuplicates: true });
    const { data } = await sb.from("pets").select("id, name, species").order("created_at", { ascending: false });
    const list: Pet[] = data ?? [];
    setPets(list); setPetId(list[0]?.id ?? "new");
    return list;
  }
  const filled = (): Filled | null => (svc && slot ? { svc, slot, address, access } : null);
  const bearer = async () => `Bearer ${(await supabaseBrowser().auth.getSession()).data.session?.access_token ?? ""}`;
  /** Leaving for Google or Apple: the choice waits in this tab and the request is sent on return. */
  function park() {
    const v = filled(); if (!v) return;
    saveDraft(tabStore(), { key: practitionerId, send: true, serviceId: v.svc.id, slot: v.slot, petId: "", petName: "", species: "dog", motive: "", address: v.address, access: v.access, consent: false });
  }
  /** The account step: an e-mail alone opens a new account at once; an address that already has one asks for its password. */
  async function auth() {
    const v = filled(); if (!v) return;
    setBusy(true); setMsg("");
    try {
      const sb = supabaseBrowser();
      if (login) {
        const { data, error } = await signInWithEmail(email, pass); if (error) throw error;
        if (data.user) { setQuick((data.user.user_metadata as { quick?: boolean } | undefined)?.quick === true); setWho(data.user.email ?? email); setMail2(data.user.email ?? email); await ensureOwnerAndPets(data.user.id); setSignedIn(true); await send(v); return; }
      } else {
        const r = await fetch("/api/auth/quick-signup", { method: "POST", signal: AbortSignal.timeout(30000), headers: { "content-type": "application/json" }, body: JSON.stringify({ email: email.trim(), lang, country }) });
        const j = await r.json();
        if (r.status === 409) { setLogin(true); setBusy(false); return setMsg(pf.exists); }
        if (!r.ok) throw new Error(j.error ?? String(r.status));
        const { data, error } = await sb.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token }); if (error) throw error;
        if (data.user) { setQuick(true); setWho(email.trim()); setMail2(email.trim()); await ensureOwnerAndPets(data.user.id); setSignedIn(true); await send(v); return; }
      }
    } catch (e) { err(errText(e)); }
    setBusy(false);
  }
  async function forgot() {
    setMsg("");
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/reset` });
    setMsg(error ? t.err + errText(error) : pf.forgotSent);
  }
  /** Reserves the time for a signed-in owner and starts the payment. The animal and the reason come after it. */
  async function send(v: Filled) {
    setBusy(true); setMsg("");
    try {
      const sb = supabaseBrowser();
      const { data: s } = await sb.auth.getSession();
      if (!s.session) { setBusy(false); setStep("auth"); return; }
      const r = await fetch("/api/bookings", { method: "POST", signal: AbortSignal.timeout(45000) /* never wait for ever on the button */, headers: { "content-type": "application/json", authorization: `Bearer ${s.session.access_token}` },
        body: JSON.stringify({ serviceId: v.svc.id, practitionerId, start: v.slot.start, detailsLater: true, address: v.svc.type === "home" ? v.address : undefined, accessNotes: v.access || undefined }) });
      const j = await r.json();
      if (!r.ok) { setBusy(false); setStep(j.error === "out_of_zone" ? "where" : j.error === "slot_unavailable" ? "slot" : "auth"); return setMsg(j.error === "slot_unavailable" ? t.taken : j.error === "out_of_zone" ? t.zone : j.error === "payments_not_enabled" ? t.nopay : t.err + (j.error ?? r.status)); }
      track("booking_sent", { service: v.svc.type }); // time reserved (the payment, if any, comes next)
      setBookingId(typeof j.bookingId === "string" ? j.bookingId : "");
      if (!j.payment) { setPaid(false); setStep("details"); }
      else if (j.payment.provider === "stripe") { setSecret(j.payment.clientSecret); setPrice(typeof j.total === "number" ? j.total : v.svc.price); setStep("pay"); }
      else { setLater(j.payment.redirectUrl); setPaid(false); setStep("details"); }   // Mercado Pago pays on its own page: the animal first, then the trip
    } catch (e) { err(errText(e)); }
    setBusy(false);
  }
  /** After the payment: the animal, the reason, and for a new e-mail account its name, its password and the check of the address. */
  async function finish() {
    setMsg("");
    const isNew = petId === "new" || !petId || pets.length === 0;
    if (isNew && !petName.trim()) return setMsg(pf.petNeeded);
    if (quick && pass.length < 8) return setMsg(pf.choosePass);
    setBusy(true);
    try {
      const authz = await bearer();
      if (quick) {
        const r0 = await fetch("/api/auth/quick-finish", { method: "POST", signal: AbortSignal.timeout(30000), headers: { "content-type": "application/json", authorization: authz }, body: JSON.stringify({ name: name.trim() || undefined, email: mail2.trim() || undefined, password: pass }) });
        if (r0.status === 409) { setBusy(false); return setMsg(pf.taken); }
        if (!r0.ok) throw new Error((await r0.json()).error ?? String(r0.status));
        setQuick(false);
      }
      const r = await fetch(`/api/bookings/${bookingId}/details`, { method: "POST", signal: AbortSignal.timeout(30000), headers: { "content-type": "application/json", authorization: authz },
        body: JSON.stringify({ ...(isNew ? { newPet: { name: petName.trim(), species } } : { petId }), motive: motive || undefined, transcriptConsent: svc?.type === "video" ? consent : undefined }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? String(r.status));
      if (later) { window.location.href = later; return; }
      if (j.status === "confirmed") setConfirmedNow(true);
      setStep("done");
    } catch (e) { err(errText(e)); }
    setBusy(false);
  }
  /** After a time is chosen (or an address given): straight to the payment when signed in, else to the account step. */
  function next() { setMsg(""); setStep("auth"); }
  const needsPay = !!svc?.onlinePayment;
  const whereOk = address.trim().length > 5;
  const priority = { video: 0, home: 1, clinic: 2, expertise: 3 };
  return (
    <div className="bk">
      <div className="bk-main">
      {step !== "done" && <ol className="bk-steps" aria-label={x.sum}>{steps.map((label, i) => { const at = ({ svc: 0, slot: 0, where: 0, auth: 1, pay: 2, details: 3, done: 4 } as const)[step]; return <li key={label} className={i < at ? "done" : i === at ? "on" : ""} aria-current={i === at ? "step" : undefined}><i aria-hidden>{i < at ? "✓" : i + 1}</i><span>{label}</span></li>; })}</ol>}
      {step === "svc" && <section>
        <h2>{t.svc}</h2>
        {choices.length < services.length && <button className="btn btn-quiet" onClick={() => setAllModes(true)}>{ui.change}</button>}
        <div className="bk-options">
          {[...choices].sort((a, b) => priority[a.type] - priority[b.type]).map(s => {
            const Icon = { video: Video, home: House, clinic: Hospital, expertise: Stethoscope }[s.type];
            return <button type="button" key={s.id} data-service={s.type} onClick={() => { setSvc(s); setStep("slot"); }}>
              <Icon aria-hidden />
              <span>
                <strong>{s.name ?? t.types[s.type]}</strong>
                <small>{s.name && s.name !== t.types[s.type] && <>{t.types[s.type]} · </>}{s.duration} min · {money(s.price, s.currency)}</small>
              </span>
              <ChevronRight aria-hidden />
            </button>;
          })}
        </div>
      </section>}
      {step === "slot" && <section><h2>{t.slot}</h2>
        {slots === null ? <div className="bk-week loading" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="bk-col"><span className="bk-dayh" /><span className="bk-t ghost" /><span className="bk-t ghost" /></div>)}</div>
          : grouped.length === 0 ? <p className="bk-none">{t.none}</p>
          : <>
            {/* phone: one row of days, then the times of the chosen day, three across. Wider screens: the week in columns. */}
            <div className="bk-m">
              <div className="bk-days" role="tablist" aria-label={t.slot}>{grouped.map(([day, list]) => { const [wd, dm] = dayShort(list[0].start); return <button key={day} role="tab" aria-selected={day === dayOn} className={day === dayOn ? "on" : undefined} onClick={() => { setDayOn(day); setAllTimes(false); }}><b>{wd}</b><small>{dm}</small></button>; })}</div>
              {(() => { const list = grouped.find(([d]) => d === dayOn)?.[1] ?? grouped[0][1], cut = allTimes ? list : list.slice(0, 12); return <>
                <p className="bk-dayline">{dayLabel(list[0].start)}</p>
                <div className="bk-times">{cut.map((s) => <button key={s.start} className="bk-t" aria-label={`${dayLabel(s.start)} ${hour(s.start)}`} onClick={() => { setSlot(s); setMsg(""); setStep(svc?.type === "home" ? "where" : "auth"); }}>{hour(s.start)}</button>)}</div>
                {!allTimes && list.length > 12 && <button className="bk-all" onClick={() => setAllTimes(true)}>{x.all} ↓</button>}</>; })()}
            </div>
            <div className="bk-week">{grouped.map(([day, list]) => { const [wd, dm] = dayShort(list[0].start); return <div key={day} className="bk-col">
              <span className="bk-dayh"><b>{wd}</b><small>{dm}</small></span>
              {(allTimes ? list : list.slice(0, 5)).map((s) => <button key={s.start} className="bk-t" aria-label={`${dayLabel(s.start)} ${hour(s.start)}`} onClick={() => { setSlot(s); setMsg(""); setStep(svc?.type === "home" ? "where" : "auth"); }}>{hour(s.start)}</button>)}</div>; })}</div>
            {!allTimes && grouped.some(([, l]) => l.length > 5) && <button className="bk-all bk-all-wide" onClick={() => setAllTimes(true)}>{x.all} ↓</button>}
          </>}
        <p className="bk-nav">{shown > today() && <button className="bk-step" onClick={() => setWin(plusDays(shown, -7) <= (firstWin.current || today()) ? "" : plusDays(shown, -7))}>← {x.week}</button>}<button className="bk-step" onClick={() => setWin(plusDays(shown, 7))}>{t.more} →</button></p>
        {services.length > 1 && <p className="bk-other"><button onClick={() => { setSvc(undefined); setStep("svc"); }}>{t.svc}</button></p>}</section>}
      {step === "where" && svc && <section><h2>{pf.where}</h2>
        <label className="label" htmlFor="booking-address">{t.address}</label><input id="booking-address" className="field" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} />
        <label className="label" htmlFor="booking-access">{t.access}</label><input id="booking-access" className="field" maxLength={300} value={access} onChange={(e) => setAccess(e.target.value)} />
        <p className="bk-actions"><button className="btn btn-ghost" onClick={() => setStep("slot")}>{t.back}</button><button className="btn" disabled={!whereOk} onClick={next}>{t.go}</button></p></section>}
      {step === "auth" && !ready && <section aria-busy="true"><p>{t.paying}</p></section>}
      {step === "auth" && ready && signedIn && <section><h2>{needsPay ? pf.toPay : t.send}</h2>
        <p>{pf.asWho} <b>{who}</b></p>
        {needsPay && <p style={{ fontSize: 14 }}>{t.notCharged}</p>}
        <p className="bk-actions"><button className="btn btn-ghost" onClick={() => { setMsg(""); setStep(svc?.type === "home" ? "where" : "slot"); }}>{t.back}</button><button className="btn" disabled={busy || !filled()} onClick={() => { const v = filled(); if (v) send(v); }}>{busy ? t.paying : needsPay ? pf.toPay : t.go}</button></p></section>}
      {step === "auth" && ready && !signedIn && <section><h2>{t.account}</h2>
        <div className="oauth"><button className="btn btn-ghost oauth-btn" onClick={() => { park(); signInWithProvider("google", here); }}><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>{t.google}</button>
          <button className="btn btn-ghost oauth-btn" onClick={() => { park(); signInWithProvider("apple", here); }}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.5 2.1-3.6-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9s-1.9-.9-3.2-.8c-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.400 1.200 9.800.8 1.200 1.800 2.500 3 2.400 1.200 0 1.700-.8 3.100-.8s1.900.8 3.200.8 2.100-1.200 2.900-2.400c.9-1.300 1.300-2.700 1.300-2.700s-2.500-1-2.400-3.700zM14 5.500c.7-.8 1.100-1.900 1-3-.9 0-2.100.6-2.800 1.400-.6.700-1.200 1.800-1 2.900 1.100.1 2.100-.5 2.800-1.300z"/></svg>{t.apple}</button></div>
        <p className="oauth-or"><span>{t.or}</span></p>
        <form onSubmit={(e) => { e.preventDefault(); if (!busy && email && (!login || pass)) auth(); }}>
          <label className="label" htmlFor="booking-email">{t.email}</label><input id="booking-email" className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (login) { setLogin(false); setMsg(""); } }} />
          {!login && <p style={{ fontSize: 14 }}>{pf.mailOnly}</p>}
          {login && <><label className="label" htmlFor="booking-password">{t.pass}</label><input id="booking-password" className="field" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} />
            <p><button type="button" className="btn btn-quiet" onClick={forgot}>{pf.forgot}</button></p></>}
          <p className="bk-actions"><button type="button" className="btn btn-ghost" onClick={() => { setMsg(""); setStep(svc?.type === "home" ? "where" : "slot"); }}>{t.back}</button><button className="btn" disabled={busy || !email || (login && !pass)}>{busy ? t.paying : login ? t.login : needsPay ? pf.toPay : pf.cont}</button></p>
        </form></section>}
      {step === "details" && svc && <section><h2>{paid ? pf.paidT : pf.heldT}</h2><p>{pf.paidD}</p>
        {pets.length > 0 && <select className="field" aria-label={t.pet} value={petId || "new"} onChange={(e) => setPetId(e.target.value)}>{pets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="new">{t.newPet}</option></select>}
        {(petId === "new" || !petId || pets.length === 0) && <div className="row" style={{ marginTop: 8 }}><input className="field" placeholder={t.petName} aria-label={t.petName} value={petName} onChange={(e) => setPetName(e.target.value)} />
          <SpeciesSelect lang={lang} value={species} onChange={setSpecies} /></div>}
        <label className="label" htmlFor="booking-message">{ui.motive}</label><textarea id="booking-message" placeholder={ui.hint} className="field" style={{ minHeight: 80 }} maxLength={1000} value={motive} onChange={(e) => setMotive(e.target.value)} />
        {svc.type === "video" && <label style={{ display: "block", margin: "14px 0" }}><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> {t.consent}</label>}
        {quick && <><h3 style={{ marginTop: 22 }}>{pf.acct}</h3>
          <label className="label" htmlFor="booking-name">{t.name}</label><input id="booking-name" className="field" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="label" htmlFor="booking-confirm-email">{t.email}</label><input id="booking-confirm-email" className="field" type="email" inputMode="email" autoComplete="email" value={mail2} onChange={(e) => setMail2(e.target.value)} />
          <p style={{ fontSize: 14 }}>{pf.checkMail}</p>
          <label className="label" htmlFor="booking-new-password">{pf.choosePass}</label><input id="booking-new-password" className="field" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} /></>}
        <p><button className="btn" disabled={busy} onClick={finish}>{busy ? t.paying : pf.finish}</button></p></section>}
      {step === "pay" && stripePromise && secret && <section><h2>{t.total}: {money(price, svc!.currency)}</h2>
        <Elements stripe={stripePromise} options={{ clientSecret: secret, locale: lang as "fr" }}><PayForm t={t} onDone={async () => {
          track("booking_paid", { service: svc?.type });
          // the site asks Stripe itself that the card went through (it does not wait for Stripe's notification), then shows the end
          try {
            const { data: s2 } = await supabaseBrowser().auth.getSession();
            const r2 = await fetch(`/api/bookings/${bookingId}/paid`, { method: "POST", signal: AbortSignal.timeout(20000), headers: { authorization: `Bearer ${s2.session?.access_token ?? ""}` } });
            const j2 = await r2.json(); if (j2.status === "confirmed") setConfirmedNow(true);
          } catch { /* the regular check will do it */ }
          setMsg(""); setPaid(true); setStep("details"); }} onErr={err} /></Elements></section>}
      {step === "pay" && !stripePromise && <p role="alert">{t.err}NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</p>}
      {step === "done" && <section className="bk-finish" aria-live="polite">
        <h2>{confirmedNow ? conf.t : t.doneT}</h2>
        {confirmedNow && slot && svc && <div className="bk-recap">
          <strong>{practiceName}</strong>
          <span>{svc.name ?? t.types[svc.type]} · {pets.find(p => p.id === petId)?.name ?? petName}</span>
          <time dateTime={slot.start}>{dayLabel(slot.start)} · {hour(slot.start)}</time>
        </div>}
        <p>{confirmedNow ? conf.d : t.done}</p>
        <p><a className="btn" href={`/${lang}/${country.toLowerCase()}/compte`}>{conf.see}</a></p>
        <p><a href={`/${lang}/${country.toLowerCase()}/`}>{t.home}</a></p>
      </section>}
      {msg && <p role="alert" className="alert">{msg.includes("internal_error") ? ui.internal : msg}</p>}
      </div>
      {step !== "done" && <aside className="bk-sum" data-step={step} aria-label={x.sum}>
        <div className="bk-who">{logo ? <img src={logo} alt="" /> : <span className="bk-mono" aria-hidden>{practiceName.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}<div><b>{practiceName}</b>{place && <small>{place}</small>}</div></div>
        <h2>{x.sum}</h2>
        {svc ? <dl>
          <div><dt><VI n={({ video: "monitor", home: "housePaw", clinic: "clinic", expertise: "stethoscope" } as const)[svc.type]} size={20} /></dt><dd><b>{svc.name ?? t.types[svc.type]}</b><small>{svc.duration} min</small></dd></div>
          <div><dt><VI n="calendar" size={20} /></dt><dd>{slot ? <><b className="bk-cap">{dayLabel(slot.start)}</b><small>{hour(slot.start)}</small></> : <small>{x.pick}</small>}</dd></div>
          <div className="bk-total"><dt>{t.total}</dt><dd><b>{money(svc.price, svc.currency)}</b></dd></div>
        </dl> : <p><small>{t.svc}</small></p>}
        {slot && step !== "pay" && step !== "slot" && step !== "details" && <button className="bk-change" onClick={() => { setSlot(null); setStep("slot"); }}>{x.change}</button>}
        {needsPay && <p className="bk-note">{t.notCharged}</p>}
      </aside>}
    </div>
  );
}
