# SPEC Globale

- **Titoli giocabili (`src/shell/desktop/registry.ts`):** **Solitario**, **Campo minato**, **Prato fiorito**, **FreeCell**, **Cuori** (*Hearts*) e **Spider** — ognuno con finestra desktop dedicata, finestra mobile responsive e propria sottodirectory di configurazione.
- **Riuso moduli & zero duplicazione asset:**
  - `src/pe/` + `CardAtlas` (`src/renderer/solitaire/`): il parser client-side di `cards.dll` e l'atlante procedurale predefinito delle 52 carte/dorsi sono condivisi senza duplicazioni fra **Solitario**, **FreeCell**, **Cuori** e **Spider**.
  - `src/core/minesweeper/` + `src/renderer/minesweeper/` + `MinesweeperWindow.svelte`: **Campo minato** e **Prato fiorito** condividono lo stesso motore logico, lo stesso renderer parametrizzato (`'mines' | 'flowers'`) e la stessa shell finestra Svelte senza duplicare codice né sprite.
- **Internazionalizzazione (i18n):** interfaccia localizzata tramite Paraglide (`it` ed `en`) compilata offline (`src/paraglide/`, senza dipendenze da CDN esterni e compatibile con la distribuzione single-file). Lingua iniziale rilevata automaticamente dal browser (`it*` → Italiano, altrimenti Inglese), modificabile a caldo senza ricaricare né resettare la partita dall'app separata **Lingua / Language** nella barra delle applicazioni.
- **Menu Start & Barra delle applicazioni (`src/core/desktop/`, `src/shell/DesktopShell.svelte`, `src/shell/components/StartMenu.svelte`, `src/shell/components/Taskbar.svelte`, `src/shell/desktop/registry.ts`):**
  - Pulsante **Start** in basso a sinistra con emblema procedurale `CollineOS`; il menu popup verticale anni '98 mostra la banda blu verticale sinistra **CollineOS**, i giochi registrati + **Lingua / Language** sopra il separatore e **Info** sotto il separatore (`AboutApp`, schermo di spegnimento fullscreen `#000000`).
  - La barra inferiore mostra esclusivamente le finestre attualmente aperte (minimizzare conserva stato partita e canvas; chiudere una finestra la rimuove dalla barra finché non viene riaperta dal menu **Start**).
  - Ogni finestra usa uno `zOrder` unificato (`focusWindow`, `minimizeWindow`, `toggleMaximizeWindow`, `closeWindow`, `launchWindow`).
- **Persistenza `localStorage` (`src/core/storage/`, `src/shell/storage.ts`):**
  - Directory globale sotto prefisso `colline/global/<chiave>` (`colline/global/settings`: preferenze UI globali, lingua selezionata, gioco attivo e stato massimizzato delle finestre).
  - Sottodirectory per singolo gioco sotto `colline/games/<id-gioco>/<chiave>` (`colline/games/solitaire/settings`, `colline/games/minesweeper/settings`, `colline/games/flowerfield/settings`, `colline/games/freecell/settings`, `colline/games/hearts/settings`, `colline/games/spider/settings`).
  - Validazione campo per campo in lettura con fallback ai valori predefiniti su dati corrotti e ripiego automatico su memoria volatile in assenza o blocco di `localStorage`.
- **Distribuzione build (`dist/`):** `dist/web-site/` (bundle HTTP/GitHub Pages) e `dist/web-standalone/` (unico `index.html` autosufficiente eseguibile anche da `file://`).
