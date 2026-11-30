"use strict";

const STORAGE_KEYS = {
  history: "procura-calculation-history-v2",
  theme: "procura-theme"
};

const MAX_HISTORY_ITEMS = 50;
const COMPENSATION_RATE = 0.25;

const state = {
  invoices: [],
  cleaningRate: 25,
  history: loadHistory()
};

const currencyFormatter = new Intl.NumberFormat("it-IT", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const dateFormatter = new Intl.DateTimeFormat("it-IT", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

const elements = {
  root: document.documentElement,
  invoiceForm: document.getElementById("invoiceForm"),
  invoiceInput: document.getElementById("fatturaInput"),
  invoiceError: document.getElementById("invoiceError"),
  invoiceList: document.getElementById("listaFatture"),
  invoiceEmpty: document.getElementById("invoiceEmpty"),
  invoiceCount: document.getElementById("invoiceCount"),
  baseTotal: document.getElementById("baseTotal"),
  clearInvoices: document.getElementById("clearInvoices"),
  cleaningOptions: document.querySelectorAll('input[name="pulizia"]'),
  resultCard: document.getElementById("resultCard"),
  grandTotal: document.getElementById("grandTotal"),
  summaryCaption: document.getElementById("summaryCaption"),
  summaryBase: document.getElementById("summaryBase"),
  summaryRate: document.getElementById("summaryRate"),
  summaryMarkup: document.getElementById("summaryMarkup"),
  summarySubtotal: document.getElementById("summarySubtotal"),
  summaryFee: document.getElementById("summaryFee"),
  calculateButton: document.getElementById("calculateButton"),
  copyButton: document.getElementById("copyButton"),
  saveFeedback: document.getElementById("saveFeedback"),
  historyList: document.getElementById("cronologia"),
  historyEmpty: document.getElementById("historyEmpty"),
  historyCount: document.getElementById("historyCount"),
  clearHistory: document.getElementById("clearHistory"),
  exportHistory: document.getElementById("exportHistory"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  toast: document.getElementById("toast")
};

let toastTimer;
let clearHistoryTimer;

function formatCurrency(value) {
  return `${currencyFormatter.format(value)} $`;
}

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function calculateValues() {
  const base = state.invoices.reduce((total, invoice) => total + invoice.amount, 0);
  const markup = base * (state.cleaningRate / 100);
  const subtotal = base + markup;
  const fee = subtotal * COMPENSATION_RATE;

  return {
    base,
    markup,
    subtotal,
    fee,
    total: subtotal + fee
  };
}

function pluralize(count, singular, plural) {
  return count === 1 ? singular : plural;
}

function showInvoiceError(message) {
  elements.invoiceError.textContent = message;
  elements.invoiceInput.setAttribute("aria-invalid", message ? "true" : "false");
}

function addInvoice(amount) {
  if (!Number.isFinite(amount) || amount <= 0) {
    showInvoiceError("Inserisci un importo maggiore di zero.");
    elements.invoiceInput.focus();
    return;
  }

  state.invoices.push({ id: createId(), amount });
  showInvoiceError("");
  elements.invoiceInput.value = "";
  renderInvoices();
  renderSummary();
  elements.invoiceInput.focus();
}

function removeInvoice(id) {
  const invoice = state.invoices.find((item) => item.id === id);
  state.invoices = state.invoices.filter((item) => item.id !== id);
  renderInvoices();
  renderSummary();

  if (invoice) {
    showToast(`Fattura da ${formatCurrency(invoice.amount)} rimossa`);
  }
}

function renderInvoices() {
  elements.invoiceList.replaceChildren();
  const fragment = document.createDocumentFragment();

  state.invoices.forEach((invoice, index) => {
    const item = document.createElement("li");
    item.className = "invoice-item";

    const info = document.createElement("div");
    info.className = "invoice-info";

    const indexLabel = document.createElement("span");
    indexLabel.textContent = `Fattura ${String(index + 1).padStart(2, "0")}`;

    const amount = document.createElement("strong");
    amount.textContent = formatCurrency(invoice.amount);

    const removeButton = document.createElement("button");
    removeButton.className = "remove-button";
    removeButton.type = "button";
    removeButton.dataset.removeInvoice = invoice.id;
    removeButton.setAttribute("aria-label", `Rimuovi fattura ${index + 1}`);
    removeButton.innerHTML = '<span aria-hidden="true">×</span><span>Rimuovi</span>';

    info.append(indexLabel, amount);
    item.append(info, removeButton);
    fragment.append(item);
  });

  elements.invoiceList.append(fragment);

  const count = state.invoices.length;
  const total = calculateValues().base;
  elements.invoiceEmpty.hidden = count > 0;
  elements.invoiceCount.textContent = `${count} ${pluralize(count, "fattura", "fatture")}`;
  elements.baseTotal.textContent = formatCurrency(total);
  elements.clearInvoices.disabled = count === 0;
}

function renderSummary() {
  const values = calculateValues();
  const hasInvoices = state.invoices.length > 0;

  elements.summaryBase.textContent = formatCurrency(values.base);
  elements.summaryRate.textContent = `${state.cleaningRate}%`;
  elements.summaryMarkup.textContent = formatCurrency(values.markup);
  elements.summarySubtotal.textContent = formatCurrency(values.subtotal);
  elements.summaryFee.textContent = formatCurrency(values.fee);
  elements.grandTotal.textContent = formatCurrency(values.total);
  elements.summaryCaption.textContent = hasInvoices
    ? `${state.invoices.length} ${pluralize(state.invoices.length, "fattura inclusa", "fatture incluse")} · Pulizia ${state.cleaningRate}%`
    : "Aggiungi almeno una fattura per iniziare";
  elements.calculateButton.disabled = !hasInvoices;
  elements.copyButton.disabled = !hasInvoices;
  elements.resultCard.classList.toggle("has-values", hasInvoices);
  elements.saveFeedback.textContent = "";
}

function saveCalculation() {
  if (state.invoices.length === 0) {
    showInvoiceError("Aggiungi almeno una fattura prima di calcolare.");
    elements.invoiceInput.focus();
    return;
  }

  const values = calculateValues();
  const record = {
    id: createId(),
    createdAt: new Date().toISOString(),
    invoices: state.invoices.map((invoice) => invoice.amount),
    invoiceCount: state.invoices.length,
    cleaningRate: state.cleaningRate,
    compensationRate: COMPENSATION_RATE,
    ...values
  };

  state.history.unshift(record);
  state.history = state.history.slice(0, MAX_HISTORY_ITEMS);
  persistHistory();
  renderHistory();

  elements.saveFeedback.textContent = "Calcolo salvato nella cronologia.";
  elements.resultCard.classList.remove("result-pulse");
  requestAnimationFrame(() => elements.resultCard.classList.add("result-pulse"));
  showToast("Calcolo completato e salvato");
}

function formatCompensationRate(record) {
  // Older records used 10%; preserve their original amounts.
  return `${(record.compensationRate ?? 0.1) * 100}%`;
}

function buildHistoryItem(record) {
  const item = document.createElement("li");
  item.className = "history-item";

  const top = document.createElement("div");
  top.className = "history-item-top";

  const titleWrap = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = `Pulizia ${record.cleaningRate}%`;
  const time = document.createElement("time");
  time.dateTime = record.createdAt;
  time.textContent = dateFormatter.format(new Date(record.createdAt));
  titleWrap.append(title, time);

  const total = document.createElement("strong");
  total.className = "history-total";
  total.textContent = formatCurrency(record.total);
  top.append(titleWrap, total);

  const details = document.createElement("div");
  details.className = "history-details";
  const detailValues = [
    `${record.invoiceCount} ${pluralize(record.invoiceCount, "fattura", "fatture")}`,
    `Base ${formatCurrency(record.base)}`,
    `Quota procura ${formatCompensationRate(record)}: ${formatCurrency(record.fee)}`
  ];
  detailValues.forEach((value) => {
    const detail = document.createElement("span");
    detail.textContent = value;
    details.append(detail);
  });

  const actions = document.createElement("div");
  actions.className = "history-item-actions";

  const restore = document.createElement("button");
  restore.type = "button";
  restore.dataset.restoreHistory = record.id;
  restore.textContent = "Ripristina calcolo";

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "danger-text";
  remove.dataset.removeHistory = record.id;
  remove.textContent = "Elimina";

  actions.append(restore, remove);
  item.append(top, details, actions);
  return item;
}

function renderHistory() {
  elements.historyList.replaceChildren();
  const fragment = document.createDocumentFragment();
  state.history.forEach((record) => fragment.append(buildHistoryItem(record)));
  elements.historyList.append(fragment);

  const count = state.history.length;
  elements.historyEmpty.hidden = count > 0;
  elements.historyCount.textContent = `${count} ${pluralize(count, "operazione", "operazioni")}`;
  elements.clearHistory.disabled = count === 0;
  elements.exportHistory.disabled = count === 0;

  if (clearHistoryTimer) {
    clearTimeout(clearHistoryTimer);
    clearHistoryTimer = undefined;
  }
  elements.clearHistory.dataset.confirm = "false";
  elements.clearHistory.textContent = "Elimina tutto";
}

function restoreHistoryRecord(id) {
  const record = state.history.find((item) => item.id === id);
  if (!record) return;

  state.invoices = record.invoices.map((amount) => ({ id: createId(), amount }));
  state.cleaningRate = record.cleaningRate;

  const selectedOption = document.querySelector(
    `input[name="pulizia"][value="${record.cleaningRate}"]`
  );
  if (selectedOption) selectedOption.checked = true;

  renderInvoices();
  renderSummary();
  document.getElementById("calcolatore").scrollIntoView({ behavior: "smooth" });
  showToast("Calcolo ripristinato con quota procura al 25%");
}

function removeHistoryRecord(id) {
  state.history = state.history.filter((item) => item.id !== id);
  persistHistory();
  renderHistory();
  showToast("Operazione eliminata");
}

function requestClearHistory() {
  if (elements.clearHistory.dataset.confirm !== "true") {
    elements.clearHistory.dataset.confirm = "true";
    elements.clearHistory.textContent = "Conferma eliminazione";
    clearHistoryTimer = setTimeout(() => {
      elements.clearHistory.dataset.confirm = "false";
      elements.clearHistory.textContent = "Elimina tutto";
    }, 4000);
    return;
  }

  state.history = [];
  persistHistory();
  renderHistory();
  showToast("Cronologia eliminata");
}

function persistHistory() {
  try {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
  } catch {
    elements.saveFeedback.textContent = "Impossibile salvare la cronologia su questo dispositivo.";
  }
}

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || "[]");
    const allowedRates = [25, 50, 75, 100];
    const numericFields = ["invoiceCount", "base", "markup", "subtotal", "fee", "total"];

    return Array.isArray(saved)
      ? saved.filter((item) =>
          item &&
          typeof item.id === "string" &&
          !Number.isNaN(Date.parse(item.createdAt)) &&
          allowedRates.includes(item.cleaningRate) &&
          numericFields.every((field) => Number.isFinite(item[field])) &&
          Array.isArray(item.invoices) &&
          item.invoices.every((amount) => Number.isFinite(amount) && amount > 0)
        )
      : [];
  } catch {
    return [];
  }
}

function buildSummaryText() {
  const values = calculateValues();
  return [
    "Riepilogo Calcolo Pulizia Fedina",
    `Fatture (${state.invoices.length}): ${formatCurrency(values.base)}`,
    `Maggiorazione (${state.cleaningRate}%): ${formatCurrency(values.markup)}`,
    `Totale maggiorato: ${formatCurrency(values.subtotal)}`,
    `Quota procura (${COMPENSATION_RATE * 100}%): ${formatCurrency(values.fee)}`,
    `Totale finale: ${formatCurrency(values.total)}`
  ].join("\n");
}

async function copySummary() {
  const text = buildSummaryText();

  try {
    await navigator.clipboard.writeText(text);
    showToast("Riepilogo copiato");
  } catch {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.setAttribute("readonly", "");
    textArea.className = "clipboard-fallback";
    document.body.append(textArea);
    textArea.select();
    document.execCommand("copy");
    textArea.remove();
    showToast("Riepilogo copiato");
  }
}

function exportHistory() {
  const headers = [
    "Data",
    "Numero fatture",
    "Totale fatture",
    "Pulizia",
    "Maggiorazione",
    "Totale maggiorato",
    "Quota procura (%)",
    "Compenso",
    "Totale finale"
  ];
  const rows = state.history.map((record) => [
    dateFormatter.format(new Date(record.createdAt)),
    record.invoiceCount,
    record.base.toFixed(2),
    `${record.cleaningRate}%`,
    record.markup.toFixed(2),
    record.subtotal.toFixed(2),
    formatCompensationRate(record),
    record.fee.toFixed(2),
    record.total.toFixed(2)
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";"))
    .join("\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cronologia-pulizia-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Cronologia esportata");
}

function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 2600);
}

function applyTheme(theme) {
  elements.root.dataset.theme = theme;
  elements.themeIcon.textContent = theme === "dark" ? "☼" : "☾";
  elements.themeToggle.setAttribute(
    "aria-label",
    theme === "dark" ? "Attiva tema chiaro" : "Attiva tema scuro"
  );
  document.querySelector('meta[name="theme-color"]').content =
    theme === "dark" ? "#0b1220" : "#f4f6f3";
}

function initializeTheme() {
  let savedTheme;
  try {
    savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  } catch {
    savedTheme = null;
  }

  const preferredTheme = window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
  applyTheme(savedTheme === "light" || savedTheme === "dark" ? savedTheme : preferredTheme);
}

elements.invoiceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addInvoice(elements.invoiceInput.valueAsNumber);
});

elements.invoiceInput.addEventListener("input", () => showInvoiceError(""));

document.querySelector(".quick-add").addEventListener("click", (event) => {
  const button = event.target.closest("[data-quick-amount]");
  if (!button) return;
  addInvoice(Number(button.dataset.quickAmount));
});

elements.invoiceList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-invoice]");
  if (button) removeInvoice(button.dataset.removeInvoice);
});

elements.clearInvoices.addEventListener("click", () => {
  state.invoices = [];
  renderInvoices();
  renderSummary();
  showToast("Elenco fatture svuotato");
});

elements.cleaningOptions.forEach((option) => {
  option.addEventListener("change", () => {
    state.cleaningRate = Number(option.value);
    renderSummary();
  });
});

elements.calculateButton.addEventListener("click", saveCalculation);
elements.copyButton.addEventListener("click", copySummary);
elements.exportHistory.addEventListener("click", exportHistory);
elements.clearHistory.addEventListener("click", requestClearHistory);

elements.historyList.addEventListener("click", (event) => {
  const restoreButton = event.target.closest("[data-restore-history]");
  const removeButton = event.target.closest("[data-remove-history]");
  if (restoreButton) restoreHistoryRecord(restoreButton.dataset.restoreHistory);
  if (removeButton) removeHistoryRecord(removeButton.dataset.removeHistory);
});

elements.themeToggle.addEventListener("click", () => {
  const nextTheme = elements.root.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  try {
    localStorage.setItem(STORAGE_KEYS.theme, nextTheme);
  } catch {
    // Il tema resta comunque attivo per la sessione corrente.
  }
});

document.querySelectorAll("[data-compensation-rate]").forEach((label) => {
  label.textContent = `${COMPENSATION_RATE * 100}%`;
});

initializeTheme();
renderInvoices();
renderSummary();
renderHistory();
