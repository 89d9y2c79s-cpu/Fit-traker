# Fit-traker

Diario personale di **allenamenti** e **macronutrienti**, come Progress Web App installabile.

- **100% offline e privato**: i dati sono salvati solo sul dispositivo (IndexedDB). Nessun server, nessun account, nessun tracciamento.
- **Cibo**: registro pasti con calorie, proteine, carboidrati, grassi e fibre; **calcolo automatico dei macro da valori etichetta per 100 g × grammi mangiati**, con anteprima in tempo reale; alimenti salvati per riuso rapido; **due target giornalieri (giorno allenamento / giorno riposo)** con selezione automatica in base agli allenamenti registrati e toggle manuale; barre di progresso e grafico delle calorie degli ultimi 7 giorni.
- **Allenamento**: tre categorie — **sala pesi** (giorni Spinta / Tirata / Gambe-Spalle, **più esercizi con le loro serie rep × peso in un unico allenamento**, RPE), **BJJ** (durata sessione, RPE, note) e **corsa** (distanza + tempo con ritmo calcolato automaticamente). Esercizi salvabili tra i **preferiti** con riuso rapido; storico per singolo esercizio anche dentro allenamenti multi-esercizio. Grafici: donut di ripartizione calorie macro, volume sala pesi settimanale, distanza delle corse, durate BJJ, storico per esercizio con volume e peso massimo.
- **Peso corporeo**: registration del peso nella dashboard con grafico di andamento e media mobile (4 pesate), delta rispetto alla prima pesata.
- **Calendario settimanale in home**: giorni colorati in base all'allenamento, pallino oro se il **target proteico** del giorno è centrato; tap su un giorno per aprire il diario di quella data. Card riepilogativa con allerne della settimana, volume, km di corsa, minuti BJJ, calorie medie vs target e **proteine medie vs target**.
- **Record personali (PR)** per esercizio con banner nello storico e notifica quando batti il tuo massimo.
- **Template allenamenti**: salva sessioni tipo di sala pesi e ri-applicale con un tap.
- **Streak motivazionale** in dashboard e **confronto carboidrati** media giorni allenamento vs riposo (ciclizzazione).
- **Export CSV** di pasti, allenamenti e pesate dalle Impostazioni, oltre al backup JSON.
- **ACWR load management** in dashboard: rapporto carico 7 giorni / media 28 giorni con indicatore di rischio sovraccarico.
- **Heatmap annuale di costanza** e **tema chiaro/scuro** con animazioni fluide ai grafici (Impostazioni → Aspetto).
- **Tooltip interattivi** su tutti i grafici: tocca punti, barre, fette del donut, anello calorie e celle della heatmap per i dettagli esatti.
- **Backup**: export/import dei dati in JSON dalle Impostazioni (include pasti, alimenti, allenamenti, esercizi preferiti, pesate e target), con **promemoria automatico** in dashboard se passa più di 7 giorni dall'ultimo export.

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
