# Fit-traker

Diario personale di **allenamenti** e **macronutrienti**, come Progress Web App installabile.

- **100% offline e privato**: i dati sono salvati solo sul dispositivo (IndexedDB). Nessun server, nessun account, nessun tracciamento.
- **Cibo**: registro pasti con calorie, proteine, carboidrati, grassi e fibre; **calcolo automatico dei macro da valori etichetta per 100 g × grammi mangiati**, con anteprima in tempo reale; alimenti salvati per riuso rapido; **due target giornalieri (giorno allenamento / giorno riposo)** con selezione automatica in base agli allenamenti registrati e toggle manuale; barre di progresso e grafico delle calorie degli ultimi 7 giorni.
- **Allenamento**: scheda con esercizio, serie (rep × peso), RPE e note; storico per esercizio con tabella delle sessioni, peso massimo, volume (tonnellaggio) e grafico di andamento.
- **Backup**: export/import dei dati in JSON dalle Impostazioni.

## Installazione su iPhone

1. Apri l'URL del sito in **Safari**.
2. Tocca **Condividi** → **Aggiungi a Home**.
3. L'icona Fit-traker apparirà sulla Home e l'app funzionerà anche offline.

## Sviluppo

Nessuna dipendenza, nessun build step: è HTML/CSS/JavaScript puro.

Per provarla in locale:

```bash
python3 -m http.server 8000
# apri http://localhost:8000
```

Test della logica di base:

```bash
node tests/utils.test.js
```

## Pubblicazione

GitHub Pages: *Settings → Pages → Build and deployment → Source: Deploy from a branch → main / (root)*.
