import { apiClient } from './client';
import type { ChartDataResponse, ChartMeta } from '../types/chart';

export async function getChartMeta(signal?: AbortSignal): Promise<ChartMeta> {
  const { data } = await apiClient.get<{ data: ChartMeta }>('/charts/meta', { signal });
  return data.data;
}

export async function getHourlyProduction(
  machineId: number,
  shiftId: number | undefined,
  date: string,
  signal?: AbortSignal
): Promise<ChartDataResponse> {
  const { data } = await apiClient.get<{ success: boolean; data: ChartDataResponse }>('/charts/data', {
    params: { machine_id: machineId, shift_id: shiftId, date }, signal,
  });
  return data.data;
}
