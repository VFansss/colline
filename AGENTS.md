# AGENTS.md

## Progetto

`colline` è una reimplementazione open-source da zero (AGPL-3.0) di giochi classici da tavolo e di carte (Campo Minato, Solitario, FreeCell, Spider, Cuori) per browser desktop e mobile, con estetica desktop anni 2000 e supporto BYOR (Bring Your Own Resource) interamente client-side.

---

## Protocollo Black-Box & Originalità (NON NEGOZIABILE)

Quando l'utente indica nel prompt il percorso locale di un eseguibile di riferimento esterno al repository, l'agente deve attenersi rigorosamente al seguente perimetro:

### Consentito (osservazione black-box)

- Avviare l'eseguibile di riferimento in locale per osservarne il comportamento esterno: regole di gioco, casi limite, tempi di risposta, animazioni, scorciatoie da tastiera, struttura dei menu e dialoghi.
- Catturare screenshot **temporanei** nella cartella ignorata `.local/tmp/` (o nella directory temporanea di sistema) esclusivamente per misurare dimensioni in pixel, spaziature, bordi 3D, proporzioni e palette colori RGB.
- Usare il file indicato dall'utente solo come input manuale di test in memoria per verificare il corretto funzionamento del parser BYOR lato client.

### Severamente vietato

- **Nessuna analisi del binario/codice:** è vietato eseguire decompilatori, disassemblatori, hex dump, `strings`, `objdump`, lettori di simboli/PDB o qualsiasi ispezione del codice macchina interno dell'eseguibile di riferimento.
- **Zero asset proprietari nel repo:** non estrarre, convertire, salvare o committare mai bitmap, icone, font, suoni, binari (`.exe`, `.dll`) né screenshot dell'eseguibile di riferimento dentro il repository, nei test o nelle fixture.
- **Zero percorsi hardcoded:** non scrivere mai il percorso locale passato dall'utente dentro codice sorgente, configurazioni, test o documentazione (`docs/`).
- **Zero downloader o fetch esterni:** nessun URL hardcoded o script per scaricare file di terze parti.
- **Zero marchi registrati:** non usare nomi commerciali di terze parti in codice, UI, commenti, testi o metadata. Usa esclusivamente nomi generici italiani/inglesi (es. *Campo Minato*, *Solitario*, *FreeCell*, *Spider*, *Cuori*).

---

## Stack e Architettura

Stack: **Vite + Svelte 5 + TypeScript + HTML5 Canvas 2D + Vitest + Playwright**.

Separare rigidamente il codice in quattro layer con dipendenze unidirezionali (`shell -> renderer -> core`, `shell -> pe`):

1. `src/core/` — **TypeScript puro.** Zero import da DOM, Canvas, Web API o Svelte. Contiene stato di gioco, regole, punteggi, PRNG, timer logici e fisica.
2. `src/pe/` — **Parser BYOR client-side (`ArrayBuffer` / `DataView`).** Legge in memoria eventuali risorse grafiche/audio dai file caricati dall'utente via drag & drop o file picker, con validazione rigorosa dei bounds. Nessun upload esterno.
3. `src/renderer/` — **Motore Canvas 2D in TypeScript puro.** Gestisce `requestAnimationFrame`, animazioni, trascinamento, hit-testing e scaling pixel-perfect (`ctx.imageSmoothingEnabled = false`).
4. `src/shell/` — **Solo UI Svelte 5.** Cornice finestra stile anni 2000, barra menu, dialoghi, barra stato, selettore BYOR e controlli touch mobile.

### Regole Svelte 5

- Usa **esclusivamente Svelte 5** (runes `$state`, `$derived`, `$props`, `$effect`). Vietata la sintassi Svelte 4 (`export let`, `$:`).
- Consulta sempre il **Svelte MCP** per verificare pattern, API e sintassi Svelte 5 prima di scrivere o modificare componenti.
- **Mai mettere stato ad alta frequenza nelle runes:** loop a 60/120 fps, posizioni di drag e particelle vivono solo in `src/renderer/`. Svelte riceve solo snapshot a bassa frequenza (punteggio, secondi, contatori, fine partita).

### Vincoli tecnici

- **Out-of-the-box giocabile:** ogni gioco deve funzionare subito con il proprio set grafico/audio originale (CC0 o generato proceduralmente su Canvas/WebAudio). Il BYOR è sempre opzionale.
- **Aritmetica 32-bit deterministica:** nei PRNG e nei calcoli interi usa sempre `Math.imul()`, `| 0` e `>>> 0`.
- **Rendering pixel-perfect:** usa una risoluzione logica intera in `src/renderer/` e coordinate intere per gli sprite.
- **Desktop 1:1 + Mobile responsive:** `src/core/` è identico ovunque. Su desktop mantieni il look & feel fedele alla risoluzione logica originale; su mobile adatta il contenitore e gestisci input touch ergonomici (tap, long-press per bandierine, drag con offset verticale sopra il dito) solo in `src/renderer/` e `src/shell/`.

### Vincoli para-tecnici o funzionali

- Controllare (e aggiornare, nel caso) il file docs/SPEC_GLOBAL.md per riferimenti globali oppure non-funzionali e trasversali.

### "Cose da fare"

- Nel dubbio, controlla ciò che c'è in docs/BACKLOG.md come "prossimo passo" da fare/rivedere/implementare

---

## Flusso Operativo Obbligatorio (per ogni gioco)

1. **Osservazione & Specifica (`docs/SPEC_<gioco>.md`):**
   - Avvia l'eseguibile di riferimento (se fornito) oppure chiedi all'utente screenshot mirati se l'ambiente non consente catture GUI.
   - Misura e documenta in `docs/SPEC_<gioco>.md` esclusivamente informazioni comportamentali e visive: dimensioni in pixel, colori RGB/HEX, spessori dei bevel, regole, stati del cursore/pulsanti, scorciatoie, timing in ms, comportamenti edge-case e mappa degli ID risorsa per il BYOR.
   - Se un dettaglio comportamentale non è chiaro o non è verificabile a schermo, fermati e chiedi all'utente invece di indovinare.
2. **Test-First su `src/core/`:**
   - Scrivi test unitari Vitest (`src/core/**/__tests__/*.test.ts`) per PRNG, regole, punteggi e casi limite prima o insieme all'implementazione.
3. **Implementazione per layer:**
   - Costruisci in ordine `src/core/` → set grafico di default + `src/renderer/` → `src/shell/` (Svelte 5) → integrazione `src/pe/` (BYOR).
4. **Parità visiva (Look & Feel):**
   - Confronta il rendering della tua app nel browser (es. tramite Playwright) con le misure e gli screenshot temporanei in `.local/tmp/` verificando proporzioni, allineamenti, bordi, colori, stati hover/pressed e reattività.
   - Elimina o lascia rigorosamente in `.local/tmp/` (ignorato da Git) qualsiasi screenshot temporaneo prima di chiudere il task.
5. **Verifica finale obbligatoria:**
   - Esegui `npm run check`, `npm test`, `npm run build` e `git status` per confermare che nessun file temporaneo, binario o percorso locale sia stato tracciato.