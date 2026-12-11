# Specifica Tecnica e Comportamentale — Campo minato (`colline`)

Documento redatto mediante osservazione **black-box** dell'eseguibile di riferimento a 96 DPI, per la reimplementazione open-source da zero (`AGPL-3.0`) nel perimetro di `colline`.

---

## 1. Geometria Finestra e Layout (96 DPI, pixel-perfect)

### 1.1 Formule dimensionali dell'area client
- **Dimensione singola tessera:** `TILE_SIZE = 16 px` (`16 × 16 px`).
- **Area client (`canvasW × canvasH`) in funzione di `rows` (righe) e `cols` (colonne):**
  - `canvasW = 20 + cols * 16`
  - `canvasH = 63 + rows * 16`
- **Livelli predefiniti e dimensioni verificate:**
  - **Principiante:** `9 × 9`, `10` mine → area client `164 × 207 px` (finestra esterna ~`170 × 256 px`)
  - **Intermedio:** `16 × 16`, `40` mine → area client `276 × 319 px` (finestra esterna ~`282 × 368 px`)
  - **Esperto:** `30 × 16`, `99` mine → area client `500 × 319 px` (finestra esterna ~`506 × 368 px`)
  - **Personalizzato:**
    - `rows` (*Altezza*): clamp intero in `[9, 24]`
    - `cols` (*Larghezza*): clamp intero in `[9, 30]`
    - `mines` (*Mine*): clamp intero in `[10, (rows - 1) * (cols - 1)]`
    - Esempi verificati: `9 × 9 → max 64 mine`, `10 × 10 → max 81 mine`, `24 × 30 → max 667 mine` (area client massima `500 × 447 px`).

### 1.2 Struttura cornice, bevel 3D e coordinate interne
Tutte le coordinate sono espresse nello spazio logico dell'area client (`0..canvasW - 1`, `0..canvasH - 1`):

- **Bordo esterno alto e sinistro:** fascia `3 px` in `#FFFFFF` lungo `x = 0..2` e `y = 0..2`.
- **Margine grigio esterno (`#C0C0C0`):** `6 px` in alto e a sinistra (`3..8`), `5 px` a destra e in basso (`canvasW - 5 .. canvasW - 1`, `canvasH - 5 .. canvasH - 1`).
- **Riquadro header incassato (bevel `2 px`):**
  - Rettangolo esterno: `x = 9`, `y = 9`, `w = canvasW - 14`, `h = 37` (copre `x = 9..(canvasW - 6)`, `y = 9..45`).
  - Bevel incassato `2 px` con angoli diagonali a 45°: top/left `#808080`, bottom/right `#FFFFFF`.
  - Interno header: `y = 11..43` (`33 px` di altezza) in `#C0C0C0`.
- **Display LED sinistro (contatore mine residue):**
  - Cornice incassata `1 px` (`#808080` top/left, `#FFFFFF` bottom/right): `{ x: 16, y: 15, w: 41, h: 25 }`.
  - Interno display: `{ x: 17, y: 16, w: 39, h: 23 }`, composto da `3` cifre adiacenti `13 × 23 px`.
- **Display LED destro (timer secondi):**
  - Cornice incassata `1 px` (`#808080` top/left, `#FFFFFF` bottom/right): `{ x: canvasW - 55, y: 15, w: 41, h: 25 }`.
  - Interno display: `{ x: canvasW - 54, y: 16, w: 39, h: 23 }`, composto da `3` cifre adiacenti `13 × 23 px`.
- **Pulsante faccina (Smiley):**
  - Rettangolo `26 × 26 px` centrato orizzontalmente rispetto alla griglia:
    - `x = 12 + Math.floor((cols * 16) / 2) - 13`, `y = 15`, `w = 26`, `h = 26`
    - Posizioni `x` verificate: `71` su `9 × 9`, `127` su `16 × 16`, `239` su `30 × 16`.
  - Bordo esterno `1 px` `#808080`, interno `24 × 24 px` con bevel rialzato `2 px` (`#FFFFFF` top/left, `#808080` bottom/right).
  - Quando premuto (`pressed`): bevel piatto/incassato `1 px` `#808080` con faccina traslata di `(+1, +1) px`.
  - Volto circolare `17 × 17 px` centrato nel pulsante.
- **Fascia separatrice tra header e griglia:** `6 px` (`y = 46..51`) in `#C0C0C0`.
- **Riquadro griglia incassato (bevel `3 px`):**
  - Rettangolo esterno: `x = 9`, `y = 52`, `w = cols * 16 + 6`, `h = rows * 16 + 6` (copre `x = 9..(14 + cols * 16)`, `y = 52..(57 + rows * 16)`).
  - Bevel incassato `3 px` con angoli diagonali a 45°: top/left `#808080`, bottom/right `#FFFFFF`.
- **Griglia tessere:**
  - Origine `(12, 55)`, dimensione totale `(cols * 16) × (rows * 16)`.
  - **Tessera coperta (rilievo):** `16 × 16 px` con bevel rialzato `2 px` (`#FFFFFF` top/left, `#808080` bottom/right, raccordo diagonale agli angoli top-right e bottom-left) e interno `12 × 12 px` `#C0C0C0`.
  - **Tessera scoperta / premuta (piatta):** sfondo `#C0C0C0` con linea di griglia `1 px` `#808080` sul bordo superiore (`dy = 0`) e sinistro (`dx = 0`).

---

## 2. Palette Colori RGB / HEX

### 2.1 Modalità Colore (`Colore = ON`, default)

| Elemento | HEX | RGB | Note |
|---|---|---|---|
| Superficie grigia / pannelli | `#C0C0C0` | `(192, 192, 192)` | Sfondo principale e interno tessere |
| Luce / bevel chiaro | `#FFFFFF` | `(255, 255, 255)` | Bordo esterno, bevel rialzato top/left, riflesso mina |
| Ombra / bevel scuro / griglia | `#808080` | `(128, 128, 128)` | Bevel incassato top/left, griglia tessere aperte |
| Nero / contorni | `#000000` | `(0, 0, 0)` | Sfondo LED, contorni faccina, corpo mine, asta bandiera, `?` |
| Volto faccina | `#FFFF00` | `(255, 255, 0)` | Interno cerchio faccina |
| Segmento LED acceso / Bandierina / Mina esplosa / `X` errata | `#FF0000` | `(255, 0, 0)` | Segmenti attivi, drappo bandiera, sfondo mina colpita, croce su errore |
| Segmento LED spento | `#800000` + `#000000` | `(128, 0, 0)` / `(0, 0, 0)` | Retino scacchiera 50% sui segmenti disattivi |
| Numero `1` | `#0000FF` | `(0, 0, 255)` | Blu |
| Numero `2` | `#008000` | `(0, 128, 0)` | Verde |
| Numero `3` | `#FF0000` | `(255, 0, 0)` | Rosso |
| Numero `4` | `#000080` | `(0, 0, 128)` | Blu scuro |
| Numero `5` | `#800000` | `(128, 0, 0)` | Rosso scuro / bordeaux |
| Numero `6` | `#008080` | `(0, 128, 128)` | Ciano scuro / foglia di tè |
| Numero `7` | `#000000` | `(0, 0, 0)` | Nero |
| Numero `8` | `#808080` | `(128, 128, 128)` | Grigio scuro |

### 2.2 Modalità Monocromo (`Colore = OFF`)

| Elemento | Aspetto | Note |
|---|---|---|
| Tessera coperta | Retino scacchiera 50% `#FFFFFF` / `#000000` | Bevel `2 px`: top/left `#FFFFFF`, bottom/right `#000000` |
| Tessera scoperta / premuta | Sfondo `#FFFFFF` | Griglia `1 px` `#000000` top/left |
| Numeri `1..8` | Tutti `#000000` | Su sfondo `#FFFFFF` |
| Bandierina & `?` | `#000000` | Su tessera coperta o con fondo retinato; drappo nero |
| Bandiera errata | Sfondo `#FFFFFF`, mina `#000000`, croce `#000000` | — |
| Mina esplosa | Invertita: sfondo `#000000`, mina `#FFFFFF` | Riflesso/dettaglio `#000000` |
| Display LED | Sfondo `#000000`, segmenti accesi `#FFFFFF` | Segmenti spenti non evidenziati (`#000000`) ad alto contrasto |
| Pulsante faccina | Volto `#FFFFFF`, contorni `#000000` | Bordo pulsante ad alto contrasto su `#C0C0C0` |

---

## 3. Struttura Menu e Dialoghi (`src/shell/`)

*(Il menu `?`/Help e la voce `Suono` sono esclusi in questa versione senza asset audio esterni).*

### 3.1 Barra del titolo e Menu
- **Titolo finestra:** `Campo minato` (IT) / `Minesweeper` (EN), con icona originale `16 × 16 px` a mina pixel-art e controlli finestra stile anni 2000 (riduci a icona, ingrandisci/ripristina, chiudi).
- **Menu principale:** **`Partita`** (`Alt+P` IT / `Alt+G` EN):
  1. `Nuova` — scorciatoia `F2`
  2. *(separatore)*
  3. `Principiante` *(con spunta se attivo)*
  4. `Intermedio` *(con spunta se attivo)*
  5. `Esperto` *(con spunta se attivo)*
  6. `Personalizzato...` *(con spunta se attivo; apre il dialogo di configurazione)*
  7. *(separatore)*
  8. `Contrassegni (?)` *(toggle con spunta, default **ON**)*
  9. `Colore` *(toggle con spunta, default **ON**)*
  10. *(separatore)*
  11. `Tempi migliori...` *(apre il dialogo record)*
  12. *(separatore)*
  13. `Esci` *(chiude la finestra lasciando il pulsante sulla barra applicazioni per riaprirla)*

### 3.2 Dialogo *Campo personalizzato*
- Campi numerici (layout classico a 2 colonne con etichette + input a sinistra e pulsanti `OK` / `Annulla` impilati a destra):
  - `Altezza:` (`rows`, `9..24`)
  - `Larghezza:` (`cols`, `9..30`)
  - `Mine:` (`mines`, `10..(rows - 1) * (cols - 1)`)
- Alla conferma (`OK`): applica il clamp alle dimensioni e alle mine massime consentite dalla griglia e avvia subito una nuova partita con i parametri risultanti.

### 3.3 Dialogo *Tempi migliori*
- Mostra i tre record persistenti su `localStorage` (`colline/games/minesweeper/settings`):
  - `Principiante:` `999 secondi` `Anonimo` *(default)*
  - `Intermedio:` `999 secondi` `Anonimo` *(default)*
  - `Esperto:` `999 secondi` `Anonimo` *(default)*
- Pulsanti: `Azzera punteggi` (riporta tutti e 3 i livelli a `999` secondi e nome predefinito) e `OK`.

### 3.4 Dialogo *Record battuto*
- Compare automaticamente alla vittoria **solo** sui tre livelli predefiniti (`Principiante`, `Intermedio`, `Esperto`) quando `elapsedSeconds < bestTimes[difficulty].seconds`.
- Chiede il nome del giocatore (input di testo singolo, precompilato o con fallback `Anonimo` se lasciato vuoto) e, alla conferma, salva il nuovo record e apre direttamente il dialogo *Tempi migliori*.

---

## 4. Regole di Gioco, Timing, Input e Casi Limite

### 4.1 Generazione mine e First-Click Safety
- PRNG deterministico a 32 bit basato esclusivamente su aritmetica intera (`Math.imul()`, `| 0`, `>>> 0`).
- Prima del primo clic di apertura la griglia è vuota; è possibile piazzare e rimuovere bandierine o `?` senza avviare la generazione né il timer.
- Al primo clic di apertura su una cella `safeIndex`:
  - Le `mineCount` mine vengono distribuite tramite Fisher-Yates deterministico sull'insieme di tutte le `rows * cols - 1` celle diverse da `safeIndex`.
  - In questo modo il primo clic è **sempre sicuro** anche su griglie a densità massima (es. `667` mine su `24 × 30` = `720` celle).

### 4.2 Contatore mine e Timer LED
- **Contatore mine:** `mineCount - flaggedCount`, visualizzato su 3 cifre LED nell'intervallo `[-99, 999]` (es. `-1` viene mostrato come `-01`).
- **Timer:** parte da `000` a inizio partita (resta `000` anche se si piazzano bandierine prima di scoprire una cella); al primo clic di apertura scatta immediatamente a `001` e incrementa di `+1` ogni `1000 ms` fino al limite massimo `999`.
- Il timer si arresta a vittoria o sconfitta e si mette in pausa quando la finestra è minimizzata, è aperto un dialogo modale o è attivo lo schermo *Informazioni*.

### 4.3 Stati della cella, Flood-Fill e Chording
- **Ciclo marcatura (tasto destro su `pointerdown`):**
  - Se `Contrassegni (?) = ON`: `none → flag → question → none`.
  - Se `Contrassegni (?) = OFF`: `none → flag → none` (e un eventuale `?` già presente torna a `none`).
- **Apertura singola (tasto sinistro):**
  - Su cella con `flag`: ignorata (nessun effetto).
  - Su cella `none` o `question`: apre la cella. Se è una mina → **sconfitta**; se ha `adjacentMines === 0`, avvia **flood-fill BFS iterativo** sulle 8 direzioni adiacenti arrestandosi sulle celle con `flag` e scoprendo anche eventuali celle sicure marcate `?`.
- **Chording (tasto sinistro + tasto destro simultanei, oppure tasto centrale):**
  - Mentre premuto su una cella, mostra in anteprima depressa tutte le celle non scoperte e prive di `flag` nella finestra `3 × 3` centrata sul cursore (e faccina `:O`).
  - Al rilascio su una cella scoperta numerata (`adjacentMines > 0`), se `flaggedNeighbors === adjacentMines`, apre tutti i vicini non bandierati:
    - Se uno o più vicini non bandierati contengono mine → **sconfitta** (tutte le mine colpite dal chord vengono marcate come esplose in rosso).
    - Altrimenti esegue flood-fill sulle eventuali celle `0` scoperte e verifica la condizione di vittoria.

### 4.4 Condizioni di Vittoria e Sconfitta e Stati Faccina
- **Stati faccina:**
  - `idle`: sorriso normale (durante la partita o pronta)
  - `pressed`: faccina premuta mentre si tiene il puntatore sul pulsante faccina
  - `ouch` (`:O`): mentre si tiene premuto un pulsante sulla griglia di gioco in stato `ready` o `playing`
  - `cool`: vittoria (occhiali da sole)
  - `dead`: sconfitta (occhi a `X` e bocca triste)
- **Vittoria:** raggiunta quando `revealedCount === rows * cols - mineCount`. Tutte le mine residue non ancora segnate ricevono automaticamente una bandierina (portando il contatore mine a `000`), il timer si ferma e viene controllato il record.
- **Sconfitta:** se viene scoperta una mina, essa mostra lo sfondo rosso (o nero invertito in monocromo), tutte le altre mine non bandierate vengono rivelate, le bandierine corrette restano visibili come bandierine e le bandierine errate mostrano la mina con sopra una `X` rossa; ulteriori clic sulla griglia sono bloccati fino a `Nuova` / clic sulla faccina.

### 4.5 Ergonomia Desktop & Mobile
- **Desktop (`1:1`):** alla dimensione finestra naturale l'area client viene renderizzata esattamente `1:1` (`cssW === canvasW`, `cssH === canvasH`). In modalità massimizzata scala per fattori interi nitidi quando disponibile spazio `>= 2×`, oppure si adatta proporzionalmente senza overflow.
- **Mobile / Touch (`390 × 844` e schermi stretti):**
  - `touch-action: none` sul canvas, scalatura proporzionale al contenitore disponibile (`scrollWidth <= viewport`, zero overflow orizzontale o verticale anche su `30 × 16` Esperto).
  - Barra compatta inferiore visibile su dispositivi touch/schermi stretti con selettore modale **`Scava` / `Bandiera`**.
  - In modalità `Scava`: tap breve apre la cella coperta (o esegue `chord` su cella numerata scoperta); pressione prolungata (`380 ms`) piazza o alterna la bandierina/contrassegno.
  - In modalità `Bandiera`: tap breve alterna la marcatura sulla cella coperta (o esegue `chord` su cella numerata scoperta).

---

## 5. Architettura Estensibile per Wave 2 (*Prato fiorito*)

Per consentire al futuro titolo **Prato fiorito** di riutilizzare al 100% logica, motore Canvas e finestra Svelte senza duplicazione di codice o asset:
- `src/renderer/minesweeper/theme.ts` parametrizza i temi visivi tramite `MinesweeperThemeId = 'mines' | 'flowers'` (palette, colori numeri, glifo pericolo mina/fiore).
- `src/shell/games/MinesweeperWindow.svelte` accetta proprietà opzionali (`gameId = 'minesweeper'`, `theme = 'mines'`, `windowTitle`, `icon`, `styleClass`, `bestTimesTitle`, `minesLabel`) e isola automaticamente la persistenza su `colline/games/<gameId>/settings`.
