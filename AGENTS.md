# Regole per gli assistenti che lavorano su Televet (ChatGPT / Codex, Claude, altri)

Televet è una piattaforma veterinaria: téléconseil e videoconsulto, visite a domicilio, cliniche. Sito Next.js 15 (App Router) + Supabase, app mobile Expo in `mobile/`.

## Chi fa cosa (dal 24 dicembre 2026)
- **Frontend (design, CSS, pagine pubbliche, home, ricerca, profili, prenotazione, account, dashboard, illustrazioni): ChatGPT / Codex.** Lavora direttamente su `dev`, senza passare da Claude, nel rispetto delle regole qui sotto. Direzione grafica: Tech & Soft Pastel (`design-archive/README.md`); stato attuale in `src/app/globals.css`, blocchi `v69`–`v72`. Anteprima locale con dati di prova: `scripts/design-preview/README.md`.
- **Claude**: articoli del blog, contenuti, dati, API, migrazioni, SEO tecnico, deploy. Non modifica il frontend se non su richiesta esplicita di Adriana.
- Chi tocca un file dell'altro lo dice nel messaggio di commit.

## Come si lavora
- **Mai lavorare su `main`.** `main` = sito pubblico (ogni pubblicazione costa crediti Netlify). Si parte da `dev`. Per il frontend ChatGPT lavora direttamente su `dev` (commit piccoli, un argomento per commit, `[skip netlify]` nel messaggio finché i crediti Netlify sono esauriti); per tutto il resto si lavora su un ramo proprio con pull request verso `dev`.
- Una pull request = un argomento. Descrivi cosa cambia per l'utente, non solo per il codice.
- Prima di aprire la pull request devono passare: `npx tsc --noEmit`, `TZ=UTC npm test`, `npx next build`.
- **Nessuna chiave o password nel codice o nei messaggi**: il repository è pubblico. Le chiavi stanno solo nelle impostazioni di Netlify/GitHub.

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
- Francia: il téléconseil non è una diagnosi né una prescrizione; il prezzo pubblico è «à partir de 20 €». Non promettere diagnosi o ricette online.
- Accessibilità: contrasto sufficiente, focus visibile, testo alternativo alle immagini, rispetto di `prefers-reduced-motion`.
- Ogni pagina deve funzionare su telefono (larghezza 360 px) senza scorrimento orizzontale.
- Annuario: le schede delle cliniche importate mostrano dati pubblici (SIRENE, OpenStreetMap con la dicitura «© OpenStreetMap»); mai nomi di persone private come nome di una clinica, mai dati copiati da Google Maps.

## Dove sono le cose
- Pagine: `src/app/[lang]/[country]/…` (home, `recherche`, `veterinaire/[slug]`, `reserver/[slug]`, `[service]` = servizi e pagine per specie, `annuaire`).
- Componenti: `src/components/` (area veterinario in `src/components/vet/`).
- Test: `tests/*.test.ts`.
