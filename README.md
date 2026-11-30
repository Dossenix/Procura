# Calcolo Pulizia Fedina

Web app statica per sommare fatture, applicare una percentuale di pulizia e calcolare il compenso della procura. Non richiede installazione, account o connessione internet.

## Funzionalità

- Inserimento di fatture singole o tramite importi rapidi
- Rimozione delle singole fatture e azzeramento dell’elenco
- Livelli di pulizia del 25%, 50%, 75% e 100%
- Riepilogo aggiornato in tempo reale
- Compenso della procura calcolato al 25% sul totale maggiorato
- Cronologia persistente salvata esclusivamente nel browser
- Ripristino ed eliminazione dei calcoli precedenti
- Esportazione della cronologia in formato CSV
- Copia del riepilogo negli appunti
- Tema chiaro e scuro
- Interfaccia responsive e accessibile
- Funzionamento completamente offline

## Formula

```text
Totale maggiorato = Totale fatture × (1 + percentuale pulizia)
Compenso = Totale maggiorato × 25%
Totale finale = Totale maggiorato + Compenso
```

### Esempio

Con fatture per **10.000 $** e pulizia al **50%**:

- Totale maggiorato: 15.000 $
- Compenso del 25%: 3.750 $
- Totale finale: **18.750 $**

## Utilizzo

Apri `index.html` in un browser oppure visita:

[https://dossenix.github.io/Procura/](https://dossenix.github.io/Procura/)

I calcoli precedenti mantengono importi e quota originali; ripristinandoli, il riepilogo viene ricalcolato con la quota attuale del 25%. Anche il CSV riporta la percentuale applicata a ogni operazione.

La cronologia usa `localStorage`: i dati restano sul dispositivo e non vengono inviati a servizi esterni.

---

Creato da Dossenix.
