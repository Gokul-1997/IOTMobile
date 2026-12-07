// Mirrors Backend/src/dashboard/dashboard.service.js exports.machineDetail exactly.
export interface ActiveAlarm {
  alarm_code: string | null;
  alarm_type: string;
  message: string | null;
  severity: string | null;
  started_at: string;
}

export interface MachineDetailResponse {
  machine: {
    id: number;
    name: string;
    image: string | null;
  };
  shift: {
    id: number | null;
    shift_code: string;
    /** the shift's name, else its code: what the screens show (7 Dec 2026; older APIs send none) */
    shift_name?: string | null;
  };
  operator: {
    operator_name: string;
    employee_id: string;
  };
  job: {
    part_name: string;
    component_id: string | number;
    target_qty: number;
    achieved_qty: number;
    cycle_time: { hours?: number; minutes?: number; seconds?: number } | null;
  };
  production: {
    run_minutes: number;
    idle_minutes: number;
    manual_seconds: number;
    setup_time: string; // HH:MM:SS
    run_time: string; // HH:MM:SS
    idle_time: string; // HH:MM:SS
  };
  quality: {
    accepted: number;
    rejected: number;
  };
  oee: {
    availability: number;
    performance: number;
    quality: number;
    oee: number;
  };
  power: {
    shift_kwh: number | null;
    total_kwh: number | null;
    energy_complete?: boolean;
    rejected_intervals?: number;
  };
  live: {
    machine_status: string;
    /** the alarm flag, kept apart from the status as the machine list keeps it */
    alarm?: boolean;
    /** the machine's open alarms, newest first */
    active_alarms?: ActiveAlarm[];
    mode: string | null;
    spindle_load: number;
    feed_rate: number;
    parts_count: number;
    total_energy: number | null;
  };
}
