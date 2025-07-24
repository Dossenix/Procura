let fatture = [];

function aggiungiFattura() {
  const input = document.getElementById("fatturaInput");
  const valore = parseFloat(input.value);
  if (!isNaN(valore) && valore > 0) {
    fatture.push(valore);
    input.value = "";
    aggiornaListaFatture();
  }
}

function aggiornaListaFatture() {
  const somma = fatture.reduce((a, b) => a + b, 0);
  document.getElementById("listaFatture").innerHTML = "Totale Fatture: " + somma.toLocaleString() + "$";
}

function calcolaTotale() {
  const base = fatture.reduce((a, b) => a + b, 0);
  const percentuale = parseInt(document.getElementById("percentualePulizia").value);
  const totalePulizia = base * (1 + percentuale / 100);
  const compenso = totalePulizia * 0.10;
  const fatturaTotale = totalePulizia + compenso;

  document.getElementById("risultato").innerHTML = `
    <p>🧾 Fattura Totale: ${fatturaTotale.toFixed(2)}$</p>
    <p>🤝 Compenso Procuratore (10%): ${compenso.toFixed(2)}$</p>
  `;

  const cronologia = document.getElementById("cronologia");
  const voce = document.createElement("li");
  voce.textContent = `Pulizia ${percentuale}% - Fattura: ${fatturaTotale.toFixed(2)}$ (Compenso: ${compenso.toFixed(2)}$)`;
  cronologia.prepend(voce);
}

function azzeraCalcolo() {
  fatture = [];
  document.getElementById("listaFatture").innerHTML = "";
  document.getElementById("risultato").innerHTML = "";
}

function azzeraCronologia() {
  document.getElementById("cronologia").innerHTML = "";
}
