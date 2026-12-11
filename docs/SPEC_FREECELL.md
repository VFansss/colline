# Specifica Tecnica e Comportamentale — FreeCell (`colline`)

Documento redatto mediante osservazione **black-box** dell'eseguibile di riferimento a 96 DPI, per la reimplementazione open-source da zero (`AGPL-3.0`) nel perimetro di `colline`.

---

## 1. Geometria Finestra e Layout del Tavolo (96 DPI)

### 1.1 Dimensioni di default
- **Finestra desktop di riferimento (con cornice e barra menu):** `640 × 480 px`
- **Area di gioco logica (Canvas):** `624 × 421 px`
- **Finestra `colline`:**
  - Larghezza esterna di default: `632 px` (`624 px` area client + `8 px` cornice/padding finestra anni 2000)
  - Area client complessiva: `624 × 438 px` (`624 × 421 px` tavolo verde Canvas + `17 px` barra di stato inferiore)
- **Barra di stato inferiore (`colline`):**
  - Nota: nell'eseguibile di riferimento il contatore `Cards Left: N` è collocato sul lato destro della barra dei menu; `colline` lo allinea alla barra di stato unificata in basso alta `17 px`.
  - Bordo superiore: `1 px` solido `#646464` (`rgb(100, 100, 100)`)
  - Sfondo: `#FFFFFF` (`rgb(255, 255, 255)`)
  - Testo: allineato a destra con padding destro `3 px`, font sans-serif grassetto `11 px` `#000000`, formato `Carte rimaste: N` / `Cards Left: N`.

### 1.2 Dimensioni della carta (`71 × 96 px`)
- Condivise integralmente tramite `CardAtlas` (`src/renderer/solitaire`):
  - Larghezza `71 px`, altezza `96 px`, smussatura agli angoli `2 px` con bordo esterno `1 px` `#000000`.

### 1.3 Riga superiore (`y = 0..95`)
- **4 Celle Libere (FreeCells, sinistra, contigue con gap `0 px`):**
  - `slot 0..3`: `x = i * 71` (`0, 71, 142, 213` per ogni `W >= 624`), `y = 0`, `w = 71`, `h = 96`.
- **4 Case Base / Fondazioni (HomeCells, destra, contigue con gap `0 px`):**
  - `slot 0..3`: `x = tableW - (4 - i) * 71`. A `tableW = 624`: `[340, 411, 482, 553]`, `y = 0`, `w = 71`, `h = 96`.
- **Riquadro centrale del Re:**
  - Dimensioni esterne: `38 × 38 px` (`x = Math.floor((tableW - 38) / 2)`, `y = 18`).
  - A `tableW = 624`: `x = 293..330`, `y = 18..55`.
  - Contiene uno sprite pixel-art procedurale originale `32 × 32 px` centrato con `3 px` di margine esterno per lato (`2 px` padding interno dentro il bevel `1 px`).
  - Espressioni dinamiche: guarda verso il lato della carta selezionata o del puntatore (`left` / `right`), espressione di festa alla vittoria (`win`) e di avviso in stallo senza mosse (`warn`).
- **Posizionamento carte nelle celle superiori:**
  - Sia le Celle Libere che le Case Base occupate disegnano la carta direttamente alle coordinate `(slotX, 0)` senza offset 3D di pila.

### 1.4 Cascate del Tableau (`8` colonne)
- **Distribuzione orizzontale su larghezza `W` (`>= 624 px`):**
  - `colX(W, c) = Math.floor(((c + 1) * (W - 8 * 71)) / 9) + c * 71` per `c = 0..7`
  - A `W = 624`: `x = [6, 83, 160, 237, 315, 392, 469, 546]`
- **Coordinata verticale iniziale:** `y = 106` (`10 px` sotto la riga superiore).
- **Passo verticale tra carte impilate (`dy`):**
  - Default: `18 px` (verificato: bordi superiori a `106, 124, 142, 160, 178, 196, 214`, fondo a `309`).
  - Compressione dinamica per colonne alte o viewport bassi: quando `106 + (count - 1) * 18 + 96 > tableH - 4`, la singola colonna usa `dy = Math.max(10, Math.floor((tableH - 4 - 106 - 96) / (count - 1)))`.

---

## 2. Palette Colori e Bordi 3D (RGB / HEX)

| Elemento | HEX | RGB | Note |
|---|---|---|---|
| Panno tavolo | `#007F00` | `(0, 127, 0)` | Sfondo uniforme area di gioco |
| Slot vuoto FreeCell / HomeCell (bordo alto e sinistro) | `#000000` | `(0, 0, 0)` | Bevel incassato `1 px` |
| Slot vuoto FreeCell / HomeCell (bordo basso e destro) | `#00FF00` | `(0, 255, 0)` | Bevel incassato `1 px` |
| Box Re centrale (bordo alto e sinistro) | `#00FF00` | `(0, 255, 0)` | Bevel rialzato `1 px` |
| Box Re centrale (bordo basso e destro) | `#000000` | `(0, 0, 0)` | Bevel rialzato `1 px`; angoli TR/BL lasciati `#007F00` |
| Sfondo fronte carta | `#FFFFFF` | `(255, 255, 255)` | Interno carte scoperte |
| Semi neri / Bordi carta | `#000000` | `(0, 0, 0)` | Picche, Fiori, bordo esterno `1 px` |
| Semi rossi | `#FF0000` | `(255, 0, 0)` | Cuori, Quadri |
| Carta selezionata | Invertito (`difference`) | — | Inversione bit/colore su sfondo bianco (carta nera -> ciano `#00FFFF` + bianco; carta rossa -> nero + ciano `#00FFFF`) mantenendo gli angoli `2 px` trasparenti |
| Bordo superiore status bar | `#646464` | `(100, 100, 100)` | Linea `1 px` |
| Sfondo status bar | `#FFFFFF` | `(255, 255, 255)` | Fascia inferiore `16 px` sotto il bordo |

---

## 3. Struttura Menu, Scorciatoie e Dialoghi (`src/shell/`)

### 3.1 Barra del titolo e Menu
- Titolo finestra: `FreeCell — Partita #<N>` / `FreeCell — Game #<N>`.
- Menu principale: **`Partita`** (`Alt+P` in italiano, `Alt+G` in inglese):
  1. `Nuova partita` / `New Game` — scorciatoia `F2`
  2. `Seleziona partita...` / `Select Game...` — scorciatoia `F3`
  3. `Ricomincia partita` / `Restart Game`
  4. *(separatore)*
  5. `Statistiche...` / `Statistics...` — scorciatoia `F4`
  6. `Opzioni...` / `Options...` — scorciatoia `F5`
  7. `Carica cards.dll...` / `Load cards.dll...`
  8. *(separatore)*
  9. `Annulla` / `Undo` — scorciatoia `F10` (alias `Ctrl+Z`, disabilitata quando non ci sono mosse nello stack)
  10. *(separatore)*
  11. `Esci` / `Exit`

### 3.2 Dialoghi e Stati
- **Seleziona partita (`F3`):** campo numerico intero `1..1000000`, `OK` / `Annulla`. Se è in corso una partita con almeno una mossa non ancora terminata, chiede prima conferma di abbandono (*Vuoi abbandonare questa partita?*, registrando una sconfitta in caso di conferma).
- **Statistiche (`F4`):**
  - Sezione *Questa sessione* (`vinte`, `perse`, `%`)
  - Sezione *Totale* (`vinte`, `perse`, `%`)
  - Sezione *Serie* (`vittorie`, `sconfitte`, `attuale`)
  - Pulsanti `OK` e `Azzera` (*Clear*).
- **Opzioni (`F5`):**
  - `Visualizza messaggi per mosse non valide` *(default ON)*
  - `Gioco rapido (senza animazioni)` *(default OFF)*
  - `Doppio clic sposta la carta in una cella libera` *(default ON)*
  - Pulsanti `OK` e `Annulla`.
- **Sposta colonna:** quando con il clic si sposta da una cascata verso una colonna vuota avendo sia una sequenza ordinata di `>= 2` carte sia spazio supermove per almeno `2` carte, chiede *Sposta colonna*, *Sposta carta singola* o *Annulla*.
- **Avvisi mossa / supermove:** se `Visualizza messaggi per mosse non valide` è attivo, informa il giocatore quando la mossa è vietata, le celle libere sono piene o la sequenza supera il limite di supermove disponibile (mostrando carte richieste e massimo consentito).
- **Fine partita (Vittoria / Nessuna mossa):**
  - Vittoria: congratulazioni con opzione per scegliere il numero della prossima partita (`Sì` / `No`).
  - Stallo (`Nessuna mossa`): propone `Annulla ultima mossa` (se disponibile), `Ricomincia`, `Nuova partita` o `Chiudi`.

---

## 4. Distribuzione Numerata, Regole, Supermove e Auto-Move

### 4.1 Algoritmo PRNG di distribuzione (`1..1000000`)
- Generatore lineare congruenziale a 32 bit deterministico (`Math.imul`, `| 0`, `>>> 0`):
  - `state = gameNumber | 0`
  - Ad ogni passo: `state = (Math.imul(state, 214013) + 2531011) | 0`; `rand = (state >>> 16) & 0x7fff`.
- Mazzo ordinato iniziale di 52 indici `0..51` per rango crescente e seme ciclico (`rank = (i >> 2) + 1`, `suit = i & 3` con `0=Fiori, 1=Quadri, 2=Cuori, 3=Picche`).
- Ciclo `len = 52` decrescente fino a `1`:
  - `j = rand % len`
  - Estrarre `deck[j]`, sostituire `deck[j] = deck[len - 1]`
  - Distribuire a turno sulle 8 colonne: `col = (52 - len) % 8` (colonne `0..3`: 7 carte; colonne `4..7`: 6 carte, tutte scoperte).
- **Vettori di riferimento verificati:**
  - **Partita #1:** Col 0 `JD KD 2S 4C 3S 6D 6S`, Col 1 `2D KC KS 5C 10D 8S 9C`, Col 2 `9H 9S 9D 10S 4S 8D 2H`, Col 3 `JC 5S QD QH 10H QS 6H`, Col 4 `5D AD JS 4H 8H 6C`, Col 5 `7H QC AS AC 2C 3D`, Col 6 `7C KH AH 4D JH 8C`, Col 7 `5H 3H 3C 7S 7D 10C`.
  - **Partita #617:** Col 0 `7D 10D 10H KD 4C 4S JD`, Col 1 `AD 7S QC 5H QS 10S KS`, Col 2 `5C QD 3H 9S 9C 2H KC`, Col 3 `3S AC 9D 3C 9H 5D 4H`, Col 4 `5S 6D 6S 8S 7C JC`, Col 5 `8C 8H 8D 7H 6H 6C`, Col 6 `2D AS 3D 4D 2C JH`, Col 7 `AH KH 10C JS 2S QH`.
  - **Partita #1000000:** Col 0 `2D 9C KD JD 3H 10C 10S`, Col 1 `6H 3D 5H 7S 4S AS AH`, Col 2 `6S 7D 5D QD 3S 6D 9S`, Col 3 `10H 7C QH 8D KC 8H 4H`, Col 4 `JC QC JH 2H KH 2C`, Col 5 `3C AC 6C AD 9D QS`, Col 6 `4D 2S 9H 5C 7H 5S`, Col 7 `10D 4C KS 8C 8S JS`.

### 4.2 Regole di gioco e Supermove
- **Celle Libere (FreeCells):** ospitano al massimo `1` carta ciascuna di qualsiasi seme/rango.
- **Case Base (HomeCells):** in ordine crescente `A -> 2 -> ... -> K` dello stesso seme; gli Assi occupano la prima Casa Base libera da sinistra. Una carta portata in Casa Base **non può più essere rimossa**.
- **Cascate (Tableau):** carte impilabili in ordine decrescente e colori alternati (`rosso` su `nero`, `nero` su `rosso`). Una colonna vuota accetta qualsiasi carta singola o sequenza valida nei limiti del supermove.
- **Formula Supermove:**
  - Numero massimo di carte spostabili in una singola azione:
    `maxMovable = (1 + emptyFreeCells) * (1 << usableEmptyCascades)`
  - Quando la destinazione è una **colonna vuota**, `usableEmptyCascades = Math.max(0, emptyCascades - 1)` perché la colonna di destinazione non funge da appoggio temporaneo.
- **Auto-move sicuro:**
  - Si attiva in cascata solo dopo una mossa effettuata dal giocatore (mai all'avvio prima della prima mossa).
  - Una carta esposta in Cella Libera o in fondo a una Cascata si sposta automaticamente nella rispettiva Casa Base se:
    - ha rango `<= 2` (`A` o `2`), oppure
    - entrambi i semi del colore opposto si trovano già sulle Case Base almeno al rango `rank - 1`.
  - L'annullamento (`F10`) ripristina atomicamente sia la mossa del giocatore sia tutti gli auto-move scatenati in quella mossa.

### 4.3 Input, Sbirciata (Peek) e Mobile
- **Clic singolo:** seleziona la carta in cima a una Cella Libera o alla base di una Cascata; un secondo clic su un'altra pila tenta lo spostamento (risolvendo automaticamente la sotto-sequenza compatibile o mostrando il dialogo *Sposta colonna* su colonna vuota).
- **Trascinamento (Drag & Drop):** soglia `4 px`; consente di trascinare sia carte singole sia sotto-sequenze ordinate valide dalle Cascate scegliendo il target legale con massima area di sovrapposizione. Su touch applica offset di sollevamento `-28 px`.
- **Doppio clic / doppio tap:** se abilitato nelle opzioni, sposta la carta finale di una cascata nella prima Cella Libera vuota disponibile; su una Cella Libera, la invia in Casa Base se legale.
- **Clic destro (hold):** su una carta coperta/parzialmente nascosta di una Cascata la mostra temporaneamente in primo piano fino al rilascio del pulsante.

---

## 5. Mappa Risorse Bitmap BYOR (`cards.dll` — PE32/PE32+ Client-Side)

Il caricamento opzionale avviene **esclusivamente in memoria** nel browser tramite `ArrayBuffer`/`DataView` (`src/pe/`) leggendo la sezione `.rsrc` (`RT_BITMAP = 2`) e riusando `createByorCardAtlas` da `src/renderer/solitaire`:

| ID Risorsa `RT_BITMAP` | Contenuto | Obbligatorio |
|---|---|---|
| `1..13` | Fiori: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `14..26` | Quadri: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `27..39` | Cuori: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `40..52` | Picche: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |

- Convenzione ID carta: `id = suit * 13 + rank` (`suit` `0..3`, `rank` `1..13`), dimensione `71 × 96 px` con maschera angoli smussati `2 px`.
