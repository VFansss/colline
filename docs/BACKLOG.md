# BACKLOG

- [ ] Crea "barra delle applicazioni".
  - Una finestra per ogni gioco. Se il gioco viene chiuso, permetti di "riaprirlo" cliccando sulla barra delle applicazioni
  - Crea un "mini-framework" per poter gestire i giochi (aggiungerli, principalmente) con poco sforzo, senza duplicare codice
- [ ] LocalStorage
  - Utilizzare il LS come memoria per le impostazioni
    - Usare una dir globale per i settings dell'interfaccia/applicazione
    - Usare sottodir, una per gioco, per i settings del gioco stesso
- [ ] Implementa "Campo minato"
  - [ ] Implementa "Prato fiorito" come nuovo titolo nei nostri menu
    - Condividi le risorse, non duplicare fisicamente asset o altro
- [ ] Implementare "Freecell"
- [ ] Implementare "Hearts"
- [ ] Implementare "Spider"

## Bugfix

- [x] Allo scattare di ogni secondi, le picklist selezionate in solitario-opzioni si "resettano". Controllare event loop