import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { AuthUser } from '../types/auth';
import type { ChartSnapshot, HourlyProductionPoint, SavedChart } from '../types/chart';

export const chartPrompt = 'Show a bar chart of parts by machine for yesterday.';
export const chartPalettes = ['indigo', 'teal', 'berry'] as const;

// The production endpoint uses the shift start date in India, even for
// overnight shifts and when the viewer is in another time zone.
export function shiftDay(offset = 0, now = Date.now()) {
  return new Date(now + 330 * 60000 + offset * 86400000).toISOString().slice(0, 10);
}

export function validDay(day: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today || day.startsWith('0000')) return false;
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

export function productionChart(rows: HourlyProductionPoint[], machine: string, shift: string,
  date: string, cumulative: boolean): ChartSnapshot | null {
  if (!Array.isArray(rows) || !rows.length || rows.some(row => !Number.isFinite(row?.produced)
      || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.hour))) return null;
  let total = 0, overnight = false;
  const title = cumulative ? 'Cumulative parts' : 'Parts by hour';
  return {
    title, cumulative, type: cumulative ? 'line' : 'bar', by: 'hour', source: 'Hourly production', unit: 'pcs',
    subtitle: [machine, shift, date + ' IST'].join(' · '),
    categories: rows.map(({ hour }, i) => {
      if (i > 0 && hour < rows[i - 1].hour) overnight = true;
      return overnight ? hour + ' +1' : hour;
    }),
    series: [{ name: cumulative ? title : 'Parts', values: rows.map(({ produced }) => {
      total += produced;
      return cumulative ? total : produced;
    }) }],
  };
}

// Native snapshots live in secure storage. The browser preview only retains
// a tab's session, avoiding permanent unencrypted copies of production data.
const storage = Platform.OS === 'web' ? {
  read: async (key: string) => window.sessionStorage.getItem(key),
  write: async (key: string, value: string) => window.sessionStorage.setItem(key, value),
  remove: async (key: string) => window.sessionStorage.removeItem(key),
} : {
  read: SecureStore.getItemAsync,
  write: SecureStore.setItemAsync,
  remove: SecureStore.deleteItemAsync,
};

export function chartScope(user: AuthUser): string {
  return JSON.stringify([user.company_id, user.plant_id, user.id, user.auth_revision, user.is_snt_super,
    [...(user.roles ?? [])].sort(), [...(user.permissions ?? [])].sort(),
    Array.isArray(user.company_permissions) ? [...user.company_permissions].sort() : user.company_permissions]);
}

export function chartTypes(chart: ChartSnapshot): ChartSnapshot['type'][] {
  const choices: ChartSnapshot['type'][] = ['bar'];
  if (chart.by === 'day' || chart.by === 'hour') choices.push('line');
  if (!chart.cumulative && chart.series.length === 1 && chart.categories.length <= 12 &&
      chart.series[0].values.every(v => v === null || v >= 0)) choices.push('donut');
  return choices;
}

export function validChart(value: unknown): value is ChartSnapshot {
  const chart = value as ChartSnapshot;
  return !!chart && [chart.title, chart.subtitle, chart.by, chart.source, chart.unit]
    .every(field => typeof field === 'string' && field.length <= 240) && !!chart.title.trim()
    && Array.isArray(chart.categories) && chart.categories.length > 0 && chart.categories.length <= 48
    && chart.categories.every(label => typeof label === 'string' && label.length <= 160)
    && Array.isArray(chart.series) && chart.series.length > 0 && chart.series.length <= 4
    && chart.series.every(s => typeof s?.name === 'string' && s.name.length <= 160 &&
      Array.isArray(s.values) && s.values.length === chart.categories.length &&
      s.values.every(n => n === null || Number.isFinite(n)))
    && chart.series.some(s => s.values.some(n => n !== null))
    && chartTypes(chart).includes(chart.type);
}

const listeners = new Set<() => void>();
export function onChartsChanged(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Serialize edits, AI completions and reads so simultaneous saves cannot
// overwrite one another. A rejected write must not poison subsequent reads.
let pending: Promise<unknown> = Promise.resolve();
function serialized<T>(work: () => Promise<T>): Promise<T> {
  const next = pending.then(work, work);
  pending = next.catch(() => {});
  return next;
}

function indexKey(user: AuthUser) {
  const ids = [user.company_id, user.plant_id, user.id].map(id => id == null ? '' : String(id));
  if (ids.some(id => !/^[a-zA-Z0-9_-]*$/.test(id)) || !ids[2]) throw new Error('Invalid chart account.');
  return 'charts.v1.' + ids.join('.');
}

async function readIds(key: string): Promise<string[]> {
  const ids = JSON.parse(await storage.read(key) ?? '[]');
  if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id))) {
    throw new Error('Invalid chart index.');
  }
  return ids;
}

async function readEntry(key: string, id: string, scope: string): Promise<SavedChart | null> {
  const value = await storage.read(key + '.' + id);
  if (!value) return null;
  const { owner, entry } = JSON.parse(value);
  return owner === scope && entry?.id === id && Number.isFinite(entry.createdAt)
    && ['ai', 'manual'].includes(entry.origin) && chartPalettes.includes(entry.palette)
    && validChart(entry.chart) ? entry : null;
}

export function loadCharts(user: AuthUser): Promise<SavedChart[]> {
  return serialized(async () => {
    const key = indexKey(user), scope = chartScope(user);
    const records = await Promise.all((await readIds(key)).map(id => readEntry(key, id, scope)));
    return records.filter((record): record is SavedChart => record !== null);
  });
}

export function createChart(user: AuthUser, chart: ChartSnapshot, origin: SavedChart['origin'],
  palette: SavedChart['palette'] = 'indigo') {
  return serialized(async () => {
    if (!validChart(chart) || !chartPalettes.includes(palette)) throw new Error('Invalid chart.');
    const key = indexKey(user), ids = await readIds(key);
    const createdAt = Date.now();
    const id = createdAt.toString(36) + '-' + Math.random().toString(36).slice(2);
    const entry: SavedChart = { id, createdAt, chart, origin, palette };
    await storage.write(key + '.' + id, JSON.stringify({ owner: chartScope(user), entry }));
    try {
      await storage.write(key, JSON.stringify([id, ...ids]));
    } catch (error) {
      await storage.remove(key + '.' + id);
      throw error;
    }
    listeners.forEach(listener => listener());
  });
}

// Only presentation may be changed. Read the original numbers and source
// from the authenticated account's entry, even if an editor is stale.
export function editChart(user: AuthUser, id: string, edits: {
  title: string; type: ChartSnapshot['type']; palette: SavedChart['palette'];
} | null) {
  return serialized(async () => {
    const key = indexKey(user), owner = chartScope(user), ids = await readIds(key);
    const entry = ids.includes(id) && await readEntry(key, id, owner);
    if (!entry) throw new Error('Chart unavailable.');
    if (edits) {
      entry.chart = { ...entry.chart, type: edits.type, title: edits.title.trim() };
      entry.palette = edits.palette;
      if (!validChart(entry.chart) || !chartPalettes.includes(edits.palette)) throw new Error('Invalid chart.');
      await storage.write(key + '.' + id, JSON.stringify({ owner, entry }));
    } else {
      await storage.remove(key + '.' + id);
      await storage.write(key, JSON.stringify(ids.filter(keyId => keyId !== id)));
    }
    listeners.forEach(listener => listener());
  });
}
