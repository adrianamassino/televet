# Regole per gli assistenti che lavorano su Televet (ChatGPT / Codex, Claude, altri)

Televet è una piattaforma veterinaria: téléconseil e videoconsulto, visite a domicilio, cliniche. Sito Next.js 15 (App Router) + Supabase, app mobile Expo in `mobile/`.

## Chi fa cosa (dal 24 dicembre 2026)
- **Frontend (design, CSS, pagine pubbliche, home, ricerca, profili, prenotazione, account, dashboard, illustrazioni): ChatGPT / Codex.** Lavora direttamente su `dev`, senza passare da Claude, nel rispetto delle regole qui sotto. Direzione grafica: Tech & Soft Pastel (`design-archive/README.md`); stato attuale in `src/app/globals.css`, blocchi `v69`–`v72`. Anteprima locale con dati di prova: `scripts/design-preview/README.md`.
- **Claude**: articoli del blog, contenuti, dati, API, migrazioni, SEO tecnico, deploy. Non modifica il frontend se non su richiesta esplicita di Adriana.
- Chi tocca un file dell'altro lo dice nel messaggio di commit.

## Come si lavora
- **Mai lavorare su `main`.** `main` = sito pubblico (ogni push su `main` viene pubblicato). Si parte da `dev`. Per il frontend ChatGPT lavora direttamente su `dev` (commit piccoli, un argomento per commit, `[skip netlify]` nel messaggio finché i crediti Netlify sono esauriti); per tutto il resto si lavora su un ramo proprio con pull request verso `dev`.
- Una pull request = un argomento. Descrivi cosa cambia per l'utente, non solo per il codice.
- Prima di aprire la pull request devono passare: `npx tsc --noEmit`, `TZ=UTC npm test`, `npx next build`.
- **Nessuna chiave o password nel codice o nei messaggi**: il repository è pubblico. Le chiavi stanno solo nelle impostazioni di Cloudflare/GitHub.

## Dove gira il sito: Cloudflare Workers (dal 27 dicembre 2026)
Il sito non è più su Netlify (il piano gratuito l'ha messo in pausa il 27/12 per i crediti finiti). Gira su Cloudflare Workers con l'adattatore OpenNext: costo fisso, nessun servizio a consumo. File: `wrangler.jsonc`, `open-next.config.ts`. Regole che ne derivano, valide per tutti:
- **A sito acceso non esiste la cartella del progetto**: niente `fs` nelle pagine o nelle API. Quello che serve dai file va letto mentre il sito viene costruito (esempio: `scripts/build-blog-index.mjs` → `src/generated/blog-index.json`, rigenerato da `npm run build`; un test controlla che sia aggiornato).
- **Le pagine costruite in anticipo cambiano solo con una nuova pubblicazione** (articoli, FAQ, prezzi, pagine legali): `export const revalidate = N` non le aggiorna, perché non c'è una memoria condivisa in cui riscriverle. Tutto ciò che mostra dati vivi (home, ricerca, profili, annuario) si calcola a ogni richiesta.
- **Niente `unstable_cache`**. Per una lettura lenta che cambia di rado si usa `kept()` in `src/lib/kept.ts` (memoria dell'istanza, a tempo).
- **Niente R2, KV, D1, Cloudflare Images, code**: sono servizi a consumo. Aggiungerne uno cambia il conto e va deciso con Adriana (un test lo controlla). Per lo stesso motivo le immagini non vengono ridimensionate al volo (`images.unoptimized`): si caricano già della misura giusta, in WebP.
- **Nessuna chiave serve per costruire il sito**: la macchina che lo costruisce ha solo i valori pubblici (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Le liste pubbliche usate dalle pagine fisse si leggono con `publicClient()`; `adminClient()` solo a sito acceso. Le chiavi stanno nelle impostazioni del Worker su Cloudflare (Variables and Secrets), mai nel codice. L'unico valore scritto in `wrangler.jsonc` (`vars`) è l'indirizzo pubblico del sito, `APP_URL`, che non è una chiave e serve al codice per costruire i link (e-mail, ritorno da Stripe, Mercado Pago, Google Calendar): un test rifiuta qualunque altra voce.
- **Firma dei webhook Stripe**: `constructEventAsync` (quella sincrona su Workers dà errore).
- Solo `https://televet.co` è indicizzabile: ogni altro indirizzo (workers.dev, anteprime) risponde `noindex` e `Disallow: /` da solo, e `www` reindirizza a `televet.co`.
- Prova in locale sul motore di Cloudflare: `npm run cf:build`, poi `npm run cf:preview`. Le prove prima di una pull request restano `npx tsc --noEmit`, `TZ=UTC npm test`, `npx next build`.

## Prezzi: seguono quelli reali dei veterinari (dal 27 dicembre 2026)
Richiesta di Adriana: i prezzi annunciati sul sito devono essere quelli che i veterinari propongono davvero su Televet, paese per paese; dove nessuno propone un servizio, il prezzo non si scrive.
- **Mai un importo scritto a mano** in testi, pagine o articoli. Si scrive un segnaposto: `{video}` = prezzo minimo che il cliente paga per un consulto video nel paese della pagina, `{home}` = per una visita a domicilio. Il segnaposto sta sempre dentro `{? … ?}`, così tutta la frase sparisce se il prezzo non esiste:
  - `Téléconseil{? — dès {video}?}` → «Téléconseil — dès 20 €» in Francia, «Téléconseil» dove non c'è nessun veterinario.
  - `{?À partir de {home}||Fixé par le vétérinaire?}` → il testo dopo `||` compare quando il prezzo non c'è.
- Per riempirli: `fillPrices(testo, await priceFloors(paese), locale)` oppure `fillDeep(oggetto, …)` per un intero blocco di testi (`src/lib/real-prices.ts`). Già collegati: articoli del blog, pagina prezzi, FAQ (home e pagina), guida dei servizi, pagine Île-de-France, schede della ricerca.
- **Cosa conta come prezzo reale** (`isOffered`, `floorsFrom`): servizio attivo, almeno 5 € (0 € e 1 € sono segnaposto lasciati nelle agende), studio pubblicato con prenotazione aperta; un consulto video conta solo se si paga online su Televet e lo studio può incassare. L'importo è quello che paga il cliente, commissione fissa compresa.
- Le pagine calcolate a ogni richiesta leggono le agende (memoria di 10 minuti). Quelle costruite in anticipo (articoli, prezzi, FAQ) prendono il valore alla pubblicazione: `.github/workflows/prices.yml` controlla ogni ora `/api/price-floors` e, se un minimo è cambiato, aggiorna `src/generated/price-floors.json` su `main`, cosa che ripubblica il sito. Quel file è anche il valore di riserva se le agende non si leggono. Non modificarlo a mano.
- Due test lo fanno rispettare (`tests/real-prices.test.ts`): nessun importo nei testi del sito, nessun prezzo Televet negli articoli. Le cifre di mercato dei vecchi articoli (quanto costa in generale una clinica o un farmaco) sono elencate lì, riga per riga.

## Crawler e carico: le pagine pubbliche non devono pesare sul database (dal 27 dicembre 2026)

Il 27/12 i crawler hanno fatto cadere il database (36.000 ricerche in un'ora) e poi lo hanno tenuto occupato per ore
(300-450 pagine al minuto sull'annuario): ricerca e prenotazione, per le persone, impiegavano fino a 25 secondi.
Regole per ogni pagina che si apre senza login:

- **Niente lettura del database a ogni richiesta.** Le letture stanno dentro `kept(chiave, durata, lettura, { staleMs })`
  (`src/lib/kept.ts`): una lettura ogni tanto per istanza, e l'ultimo risultato se il database non risponde.
- **Mai una tabella intera mentre il sito gira.** Gli elenchi grandi si scrivono alla build: `src/generated/`
  (`top-towns.json`, `country-towns.json`) e `public/dir-data/` (l'annuario: `scripts/build-directory.ts`, letto da
  `src/lib/directory-built.ts`). Le pagine dell'annuario e le sitemap non leggono il database.
- **Mai aspettare una promessa avviata da un'altra richiesta** (registri di promesse a livello di modulo): su
  Cloudflare Workers, se il primo visitatore se ne va il suo lavoro viene abbandonato e chi aspetta resta bloccato.
  Tra richieste si condividono solo risultati finiti (`kept`).
- **Liste di veterinari con orari:** `slotPreview` / `nextSlot`, che leggono l'agenda con `src/lib/agenda-reads.ts`
  (una volta per veterinario). Non richiamare `busyFor` in un ciclo sulle prestazioni.
- **Nessun link verso una pagina che può non esistere** (es. `/{servizio}/{città}`): prima `townHasService()` di
  `src/lib/city-services.ts`. I link morti mandano i crawler su migliaia di 404.
- **Crawler:** nessuno è bloccato nel codice. `src/middleware.ts` + `src/lib/crawl-budget.ts` rispondono 429 con
  `Retry-After` a un crawler dichiarato che supera 6 pagine in 10 s per istanza; Google, Bing, Apple, anteprime dei
  link e assistenti IA (`…-User`) non vengono mai rallentati. Farsi trovare dalle IA è una priorità di Adriana:
  `robots.txt` resta aperto a tutti e `/llms.txt` (`src/lib/llms.ts`) descrive il sito con dati reali.
- **Ogni push su `main` è una build che legge il database** (script di prebuild e pagine statiche): un solo push per
  blocco di lavoro, non uno per correzione.

## Pagine pronte: le pagine costruite in anticipo servite come file (dal 27 dicembre 2026)
Obiettivo di Adriana: «tipo Wix», pagine pubbliche che non costano e non rallentano quando i robot le caricano. `scripts/static-pages.ts`, che wrangler lancia prima di ogni pubblicazione (`wrangler.jsonc` → `build.command`), copia tra i file statici le pagine che Next costruisce in anticipo (articoli, indice del blog, FAQ, prezzi, pagine legali, contatti: 743 oggi) e Cloudflare le serve senza far girare il codice del sito: stessa pagina, byte per byte. **Acceso il 27/12 con il sì di Adriana** (`PUBLISH = true` nello script; per tornare indietro basta `false` e una pubblicazione: il codice conserva tutte quelle pagine). Prova in locale: `npm run cf:preview`, poi `python3 scripts/design-preview/qa-static-pages.py`; `STATIC_PAGES=0` per provare senza.
Cosa vale per quelle pagine (i test in `tests/cloudflare.test.ts` lo controllano):
- stessa pagina per tutti: niente `searchParams`, `cookies()`, `headers()`, niente server action (un file non riceve un POST: risponde 405). I moduli chiamano `/api/…`.
- `middleware` e `next.config` non girano su di loro: nessun header da lì. Le pagine dei paesi non proposti (`UNLISTED`) non vengono copiate, così il loro `noindex` resta al codice. Con l'interruttore acceso `www.televet.co` non reindirizza più quelle pagine: serve una regola di reindirizzamento su Cloudflare (impostazione della zona, la decide Adriana); nel frattempo il `canonical` punta a `televet.co`.
- link interni semplici (`<a href>`), come in tutto il sito: un `<Link>` di Next verso una pagina-file la scarica due volte.
- indirizzi degli articoli: solo lettere, cifre e trattini (l'indirizzo che manda il browser è quello a cui il file è servito).
- OpenNext rifiuta `run_worker_first` senza `html_handling: "none"`: non usarli.

**La home si scrive senza barra finale** (`/fr/fr`, non `/fr/fr/`): con la barra Next risponde con un reindirizzamento in più. Vale per sitemap, `llms.txt`, reindirizzamenti dei vecchi indirizzi e link interni.

## Paesi: una versione del sito per paese (dal 27 dicembre 2026)
Adriana vuole che ogni paese abbia la sua versione (`/es/pe/`, `/en/au/`, `/pt/br/`…) e che compaia nelle ricerche del posto. Oggi i paesi sono 36: tutti quelli di lingua spagnola hanno la loro (Cuba no: i pagamenti non sono possibili).
- **Aprire un paese**: una riga in `COUNTRIES` (`src/lib/countries.ts`: valuta, lingue, fuso, fornitore di pagamento, codice postale), la stessa riga nella tabella `countries` con una migrazione (le chiavi esterne di `practices`, `owners`, `cities`, `directory_listings` la richiedono) e nella tabella dell'app (`mobile/src/copy/index.ts`: un test tiene uguali app e sito). L'hreflang, il reindirizzamento della home secondo il paese del visitatore e le sitemap seguono da soli.
- **Pubblicato** (`countries.published`) = nelle sitemap e in `llms.txt`. Lo decide Adriana, paese per paese.
- **Non proposti** (`UNLISTED` in `countries.ts`: Madagascar e Bermuda, decisione di Adriana del 27/12): la versione esiste e un veterinario può iscriversi, ma i motori di ricerca non ne sanno nulla (nessun hreflang, `noindex`, mai in sitemap). `next.config.mjs` ripete i due codici: un test controlla che restino allineati.
- **Pagamenti**: Stripe apre conti solo nei paesi del suo elenco, Mercado Pago in AR, BR, CL, CO, MX, PE, UY. Negli altri (gran parte dell'America centrale, EC, BO, VE, PY, PR, IL) il veterinario può iscriversi ma l'incasso online va organizzato a parte: non prometterlo nei testi.

## Cosa non toccare senza accordo
- Prenotazioni, pagamenti e disponibilità: `src/app/api/bookings`, `src/lib/payments`, `src/lib/availability.ts`, `src/lib/busy.ts`, `src/lib/travel.ts`, webhook Stripe/Mercado Pago.
- Database: `supabase/migrations` (le migrazioni già applicate non si modificano mai; se serve, se ne aggiunge una nuova).
- SEO tecnico: `src/lib/seo.ts`, `src/lib/sitemap*.ts`, `robots.ts`, `llms.txt`, gli indirizzi (slug) delle pagine. Cambiare un indirizzo fa perdere posizioni su Google.
- Liste condivise: `src/lib/species.ts`, `src/lib/consult-catalog.ts` (copiate anche in `mobile/src/lib/shared/`: un test controlla che siano uguali).

## Lingue: otto lingue complete, e la variante del paese (dal 27 dicembre 2026)
Adriana non vuole pagine metà in inglese, né la FAQ in francese fuori dalla Francia (27/12, sul polacco), e vuole che ogni paese legga la sua variante (portoghese del Brasile e del Portogallo, spagnolo per paese).
- **Lingue complete**: fr, it, en, es, pl, pt, de, nl. `tests/languages.test.ts` (`COMPLETE`) fallisce se un testo di ricerca, profili, prezzi, pagine legali, annuario, FAQ, area cliente, pagamento, password, videochiamata o promemoria manca in una di queste lingue o è rimasto uguale all'inglese. Un testo nuovo si scrive in tutte e otto.
- **Registro**: tedesco «Sie», olandese «u», francese «vous», portoghese in terza persona; italiano, spagnolo e polacco danno del tu. Vale anche per l'assistente del sito e per le pagine dei veterinari. Un testo tedesco con «du» o olandese con «je» accanto agli altri è un errore.
- **Nomi dei servizi**, uno per lingua: téléconseil = «Teleaconselhamento», «Videoberatung», «Videoadvies»; teleconsulto = «Teleconsulta», «Videosprechstunde», «Videoconsult». Un secondo nome sembra un secondo servizio.
- **Varianti per paese**: il portoghese si scrive una volta, per il Portogallo; il Brasile lo legge attraverso `brazilian()` (`src/lib/brazilian.ts`: parole, grafia, pronomi, e l'accordo quando cambia il genere: «a sua marcação» → «seu agendamento»). L'Argentina legge lo spagnolo attraverso `voseo()`. Si registra la variante accanto al testo (`T["pt-BR"] = brazilian(T.pt)`) e si sceglie con `pick(mappa, lingua, paese)` (`src/lib/pick.ts`) oppure con la funzione del file (`sr(lang, country)`, `pc(lang, country)`, `linkCopy(lang, country)`, `areaCopy(lang, country)`). **Mai `MAPPA[lang]` da solo in una pagina che conosce il paese.** Un testo costruito da una funzione va convertito sul risultato (`(n) => brazilian(pt.desc(n))`).
- Scrivendo in portoghese: evitare «a» preposizione subito prima di «essa/esta/sua + morada/marcação», e una parola nuova del Portogallo senza regola (controllo: nessuna parola del Portogallo deve restare sulle pagine `/pt/br/`).
- **Testi tenuti come elenchi in ordine di lingua** (`[fr, it, en, es, pl]`: dashboard e iscrizione dei veterinari, visite a domicilio, libretto di salute): portoghese, tedesco e olandese (e il polacco del libretto) stanno in `src/lib/more-languages.ts`, chiave per chiave; il componente chiede prima lì (`more("vet", lang, k, country) ?? …`). Una chiave nuova in uno di quegli elenchi va aggiunta anche lì: il test lo pretende.
- Le e-mail automatiche (`src/lib/email/templates.ts`) sono in otto lingue; in portoghese usano le parole del Portogallo anche per il Brasile (l'e-mail non conosce il paese).

## Bozze degli articoli: sul sito, ma non pubblicate (dal 28 dicembre 2026)
Richiesta di Adriana: gli articoli nuovi (`content/blog-drafts`, 2.085 bozze in otto lingue) stanno sul sito «come bozze», perché lei e un veterinario di Televet possano rileggerli prima della pubblicazione.
- Pagine: `/<lingua>/<paese>/blog/brouillons` (elenco) e `/…/blog/brouillons/<indirizzo>` (la bozza come apparirà, con l'avviso in alto). Calcolate a ogni richiesta da `public/draft-data`, che `scripts/build-drafts.mjs` scrive alla build (mai nel repository).
- **Una bozza non è un articolo**: `noindex`, nessun `canonical` verso il blog, nessun dato strutturato, mai in sitemap, in `llms.txt` o nell'indice del blog, e **nessuna pagina del sito porta un link verso le bozze** (un test lo controlla). Niente contatore di visite né riquadri di prenotazione su quelle pagine.
- Pubblicare = spostare il file da `content/blog-drafts/<lingua>/` a `content/blog/<lingua>/` dopo la rilettura di un veterinario (`content/blog-drafts/README.md`). Mai pubblicare in blocco senza rilettura: sono contenuti di salute.
- **Rilettura sul sito (richiesta di Adriana, 28/12)**: sotto ogni bozza il riquadro `src/components/DraftReview.tsx` permette a un veterinario approvato su Televet (account del veterinario → firma con il suo nome; account di una clinica approvata → firma con il nome della clinica, mai con quello di un veterinario) di approvare o chiedere una correzione. Tabella `blog_reviews` (migrazione 0026: una riga per decisione, l'ultima è lo stato; solo il server la legge e la scrive). API `GET/POST /api/blog-reviews`; regole in `src/lib/draft-reviews.ts`; testi in `src/lib/draft-review-copy.ts` (otto lingue, più Brasile e Argentina).
- **Un'approvazione vale per il testo letto**: ogni decisione porta l'impronta del file della bozza (`fingerprint`, calcolata alla build da `scripts/build-drafts.mjs`, mai dal chiamante). Se si modifica una bozza già approvata, torna da rileggere: chi tocca `content/blog-drafts` lo sa.
- **Pubblicazione automatica delle sole bozze approvate**: il job `.github/workflows/publish-approved.yml` (05:17 e 17:17 UTC, o a mano) legge `/api/cron/approved-drafts` (risponde solo al job di `main`), esegue `scripts/publish-approved.mjs` (sposta i file, data del giorno, `reviewed_by`/`reviewed_at`), poi `tsc` e i test, e fa **un commit su `main`**, che pubblica il sito. È l'unica eccezione, con i prezzi (`prices.yml`), a «mai lavorare su `main`»: dopo, riportare `main` in `dev` (`git merge origin/main`). Non viene pubblicata: una bozza modificata dopo l'approvazione, una bozza con un importo scritto a mano (sul sito non ha il pulsante «approvo»), una bozza con l'indirizzo di un articolo esistente.
- Nessun prezzo Televet scritto a mano nelle bozze: la chiamata finale è `Téléconseil{? à partir de {video}?}` (un test lo controlla in tutte le lingue).
- **Nessun importo nelle bozze, neanche di mercato (richiesta di Adriana, 28/12)**: le otto bozze francesi che citavano prezzi di mercato (assicurazioni, vaccini, sterilizzazione…) sono state riscritte senza cifre, con proporzioni e «chiedete un preventivo». `tests/drafts.test.ts` rifiuta qualunque importo in `content/blog-drafts`, in ogni lingua.

## CRM del team: contatti, cliniche, raccolta (dal 27 dicembre 2026)
Adriana vuole un solo posto, nell'admin, per i contatti di veterinari e cliniche, le campagne e-mail con rilancio e la storia di ogni contatto.
- Dove: `/admin/crm` (solo chi è in `ADMIN_EMAILS`), tabelle `crm_*` (le legge solo il server), libreria `src/lib/crm.ts`. **Nessuna e-mail parte senza il sì di Adriana**: le campagne restano bozze finché non le avvia lei.
- **Caricare cliniche** (`Importa → Cliniche`, `src/lib/clinic-import.ts`): un CSV con i titoli delle colonne → annuario (`source: manual`) e, per le righe con e-mail, contatti. Prima si controlla il file (nessuna scrittura), poi si carica. Le cliniche compaiono sul sito alla pubblicazione successiva: l'annuario si scrive alla build.
- **Raccolta dei contatti** (`scripts/collect-contacts.ts`, flusso «Collect clinic contacts», lanciato a mano da `main`): l'e-mail che la clinica ha su OpenStreetMap, altrimenti quella che pubblica sul proprio sito; dalla home del sito anche le etichette `domicilio` e `telemedicina`. Regole, tutte con un test (`src/lib/contact-harvest.ts`): solo il sito della clinica; `robots.txt` rispettato; mai un indirizzo nascosto da una protezione contro i robot; un sito alla volta, lentamente; mai un indirizzo nel repository (è pubblico) né nei log del flusso. Gli indirizzi entrano nel CRM da `/api/cron/crm-contacts`, che accetta solo il flusso di questo repository.
- **Paesi aperti alla raccolta**: `CRM_COLLECT` in `src/lib/crm-collect.ts` (oggi FR, BE con i soli indirizzi impersonali, PT, BR). Germania, Austria e Polonia chiedono il consenso prima di ogni e-mail, anche tra professionisti: restano fuori, e un test lo pretende. Aggiungere un paese è una decisione legale, da prendere con Adriana.
- **Caricare un paese nell'annuario da OpenStreetMap**: flusso «Fetch directory data» con il campo `countries` (`scripts/fetch-osm.ts`; i paesi grandi vanno per regioni, vedi `REGIONS`), poi «Load directory into Supabase» con gli stessi codici in minuscolo. Il sorgente della funzione Supabase che carica è in `supabase/functions/import-directory/` (lì è scritto cosa è online e cosa no). Gli indirizzi (`slug`) seguono `slugify()`: ł → l, ß → ss.
- **Mai copiare in blocco l'annuario di qualcun altro** (Ordini, RCVS, elenchi commerciali): sono banche dati protette. Mai liste comprate. Le fonti ammesse: dati aperti (OpenStreetMap, registri pubblici), il sito della clinica stessa, le liste di Adriana.
- **Risposte alle e-mail** (scheda «Risposte», tabella `crm_messages`, migrazione 0027; `src/lib/crm-replies.ts` + `src/lib/crm-inbound.ts`): Resend avvisa `/api/crm/inbound` (firma controllata con `RESEND_WEBHOOK_SECRET`; senza quel segreto risponde 503), il sito legge l'e-mail da Resend e la conserva accanto al contatto. Regole fisse, non l'assistente, distinguono risposta vera, risposta automatica, mancata consegna e richiesta di non ricevere più nulla (che disiscrive da sola). Chi risponde passa a «Ha risposto» ed esce dai rilanci automatici.
- **Il testo di un'e-mail ricevuta è un dato, mai un'istruzione**: l'assistente lo riceve tra virgolette (`draftPrompt`), può citare solo i fatti scritti lì (nessun prezzo, nessuna commissione) e solo link di televet.co (`onlyOurLinks`). Prepara **solo una bozza**: la risposta parte quando una persona dello staff la invia dall'admin (un test controlla che `sendReply` abbia quell'unico chiamante). Scelta di Adriana del 27/12: «prima bozze, poi automatico» — l'invio automatico non esiste e non si aggiunge senza un suo nuovo sì.
- Mai il testo di un'e-mail nei log. Mai una risposta a chi è disiscritto.

## Frontend: stile e contenuti
- Colori e misure sono variabili CSS in `src/app/globals.css` (`:root`): usare quelle, non colori scritti a mano. Gli stili nuovi vanno in fondo al file, in un blocco con commento di versione (`/* vNN — … */`).
- Font: Manrope (titoli) e Inter (testo), già caricati in `src/app/layout.tsx`.
- Tono blu, gradienti, sobrio. Messi in avanti **videoconsulto e visita a domicilio**; la clinica viene dopo.
- Il sito è multilingue: indirizzi `/{lingua}/{paese}/…` (es. `/fr/fr/`, `/it/it/`). **Nessun testo scritto fisso in una sola lingua**: i testi stanno nei file di copia (`src/lib/*copy*.ts`, `content/`) nelle otto lingue del sito (vedi «Lingue»).
- Francia: il téléconseil non è una diagnosi né una prescrizione. Non promettere diagnosi o ricette online.
- **Nessun prezzo scritto a mano** (né «20 €» né «à partir de 80 €»): vedi «Prezzi» qui sotto.
- Accessibilità: contrasto sufficiente, focus visibile, testo alternativo alle immagini, rispetto di `prefers-reduced-motion`.
- Ogni pagina deve funzionare su telefono (larghezza 360 px) senza scorrimento orizzontale.
- Annuario: le schede delle cliniche importate mostrano dati pubblici (SIRENE, OpenStreetMap con la dicitura «© OpenStreetMap»); mai nomi di persone private come nome di una clinica, mai dati copiati da Google Maps.

## Dove sono le cose
- Pagine: `src/app/[lang]/[country]/…` (home, `recherche`, `veterinaire/[slug]`, `reserver/[slug]`, `[service]` = servizi e pagine per specie, `annuaire`).
- Componenti: `src/components/` (area veterinario in `src/components/vet/`).
- Test: `tests/*.test.ts`.
