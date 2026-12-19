# Quiz "Quanto conosci Queen D?"

Quiz a risposta multipla per la festa di laurea: si apre da QR code, chiede il nome, fa le domande e alla fine mostra la classifica.

## File

- `index.html` — la pagina del quiz (inizio, domande, risultato e classifica)
- `questions.json` — domande, opzioni e risposta giusta (`correct` = posizione dell'opzione giusta partendo da 0; `null` = la domanda non dà punti)
- `api/quiz.js` — salva i risultati e restituisce la classifica
- `dev-server.js` — solo per provare in locale: `node dev-server.js`

## Mettere online (Vercel)

1. Su vercel.com: Add New → Project → importa questo repository → Deploy (nessuna impostazione da cambiare).
2. Nel progetto: Storage → Create Database → Upstash (Redis), piano gratuito → collegalo al progetto.
3. Deployments → Redeploy, così il sito vede il database.

Senza il passo 2 i risultati non vengono salvati in modo stabile.

## Classifica segreta e pagina delle organizzatrici

Finché non viene svelata, gli ospiti non vedono né punteggio né classifica né risposte giuste.

1. Su Vercel: Settings → Environment Variables → aggiungi `ADMIN_KEY` con una parola segreta a scelta → Redeploy.
2. Le organizzatrici aprono `https://quiz-dalyla.vercel.app/?admin=LA-PAROLA`: vedono la classifica in diretta, il pulsante per svelarla a tutti (o nasconderla di nuovo) e quello per azzerarla.
