/**
 * Words of the review box shown under a blog draft (src/components/DraftReview.tsx) and of the marks in the list of
 * drafts, in the eight languages of the site, with the Brazilian and Argentinian variants written by hand (few
 * sentences, and they address the reader directly). German «Sie», Dutch «u», French «vous», Portuguese third person.
 */
export type ReviewCopy = {
  h: string; none: string; approvedBy: (name: string, date: string) => string; willPublish: string; changesBy: (name: string, date: string) => string;
  signin: string; google: string; email: string; password: string; login: string; wrong: string; notVet: string; as: (name: string) => string;
  approve: string; change: string; note: string; needNote: string; consent: string; sent: string; err: string; badgeApproved: string; badgeChanges: string;
  /** held: the draft quotes an amount by hand, so it cannot be approved yet. outdated: the text changed after the approval shown. */
  held: string; outdated: string;
};

export const REVIEW_COPY: Record<string, ReviewCopy> = {
  fr: {
    h: "Relecture vétérinaire", none: "Ce texte n'a pas encore été relu.", approvedBy: (n, d) => `Approuvé par ${n} le ${d}.`, willPublish: "Il sera publié sur le blog à la prochaine mise en ligne du site.", changesBy: (n, d) => `Correction demandée par ${n} le ${d} :`,
    signin: "Vous êtes vétérinaire sur Televet ? Connectez-vous pour approuver ce texte ou demander une correction.", google: "Continuer avec Google", email: "E-mail", password: "Mot de passe", login: "Se connecter",
    wrong: "Connexion impossible : vérifiez l'e-mail et le mot de passe.", notVet: "Ce compte n'est pas celui d'un vétérinaire validé sur Televet : la relecture leur est réservée.", as: (n) => `Vous relisez en tant que ${n}.`,
    approve: "J'ai relu ce texte, je l'approuve", change: "Demander une correction", note: "Votre remarque (obligatoire pour demander une correction)", needNote: "Écrivez ce qu'il faut corriger.",
    consent: "En approuvant, vous confirmez avoir relu ce texte en tant que vétérinaire. Il sera publié sur le blog Televet et votre nom est enregistré avec la relecture.",
    sent: "Merci, c'est enregistré.", err: "Enregistrement impossible. Réessayez dans un instant.", badgeApproved: "approuvé", badgeChanges: "à corriger",
    held: "Ce brouillon cite des prix : il ne pourra être approuvé qu'une fois ces montants retirés. Vous pouvez déjà demander une correction.", outdated: "Le texte a été modifié depuis cette approbation : il doit être relu avant d'être publié.",
  },
  it: {
    h: "Rilettura veterinaria", none: "Questo testo non è ancora stato riletto.", approvedBy: (n, d) => `Approvato da ${n} il ${d}.`, willPublish: "Sarà pubblicato nel blog alla prossima messa online del sito.", changesBy: (n, d) => `Correzione chiesta da ${n} il ${d}:`,
    signin: "Sei veterinario su Televet? Accedi per approvare questo testo o chiedere una correzione.", google: "Continua con Google", email: "E-mail", password: "Password", login: "Accedi",
    wrong: "Accesso non riuscito: controlla e-mail e password.", notVet: "Questo account non è di un veterinario approvato su Televet: la rilettura è riservata a loro.", as: (n) => `Stai rileggendo come ${n}.`,
    approve: "Ho riletto questo testo e lo approvo", change: "Chiedi una correzione", note: "La tua osservazione (obbligatoria per chiedere una correzione)", needNote: "Scrivi che cosa va corretto.",
    consent: "Approvando confermi di aver riletto questo testo come veterinario. Sarà pubblicato nel blog di Televet e il tuo nome resta registrato con la rilettura.",
    sent: "Grazie, registrato.", err: "Registrazione non riuscita. Riprova tra un momento.", badgeApproved: "approvato", badgeChanges: "da correggere",
    held: "Questa bozza cita dei prezzi: potrà essere approvata solo quando quegli importi saranno tolti. Puoi già chiedere una correzione.", outdated: "Il testo è stato modificato dopo questa approvazione: va riletto prima di essere pubblicato.",
  },
  en: {
    h: "Veterinary review", none: "This text has not been reviewed yet.", approvedBy: (n, d) => `Approved by ${n} on ${d}.`, willPublish: "It will be published on the blog the next time the site is released.", changesBy: (n, d) => `Correction requested by ${n} on ${d}:`,
    signin: "Are you a vet on Televet? Sign in to approve this text or ask for a correction.", google: "Continue with Google", email: "E-mail", password: "Password", login: "Sign in",
    wrong: "Sign-in failed: check the e-mail and the password.", notVet: "This account is not that of a vet approved on Televet: reviewing is reserved to them.", as: (n) => `You are reviewing as ${n}.`,
    approve: "I have reviewed this text and approve it", change: "Ask for a correction", note: "Your remark (required to ask for a correction)", needNote: "Write what needs correcting.",
    consent: "By approving, you confirm you have reviewed this text as a vet. It will be published on the Televet blog and your name is recorded with the review.",
    sent: "Thank you, recorded.", err: "Could not record it. Try again in a moment.", badgeApproved: "approved", badgeChanges: "to correct",
    held: "This draft quotes prices: it can only be approved once those amounts are removed. You can already ask for a correction.", outdated: "The text was changed after this approval: it needs a new review before it is published.",
  },
  es: {
    h: "Revisión veterinaria", none: "Este texto todavía no ha sido revisado.", approvedBy: (n, d) => `Aprobado por ${n} el ${d}.`, willPublish: "Se publicará en el blog en la próxima actualización del sitio.", changesBy: (n, d) => `Corrección pedida por ${n} el ${d}:`,
    signin: "¿Eres veterinario en Televet? Inicia sesión para aprobar este texto o pedir una corrección.", google: "Continuar con Google", email: "Correo electrónico", password: "Contraseña", login: "Iniciar sesión",
    wrong: "No se pudo iniciar sesión: revisa el correo y la contraseña.", notVet: "Esta cuenta no es la de un veterinario aprobado en Televet: la revisión está reservada a ellos.", as: (n) => `Estás revisando como ${n}.`,
    approve: "He revisado este texto y lo apruebo", change: "Pedir una corrección", note: "Tu comentario (obligatorio para pedir una corrección)", needNote: "Escribe qué hay que corregir.",
    consent: "Al aprobar, confirmas que has revisado este texto como veterinario. Se publicará en el blog de Televet y tu nombre queda registrado con la revisión.",
    sent: "Gracias, queda registrado.", err: "No se pudo registrar. Inténtalo de nuevo en un momento.", badgeApproved: "aprobado", badgeChanges: "por corregir",
    held: "Este borrador cita precios: solo podrá aprobarse cuando se quiten esos importes. Ya puedes pedir una corrección.", outdated: "El texto se modificó después de esta aprobación: hay que revisarlo de nuevo antes de publicarlo.",
  },
  pt: {
    h: "Revisão veterinária", none: "Este texto ainda não foi revisto.", approvedBy: (n, d) => `Aprovado por ${n} em ${d}.`, willPublish: "Será publicado no blog na próxima atualização do site.", changesBy: (n, d) => `Correção pedida por ${n} em ${d}:`,
    signin: "É veterinário na Televet? Inicie sessão para aprovar este texto ou pedir uma correção.", google: "Continuar com o Google", email: "E-mail", password: "Palavra-passe", login: "Iniciar sessão",
    wrong: "Não foi possível iniciar sessão: verifique o e-mail e a palavra-passe.", notVet: "Esta conta não é de um veterinário aprovado na Televet: a revisão está reservada a eles.", as: (n) => `Está a rever como ${n}.`,
    approve: "Revi este texto e aprovo-o", change: "Pedir uma correção", note: "A sua observação (obrigatória para pedir uma correção)", needNote: "Escreva o que é preciso corrigir.",
    consent: "Ao aprovar, confirma que reviu este texto como veterinário. Será publicado no blog da Televet e o seu nome fica registado com a revisão.",
    sent: "Obrigado, ficou registado.", err: "Não foi possível registar. Tente novamente dentro de momentos.", badgeApproved: "aprovado", badgeChanges: "a corrigir",
    held: "Este rascunho cita preços: só poderá ser aprovado depois de esses valores serem retirados. Já pode pedir uma correção.", outdated: "O texto foi alterado depois desta aprovação: tem de ser revisto de novo antes de ser publicado.",
  },
  de: {
    h: "Tierärztliche Durchsicht", none: "Dieser Text wurde noch nicht geprüft.", approvedBy: (n, d) => `Freigegeben von ${n} am ${d}.`, willPublish: "Er erscheint mit der nächsten Veröffentlichung der Website im Blog.", changesBy: (n, d) => `Korrektur erbeten von ${n} am ${d}:`,
    signin: "Sind Sie Tierärztin oder Tierarzt bei Televet? Melden Sie sich an, um diesen Text freizugeben oder eine Korrektur zu erbitten.", google: "Weiter mit Google", email: "E-Mail", password: "Passwort", login: "Anmelden",
    wrong: "Anmeldung nicht möglich: Bitte prüfen Sie E-Mail und Passwort.", notVet: "Dieses Konto gehört zu keiner bei Televet freigeschalteten Tierarztpraxis: Die Durchsicht ist Tierärztinnen und Tierärzten vorbehalten.", as: (n) => `Sie prüfen als ${n}.`,
    approve: "Ich habe diesen Text geprüft und gebe ihn frei", change: "Korrektur erbitten", note: "Ihre Anmerkung (erforderlich, wenn Sie eine Korrektur erbitten)", needNote: "Bitte schreiben Sie, was korrigiert werden soll.",
    consent: "Mit der Freigabe bestätigen Sie, diesen Text als Tierärztin oder Tierarzt geprüft zu haben. Er wird im Televet-Blog veröffentlicht, und Ihr Name wird mit der Durchsicht gespeichert.",
    sent: "Vielen Dank, das ist gespeichert.", err: "Speichern nicht möglich. Bitte versuchen Sie es gleich noch einmal.", badgeApproved: "freigegeben", badgeChanges: "zu korrigieren",
    held: "Dieser Entwurf nennt Preise: Er kann erst freigegeben werden, wenn diese Beträge entfernt sind. Eine Korrektur können Sie bereits erbitten.", outdated: "Der Text wurde nach dieser Freigabe geändert: Er muss vor der Veröffentlichung erneut geprüft werden.",
  },
  nl: {
    h: "Controle door een dierenarts", none: "Deze tekst is nog niet nagelezen.", approvedBy: (n, d) => `Goedgekeurd door ${n} op ${d}.`, willPublish: "Hij verschijnt in de blog bij de volgende publicatie van de site.", changesBy: (n, d) => `Correctie gevraagd door ${n} op ${d}:`,
    signin: "Bent u dierenarts bij Televet? Meld u aan om deze tekst goed te keuren of een correctie te vragen.", google: "Doorgaan met Google", email: "E-mail", password: "Wachtwoord", login: "Aanmelden",
    wrong: "Aanmelden is niet gelukt: controleer het e-mailadres en het wachtwoord.", notVet: "Dit account is niet van een dierenarts die bij Televet is goedgekeurd: nalezen is aan hen voorbehouden.", as: (n) => `U leest na als ${n}.`,
    approve: "Ik heb deze tekst nagelezen en keur hem goed", change: "Een correctie vragen", note: "Uw opmerking (verplicht om een correctie te vragen)", needNote: "Schrijf wat er verbeterd moet worden.",
    consent: "Door goed te keuren bevestigt u dat u deze tekst als dierenarts hebt nagelezen. Hij wordt gepubliceerd in de blog van Televet en uw naam wordt bij de controle bewaard.",
    sent: "Dank u, het is opgeslagen.", err: "Opslaan is niet gelukt. Probeer het zo meteen opnieuw.", badgeApproved: "goedgekeurd", badgeChanges: "te verbeteren",
    held: "Dit concept noemt prijzen: het kan pas worden goedgekeurd als die bedragen zijn verwijderd. U kunt al een correctie vragen.", outdated: "De tekst is na deze goedkeuring gewijzigd: hij moet opnieuw worden nagelezen voordat hij wordt gepubliceerd.",
  },
  pl: {
    h: "Weryfikacja weterynaryjna", none: "Ten tekst nie został jeszcze sprawdzony.", approvedBy: (n, d) => `Zatwierdzone przez: ${n}, ${d}.`, willPublish: "Tekst pojawi się na blogu przy najbliższej publikacji strony.", changesBy: (n, d) => `Poprawka zgłoszona przez: ${n}, ${d}:`,
    signin: "Jesteś lekarzem weterynarii w Televet? Zaloguj się, aby zatwierdzić ten tekst lub poprosić o poprawkę.", google: "Kontynuuj z Google", email: "E-mail", password: "Hasło", login: "Zaloguj się",
    wrong: "Nie udało się zalogować: sprawdź e-mail i hasło.", notVet: "To konto nie należy do lekarza weterynarii zatwierdzonego w Televet: weryfikacja jest zastrzeżona dla lekarzy.", as: (n) => `Sprawdzasz jako: ${n}.`,
    approve: "Sprawdziłem(-am) ten tekst i go zatwierdzam", change: "Poproś o poprawkę", note: "Twoja uwaga (wymagana, aby poprosić o poprawkę)", needNote: "Napisz, co trzeba poprawić.",
    consent: "Zatwierdzając, potwierdzasz, że sprawdziłeś(-aś) ten tekst jako lekarz weterynarii. Zostanie opublikowany na blogu Televet, a Twoje imię i nazwisko zostanie zapisane przy weryfikacji.",
    sent: "Dziękujemy, zapisano.", err: "Nie udało się zapisać. Spróbuj ponownie za chwilę.", badgeApproved: "zatwierdzone", badgeChanges: "do poprawy",
    held: "Ta wersja robocza podaje ceny: będzie można ją zatwierdzić dopiero po usunięciu tych kwot. Już teraz możesz poprosić o poprawkę.", outdated: "Tekst został zmieniony po tym zatwierdzeniu: przed publikacją trzeba go sprawdzić ponownie.",
  },
};
// Brazil and Argentina read their own form (see AGENTS.md, «Lingue»): written by hand here, sentence by sentence.
REVIEW_COPY["pt-BR"] = {
  ...REVIEW_COPY.pt, none: "Este texto ainda não foi revisado.", signin: "É veterinário na Televet? Entre para aprovar este texto ou pedir uma correção.", password: "Senha", login: "Entrar",
  wrong: "Não foi possível entrar: verifique o e-mail e a senha.", as: (n) => `Você está revisando como ${n}.`, approve: "Revisei este texto e o aprovo", note: "Sua observação (obrigatória para pedir uma correção)",
  consent: "Ao aprovar, você confirma que revisou este texto como veterinário. Ele será publicado no blog da Televet e seu nome fica registrado com a revisão.",
  sent: "Obrigado, ficou registrado.", err: "Não foi possível registrar. Tente novamente em instantes.",
  held: "Este rascunho cita preços: só poderá ser aprovado depois que esses valores forem retirados. Você já pode pedir uma correção.", outdated: "O texto foi alterado depois desta aprovação: precisa ser revisado de novo antes de ser publicado.",
};
REVIEW_COPY["es-AR"] = {
  ...REVIEW_COPY.es, signin: "¿Sos veterinario en Televet? Iniciá sesión para aprobar este texto o pedir una corrección.", wrong: "No se pudo iniciar sesión: revisá el mail y la contraseña.",
  approve: "Revisé este texto y lo apruebo", needNote: "Escribí qué hay que corregir.",
  consent: "Al aprobar, confirmás que revisaste este texto como veterinario. Se publicará en el blog de Televet y tu nombre queda registrado con la revisión.", err: "No se pudo registrar. Intentalo de nuevo en un momento.",
  held: "Este borrador cita precios: solo podrá aprobarse cuando se quiten esos importes. Ya podés pedir una corrección.",
};
