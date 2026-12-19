# Quiz "Quanto conosci Dalyla?"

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

## Azzerare la classifica

Imposta su Vercel la variabile d'ambiente `ADMIN_KEY` con una parola a scelta, poi:

    curl -X DELETE "https://IL-TUO-SITO.vercel.app/api/quiz?key=LA-TUA-PAROLA"
