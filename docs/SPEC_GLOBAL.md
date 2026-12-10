# SPEC Globale

- È possibile caricare `cards.dll` lato client (`src/pe/`). Il modulo è riutilizzabile attraverso tutti i giochi di carte che ne fanno uso.
- **Internazionalizzazione (i18n):** interfaccia localizzata tramite Paraglide (`it` ed `en`) compilata offline (`src/paraglide/`, senza dipendenze da CDN esterni e compatibile con la distribuzione single-file). Lingua iniziale rilevata automaticamente dal browser (`it*` → Italiano, altrimenti Inglese), modificabile a caldo senza ricaricare né resettare la partita dall'app separata **Lingua / Language** nella barra delle applicazioni.
- **Barra delle applicazioni & Desktop multi-finestra (`src/core/desktop/`, `src/shell/DesktopShell.svelte`, `src/shell/desktop/registry.ts`):**
  - Ordine sulla barra inferiore: **Informazioni / About** (`fullscreen` puro `#000000`), **Lingua / Language**, separatore, elenco delle applicazioni di gioco registrate.
  - Ogni gioco dispone di una propria finestra indipendente gestita tramite `zOrder` unificato (`focusWindow`, `minimizeWindow`, `toggleMaximizeWindow`, `closeWindow`, `reopenWindow`).
  - Ridurre a icona una finestra di gioco preserva in memoria stato partita e canvas; chiuderla (`Esci` o `×`) smonta la finestra e lascia il pulsante nella barra delle applicazioni in stato chiuso così da poterla riaprire al clic successivo.
- **Persistenza `localStorage` (`src/core/storage/`, `src/shell/storage.ts`):**
  - Directory globale sotto prefisso `colline/global/<chiave>` (`colline/global/settings`: preferenze UI globali, lingua selezionata, gioco attivo e stato massimizzato delle finestre).
  - Sottodirectory per singolo gioco sotto `colline/games/<id-gioco>/<chiave>` (es. `colline/games/solitaire/settings`: opzioni di gioco e dorso selezionato).
  - Validazione campo per campo in lettura con fallback ai valori predefiniti su dati corrotti e ripiego automatico su memoria volatile in assenza o blocco di `localStorage`.
- **Distribuzione build (`dist/`):** `dist/web-site/` (bundle HTTP/GitHub Pages) e `dist/web-standalone/` (unico `index.html` autosufficiente eseguibile anche da `file://`).
