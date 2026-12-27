# Bozze degli articoli del blog

Gli articoli in questa cartella **non sono pubblicati**: il sito legge solo `content/blog/<lingua>/`.

Ogni file è un articolo completo (titolo, descrizione, foto con testo alternativo, link interni), già nel formato del blog.

## Dove si leggono

Sul sito, alla pagina `/<lingua>/<paese>/blog/brouillons` (per esempio `/fr/fr/blog/brouillons`): l'elenco per categoria e,
per ogni bozza, la pagina come apparirà, con in alto l'avviso «bozza, non pubblicata, non ancora riletta da un veterinario»
e i link alla stessa bozza nelle altre lingue. Queste pagine non sono nel blog, non sono nelle sitemap, portano `noindex`
e nessuna pagina del sito le collega: l'indirizzo si dà a mano a chi rilegge. Le prepara `scripts/build-drafts.mjs` a ogni
pubblicazione (`public/draft-data`, mai nel repository); le legge `src/lib/drafts.ts`.

## Per pubblicare un articolo

1. Un veterinario rilegge il testo e segnala le correzioni.
2. Si sposta il file da `content/blog-drafts/fr/` a `content/blog/fr/` (stesso nome).
3. Si aggiornano `published` e `modified` con la data del giorno.
4. Nel foglio "Articoli" lo stato passa a "Pubblicato".

## Regole seguite in ogni bozza

- Un solo argomento per pagina, basato su una ricerca reale su Google (vedi il foglio).
- Titolo SEO di 60 caratteri al massimo, descrizione di 160 al massimo, parola chiave nel titolo, nell'indirizzo, nel primo paragrafo e in un sottotitolo.
- Nessuna dose di farmaco, nessun nome di farmaco come consiglio, nessuna promessa di diagnosi a distanza.
- Foto Unsplash con testo alternativo in francese e credito del fotografo.
- Link verso le pagine Televet (téléconseil, visite à domicile, pagine per specie) e verso gli articoli già online sullo stesso tema.
