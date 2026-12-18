import type { GetAlarmsParams } from '../../api/alarms';
import type { MachineAlarm } from '../../types/alarm';

export type AlarmView = 'active' | 'cleared' | 'open' | 'resolved';

// The controller supplies ended_at. A person resolving a record changes only is_resolved.
export const alarmFilters: Record<AlarmView, GetAlarmsParams> = {
  active: { active: true },
  cleared: { active: false },
  open: { is_resolved: false },
  resolved: { is_resolved: true },
};

// Match pms-backend/src/lib/alarm-text.js and the web app's shared/severity.ts.
// For unfamiliar priorities, show the original value with an explicit unknown label.
export function alarmPriority(raw: MachineAlarm['severity']) {
  const value = String(raw ?? '').trim().toUpperCase();
  if (['CRITICAL', 'FATAL', 'EMERGENCY'].includes(value)) return 'Critical';
  if (['INFO', 'INFORMATION', 'INFORMATIONAL', 'LOW', 'MESSAGE'].includes(value)) return 'Information';
  if (['NORMAL', 'NON-CRITICAL', 'NON_CRITICAL', 'NONCRITICAL', 'WARNING',
    'MEDIUM', 'MINOR', 'HIGH', 'MAJOR', 'ALARM'].includes(value)) return 'Non-critical';
  return 'Unknown';
}

// A category helps locate the affected system. Never derive a priority or
// controller state from a keyword or a machine-specific EX number.
const categories: [RegExp, string][] = [
  [/\b(?:EMERGENCY\s*STOP|E\s*STOP)\b/, 'Emergency stop'],
  [/\b(?:DOOR|GUARD|INTERLOCK|SAFETY)\b/, 'Safety interlock'],
  [/\b(?:AIR\s*PRESSURE|PNEUMATICS?)\b/, 'Air pressure'],
  [/\b(?:HYDRAULICS?|HYD)\b/, 'Hydraulics'],
  [/\b(?:LUBE|LUBRICATION|LUBRICANT|GREASE)\b/, 'Lubrication'],
  [/\bCOOLANT\b/, 'Coolant'],
  [/\b(?:ATC|M0?6|TOOL\s*CHANG(?:E|ER))\b/, 'Tool changer'],
  [/\bOVER\s*TRAVEL\b/, 'Overtravel'],
  [/\bSPINDLE\b/, 'Spindle'],
  [/\bSERVO\b/, 'Servo'],
  [/\b(?:OVER\s*HEAT(?:ING)?|OVER\s*TEMP(?:ERATURE)?)\b/, 'Overheating'],
  [/\b(?:OFFLINE|DISCONNECTED|COMMUNICATION)\b/, 'Connectivity'],
];

// The FOCAS prefixes used in pms-backend/src/lib/condition-signals.js.
const codeCategories: Record<string, string> = {
  SV: 'Servo', SP: 'Spindle', OH: 'Overheating', OT: 'Overtravel',
};

export function alarmCategory(alarm: Pick<MachineAlarm, 'alarm_code' | 'alarm_type' | 'message'>) {
  const text = [alarm.alarm_type, alarm.message].join(' ').toUpperCase().replace(/[_-]/g, ' ');
  const match = categories.find(([pattern]) => pattern.test(text));
  if (match) return match[1];
  const code = alarm.alarm_code?.trim().toUpperCase() ?? '';
  const prefix = /^([A-Z]{2})\d+$/.exec(code)?.[1];
  return (prefix && codeCategories[prefix]) || 'Unclassified';
}
