# Specifica Tecnica e Comportamentale — Prato fiorito (`colline`)

Documento redatto mediante osservazione **black-box** dell'eseguibile di riferimento a 96 DPI, per la reimplementazione open-source da zero (`AGPL-3.0`) nel perimetro di `colline` in modalità **zero duplicazione** rispetto a *Campo minato*.

---

## 1. Condivisione & Geometria (96 DPI, pixel-perfect)

### 1.1 Formule dimensionali dell'area client
*Prato fiorito* condivide esattamente la stessa geometria pixel-perfect dell'area client di *Campo minato* (vedi [SPEC_CAMPO_MINATO.md](SPEC_CAMPO_MINATO.md)):
- **Dimensione singola tessera:** `TILE_SIZE = 16 px` (`16 × 16 px`).
- **Area client (`canvasW × canvasH`):**
  - `canvasW = 20 + cols * 16`
  - `canvasH = 63 + rows * 16`
- **Livelli predefiniti e dimensioni verificate:**
  - **Principiante:** `9 × 9`, `10` fiori → area client `164 × 207 px` (finestra esterna `170 × 256 px`).
  - **Intermedio:** `16 × 16`, `40` fiori → area client `276 × 319 px`.
  - **Esperto:** `30 × 16`, `99` fiori → area client `500 × 319 px`.
  - **Personalizzato:**
    - `rows` (*Altezza*): clamp intero in `[9, 24]`
    - `cols` (*Larghezza*): clamp intero in `[9, 30]`
    - `fiori` (*Fiori*): clamp intero in `[10, (rows - 1) * (cols - 1)]` (fino a `667` su `24 × 30` → area client `500 × 447 px`).

### 1.2 Struttura cornice, bevel 3D e coordinate interne
- **Cornici e bevel:** identici a *Campo minato*: fascia esterna `3 px` `#FFFFFF` su top/left, margine `#C0C0C0`, header incassato con bevel mitered `2 px` (`x = 9, y = 9, w = canvasW - 14, h = 37`), riquadro griglia incassato con bevel mitered `3 px` (`x = 9, y = 52, w = cols * 16 + 6, h = rows * 16 + 6`).
- **Display LED (`41 × 25 px` esterni, `39 × 23 px` interni a 3 cifre `13 × 23 px`):**
  - Sinistro (`x = 16, y = 15`): contatore fiori residui (`mineCount - flaggedCount`).
  - Destro (`x = canvasW - 55, y = 15`): timer secondi (`000..999`).
- **Pulsante faccina (`26 × 26 px`):** centrato orizzontalmente sulla griglia (`x = 12 + Math.floor((cols * 16) / 2) - 13, y = 15`), con tutti gli stati (`idle`, `pressed`, `ouch`, `cool`, `dead`).
- **Tessere (`16 × 16 px`):**
  - Coperta: rilievo bevel mitered `2 px` (`#FFFFFF` top/left, `#808080` bottom/right) su interno `#C0C0C0`.
  - Scoperta / premuta: piatta `#C0C0C0` con linea di griglia `1 px` `#808080` su top e left.

---

## 2. Palette Colori RGB / HEX & Differenze Visive rispetto a *Campo minato*

### 2.1 Elementi invariati (Modalità Colore `Colore = ON`)
*Prato fiorito* mantiene invariati tutti i colori di cornice, bevel, LED, faccina, contrassegni e numeri rispetto a *Campo minato*:

| Elemento | HEX | RGB | Note |
|---|---|---|---|
| Superficie / pannelli / tessere | `#C0C0C0` | `(192, 192, 192)` | Sfondo finestra board e tessere coperte/aperte |
| Luce / bevel chiaro | `#FFFFFF` | `(255, 255, 255)` | Bordo esterno `3 px` top/left, bevel rialzato top/left |
| Ombra / bevel scuro / griglia | `#808080` | `(128, 128, 128)` | Bevel incassato top/left, griglia tessere scoperte |
| Nero / contorni | `#000000` | `(0, 0, 0)` | Sfondo LED, contorni faccina, asta bandiera, `?` |
| Volto faccina | `#FFFF00` | `(255, 255, 0)` | Interno cerchio faccina |
| LED acceso / Bandierina / Sfondo errore / `X` errata | `#FF0000` | `(255, 0, 0)` | Segmenti accesi, drappo bandierina, sfondo fiore calpestato, croce errore |
| Segmento LED spento | `#800000` + `#000000` | `(128, 0, 0)` / `(0, 0, 0)` | Retino scacchiera 50% sui segmenti spenti |
| Numeri `1..8` | `#0000FF`, `#008000`, `#FF0000`, `#000080`, `#800000`, `#008080`, `#000000`, `#808080` | — | Identici a *Campo minato* |

### 2.2 Glifo Fiore e Stati di Fine Partita (Differenze Visive)
Al posto della mina nera con aculei, *Prato fiorito* utilizza un glifo a **rosetta circolare a 8 petali** di ingombro `11 × 11 px` centrata nella tessera `16 × 16 px` (`dx = 3..13`, `dy = 3..13`, centro `(8, 8)`):

| Stato / Parte | HEX | RGB | Note |
|---|---|---|---|
| Fiore normale — contorno e raggi separatori | `#800000` | `(128, 0, 0)` | Bordo esterno della corolla e 8 raggi tra i petali |
| Fiore normale — petali (8 petali) | `#FFFF00` | `(255, 255, 0)` | Riempimento giallo brillante su `#C0C0C0` |
| Fiore normale — centro / pistillo | `#000080` | `(0, 0, 128)` | Croce centrale `5 px` blu scuro |
| Fiore calpestato (sconfitta) — sfondo | `#FF0000` | `(255, 0, 0)` | Cella su cui si è cliccato (o colpita da chord) |
| Fiore calpestato (sconfitta) — fiore | `#800000` / `#FFFF00` / `#000080` | — | Stesso fiore giallo/granata/blu scuro su sfondo rosso `#FF0000` |
| Bandierina errata (sconfitta) | `#800000` / `#FFFF00` / `#000080` + `#FF0000` | — | Fiore normale su `#C0C0C0` con croce diagonale `X` rossa `#FF0000` sovrapposta |

### 2.3 Modalità Monocromo (`Colore = OFF`)
Quando l'opzione `Colore` è disattiva, cromia e contrasto mantengono la stessa struttura ad alto contrasto di *Campo minato* adattata al glifo fiore:
- **Tessera coperta:** retino scacchiera `#FFFFFF` / `#000000` con bevel `2 px` (`#FFFFFF` top/left, `#000000` bottom/right).
- **Fiore normale:** contorno e raggi `#000000`, petali e centro `#FFFFFF` su sfondo `#FFFFFF` (griglia `#000000`).
- **Fiore calpestato (sconfitta):** invertito — sfondo, petali e centro `#000000`, contorno e raggi `#FFFFFF`.
- **Bandierina errata (sconfitta):** fiore monocromo su `#FFFFFF` con croce diagonale `X` `#000000`.
- **Bandierina, `?`, numeri `1..8`, LED e faccina:** `#000000` / `#FFFFFF` ad alto contrasto come in *Campo minato*.

### 2.4 Icona Finestra e Barra delle Applicazioni
- Icona originale `16 × 16 px` pixel-art a margherita/rosetta gialla con contorno granata (`#800000`), petali gialli con lumeggiatura (`#FFFF00` / `#FFF9B0` / `#E8A800`) e centro blu scuro (`#000080` / `#4860C8`).

---

## 3. Struttura Menu, Dialoghi e Localizzazione IT / EN (`src/shell/`)

*(Come in Campo minato, il menu `?`/Help e la voce `Suono` sono esclusi in questa versione priva di asset audio esterni).*

### 3.1 Titolo, Menu e Scorciatoie
- **Titolo finestra:** `Prato fiorito` (IT) / `Flower Field` (EN).
- **Menu principale:** `Partita` (`Alt+P` IT) / `Game` (`Alt+G` EN):
  1. `Nuova` / `New` — `F2`
  2. *(separatore)*
  3. `Principiante` / `Beginner` *(con spunta)*
  4. `Intermedio` / `Intermediate` *(con spunta)*
  5. `Esperto` / `Expert` *(con spunta)*
  6. `Personalizzato...` / `Custom...` *(con spunta; apre il dialogo di configurazione)*
  7. *(separatore)*
  8. `Contrassegni (?)` / `Marks (?)` *(toggle con spunta, default **ON**)*
  9. `Colore` / `Color` *(toggle con spunta, default **ON**)*
  10. *(separatore)*
  11. `Tempi migliori...` / `Best Times...` *(apre il dialogo record)*
  12. *(separatore)*
  13. `Esci` / `Exit`

### 3.2 Dialogo *Campo personalizzato* (`Custom Field`)
- **Titolo:** `Campo personalizzato` (IT) / `Custom Field` (EN).
- **Campi:**
  - `Altezza:` / `Height:` (`rows`, `9..24`)
  - `Larghezza:` / `Width:` (`cols`, `9..30`)
  - **`Fiori:` / `Flowers:`** (`mines`, `10..(rows - 1) * (cols - 1)`) — sostituisce l'etichetta *Mine* / *Mines* di *Campo minato*.
- **Pulsanti:** `OK`, `Annulla` / `Cancel`.

### 3.3 Dialogo *Tempi migliori* (`Best Times`) e *Record battuto*
- **Titolo *Tempi migliori*:** `Tempi migliori` (IT) / `Best Times` (EN).
- **Righe livelli:** `Principiante:` / `Beginner:`, `Intermedio:` / `Intermediate:`, `Esperto:` / `Expert:` (default `999 secondi` / `999 seconds`, `Anonimo` / `Anonymous`).
- **Pulsanti:** `Azzera punteggi` / `Reset Scores`, `OK`.
- **Persistenza isolata:** salvata su `localStorage` sotto chiave `colline/games/flowerfield/settings`, completamente indipendente da `colline/games/minesweeper/settings`.
- **Dialogo *Record battuto*:** compare su vittoria a tempo inferiore al record per i livelli predefiniti.

### 3.4 Accessibilità & Controlli Touch Mobile
- **`aria-label` griglia:** `Griglia di Prato fiorito` (IT) / `Flower Field board` (EN).
- **Barra touch mobile:** visibile su dispositivi touch/viewport stretti (`<= 615 px`) con pulsanti modali **`Scopri` / `Bandiera`** (IT) e **`Reveal` / `Flag`** (EN) e suggerimento `Tieni premuto per bandierina` / `Long-press to flag`.

---

## 4. Regole di Gioco e Architettura Zero-Duplicazione

- **Regole identiche a *Campo minato*:** generazione deterministica a 32 bit (`Math.imul()`, `| 0`, `>>> 0`), sicurezza al primo clic, flood-fill BFS iterativo su `0`, chording (clic sinistro+destro o centrale), ciclo contrassegni `none → flag → question → none`, timer da `001` al primo clic fino a `999`, auto-bandierina sui fiori residui alla vittoria, pausa timer su finestra minimizzata/dialoghi/Informazioni.
- **Zero duplicazione di codice o asset:**
  - Logica di gioco condivisa al 100% da `src/core/minesweeper/` (`MinesweeperEngine`, `settings.ts`, `rules.ts`, `prng.ts`).
  - Motore Canvas 2D condiviso da `src/renderer/minesweeper/` con tema `flowers` (`hazardKind: 'flower'`) in `theme.ts` e glifo `FLOWER_BITMAP` in `sprites.ts`.
  - Finestra e dialoghi condivisi tramite `src/shell/games/MinesweeperWindow.svelte` configurato con `gameId="flowerfield"`, `theme="flowers"` ed etichette testuali dedicate passate via prop opzionali.
