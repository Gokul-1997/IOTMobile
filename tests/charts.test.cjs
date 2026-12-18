const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, dependencies = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React,
  } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (!(name in dependencies)) throw new Error('Unexpected dependency ' + name);
    return dependencies[name];
  }, module, module.exports);
  return module.exports;
}

const user = { id: 8, company_id: 5, plant_id: 9, auth_revision: 3,
  roles: ['SUPERVISOR'], permissions: ['page:charts:view', 'page:assistant:view'] };
const sample = { type: 'line', by: 'day', title: 'Production', subtitle: 'This week', source: 'Production report',
  categories: ['Mon', 'Tue', 'Wed'], unit: 'pcs', series: [{ name: 'Parts', values: [0, null, 12] }] };

function fixture() {
  const data = new Map();
  const storage = {
    getItemAsync: async key => data.get(key),
    setItemAsync: async (key, value) => { data.set(key, value); },
    deleteItemAsync: async key => data.delete(key),
  };
  return { data, ...load('src/store/chartLibrary.ts', {
    'react-native': { Platform: { OS: 'android' } }, 'expo-secure-store': storage,
  }) };
}

test('chart requests use authenticated metadata and machine filters, with cancellation and optional shift', async () => {
  const calls = [];
  const api = load('src/api/chart.ts', { './client': { apiClient: { get: async (url, options) => {
    calls.push({ url, ...options });
    return { data: { data: url === '/charts/meta' ? { machines: [] } : { hourlyCount: [] } } };
  } } } });
  const { signal } = new AbortController();
  assert.deepEqual(await api.getChartMeta(signal), { machines: [] });
  for (const shift of [undefined, 998]) {
    assert.deepEqual(await api.getHourlyProduction(21, shift, '2026-12-16', signal), { hourlyCount: [] });
  }
  assert.deepEqual(calls[0], { url: '/charts/meta', signal });
  assert.deepEqual(calls.slice(1), [undefined, 998].map(shift_id => ({
    url: '/charts/data', signal, params: { machine_id: 21, shift_id, date: '2026-12-16' },
  })));
});

test('shift dates follow IST at midnight and reject missing, impossible and future days', () => {
  const { shiftDay, validDay } = fixture();
  const midnight = Date.parse('2026-12-16T18:30:00Z');
  assert.equal(shiftDay(0, midnight), '2026-12-17');
  assert.equal(shiftDay(-1, midnight), '2026-12-16');
  assert.equal(shiftDay(0, midnight - 1), '2026-12-16');
  for (const day of ['', '12-11-2026', '2026-12-18', '2026-02-29', '2026-02-31', '2026-13-01']) {
    assert.equal(validDay(day, '2026-12-17'), false);
  }
  assert.equal(validDay('2024-02-29', '2026-12-17'), true);
});

test('manual charts preserve overnight order, real zeroes and cumulative output', () => {
  const { productionChart, chartTypes } = fixture();
  const rows = [{ hour: '22:00', produced: 4 }, { hour: '23:00', produced: 0 }, { hour: '00:00', produced: 7 }];
  const make = (rows, cumulative = false) => productionChart(rows, 'M1', 'Night', '2026-12-16', cumulative);
  assert.deepEqual(make(rows).categories, ['22:00', '23:00', '00:00 +1']);
  assert.deepEqual(make(rows).series[0].values, [4, 0, 7]);
  assert.deepEqual(make(rows, true).series[0].values, [4, 4, 11]);
  assert.deepEqual(chartTypes(make(rows, true)), ['bar', 'line']);
  assert.equal(make([]), null);
  assert.equal(make([{ hour: '15:00', produced: null }]), null);
});

test('charts retain only supported type and data combinations', () => {
  const { validChart, chartTypes } = fixture();
  assert.deepEqual(chartTypes(sample), ['bar', 'line', 'donut']);
  assert.equal(validChart(sample), true);
  assert.equal(validChart({ ...sample, by: 'machine' }), false);
  assert.equal(validChart({ ...sample, type: 'donut', series: [sample.series[0], sample.series[0]] }), false);
  for (const values of [[null, null, null], [1, 2, '3'], [1], [0, 0, Infinity], [0, 0, NaN]]) {
    assert.equal(validChart({ ...sample, series: [{ name: 'Parts', values }] }), false);
  }
  assert.deepEqual(chartTypes({ ...sample, by: 'machine', series: [{ name: 'Parts', values: [4, -1, 8] }] }), ['bar']);
});

test('concurrent saves both survive, edits preserve numbers and source, removal updates subscribers', async () => {
  const f = fixture();
  let events = 0;
  const unsubscribe = f.onChartsChanged(() => events++);
  await Promise.all([f.createChart(user, sample, 'ai'), f.createChart(user, { ...sample, title: 'Custom' }, 'manual', 'berry')]);
  const [manual, ai] = await f.loadCharts(user);
  assert.equal(manual.palette, 'berry');
  assert.equal(ai.origin, 'ai');
  await f.editChart(user, ai.id, { title: '  New title ', type: 'bar', palette: 'teal', source: 'Wrong', series: [] });
  const edited = (await f.loadCharts(user))[1];
  assert.deepEqual(edited.chart, { ...sample, type: 'bar', title: 'New title' });
  assert.equal(edited.palette, 'teal');
  await f.editChart(user, manual.id, null);
  assert.deepEqual(await f.loadCharts(user), [edited]);
  assert.equal(events, 4);
  unsubscribe();
  await f.editChart(user, ai.id, null);
  assert.equal(events, 4);
  assert.deepEqual(await f.loadCharts(user), []);
});

test('another company, plant, user or grant scope cannot read, edit or remove snapshots', async () => {
  const f = fixture();
  await f.createChart(user, sample, 'ai');
  const [entry] = await f.loadCharts(user);
  for (const patch of [{ id: 9 }, { company_id: 6 }, { plant_id: 8 }, { auth_revision: 4 },
    { roles: [] }, { permissions: [] }, { company_permissions: [] }]) {
    const other = { ...user, ...patch };
    assert.deepEqual(await f.loadCharts(other), []);
    await assert.rejects(f.editChart(other, entry.id, null));
    await assert.rejects(f.editChart(other, entry.id, { title: 'Wrong', type: 'bar', palette: 'teal' }));
  }
  assert.deepEqual(await f.loadCharts({ ...user, permissions: [...user.permissions].reverse() }), [entry]);
});

test('an index write failure rolls back the entry and subsequent saves still work', async () => {
  const f = fixture();
  const write = f.data.set.bind(f.data);
  f.data.set = (key, value) => {
    if (key === 'charts.v1.5.9.8') throw Error('Full');
    write(key, value);
  };
  await assert.rejects(f.createChart(user, sample, 'ai'));
  assert.equal(f.data.size, 0);
  f.data.set = write;
  await f.createChart(user, sample, 'manual');
  assert.equal((await f.loadCharts(user)).length, 1);
});
