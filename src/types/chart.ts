// Mirrors Backend/src/charts/charts.service.js exports.getChartData
export interface HourlyProductionPoint {
  hour: string; // "HH:MM"
  produced: number;
}

export interface ChartDataResponse {
  hourlyCount: HourlyProductionPoint[];
  totalProduced: number;
}

export interface ChartMeta {
  machines: { id: number; machine_serial_no: string }[];
  shifts: { id: number; shift_name: string | null; shift_code: string }[];
}

// Backend/src/assistant/assistant.charts.js returns recorded numbers, never
// reconstructed from the text of a model response. Null means unreported.
export interface ChartSnapshot {
  type: 'bar' | 'line' | 'donut';
  title: string;
  by: string;
  subtitle: string;
  unit: string;
  categories: string[];
  series: { name: string; values: (number | null)[] }[];
  source: string;
  /** Manual running totals cannot be summed to make a donut. */
  cumulative?: boolean;
}

export interface SavedChart {
  id: string;
  createdAt: number;
  origin: 'ai' | 'manual';
  palette: 'indigo' | 'teal' | 'berry';
  chart: ChartSnapshot;
}
