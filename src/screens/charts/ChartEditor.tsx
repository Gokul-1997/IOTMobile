import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getChartMeta, getHourlyProduction } from '../../api/chart';
import { Button } from '../../components/Button';
import { BrandHeader } from '../../components/BrandHeader';
import { Card, PanelLabel } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { ThemeText as Text } from '../../components/ThemeText';
import { chartPalettes, chartTypes, createChart, editChart, productionChart, shiftDay, validChart, validDay } from '../../store/chartLibrary';
import { useTheme } from '../../theme/ThemeProvider';
import type { AuthUser } from '../../types/auth';
import type { ChartMeta, ChartSnapshot, SavedChart } from '../../types/chart';
import { chartColors, ChartView } from './ChartView';

function Choices<T extends string>({ label, options, value, select }: {
  label: string; options: { id: T; label: string; color?: string }[]; value: T; select: (id: T) => void;
}) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ gap: 8, marginBottom: 16 }}>
      <PanelLabel>{label}</PanelLabel>
      <View accessibilityRole="radiogroup" accessibilityLabel={label}
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {options.map(item => {
          const selected = item.id === value;
          return (
            <Pressable key={item.id} accessibilityRole="radio" aria-checked={selected}
              onPress={() => select(item.id)} style={{ maxWidth: '100%', minHeight: 44, paddingHorizontal: 12,
                borderRadius: radius.md, flexDirection: 'row', gap: 6, alignItems: 'center',
                backgroundColor: selected ? colors.primary : colors.surfaceAlt }}>
              {item.color && <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: '#fff', backgroundColor: item.color }} />}
              <Text style={{ flexShrink: 1, fontSize: 14, fontWeight: '500', color: selected ? colors.onPrimary : colors.textPrimary }}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ProductionPicker({ meta, onPreview }: { meta: ChartMeta; onPreview: (chart: ChartSnapshot) => void }) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [machineId, setMachineId] = useState(String(meta.machines[0].id));
  const [shiftId, setShiftId] = useState('');
  const [date, setDate] = useState(() => shiftDay());
  const [metric, setMetric] = useState('hourly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const today = shiftDay(), yesterday = shiftDay(-1);
  const dayOK = validDay(date, today);
  const matches = meta.machines.filter(m => m.machine_serial_no.toLowerCase().includes(query.trim().toLowerCase()));
  const machine = matches.find(m => String(m.id) === machineId);
  // Keep a selection visible when its search text is cleared on larger fleets.
  const visible = matches.slice(0, 8);
  if (machine && !visible.includes(machine)) visible.push(machine);
  const shift = meta.shifts.find(s => String(s.id) === shiftId);

  useEffect(() => {
    setError('');
    setBusy(false);
    return () => request.current?.abort();
  }, [query, machineId, shiftId, date, metric]);

  const preview = async () => {
    if (!machine || !dayOK || busy) return;
    const controller = request.current = new AbortController();
    setBusy(true);
    setError('');
    try {
      const data = await getHourlyProduction(machine.id, shift?.id, date, controller.signal);
      if (controller.signal.aborted) return;
      const chart = productionChart(data.hourlyCount, machine.machine_serial_no,
        shift?.shift_name || shift?.shift_code || 'All shifts', date, metric === 'cumulative');
      if (chart && validChart(chart)) onPreview(chart);
      else setError('No hourly readings for this selection. Try another machine, shift or day.');
    } catch {
      if (!controller.signal.aborted) setError('Unable to load production. Check your connection and try again.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  };
  return (
    <View>
      {meta.machines.length > 8 && (
        <TextField label="Find a machine" value={query} onChangeText={setQuery}
          autoCapitalize="none" autoCorrect={false} placeholder="Serial number" />
      )}
      <Choices label="Machine" value={machineId} select={setMachineId}
        options={visible.map(m => ({ id: String(m.id), label: m.machine_serial_no }))} />
      {(matches.length === 0 || matches.length > visible.length) && (
        <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 15 }}>
          {matches.length ? 'Search by serial number to see more machines.' : 'No matching machine.'}
        </Text>
      )}
      <Choices label="Shift" value={shiftId} select={setShiftId}
        options={[{ id: '', label: 'All shifts' }, ...meta.shifts.map(s => ({ id: String(s.id), label: s.shift_name || s.shift_code }))]} />
      <Choices label="Shift start day · IST" value={date} select={setDate}
        options={[{ id: today, label: 'Today' }, { id: yesterday, label: 'Yesterday' }]} />
      <TextField label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} maxLength={10}
        placeholder="YYYY-MM-DD" autoCorrect={false} error={dayOK ? null : 'Choose a valid date up to today.'} />
      <Choices label="Metric" value={metric} select={setMetric}
        options={[{ id: 'hourly', label: 'Parts by hour' }, { id: 'cumulative', label: 'Cumulative parts' }]} />
      {!!error && <Text accessibilityRole="alert" style={{ marginBottom: 12, color: colors.danger }}>{error}</Text>}
      <Button label="Preview chart" loading={busy} disabled={!machine || !dayOK} onPress={preview} />
    </View>
  );
}

function ProductionForm({ onPreview }: { onPreview: (chart: ChartSnapshot) => void }) {
  const { colors } = useTheme();
  const [meta, setMeta] = useState<ChartMeta | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    getChartMeta(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (!result.machines.length) setError('No active machines are available for your account.');
      else setMeta(result);
    }).catch(() => { if (!controller.signal.aborted) setError('Unable to load machines and shifts.'); });
    return () => controller.abort();
  }, [retry]);
  if (error) return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="alert">{error}</Text>
      <Button label="Try again" variant="secondary" onPress={() => setRetry(n => n + 1)} />
    </View>
  );
  return meta ? <ProductionPicker meta={meta} onPreview={onPreview} /> : <ActivityIndicator color={colors.accent} />;
}

function StyleForm({ user, draft, saved, close, back }: {
  user: AuthUser; draft: ChartSnapshot; saved?: SavedChart; close: () => void; back: () => void;
}) {
  const { colors, isDark } = useTheme();
  const [title, setTitle] = useState(draft.title);
  const [type, setType] = useState(draft.type);
  const [palette, setPalette] = useState(saved?.palette ?? 'indigo');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const chart = { ...draft, title: title.trim(), type };
  const save = async () => {
    if (busy || !validChart(chart)) return;
    setBusy(true);
    try {
      if (saved) await editChart(user, saved.id, { title, type, palette });
      else await createChart(user, chart, 'manual', palette);
      close();
    } catch {
      setBusy(false);
      setError('Unable to save this chart on this device. Please try again.');
    }
  };
  const types = chartTypes(draft);
  const capitalize = (s: string) => s[0].toUpperCase() + s.slice(1);
  return (
    <View>
      <ChartView chart={chart} palette={palette} />
      <View style={{ height: 18 }} />
      <TextField label="Chart title" value={title} onChangeText={setTitle} maxLength={100}
        error={chart.title ? null : 'Enter a title.'} />
      {types.length > 1 && <Choices label="Chart type" value={type} select={setType}
        options={types.map(id => ({ id, label: capitalize(id) }))} />}
      <Choices label="Color" value={palette} select={setPalette} options={chartPalettes.map(id =>
        ({ id, label: capitalize(id), color: chartColors(id, isDark)[0] }))} />
      {!!error && <Text accessibilityRole="alert" style={{ marginBottom: 12, color: colors.danger }}>{error}</Text>}
      <Button label={saved ? 'Save changes' : 'Save chart'} loading={busy} disabled={!chart.title} onPress={save} />
      {!saved && <Button label="Change data" variant="ghost" disabled={busy} onPress={back} />}
    </View>
  );
}

export function ChartEditor({ user, saved, close }: { user: AuthUser; saved?: SavedChart; close: () => void }) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [draft, setDraft] = useState(saved?.chart);
  const changeStep = (chart?: ChartSnapshot) => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    setDraft(chart);
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={insets.top + 56}>
      <BrandHeader title={saved ? 'Edit chart' : 'New chart'} eyebrow={draft ? 'Preview' : 'Hourly production'}
        right={<Button label="Cancel" variant="onField" compact onPress={close} />} />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{
        width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 26 }}>
        <Card>
          {!saved && <View style={{ display: draft ? 'none' : 'flex' }}><ProductionForm onPreview={changeStep} /></View>}
          {draft && <StyleForm user={user} draft={draft} saved={saved} close={close} back={() => changeStep()} />}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
