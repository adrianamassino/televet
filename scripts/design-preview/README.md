# Anteprima del design con dati di prova (senza Supabase reale, senza Netlify)

Le pagine profilo, prenotazione, account, carnet e dashboard hanno bisogno di dati. Questo finto Supabase
serve una clinica, due veterinari, servizi, orari, appuntamenti e due animali, tutti inventati.

```bash
python3 scripts/design-preview/fake-supabase.py 54321 &
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=x SUPABASE_SERVICE_ROLE_KEY=x APP_URL=http://localhost:3000
npm run build && npx next start -p 3000
```

Pagine da aprire: `/fr/fr/veterinaire/cabinet-veterinaire-du-marais`, `/fr/fr/reserver/cabinet-veterinaire-du-marais`,
`/fr/fr/recherche?q=Paris&type=home`, `/fr/fr/compte`, `/fr/fr/compte/animal/55555555-5555-4555-8555-555555555551`,
`/fr/fr/pro/dashboard`.

Per le pagine con login (account, carnet, dashboard) mettere in `localStorage` la chiave `sb-127-auth-token` con una sessione
finta: `{"access_token":"owner","token_type":"bearer","expires_at":4102444800,"refresh_token":"r","user":{"id":"11111111-1111-4111-8111-111111111111","aud":"authenticated","role":"authenticated","email":"x@exemple.fr","app_metadata":{},"user_metadata":{}}}`
(per la dashboard: `access_token` = `vet` e `id` = `22222222-2222-4222-8222-222222222222`).
Le scritture vengono accettate e dimenticate. Niente di tutto questo è usato in produzione.
