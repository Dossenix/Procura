const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadApp(history = []) {
  const nodes = new Map();
  function node() { return { dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, replaceChildren() {}, setAttribute() {}, focus() {}, scrollIntoView() {}, click() {} }; }
  const storage = new Map([['procura-calculation-history-v2', JSON.stringify(history)]]);
  const context = vm.createContext({
    document: { documentElement: node(), getElementById(id) { if (!nodes.has(id)) nodes.set(id, node()); return nodes.get(id); }, querySelectorAll: () => [], querySelector: () => node(), createElement: node, createDocumentFragment: node },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    requestAnimationFrame: fn => fn(), setTimeout: () => 1, clearTimeout() {}, Blob,
    URL: { createObjectURL(blob) { context.exportedBlob = blob; return 'blob:test'; }, revokeObjectURL() {} }
  });
  // Exercise the actual app functions without browser event registration.
  const source = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');
  vm.runInContext(source.slice(0, source.indexOf('elements.invoiceForm.addEventListener')), context);
  return { run: code => vm.runInContext(code, context), context, storage };
}

const legacy = { id: 'old', createdAt: '2026-01-01T12:00:00Z', invoices: [10000], invoiceCount: 1, cleaningRate: 50, base: 10000, markup: 5000, subtotal: 15000, fee: 1500, total: 16500 };

test('25% commission is applied after each cleaning level', () => {
  const { run } = loadApp();
  run('state.invoices = [{ amount: 4000 }, { amount: 6000 }]');
  for (const [rate, fee, total] of [[25, 3125, 15625], [50, 3750, 18750], [75, 4375, 21875], [100, 5000, 25000]]) {
    run('state.cleaningRate = ' + rate);
    assert.equal(run('calculateValues().fee'), fee);
    assert.equal(run('calculateValues().total'), total);
  }
});

test('empty and decimal invoices calculate correctly', () => {
  const { run } = loadApp();
  assert.equal(run('calculateValues().total'), 0);
  run('state.invoices = [{ amount: 12.8 }]; state.cleaningRate = 25');
  assert.equal(run('calculateValues().total'), 20);
});

test('new records persist 25% and copied summary shows the correct total', () => {
  const { run, storage } = loadApp();
  run('state.invoices = [{ amount: 10000 }]; state.cleaningRate = 50; saveCalculation()');
  const [record] = JSON.parse(storage.get('procura-calculation-history-v2'));
  assert.equal(record.compensationRate, 0.25);
  assert.equal(record.total, 18750);
  assert.match(run('buildSummaryText()'), /Quota procura \(25%\): 3\.?750,00/);
  assert.match(run('buildSummaryText()'), /18.750,00/);
});

test('old records retain 10% amounts; restoring recalculates at 25%', () => {
  const { run } = loadApp([legacy]);
  assert.equal(run('formatCompensationRate(state.history[0])'), '10%');
  run('restoreHistoryRecord("old")');
  assert.equal(run('calculateValues().total'), 18750);
  assert.equal(run('state.history[0].total'), 16500);
});

test('CSV distinguishes historical and current commission rates', async () => {
  const { run, context } = loadApp([legacy]);
  run('state.invoices = [{ amount: 10000 }]; state.cleaningRate = 50; saveCalculation(); exportHistory()');
  const csv = await context.exportedBlob.text();
  assert.match(csv, /"25%";"3750.00";"18750.00"/);
  assert.match(csv, /"10%";"1500.00";"16500.00"/);
});
