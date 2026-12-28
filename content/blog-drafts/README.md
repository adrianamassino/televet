# Bozze degli articoli del blog

Gli articoli in questa cartella **non sono pubblicati**: il sito legge solo `content/blog/<lingua>/`.

Ogni file è un articolo completo (titolo, descrizione, foto con testo alternativo, link interni), già nel formato del blog.

## Dove si leggono

Sul sito, alla pagina `/<lingua>/<paese>/blog/brouillons` (per esempio `/fr/fr/blog/brouillons`): l'elenco per categoria e,
per ogni bozza, la pagina come apparirà, con in alto l'avviso «bozza, non pubblicata, non ancora riletta da un veterinario»
e i link alla stessa bozza nelle altre lingue. Queste pagine non sono nel blog, non sono nelle sitemap, portano `noindex`
e nessuna pagina del sito le collega: l'indirizzo si dà a mano a chi rilegge. Le prepara `scripts/build-drafts.mjs` a ogni
pubblicazione (`public/draft-data`, mai nel repository); le legge `src/lib/drafts.ts`.

## Rilettura e pubblicazione (dal 28 dicembre 2026)

Sotto ogni bozza c'è il riquadro «Rilettura veterinaria». Un veterinario approvato su Televet, collegato con il proprio
account, può **approvare** il testo o **chiedere una correzione** (con una nota). Chi può decidere, e con quale nome:

- l'account di un veterinario approvato e attivo firma con il nome del veterinario;
- l'account di una clinica approvata (con almeno un veterinario approvato e attivo) firma con il nome della clinica,
  mai con quello di un veterinario;
- nessun altro: né un proprietario di animali, né una clinica in attesa di approvazione.

Ogni decisione vale **per una lingua** (la versione italiana si approva a parte) e **per il testo letto**: resta
registrata con l'impronta del file della bozza. Se il file cambia dopo l'approvazione, la bozza va riletta.

Le bozze approvate vanno online da sole: il job «Publish approved drafts» (`.github/workflows/publish-approved.yml`,
due volte al giorno, o lanciato a mano) chiede al sito l'elenco delle approvate, sposta i file da `content/blog-drafts/<lingua>/`
a `content/blog/<lingua>/` con la data del giorno e `reviewed_by` / `reviewed_at`, lancia i controlli del sito e fa un
commit su `main` (che pubblica). Resta bozza, con il motivo scritto nel log del job:

- una bozza il cui testo è cambiato dopo l'approvazione;
- una bozza che cita un importo scritto a mano: sul sito non ha il pulsante «approvo», solo la richiesta di
  correzione. Dal 28 dicembre 2026 nessuna bozza ne contiene (tolti, su richiesta di Adriana, dalle otto bozze
  francesi su assicurazioni, vaccini, sterilizzazione…) e un test lo fa rispettare: un prezzo Televet si scrive
  con il segnaposto, un prezzo di mercato non si cita;
- una bozza il cui indirizzo è già quello di un articolo.

Una bozza mai approvata non viene mai spostata: niente si pubblica in blocco. Dopo la pubblicazione, nel foglio
"Articoli" lo stato passa a "Pubblicato" (a mano).

## Regole seguite in ogni bozza

- Un solo argomento per pagina, basato su una ricerca reale su Google (vedi il foglio).
- Titolo SEO di 60 caratteri al massimo, descrizione di 160 al massimo, parola chiave nel titolo, nell'indirizzo, nel primo paragrafo e in un sottotitolo.
- Nessuna dose di farmaco, nessun nome di farmaco come consiglio, nessuna promessa di diagnosi a distanza.
- Foto Unsplash con testo alternativo in francese e credito del fotografo.
- Link verso le pagine Televet (téléconseil, visite à domicile, pagine per specie) e verso gli articoli già online sullo stesso tema.
