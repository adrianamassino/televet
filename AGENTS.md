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
- **Nessuna chiave serve per costruire il sito**: la macchina che lo costruisce ha solo i valori pubblici (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Le liste pubbliche usate dalle pagine fisse si leggono con `publicClient()`; `adminClient()` solo a sito acceso. Le chiavi stanno nelle impostazioni del Worker su Cloudflare (Variables and Secrets), mai nel codice.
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

## Cosa non toccare senza accordo
- Prenotazioni, pagamenti e disponibilità: `src/app/api/bookings`, `src/lib/payments`, `src/lib/availability.ts`, `src/lib/busy.ts`, `src/lib/travel.ts`, webhook Stripe/Mercado Pago.
- Database: `supabase/migrations` (le migrazioni già applicate non si modificano mai; se serve, se ne aggiunge una nuova).
- SEO tecnico: `src/lib/seo.ts`, `src/lib/sitemap*.ts`, `robots.ts`, `llms.txt`, gli indirizzi (slug) delle pagine. Cambiare un indirizzo fa perdere posizioni su Google.
- Liste condivise: `src/lib/species.ts`, `src/lib/consult-catalog.ts` (copiate anche in `mobile/src/lib/shared/`: un test controlla che siano uguali).

## Frontend: stile e contenuti
- Colori e misure sono variabili CSS in `src/app/globals.css` (`:root`): usare quelle, non colori scritti a mano. Gli stili nuovi vanno in fondo al file, in un blocco con commento di versione (`/* vNN — … */`).
- Font: Manrope (titoli) e Inter (testo), già caricati in `src/app/layout.tsx`.
- Tono blu, gradienti, sobrio. Messi in avanti **videoconsulto e visita a domicilio**; la clinica viene dopo.
- Il sito è multilingue: indirizzi `/{lingua}/{paese}/…` (es. `/fr/fr/`, `/it/it/`). **Nessun testo scritto fisso in una sola lingua**: i testi stanno nei file di copia (`src/lib/*copy*.ts`, `content/`) con almeno fr, it, en, es; le altre lingue ricadono sull'inglese.
- Francia: il téléconseil non è una diagnosi né una prescrizione. Non promettere diagnosi o ricette online.
- **Nessun prezzo scritto a mano** (né «20 €» né «à partir de 80 €»): vedi «Prezzi» qui sotto.
- Accessibilità: contrasto sufficiente, focus visibile, testo alternativo alle immagini, rispetto di `prefers-reduced-motion`.
- Ogni pagina deve funzionare su telefono (larghezza 360 px) senza scorrimento orizzontale.
- Annuario: le schede delle cliniche importate mostrano dati pubblici (SIRENE, OpenStreetMap con la dicitura «© OpenStreetMap»); mai nomi di persone private come nome di una clinica, mai dati copiati da Google Maps.

## Dove sono le cose
- Pagine: `src/app/[lang]/[country]/…` (home, `recherche`, `veterinaire/[slug]`, `reserver/[slug]`, `[service]` = servizi e pagine per specie, `annuaire`).
- Componenti: `src/components/` (area veterinario in `src/components/vet/`).
- Test: `tests/*.test.ts`.
