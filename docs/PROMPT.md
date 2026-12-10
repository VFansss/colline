# PROMPT

## SOLITARIO

Segui rigorosamente [AGENTS.md](http://AGENTS.md). Prima di toccare qualsiasi file, crea e spostati sul branch `feature/solitario`.

Riferimento black-box locale (NON scrivere mai questo percorso nel repo, nei test o nei docs): `C:\Users\alex\Desktop\colline_source\sol.exe`.

Obiettivo: costruire \*\*Solitario\*\* in `colline` con fedeltà 1:1 su layout, proporzioni, colori del tavolo, bordi, menu, barra del titolo/menu in alto, barra di stato in basso, opzioni di gioco (escluso il menu `?`/Help) e comportamento.

Attenzione al perimetro legale:

- Osservazione esclusivamente black-box (niente disassemblatori, hex dump o estrazione di asset nel repo).
- La grafica di default di carte e dorsi deve essere 100% originale/procedurale (disegnata in modo nitido e leggibile alle stesse identiche dimensioni in pixel); le grafiche originali vengono caricate solo opzionalmente via BYOR client-side dall'utente.

Procedi per milestone ordinate, facendo un commit pulito su `feature/solitario` al termine di ogni milestone (solo dopo `npm run check`, `npm test`, `npm run build` e controllo `git status`):

1. \*\*Analisi black-box e Specifica (`docs/SPEC_[SOLITARIO.md](http://SOLITARIO.md)`):\*\*
   - Avvia l'eseguibile in modo non bloccante (e chiudilo al termine) per osservare e misurare in `.local/tmp/`: dimensioni finestra e tavolo, spaziature/compressione colonne, colori RGB, menu *Partita* (Distribuisci, Annulla, Mazzo, Opzioni, Esci), tutte le voci del dialogo *Opzioni* (1/3 carte, punteggio Standard/Vegas/Nessuno, partita a tempo, barra di stato, trascina contorno, cumula punteggio), scorciatoie da tastiera, regole, edge case e fisica della cascata finale.
   - Se non riesci a catturare screenshot della finestra GUI o hai dubbi su un dettaglio comportamentale, fermati e chiedimelo invece di indovinare.
   - Scrivi una `docs/SPEC_[SOLITARIO.md](http://SOLITARIO.md)` pignola e quantitativa.
2. \*\*Core deterministico (`src/core/solitaire/`):\*\* PRNG a 32-bit, shuffle, regole, punteggi Standard/Vegas, undo, timer e test Vitest completi.
3. \*\*Renderer Canvas 2D (`src/renderer/solitaire/`):\*\* mazzo/dorsi originali di default alle dimensioni esatte della spec, drag & drop fluido (inclusa modalità "Trascina contorno"), doppio clic, cascata finale e supporto touch mobile.
4. \*\*Shell Svelte 5 (`src/shell/`):\*\* barra del titolo, barra menu funzionante, dialoghi *Opzioni* e *Mazzo*, barra di stato inferiore attivabile/disattivabile (usando Svelte MCP).
5. \*\*BYOR (`src/pe/`):\*\* caricamento opzionale drag & drop di `cards.dll` lato client per sostituire al volo facce e dorsi delle carte.
6. \*\*Verifica finale look & feel:\*\* confronta la web app con gli screenshot temporanei in `.local/tmp/`, correggi ogni scostamento di layout/comportamento, verifica che `.local/tmp/` non sia tracciato e fai il commit finale su `feature/solitario`.

Fermati subito solo se incontri un problema grave, un dubbio sui vincoli legali o un blocco tecnico sulla cattura GUI. Vai tigre!



## Campo minato

Segui rigorosamente [AGENTS.md](http://AGENTS.md). Prima di toccare qualsiasi file, crea e spostati sul branch `feature/"nome-feature"` staccato da "dev"

Riferimento black-box locale (NON scrivere mai questo percorso nel repo, nei test o nei docs): `C:\Users\alex\Desktop\colline_source\winmine.exe`.

Lo spec risultante dovrà essere salvato in "docs/SPEC\_"NOME-GIOCO".md"

Obiettivo: costruire \*\*Campo minato\*\* in `colline` con fedeltà 1:1 su layout, proporzioni, colori, bordi, menu, barra del titolo/menu in alto, barra di stato in basso, opzioni di gioco (escluso il menu `?`/Help) e comportamento.

Attenzione al perimetro legale:

- Osservazione esclusivamente black-box (niente disassemblatori, hex dump o estrazione di asset nel repo).
- La grafica di default di carte e dorsi deve essere 100% originale/procedurale (disegnata in modo nitido e leggibile alle stesse identiche dimensioni in pixel); le grafiche originali vengono caricate solo opzionalmente via BYOR client-side dall'utente.

Procedi per milestone ordinate, facendo un commit pulito sul branch al termine di ogni milestone (solo dopo `npm run check`, `npm test`, `npm run build` e controllo `git status`):

1. \*\*Analisi black-box e Specifica:\*\*
   - Avvia l'eseguibile in modo non bloccante (e chiudilo al termine) per osservare e misurare in `.local/tmp/`: dimensioni finestra e tavolo, spaziature/compressione colonne, colori RGB, menu *Partita*, tutte le voci del dialogo *Opzioni* (1/3 carte, punteggio Standard/Vegas/Nessuno, partita a tempo, barra di stato, trascina contorno, cumula punteggio), scorciatoie da tastiera, regole, edge case e fisica della cascata finale.
   - Se non riesci a catturare screenshot della finestra GUI o hai dubbi su un dettaglio comportamentale, fermati e chiedimelo invece di indovinare.
   - Scrivi una `docs/SPEC_*.md` pignola e quantitativa.
2. \*\*Core deterministico (`src/core/NOME-GIOCO/`):\*\* 
3. \*\*Renderer Canvas 2D (`src/renderer/NOME-GIOCO/`):\*\* mazzo/dorsi originali di default alle dimensioni esatte della spec, drag & drop fluido (inclusa modalità "Trascina contorno"), doppio clic, cascata finale e supporto touch mobile.
4. \*\*Shell Svelte 5 (`src/shell/`):\*\* barra del titolo, barra menu funzionante, dialoghi *Opzioni* e *Mazzo*, barra di stato inferiore attivabile/disattivabile (usando Svelte MCP).
5. \*\*BYOR (`src/pe/`):\*\* caricamento opzionale drag & drop di `cards.dll` lato client per sostituire al volo facce e dorsi delle carte (se sono presenti carte o asset dalla libreria).
6. \*\*Verifica finale look & feel:\*\* confronta la web app con gli screenshot temporanei in `.local/tmp/`, correggi ogni scostamento di layout/comportamento, verifica che `.local/tmp/` non sia tracciato e fai il commit finale sul branch di riferimento

Fermati subito solo se incontri un problema grave, un dubbio sui vincoli legali o un blocco tecnico sulla cattura GUI. 

Vai tigre!