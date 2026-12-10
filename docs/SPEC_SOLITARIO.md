# Specifica Tecnica e Comportamentale — Solitario (`colline`)

Documento redatto mediante osservazione **black-box** dell'eseguibile di riferimento a 96 DPI, per la reimplementazione open-source da zero (`AGPL-3.0`) nel perimetro di `colline`.

---

## 1. Geometria Finestra e Layout del Tavolo (96 DPI)

### 1.1 Dimensioni di default
- **Finestra desktop esterna (con cornice, barra titolo e barra menu):** `601 × 443 px`
- **Area client (tavolo + barra di stato):** `585 × 384 px`
- **Area di gioco (panno verde):**
  - Con barra di stato attiva: `585 × 367 px` (`y = 0..366`)
  - Con barra di stato disattiva: `585 × 384 px` (`y = 0..383`)
- **Barra di stato inferiore:**
  - Altezza fissa: `17 px` (`y = 367..383` a dimensione standard)
  - Bordo superiore: `1 px` solido `#646464` (`rgb(100, 100, 100)`)
  - Sfondo: `#FFFFFF` (`rgb(255, 255, 255)`)
  - Testo: allineato a destra con padding destro `3 px`, font sans-serif grassetto leggibile a `11 px` (`#000000` per valori standard/positivi, `#FF0000` per punteggio Vegas negativo es. `-$52`)
  - Quando `Barra di stato` è attiva ma `Punteggio = Nessuno` e `Partita a tempo = OFF`, la barra bianca alta `17 px` rimane visibile ma vuota.

### 1.2 Dimensioni della carta (`71 × 96 px`)
- **Larghezza:** `71 px` (`x = 0..70`)
- **Altezza:** `96 px` (`y = 0..95`)
- **Bordo ed angoli arrotondati (smussatura 2 px):**
  - Bordo esterno `1 px` in `#000000`.
  - Pixel trasparenti agli angoli (3 pixel per angolo):
    - Top-left: `(0,0)`, `(1,0)`, `(0,1)`
    - Top-right: `(69,0)`, `(70,0)`, `(70,1)`
    - Bottom-left: `(0,94)`, `(0,95)`, `(1,95)`
    - Bottom-right: `(69,95)`, `(70,94)`, `(70,95)`
  - Pixel di raccordo bordo diagonale: `(1,1)`, `(69,1)`, `(1,94)`, `(69,94)`.

### 1.3 Griglia orizzontale e ridimensionamento
Su client di larghezza `W` (`>= 585 px` per layout completo, inferiore con clipping a sinistra):
- `gap = Math.max(11, Math.floor((W - 7 * 71) / 8))`
- `colX(c) = gap + c * (71 + gap)` per `c = 0..6`
- Valori verificati:
  - `W = 585` (`gap = 11`): colonne a `x = [11, 93, 175, 257, 339, 421, 503]`
  - `W = 734` (`gap = 29`): colonne a `x = [29, 129, 229, 329, 429, 529, 629]`
  - `W = 884` (`gap = 48`): colonne a `x = [48, 167, 286, 405, 524, 643, 762]`

### 1.4 Coordinate verticali e spessori 3D delle pile
- **Riga superiore (`baseY = 5`):**
  - `col 0`: **Mazzo (Stock)** (`x = colX(0), y = 5`)
  - `col 1`: **Scarti (Waste)** (`x = colX(1), y = 5`)
  - `col 2`: spazio vuoto
  - `col 3..6`: **4 Basi / Fondazioni (Foundations)** (`x = colX(3..6), y = 5`)
- **Riga inferiore — Tableau (`baseY = 107`, ossia `5 + 96 + 6`):**
  - `col 0..6`: 7 colonne del tableau (`x = colX(0..6), y = 107`)
- **Spessore 3D Mazzo (Stock):**
  - `steps = count > 0 ? Math.floor((count - 1) / 10) : 0` (`21..24` -> `2` passi `75×98`; `11..20` -> `1` passo `73×97`; `1..10` -> `0` passi `71×96`).
  - Ogni passo aggiunge `(+2, +1) px` per la carta superiore.
- **Spessore 3D Scarti (Waste) + ventaglio a 3 carte:**
  - `hidden = waste.length - visibleFanCount` (`visibleFanCount = 1` in `Una carta`; in `Tre carte` parte da `Math.min(3, drawnCount)` e scende di `1` ad ogni carta giocata dal top, restando `>= 1` finché gli scarti non sono vuoti).
  - `underSteps = hidden > 0 ? Math.floor((hidden - 1) / 10) : 0`, disegnando `underSteps` livelli sottostanti a passo `(+2, +1) px`.
  - Le carte visibili in ventaglio (`k = 0 .. visibleFanCount - 1`) iniziano a `(colX(1) + underSteps * 2, 5 + underSteps)` e traslano di `(+14 * k, +1 * k) px` (misurato: passo orizzontale `14 px`, verticale `1 px`, es. con 24 carte `x = 97, 111, 125`, `y = 7, 8, 9`).
- **Spessore 3D Basi (Foundations):**
  - `steps = count > 0 ? Math.floor((count - 1) / 4) : 0`, con offset `(+2, +1) px` per passo.
- **Spaziatura verticale Tableau:**
  - Carte coperte: `dy_down = 3 px` (verificato: bordi a `y = 107, 110, 113, 116, 119`).
  - Carte scoperte: `dy_up = 15 px` (verificato: `119 -> 134`).
  - Su viewport molto ridotti o colonne eccezionalmente lunghe che supererebbero `feltHeight - 4`, `dy_up` si comprime proporzionalmente (minimo `10 px`) solo sulla colonna eccedente.

---

## 2. Palette Colori e Slot Vuoti (RGB / HEX)

| Elemento | HEX | RGB | Note |
|---|---|---|---|
| Panno tavolo | `#008000` | `(0, 128, 0)` | Sfondo uniforme area di gioco |
| Sfondo fronte carta | `#FFFFFF` | `(255, 255, 255)` | Interno carte scoperte |
| Semi neri / Bordi | `#000000` | `(0, 0, 0)` | Picche, Fiori, bordi 1px |
| Semi rossi | `#FF0000` | `(255, 0, 0)` | Cuori, Quadri |
| Mazzo vuoto riciclabile (`O`) | `#00FF00` | `(0, 255, 0)` | Anello verde spessore `7 px`, diametro esterno `57 px` (`x=7..63`, `y=19..75` approx) dentro carta `71×96` con bordo `#000000` su panno `#008000` |
| Mazzo vuoto bloccato (`X`) | `#FF0000` | `(255, 0, 0)` | Croce diagonale rossa (`x=7..64, y=19..77`, braccio orizzontale ~`10 px`) dentro carta `71×96` con bordo `#000000` su panno `#008000` |
| Base vuota (Foundation) | `#008000` + `#000000` | `(0, 128, 0)` + `(0, 0, 0)` | Bordo `71×96` `#000000` + tratteggio a punti 8×8 (`dx%8, dy%8` in `(0,0),(2,1),(6,1),(4,3),(2,5),(6,5)`) |
| Colonna Tableau vuota | `#008000` | `(0, 128, 0)` | Nessun bordo visibile (0 pixel diversi dal panno) |
| Bordo superiore status bar | `#646464` | `(100, 100, 100)` | Linea `1 px` |
| Sfondo status bar | `#FFFFFF` | `(255, 255, 255)` | Area testo `16 px` sotto il bordo |
| Testo status bar (negativo Vegas) | `#FF0000` | `(255, 0, 0)` | Solo porzione punteggio negativo |

---

## 3. Struttura Menu e Dialoghi (`src/shell/`)

*(Il menu `?`/Help è esplicitamente escluso dalle specifiche).*

### 3.1 Barra del titolo e Menu
- Titolo finestra: `Solitario` (con icona originale `16×16` mazzo carte + controlli finestra desktop anni 2000).
- Menu principale: **`Partita`** (`Alt+P`):
  1. `Distribuisci` — scorciatoia `F2`
  2. *(separatore)*
  3. `Annulla` — scorciatoia `Ctrl+Z` / `Alt+Backspace` (disabilitata quando non c'è una mossa annullabile)
  4. `Mazzo...` — apre dialogo selezione dorso (e caricamento BYOR)
  5. `Opzioni...` — apre dialogo configurazione partita
  6. *(separatore)*
  7. `Esci` — chiude la sessione corrente mostrando un pulsante per riaprire

### 3.2 Dialogo *Opzioni*
Layout fedele al dialogo classico (`207 × 193 px` logici):
- Riquadro **`Carte`**:
  - Radio `Una carta`
  - Radio `Tre carte` *(default)*
- Riquadro **`Punteggio`**:
  - Radio `Standard` *(default)*
  - Radio `Vegas`
  - Radio `Nessuno`
- Caselle di controllo:
  - `Partita a tempo` *(default ON)*
  - `Barra di stato` *(default ON)*
  - `Trascina contorno` *(default OFF)*
  - `Cumula punteggio` *(default OFF; abilitata **solo** quando è selezionato `Vegas`)*
- Pulsanti: `OK` (conferma), `Annulla` (scarta modifiche).
- **Regola di ri-distribuzione verificata:**
  - Modificare `Carte`, `Punteggio` o `Partita a tempo` e premere `OK` avvia una **nuova distribuzione**.
  - Modificare solo `Barra di stato`, `Trascina contorno` o `Cumula punteggio` aggiorna la partita **in corso** senza ri-distribuire.

### 3.3 Dialogo *Mazzo*
Layout fedele a griglia `2 × 6` (`273 × 211 px` + fascia footer BYOR):
- 12 miniature dorso `39 × 68 px` disposte in 2 righe × 6 colonne con ordine ID risorse:
  - Riga 1: `[54, 55, 60, 61, 58, 59]`
  - Riga 2: `[56, 57, 62, 63, 64, 65]`
- Cornice di selezione `2 px` blu `#0078D7` attorno al dorso attivo; doppio clic o `OK` applica immediatamente il nuovo dorso alla partita in corso; `Annulla` ripristina.
- Footer opzionale BYOR client-side: `Carica cards.dll...` e `Ripristina predefinito`.

---

## 4. Regole di Gioco, Input e Casi Limite

### 4.1 Mazzo e distribuzione iniziale
- Mazzo standard da 52 carte, mescolato con PRNG 32-bit deterministico (`Math.imul`, `| 0`, `>>> 0`).
- **Tableau (28 carte):** colonna `c` (`0..6`) riceve `c + 1` carte; le prime `c` sono coperte, l'ultima è scoperta.
- **Mazzo / Stock (24 carte):** rimanenti 24 carte coperte.
- **Scarti / Waste (0 carte)** e **Basi / Foundations (4 pile vuote)**.

### 4.2 Mosse valide e scopertura manuale
- **Basi (Foundations):** in ordine crescente `A -> 2 -> ... -> K` dello stesso seme (su base vuota solo `A`).
- **Tableau:** sequenze decrescenti a colori alternati (`rosso` su `nero`, `nero` su `rosso`). È possibile trascinare singole carte scoperte o intere sotto-sequenze scoperte. Su colonna vuota del tableau può essere posizionato **solo un Re (`K`)** (singolo o a capo di una sequenza valida).
- **Scopertura manuale (verificata):** quando tutte le carte scoperte di una colonna vengono spostate lasciando in cima una carta coperta, questa resta **coperta** fino a clic/tap esplicito del giocatore su di essa.
- **Mazzo / Scarti:**
  - Clic sul Mazzo non vuoto gira `1` carta (in `Una carta`) oppure `min(3, stock.length)` carte (in `Tre carte`) sugli Scarti.
  - Clic sul Mazzo vuoto: se il limite di passaggi non è stato raggiunto (`O`), capovolge gli Scarti tornando a ricostruire il Mazzo nell'ordine originale. In modalità Vegas al limite (`X`), il clic non fa nulla.
  - Solo la carta più alta (a destra) degli Scarti è giocabile.

### 4.3 Punteggio e Timer
- **Timer:** parte da `0` alla distribuzione, inizia a incrementare (`+1 s`) solo dopo la **prima azione valida** del giocatore (pesca, mossa o scopertura carta) e si ferma alla vittoria.
- **Standard** (punteggio bloccato a `>= 0`):
  - Scarti -> Tableau: `+5`
  - Scarti -> Base: `+10`
  - Tableau -> Base: `+10`
  - Scopertura carta coperta del Tableau: `+5`
  - Base -> Tableau: `-15`
  - Riciclo Mazzo in `Una carta`: `-100` ad ogni riciclo (dopo il 1° passaggio)
  - Riciclo Mazzo in `Tre carte`: `-20` dal 3° riciclo (cioè dal 4° passaggio in poi)
  - Penalità tempo (`Partita a tempo = ON`): `-2` punti ogni `10` secondi di gioco
  - Bonus tempo alla vittoria (`Partita a tempo = ON`): se `timeSeconds >= 30`, `Math.floor(700000 / timeSeconds)`; `0` se `< 30 s`.
- **Vegas** (nessun clamp inferiore, valori negativi in `#FF0000`):
  - Inizio partita: `-$52` (oppure `punteggioPrecedente - 52` se `Cumula punteggio` è attivo continuando una sessione Vegas)
  - Carta -> Base: `+$5`
  - Base -> Tableau: `-$5`
  - Limite passaggi Mazzo: `1` passaggio totale in `Una carta` (0 ricicli), `3` passaggi totali in `Tre carte` (2 ricicli). Nessuna penalità né bonus tempo.
- **Nessuno:** nessun punteggio calcolato; ricicli illimitati (`O`); il timer avanza comunque se `Partita a tempo = ON`.

### 4.4 Annulla (Undo) a singolo livello
- Ripristina esattamente lo stato precedente di tutte le pile, `wasteVisibleCount`, `stockPasses` e punteggio (non azzera né riporta indietro i secondi del timer).
- Dopo aver usato `Annulla`, la voce resta disabilitata fino alla mossa annullabile successiva.
- **Scoprire una carta coperta del Tableau azzera la cronologia `Annulla`** (non è possibile annullare la scopertura di una carta appena vista).

### 4.5 Trascinamento, doppio clic, tasto destro e mobile
- **Soglia drag:** `4 px` (movimenti inferiori restano clic).
- **Target drop:** tra tutte le pile di destinazione legali con intersezione rettangolare `> 0` con la carta trascinata, viene scelta quella con area di sovrapposizione massima.
- **Modalità `Trascina contorno`:** le carte sorgenti restano disegnate al loro posto; segue il puntatore un contorno invertito/tratteggiato `2 px` e l'eventuale carta di destinazione legale sotto il cursore si evidenzia invertita.
- **Doppio clic / doppio tap:** su carta in cima agli Scarti o al Tableau la invia automaticamente alla rispettiva Base se legale.
- **Clic destro (su desktop, fuori drag):** invia avidamente alle Basi tutte le carte scoperte idonee in cima a Scarti e Tableau in sequenza finché possibili (senza mai scoprire automaticamente carte coperte); registra un singolo passo annullabile.
- **Ergonomia touch mobile:** `touch-action: none` sul canvas, offset verticale di sollevamento `-28 px` durante il drag con dito per mantenere visibile la carta sopra il polpastrello, e supporto tap per scopertura/pesca + doppio tap verso Base.

### 4.6 Cascata finale di vittoria
- Quando tutte le `52` carte sono sulle 4 Basi (`13` per seme):
  - Il timer si ferma e viene applicato l'eventuale bonus tempo.
  - Parte l'animazione a cascata su Canvas con persistenza della scia: le carte escono a turno dalle Basi in ordine `K -> A` ciclando i 4 semi, con velocità orizzontale casuale non nulla (`±[2.5..6.5] px/frame`), accelerazione gravitazionale verticale (`~0.55 px/frame²`) e rimbalzo sul bordo inferiore (`feltHeight - 96`, coeff. restituzione `~0.80`). Quando una carta esce lateralmente oltre `[ -71, tableW ]`, viene lanciata la successiva fino ad esaurimento o interruzione immediata su clic/tap/tasto, quindi appare il dialogo di fine partita.

---

## 5. Mappa Risorse Bitmap BYOR (`cards.dll` — PE32/PE32+ Client-Side)

Il caricamento opzionale avviene **esclusivamente in memoria** nel browser tramite `ArrayBuffer`/`DataView` (`src/pe/`) leggendo la sezione `.rsrc` (`RT_BITMAP = 2`):

| ID Risorsa `RT_BITMAP` | Contenuto | Obbligatorio |
|---|---|---|
| `1..13` | Fiori: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `14..26` | Quadri: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `27..39` | Cuori: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `40..52` | Picche: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65` | 12 dorsi delle carte | Opzionale (fallback procedurale se assenti) |
| `67` | Indicatore mazzo vuoto bloccato (`X`) | Opzionale (fallback procedurale se assente) |
| `68` | Indicatore mazzo vuoto riciclabile (`O`) | Opzionale (fallback procedurale se assente) |

- Dimensione attesa delle risorse bitmap: `71 × 96 px`.
- Applicata sempre la maschera degli angoli smussati (`2 px`) per garantire bordi trasparenti fedeli sul panno `#008000`.
