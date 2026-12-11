# SPEC Globale

- **Titoli giocabili (`src/shell/desktop/registry.ts`):** **Solitario**, **Campo minato**, **Prato fiorito**, **FreeCell**, **Cuori** (*Hearts*) e **Spider** — ognuno con finestra desktop dedicata, finestra mobile responsive e propria sottodirectory di configurazione.
- **Riuso moduli & zero duplicazione asset:**
  - `src/pe/` + `CardAtlas` (`src/renderer/solitaire/`): il parser client-side di `cards.dll` e l'atlante procedurale predefinito delle 52 carte/dorsi sono condivisi senza duplicazioni fra **Solitario**, **FreeCell**, **Cuori** e **Spider**.
  - `src/core/minesweeper/` + `src/renderer/minesweeper/` + `MinesweeperWindow.svelte`: **Campo minato** e **Prato fiorito** condividono lo stesso motore logico, lo stesso renderer parametrizzato (`'mines' | 'flowers'`) e la stessa shell finestra Svelte senza duplicare codice né sprite.
- **Internazionalizzazione (i18n):** interfaccia localizzata tramite Paraglide (`it` ed `en`) compilata offline (`src/paraglide/`, senza dipendenze da CDN esterni e compatibile con la distribuzione single-file). Lingua iniziale rilevata automaticamente dal browser (`it*` → Italiano, altrimenti Inglese), modificabile a caldo senza ricaricare né resettare la partita dall'app separata **Lingua / Language** nella barra delle applicazioni.
- **Barra delle applicazioni & Desktop multi-finestra (`src/core/desktop/`, `src/shell/DesktopShell.svelte`, `src/shell/desktop/registry.ts`):**
  - Ordine sulla barra inferiore: **Informazioni / About** (`fullscreen` puro `#000000`), **Lingua / Language**, separatore, elenco delle applicazioni di gioco registrate.
  - Ogni gioco dispone di una propria finestra indipendente gestita tramite `zOrder` unificato (`focusWindow`, `minimizeWindow`, `toggleMaximizeWindow`, `closeWindow`, `reopenWindow`).
  - Ridurre a icona una finestra di gioco preserva in memoria stato partita e canvas; chiuderla (`Esci` o `×`) smonta la finestra e lascia il pulsante nella barra delle applicazioni in stato chiuso così da poterla riaprire al clic successivo.
- **Persistenza `localStorage` (`src/core/storage/`, `src/shell/storage.ts`):**
  - Directory globale sotto prefisso `colline/global/<chiave>` (`colline/global/settings`: preferenze UI globali, lingua selezionata, gioco attivo e stato massimizzato delle finestre).
  - Sottodirectory per singolo gioco sotto `colline/games/<id-gioco>/<chiave>` (`colline/games/solitaire/settings`, `colline/games/minesweeper/settings`, `colline/games/flowerfield/settings`, `colline/games/freecell/settings`, `colline/games/hearts/settings`, `colline/games/spider/settings`).
  - Validazione campo per campo in lettura con fallback ai valori predefiniti su dati corrotti e ripiego automatico su memoria volatile in assenza o blocco di `localStorage`.
- **Distribuzione build (`dist/`):** `dist/web-site/` (bundle HTTP/GitHub Pages) e `dist/web-standalone/` (unico `index.html` autosufficiente eseguibile anche da `file://`).
