# Specifica Tecnica e Comportamentale — Spider (`colline`)

Documento redatto mediante osservazione **black-box** dell'applicazione classica di riferimento a 96 DPI, per la reimplementazione open-source da zero (`AGPL-3.0`) nel perimetro di `colline`.

---

## 1. Geometria Finestra e Layout del Tavolo (96 DPI)

### 1.1 Dimensioni finestra e area di gioco
- **Dimensione minima client osservata:** `600 × 400 px` (cornice esterna `616 × 459 px`).
- **Dimensione predefinita desktop in `colline`:**
  - Area client (tavolo Canvas): `800 × 540 px`
  - Cornice finestra esterna (titolo + menu + bordi 3D): `808 × 588 px`
  - Massimizzabile sull'intera area desktop sopra la barra delle applicazioni.
- **Scala logica minima mobile / viewport stretti:** `784 × 520 px` logici, scalata proporzionalmente al contenitore per mantenere tutte e `10` le colonne visibili senza clipping orizzontale.

### 1.2 Dimensioni della carta (`71 × 96 px`)
- **Larghezza:** `71 px` (`x = 0..70`)
- **Altezza:** `96 px` (`y = 0..95`)
- **Angoli arrotondati (smussatura `2 px`):** identici al formato del set `CardAtlas` condiviso in `src/renderer/solitaire/` (3 pixel trasparenti per ciascun angolo, bordo `1 px` `#000000` con pixel diagonale di raccordo).

### 1.3 Griglia orizzontale a 10 colonne
Per un'area client di larghezza intera `W`:
- `gap = Math.max(4, Math.floor((W - 10 * 71) / 11))`
- `colX(c) = gap + c * (71 + gap)` per `c = 0..9`
- Valori verificati su catture a diversa risoluzione:
  - `W = 1920` (`gap = 110`): `x = [110, 291, 472, 653, 834, 1015, 1196, 1377, 1558, 1739]`
  - `W = 1424` (`gap = 64`): `x = [64, 199, 334, 469, 604, 739, 874, 1009, 1144, 1279]`
  - `W = 784` (`gap = 6`): `x = [6, 83, 160, 237, 314, 391, 468, 545, 622, 699]`

### 1.4 Coordinate verticali e fascia inferiore
- **Tableau (10 colonne):**
  - `topY = 10 px`
  - Quando una colonna è vuota, disegna un riquadro segnaposto `71 × 96 px` con angoli arrotondati `2 px` e contorno `1 px` `#F8F8F8`.
- **Fascia inferiore (`bottomY = H - 96 - 10`, margine inferiore `10 px`):**
  - **Pile completate (basso a sinistra):** fino a `8` scale completate (`K..A`), ancorate a `x = colX(0), y = bottomY`, sfalsate verso destra con passo orizzontale `14 px` (`x_i = colX(0) + i * 14`). Ogni pila mostra il Re (`K`) scoperto del seme completato.
  - **Riquadro Punteggio & Mosse (basso al centro):** rettangolo `200 × 96 px` centrato orizzontalmente (`x = Math.floor((W - 200) / 2), y = bottomY`), sfondo `#007F00`, bordo esterno `1 px` `#000000`, testo bianco `#FFFFFF` in grassetto centrato su due righe (`Punti: <valore>` / `Mosse: <valore>`). Nascondibile tramite opzione.
  - **Tallone / Mazzo di distribuzione (basso a destra):** fino a `5` pile da `10` carte coperte ciascuna, ancorate a `x = colX(9), y = bottomY`, sfalsate verso sinistra con passo orizzontale `12 px` (`x_i = colX(9) - i * 12`). Scompare completamente una volta distribuite tutte e `5` le righe.

### 1.5 Compressione verticale dinamica delle colonne
- **Passi predefiniti:**
  - Carte coperte: `dyDown = 8 px`
  - Carte scoperte: `dyUp = 24 px`
- **Limite inferiore per colonna:** `maxBottomY = bottomY - 12` (mantiene almeno `12 px` di luce sopra la fascia inferiore).
- Se l'altezza naturale `topY + downCount * 8 + upCount * 24 + 96` supera `maxBottomY`, la sola colonna eccedente comprime progressivamente `dyUp` (fino a `10 px`, poi ulteriormente fino a `6 px`) e, se necessario, riduce `dyDown` fino a un minimo di `2 px` affinché l'ultima carta non si sovrapponga mai al riquadro punteggio, alle pile completate o al tallone.

---

## 2. Palette Colori (RGB / HEX)

| Elemento | HEX | RGB | Note |
|---|---|---|---|
| Panno tavolo (texture puntinata) | `#006633`, `#009933`, `#006666`, `#009966` | `(0,102,51)`, `(0,153,51)`, `(0,102,102)`, `(0,153,102)` | Tile procedurale deterministico con media `rgb(0, 136, 61)` (`#00883D`) |
| Contorno colonna vuota | `#F8F8F8` | `(248, 248, 248)` | Bordo `1 px` smussato `2 px` |
| Sfondo riquadro Punteggio/Mosse | `#007F00` | `(0, 127, 0)` | Interno pieno |
| Bordo riquadro Punteggio/Mosse | `#000000` | `(0, 0, 0)` | Bordo `1 px` |
| Testo riquadro Punteggio/Mosse | `#FFFFFF` | `(255, 255, 255)` | Grassetto `12 px` |
| Sfondo fronte carta | `#FFFFFF` | `(255, 255, 255)` | Interno carte scoperte |
| Semi neri / Bordi carte | `#000000` | `(0, 0, 0)` | Picche, Fiori, bordi `1 px` |
| Semi rossi | `#FF0000` | `(255, 0, 0)` | Cuori, Quadri |

---

## 3. Menu, Scorciatoie e Dialoghi (`src/shell/`)

*(Il menu `?`/Help è escluso secondo le linee guida del progetto).*

### 3.1 Barra del titolo e Barra dei menu
- **Titolo finestra:** `Spider` con icona `16×16` dedicata.
- **Voci barra dei menu:**
  - **`Partita`** (`Alt+P` in IT / `Game`, `Alt+G` in EN):
    1. `Nuova partita` — `F2`
    2. `Ricomincia partita`
    3. *(separatore)*
    4. `Annulla` — `Ctrl+Z` / `Alt+Backspace`
    5. `Distribuisci riga` — `D`
    6. `Mostra mossa` — `M`
    7. *(separatore)*
    8. `Difficoltà...` — `F3`
    9. `Statistiche...` — `F4`
    10. `Opzioni...` — `F5`
    11. `Mazzo / cards.dll...`
    12. *(separatore)*
    13. `Salva partita` — `Ctrl+S`
    14. `Apri partita salvata` — `Ctrl+O`
    15. *(separatore)*
    16. `Esci`
  - **`Distribuisci!`** (`Deal!`): pulsante diretto sulla barra menu per distribuire la riga successiva (disabilitato a tallone esaurito o a partita vinta).

### 3.2 Dialoghi
1. **Difficoltà (`F3`):** tre opzioni radio (`Principiante: un seme`, `Intermedio: due semi`, `Esperto: quattro semi`) con indicatori di seme; confermare avvia una nuova partita nel livello scelto.
2. **Statistiche (`F4`):** finestra a schede (`1 Seme`, `2 Semi`, `4 Semi`) con: Punteggio migliore, Partite vinte, Partite perse, Percentuale vittorie, Serie positiva massima, Serie negativa massima, Serie attuale e pulsante `Azzera`.
3. **Opzioni (`F5`):** caselle di controllo:
   - `Effetti sonori` *(default ON)*
   - `Mostra punteggio` *(default ON)*
   - `Trascina contorno` *(default OFF)*
   - `Anima distribuzione e completamento` *(default ON)*
   - `Salva automaticamente alla chiusura` *(default OFF)*
4. **Mazzo / cards.dll:** riutilizza il selettore classico `2 × 6` dorsi (`54..65`) con caricamento opzionale `cards.dll` client-side in memoria e ripristino predefinito.
5. **Avviso colonna vuota:** dialogo informativo classico quando si tenta di distribuire una nuova riga dal tallone mentre una o più colonne del tableau sono vuote.
6. **Vittoria:** congratulazioni, punteggio finale, numero mosse, indicazione di nuovo record se applicabile, e domanda per iniziare una nuova partita.

---

## 4. Regole di Gioco, Punteggio, Annulla e Suggerimenti

### 4.1 Mazzi e livelli di difficoltà (104 carte)
- Due mazzi completi (`104` carte) mescolati tramite PRNG 32-bit deterministico (`Math.imul`, `| 0`, `>>> 0`):
  - **1 Seme:** `8` serie complete `A..K` di **Picche**.
  - **2 Semi:** `4` serie complete di **Picche** + `4` serie complete di **Cuori**.
  - **4 Semi:** `2` serie complete per ciascuno dei `4` semi (Fiori, Quadri, Cuori, Picche).
- **Distribuzione iniziale:**
  - Colonne `0..3`: `6` carte ciascuna (`5` coperte, `1` scoperta in cima).
  - Colonne `4..9`: `5` carte ciascuna (`4` coperte, `1` scoperta in cima).
  - Totale sul tableau: `54` carte; rimanenti nel tallone: `50` carte (`5` serie da `10` carte).

### 4.2 Movimento, scopertura e completamento scale
- **Sequenza trascinabile in blocco:** una singola carta scoperta o un gruppo contiguo finale di carte scoperte in ordine decrescente di rango (`N, N-1, N-2...`) tutte dello **stesso seme**.
- **Destinazione valida:**
  - Su colonna **vuota**: può essere posata qualsiasi carta o sequenza valida.
  - Su colonna **non vuota**: la carta in cima alla sequenza trascinata può posarsi su qualsiasi carta scoperta di rango esattamente `N+1`, indipendentemente dal seme.
- **Scopertura automatica:** quando lo spostamento (o il completamento di una scala) lascia scoperta una carta precedentemente coperta in cima a una colonna, questa si gira automaticamente.
- **Completamento scala `K..A`:** non appena le ultime `13` carte di una colonna formano una sequenza completa `K, Q, J, 10, 9, 8, 7, 6, 5, 4, 3, 2, A` scoperte e dello stesso seme, la scala viene rimossa automaticamente dalla colonna e trasferita nelle pile completate in basso a sinistra (`+100` punti). La partita è vinta al completamento di tutte e `8` le scale.

### 4.3 Distribuzione dal tallone
- Clic sul tallone, tasto `D` o pulsante `Distribuisci!` distribuisce `10` carte scoperte (una in fondo a ciascuna colonna `0..9`).
- **Vincolo:** la distribuzione è consentita solo se `stock.length >= 10` e **nessuna** delle `10` colonne è vuota; in caso contrario viene mostrato l'avviso dedicato senza consumare carte.
- La distribuzione non modifica il conteggio mosse né il punteggio (salvo l'eventuale `+100` se una o più scale `K..A` si completano subito dopo la distribuzione).

### 4.4 Punteggio, mosse e statistiche
- **Punteggio iniziale:** `500`
- **Mosse iniziali:** `0`
- **Ogni mossa valida sul tableau:** `-1` punto (bloccato a `>= 0`), `+1` mossa.
- **Ogni `Annulla` (`Ctrl+Z`):** `-1` punto (bloccato a `>= 0`), `+1` mossa.
- **Ogni scala `K..A` completata:** `+100` punti.
- **Statistiche per livello:** registrano vittorie, sconfitte (quando si abbandona/riavvia una partita già iniziata con almeno `1` mossa prima della vittoria), miglior punteggio e serie consecutive.

### 4.5 Annulla (Undo) multi-livello e Hint (`M`)
- **Annulla (`Ctrl+Z`):** mantiene uno stack multi-livello delle mosse di spostamento effettuate dall'ultima distribuzione del tallone o dall'ultimo completamento scala `K..A` (entrambi svuotano la cronologia di annullamento), ripristinando anche l'eventuale carta girata coperta nella colonna di partenza.
- **Mostra mossa (`M`):** individua e cicla tra le mosse legali disponibili dando priorità al completamento/costruzione nello stesso seme, poi alle mosse che scoprono carte coperte o liberano semi diversi, poi alle colonne vuote utili; se nessuna mossa tableau è utile, evidenzia il tallone.
- **Salvataggio/Ripristino locale:** `Ctrl+S` / `Ctrl+O` salvano e ripristinano l'intera partita serializzata in `localStorage` sotto namespace `colline/games/spider/`.

### 4.6 Input, animazioni e BYOR
- **Soglia drag:** `4 px`; su touch mobile è applicato un sollevamento verticale `-28 px` per mantenere la carta visibile sopra il dito.
- **Doppio clic / doppio tap:** sposta automaticamente una sequenza valida alla migliore destinazione legale disponibile (priorità: stesso seme > seme diverso > colonna vuota parziale).
- **BYOR (`cards.dll`):** riusa integralmente il parser PE client-side (`src/pe/`) e l'atlante carte condiviso (`src/renderer/solitaire/`) con ID `1..52` e dorsi `54..65`.
