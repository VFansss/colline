# SPEC Card Builder & CollineOS PNG Deck Sheet

## Scopo e Architettura

- **Modulo puro (`src/core/cardBuilder/`):** definisce la geometria deterministica del poster PNG CollineOS, il calcolo cover-fit del ritaglio con pan & zoom, la validazione dei fiducial visivi, il riconoscimento del formato file BYOR (`MZ` PE vs immagine) e la sanitizzazione del nome file di esportazione. Zero dipendenze da DOM, Canvas o Svelte.
- **Motore grafico (`src/renderer/cardBuilder/`):** composizione delle singole carte (`71×96` px), controller interattivo drag/zoom sul canvas di ritaglio (`213×288` px) e rendering del poster PNG completo (`renderDeckSheetPoster`) con emblema ufficiale da `media/logo.svg`.
- **Caricamento BYOR unificato (`src/renderer/solitaire/deckSheetLoader.ts`):** `loadCardsPackageFromFile` rileva automaticamente i magic byte del file caricato o trascinato:
  - `MZ` → parser PE esistente (`loadCardsDllFromBuffer`, invariato in `src/pe/`).
  - PNG / JPEG / WebP → `loadDeckSheetFromBuffer` estrae le 52 facce (`1..52`) e i 12 dorsi (`54..65`) nella stessa struttura `ParsedCardsLibrary` condivisa da **Solitario**, **FreeCell**, **Cuori** e **Spider**.
- **Shell UI (`src/shell/components/CardBuilderApp.svelte`):** finestra orizzontale rettangolare in stile anni 2000 lanciabile dal menu **Start** subito sopra **Schermo intero** (`Crea mazzo...` / `Deck Builder...`).

---

## Layout Poster PNG (`1011 × 636` px)

Dimensione scelta sotto i `1280` px di larghezza per preservare la qualità anche quando condiviso su app di messaggistica (es. Telegram, Discord).

- **Cornice esterna stile anni 2000:** bordo rialzato `#D4D0C8` (6 px per lato) + barra del titolo (`y = 6..32`) con gradiente `#0A246A → #1E5CA8 → #A6CAF0`, mini emblema `16×16`, titolo `"CollineOS — <Nome Mazzo>"` e pulsanti decorativi `[_] [□] [×]`.
- **Vetrina su panno verde (`y = 34..560`):** griglia `13 colonne × 5 righe`, celle `71×96` px con spaziatura `4×5` px e origine `(20, 48)`:
  - Riga `0` (`y = 48`): Fiori `A♣..K♣` (ID `1..13`).
  - Riga `1` (`y = 149`): Quadri `A♦..K♦` (ID `14..26`).
  - Riga `2` (`y = 250`): Cuori `A♥..K♥` (ID `27..39`).
  - Riga `3` (`y = 351`): Picche `A♠..K♠` (ID `40..52`).
  - Riga `4` (`y = 452`): Dorsi `54..65` nelle colonne `0..11`; colonna `12` dedicata al sigillo da collezione `CollineOS 52 + 12`.
- **Firma CollineOS in basso (`y = 562..630`):** sfondo teal con emblema `media/logo.svg` (`52×52` a `(20, 570)`), wordmark `CollineOS`, barra a 4 colori `#3890D8`, `#FFE040`, `#2EA838`, `#D4D0C8` (`28×6` px ciascuno da `x = 84, y = 610`, passo `32` px) e riepilogo a destra con istruzioni rapide di caricamento.

---

## Validazione & Fiducial

- **Dimensioni ammesse:** esatto `1011×636` (decodifica pixel-exact senza smoothing) oppure immagini scalate proporzionalmente (`width >= 500`, `height >= 310`, tolleranza aspect ratio `±0.025`).
- **Firma visiva (`validateDeckSheetSignature`):** verifica entro tolleranza per-canale `±48` (resiliente a eventuali compressioni JPEG delle chat) i 5 punti:
  - `(18, 18)` → `#0A246A` `(10, 36, 106)` nella barra del titolo.
  - Centri dei 4 swatch alla riga `y = 613` (`x = 98, 130, 162, 194`) → `[56, 144, 216]`, `[255, 224, 64]`, `[46, 168, 56]`, `[212, 208, 200]`.
- Rifiuta immagini arbitrarie non conformi senza modificare l'atlante attivo.

---

## Rettangoli di ritaglio e UX Editor

- **Modalità `framed`:**
  - Facce (`1..52`): cornice interna `45×72` px in `(13, 12)` con bordo `#202020` e indici agli angoli (`drawCardCornerIndices`) liberi da sovrapposizioni.
  - Dorsi (`54..65`): cornice interna `63×88` px in `(4, 4)` con bordo `#202020`.
- **Modalità `full`:** area piena `69×94` px in `(1, 1)` dentro il bordo arrotondato `#000000` e angoli trasparenti `2px`.
- **Input immagini supportati:** `Ctrl+V` (immagine negli appunti o URL), drag & drop su zona ritaglio, selettore file locale, URL `http(s)` con avviso CORS dedicato, re-importazione di PNG CollineOS esportati in precedenza (taglio 1:1 `69×94`).
- **Copia stile / Incolla stile:** sotto la miniatura `1:1` a destra dell'area di ritaglio, permette di memorizzare immagine sorgente, trasformazione esatta di ritaglio (`zoom`, `offsetX`, `offsetY`) e modalità (`framed` / `full`) di una carta personalizzata e di replicarli con precisione pixel-perfect su qualsiasi altra carta o dorso (mantenendo gli indici agli angoli propri della carta di destinazione).
- **Anteprima esportazione:** finestra modale dedicata con `<img src="blob:...">` (`user-select: auto` e menu contestuale nativo abilitato per copia col tasto destro), pulsanti **Scarica PNG** e **Copia immagine**.
- **Mobile:** su viewport stretti (`<= 780px`) viene mostrato un avviso dedicato che segnala la migliore esperienza su desktop, mantenendo comunque l'editor navigabile verticalmente.
