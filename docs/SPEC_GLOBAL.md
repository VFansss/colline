# SPEC Globale

- È possibile caricare `cards.dll` lato client (`src/pe/`). Il modulo è riutilizzabile attraverso tutti i giochi di carte che ne fanno uso.
- **Internazionalizzazione (i18n):** interfaccia localizzata tramite Paraglide (`it` ed `en`) compilata offline (`src/paraglide/`, senza dipendenze da CDN esterni e compatibile con la distribuzione single-file). Lingua iniziale rilevata automaticamente dal browser (`it*` → Italiano, altrimenti Inglese), modificabile a caldo senza ricaricare né resettare la partita dall'app separata **Lingua / Language** nella barra delle applicazioni (con persistenza opzionale in `localStorage`).
- **Distribuzione build (`dist/`):** `dist/web-site/` (bundle HTTP/GitHub Pages) e `dist/web-standalone/` (unico `index.html` autosufficiente eseguibile anche da `file://`).
