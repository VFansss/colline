# Specifica Tecnica e Comportamentale — Cuori (`colline`)

Documento redatto mediante osservazione **black-box** a 96 DPI per la reimplementazione open-source da zero (`AGPL-3.0`) del gioco di carte **Cuori / Hearts** nel perimetro di `colline`.

---

## 1. Geometria Finestra e Layout del Tavolo (96 DPI)

### 1.1 Dimensioni di default
- **Finestra desktop esterna (con cornice 2 px, padding 2 px, barra titolo e barra menu):** larghezza `538 px` (`530 + 8 px`), altezza automatica attorno all'area client.
- **Area client (tavolo + barra di stato):** `530 × 427 px`
- **Area di gioco (panno verde):** `530 × 404 px` (`y = 0..403`), colore `#007F00` (`rgb(0, 127, 0)`).
- **Barra di stato inferiore:**
  - Altezza fissa: `23 px` (`y = 404..426` a dimensione standard).
  - Sfondo classico: `#D4D0C8` con bordo superiore ribassato (`1 px` `#808080` + `1 px` `#FFFFFF`).
  - Allineamento testo: a sinistra messaggi contestuali di guida ed eventuali errori di mossa (`11 px`, `#000000`); a destra indicatore mano corrente e stato *Cuori spezzati*.

### 1.2 Dimensioni della carta (`71 × 96 px`)
- **Larghezza:** `71 px` (`x = 0..70`)
- **Altezza:** `96 px` (`y = 0..95`)
- **Maschera e bordi:** angoli smussati trasparenti di `2 px` e bordo `1 px` `#000000` (riutilizzo integrale di `CardAtlas` e delle risorse `CARD_W × CARD_H` condivise).

### 1.3 Disposizione delle 4 Mani (13 carte iniziali, passo `15 px`)
Con `n` carte nella mano (`1..13`), l'ampiezza lungo l'asse principale è `span(n) = (n - 1) * step + 71` (con `n = 13` e `step = 15`: `12 * 15 + 71 = 251 px` orizzontale, oppure `12 * 15 + 96 = 276 px` verticale):

- **Sud (Giocatore umano, Seat 0):**
  - Ventaglio orizzontale scoperto, sovrapposizione da sinistra verso destra (carta più a destra in primo piano).
  - Coordinata base verticale: `southY = feltH - 96 - 7` (`y = 301` su `530 × 404`).
  - Centratura orizzontale: `x = Math.floor((tableW - span) / 2)` (`x = 139..389` per 13 carte su `530 px`).
  - **Sollevamento carte selezionate / ricevute:** `-20 px` (`y = 281`).
  - **Hover desktop su carta interattiva:** `-6 px` sulle carte cliccabili (in fase di scambio o sul proprio turno sulle carte legali).
  - **Ordinamento mano:** semi alternati nero/rosso **Fiori (`0`) → Quadri (`1`) → Picche (`3`) → Cuori (`2`)**, rango crescente **`2 < 3 < ... < 10 < J < Q < K < A`**.
- **Ovest (Avversario computer 1, Seat 1):**
  - Ventaglio verticale coperto a `x = 9`, sovrapposizione dall'alto verso il basso (carta inferiore in primo piano).
  - Centrato verticalmente nella zona compresa sopra la mano Sud (`y = 62..337` per 13 carte su `530 × 404`).
  - Durante la fase di scambio (`passing`), `3` punti indicatori `2 × 2 px` `#FFFFFF` a `x = 84` segnalano le carte scelte dall'avversario.
- **Nord (Avversario computer 2, Seat 2):**
  - Ventaglio orizzontale coperto a `y = 3`, sovrapposizione da destra verso sinistra (carta più a sinistra in primo piano).
  - Centrato orizzontalmente (`x = 139..389` per 13 carte su `530 × 404`).
  - Durante la fase di scambio, `3` punti indicatori `2 × 2 px` `#FFFFFF` sotto il bordo inferiore (`y = 103`).
- **Est (Avversario computer 3, Seat 3):**
  - Ventaglio verticale coperto a `x = tableW - 71 - 9` (`x = 450` su `530 px`), sovrapposizione dal basso verso l'alto (carta superiore in primo piano).
  - `y = 62..337` per 13 carte su `530 × 404`.
  - Durante la fase di scambio, `3` punti indicatori `2 × 2 px` `#FFFFFF` sul lato sinistro (`x = 444`).

### 1.4 Etichette nomi giocatori (font sans-serif bold `11 px`)
- **Ovest:** allineato a sinistra sopra la mano Ovest (`x = 9, y = 56`).
- **Nord:** allineato a sinistra a destra della mano Nord (`x = 396, y = 15`).
- **Est:** allineato a destra sotto la mano Est (`x = 521, y = 352`).
- **Sud:** allineato a destra a sinistra della mano Sud (`x = 133, y = 391`).
- Colore di base: `#000000`. Durante la fase di gioco, il giocatore di turno viene evidenziato visivamente (`#FFFF80` con ombra scura) per chiarezza immediata.

### 1.5 Area centrale della presa (Pinwheel 4 carte) e Pulsante Scambia / OK
Attorno al centro tavolo `(cx = Math.floor(tableW / 2), cy = Math.floor(tableH / 2) - 2)` (`265, 200` su `530 × 404`), le carte giocate vengono disegnate in ordine di gioco alle posizioni:
- **Ovest (Seat 1):** `(cx - 65, cy - 53)` → `(200, 147)`
- **Nord (Seat 2):** `(cx - 30, cy - 78)` → `(235, 122)`
- **Est (Seat 3):** `(cx - 5, cy - 43)` → `(260, 157)`
- **Sud (Seat 0):** `(cx - 40, cy - 18)` → `(225, 182)`

**Pulsante azione (`Passa a sinistra` / `Passa a destra` / `Passa di fronte` / `OK`):**
- Dimensioni desktop: `105 × 28 px`.
- Posizione centrata orizzontalmente sopra la mano Sud: `x = Math.floor((tableW - 105) / 2)` (`212`), `y = southY - 64` (`237` su `530 × 404`, garantendo `16 px` di margine netto sopra le carte sollevate di `20 px`).
- In fase `passing` è disabilitato finché il giocatore non seleziona esattamente `3` carte. In fase `pass_review` mostra `OK`.

### 1.6 Adattamento responsive desktop massimizzato e mobile
- Su desktop massimizzato (`tableW >= 530`), mani e pinwheel restano centrati mantenendo le proporzioni originali.
- Su viewport mobile verticale (`tableH > tableW * 1.15`), il passo della mano Sud aumenta fino a `28 px` (in base allo spazio orizzontale disponibile) per garantire tap precisi, con target tattile ingrandito per il pulsante Scambia/OK e pieno sfruttamento della larghezza dello schermo.

---

## 2. Palette Colori (RGB / HEX)

| Elemento | HEX | RGB | Note |
|---|---|---|---|
| Panno tavolo | `#007F00` | `(0, 127, 0)` | Sfondo area di gioco |
| Sfondo fronte carta | `#FFFFFF` | `(255, 255, 255)` | Interno carte scoperte |
| Semi neri / Bordi | `#000000` | `(0, 0, 0)` | Fiori, Picche, bordi 1 px, etichette |
| Semi rossi | `#FF0000` | `(255, 0, 0)` | Quadri, Cuori |
| Punti indicatore scambio AI | `#FFFFFF` | `(255, 255, 255)` | Quadratini `2 × 2 px` accanto alle carte passate |
| Evidenziazione turno attivo | `#FFFF80` | `(255, 255, 128)` | Nome giocatore di turno con ombra `#002800` |
| Barra di stato | `#D4D0C8` | `(212, 208, 200)` | Cornice classica anni 2000 |

---

## 3. Struttura Menu, Scorciatoie e Dialoghi (`src/shell/`)

### 3.1 Barra del titolo e Menu
- Titolo finestra: `Cuori` / `Hearts` (con icona originale `16×16` cuore e controlli finestra Riduci a icona, Ingrandisci, Chiudi).
- Menu principale: **`Partita`** (`Alt+P` in IT, `Alt+G` in EN):
  1. `Nuova` — scorciatoia `F2`
  2. *(separatore)*
  3. `Punteggio...` — scorciatoia `F4`
  4. `Suono` — voce selezionabile con segno di spunta (`✓`)
  5. `Opzioni...` — apre dialogo impostazioni
  6. *(separatore)*
  7. `Esci` — chiude la finestra di gioco preservando il pulsante nella barra delle applicazioni

### 3.2 Dialogo *Punteggio* (`F4`)
- Tabella a 4 colonne corrispondenti ai 4 giocatori (Sud + Ovest, Nord, Est).
- Elenco riga per riga dei punteggi di ogni mano completata (con indicatore `★` sull'eventuale autore del Cappotto) e riga finale dei **Totali** cumulativi in grassetto.
- Banner informativo quando è stato realizzato un **Cappotto** nella mano appena conclusa o quando la partita è terminata (indicando il vincitore con punteggio minore).
- Azioni contestuali:
  - In corso di partita: `OK`.
  - A fine mano (`hand_over`): `Prossima mano`.
  - A fine partita (`game_over`): `Nuova partita` e `Chiudi`.

### 3.3 Dialogo *Opzioni*
- **Velocità animazioni:** radio group `Lento` (`1.6×`), `Normale` (`1.0×`, default), `Veloce` (`0.55×`).
- **Audio:** casella `Suono` (effetti WebAudio procedurali).
- **Nomi giocatori (configurabili):**
  - Nome giocatore locale (predefinito localizzato `Giocatore` / `Player` se lasciato vuoto).
  - Nomi dei 3 avversari computer (predefiniti generici: `Elena`, `Marco`, `Sofia`).
- **Dorso carte & BYOR:** griglia `2 × 6` dorsi standard (`BACK_ORDER`, default dorso `54`) con caricamento opzionale `cards.dll` client-side e pulsante `Ripristina predefinito`.
- Persistenza in `localStorage` sotto chiave per-gioco `colline/games/hearts/settings`.

---

## 4. Regole Complete, Ciclo Scambi, IA e Timing

### 4.1 Mazzo e distribuzione
- Mazzo standard da 52 carte mescolato con PRNG 32-bit deterministico (`Math.imul`, `| 0`, `>>> 0`).
- `13` carte a testa ai `4` giocatori (`Sud = 0`, `Ovest = 1`, `Nord = 2`, `Est = 3`), ordine di gioco orario (`0 → 1 → 2 → 3 → 0`).
- Valore dei ranghi in Cuori: **`2 < 3 < ... < 10 < J (11) < Q (12) < K (13) < A (1)`** (Asso massimo).

### 4.2 Ciclo di scambio delle 3 carte (4 mani)
1. **Mano 1 (`left`):** passa `3` carte a sinistra (`Sud → Ovest → Nord → Est → Sud`).
2. **Mano 2 (`right`):** passa `3` carte a destra (`Sud → Est → Nord → Ovest → Sud`).
3. **Mano 3 (`across`):** passa `3` carte di fronte (`Sud ↔ Nord`, `Ovest ↔ Est`).
4. **Mano 4 (`hold`):** nessun passaggio; si inizia direttamente a giocare.
- Il ciclo si ripete dalla Mano 5 (`(handNumber - 1) % 4`).
- Dopo la conferma dello scambio (`passing → pass_review`), le `3` carte ricevute restano sollevate di `20 px` nella mano Sud finché il giocatore preme `OK`.

### 4.3 Regole di gioco legali
1. **Prima carta della prima presa (`trickIndex === 0`):** il possessore del **`2 di Fiori` (`2♣`)** inizia obbligatoriamente giocando il `2♣`.
2. **Obbligo di rispondere al seme:** se un giocatore possiede carte del seme uscito, deve giocarne una.
3. **Divieto di punti alla prima presa (`trickIndex === 0`):** se un giocatore non possiede Fiori nella prima presa, non può scartare carte di **Cuori** né la **Regina di Picche (`Q♠`)**, *a meno che* la sua mano sia composta esclusivamente da carte penalità (soli Cuori e/o `Q♠`).
4. **Cuori spezzati (Breaking Hearts):** in uscita (`trick.length === 0`), non è consentito aprire con una carta di **Cuori** finché i Cuori non siano stati spezzati in una presa precedente, *a meno che* il giocatore possieda esclusivamente carte di Cuori. Nota: giocare la sola `Q♠` non spezza i Cuori.
5. **Presa e turno successivo:** vince la presa chi gioca la carta più alta del seme uscito (le carte fuori seme non vincono). Il vincitore incassa i punti della presa e apre la presa successiva.

### 4.4 Punteggio, Cappotto e Fine Partita
- **Valore carte penalità:** ogni **Cuori** = `1` punto; **`Q♠`** = `13` punti (totale fisso per mano = `26` punti).
- **Cappotto (*Shooting the Moon*):** se un giocatore cattura tutte e `26` le penalità nella stessa mano (tutte le 13 carte di Cuori più la `Q♠`), riceve **`0` punti** e ciascuno degli altri 3 giocatori riceve **`+26` punti**.
- **Fine partita:** la partita termina alla fine della mano in cui almeno un giocatore raggiunge o supera **`100` punti**. Vince chi ha il punteggio totale **più basso** (eventuali pari merito condividono la vittoria).

### 4.5 Animazioni e Timing (velocità `Normale`, moltiplicatori `Lento = 1.6×`, `Veloce = 0.55×`)
- **Turno singolo IA:** ritardo di pensiero `320 ms` prima di giocare la carta.
- **Volo carta al centro:** interpolazione `easeOutCubic` dalla posizione nella mano allo slot centrale in `180 ms`.
- **Pausa di lettura presa completa (4 carte):** `750 ms` (un clic/tap sul tavolo salta immediatamente la pausa e avvia la raccolta).
- **Raccolta presa verso il vincitore:** scorrimento delle 4 carte verso il bordo della mano del vincitore in `280 ms`.

### 4.6 Strategia IA deterministica (zero casualità)
- **Fase scambio:** valuta un eventuale tentativo di Cappotto (mani con alta densità di assi/figure alte in Cuori/Picche e molti controlli); altrimenti scarica `Q♠` (salvo mano molto lunga e protetta a Picche), `A♠`/`K♠` scoperti, Cuori alti e carte di semi corti (Fiori/Quadri) per creare tagli sicuri proteggendo il `2♣`.
- **Fase di gioco:**
  - Gestisce difesa contro Cappotto avversario e tentativo di Cappotto proprio quando un solo giocatore sta accumulando tutte le penalità.
  - Scarica immediatamente `Q♠` su `A♠`/`K♠` o quando fuori seme, seguita da `A♠`/`K♠`, Cuori alti e carte alte di semi corti.
  - In risposta a seme, resta appena sotto la carta vincente corrente se la presa contiene o rischia punti; da quarto di mano vince solo quando la presa è sicura e priva di rischi critici.
  - In uscita prima che esca `Q♠`, sonda con Picche basse (`< Q♠`) quando sicuro oppure apre da semi corti con carte basse.

---

## 5. Mappa Risorse Bitmap BYOR (`cards.dll` — PE32/PE32+ Client-Side)

Condivisa con `src/pe/` e `src/renderer/solitaire/` senza duplicazione:

| ID Risorsa `RT_BITMAP` | Contenuto | Obbligatorio |
|---|---|---|
| `1..13` | Fiori: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `14..26` | Quadri: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `27..39` | Cuori: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `40..52` | Picche: `A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K` | Sì |
| `54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65` | 12 dorsi delle carte | Opzionale (fallback procedurale se assenti) |

- Dimensione attesa `71 × 96 px`, con maschera angoli smussati `2 px` e bordo `#000000` su panno `#007F00`.
