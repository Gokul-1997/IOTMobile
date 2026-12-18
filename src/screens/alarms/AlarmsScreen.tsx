import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, FlatList, RefreshControl, Pressable, ActivityIndicator } from 'react-native';
import { ThemeText as Text } from '../../components/ThemeText';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../theme/ThemeProvider';
import { useAuthStore } from '../../store/authStore';
import { hasPermission, SCREEN_PERMISSION } from '../../auth/permissions';
import { BrandHeader } from '../../components/BrandHeader';
import { StatusFilter } from '../../components/StatusFilter';
import { Button } from '../../components/Button';
import { EmptyState, NoAccess } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import * as alarmsApi from '../../api/alarms';
import { MachineAlarm } from '../../types/alarm';
import { StmScreen } from '../../components/StmScreen';
import { useIsFocused } from '@react-navigation/native';
import { useAppActive } from '../../hooks/useAppActive';
import { LatestRequest } from '../../api/latestRequest';
import { alarmCategory, alarmFilters, alarmPriority, AlarmView } from './alarmClassification';

const PAGE_LIMIT = 20;
const viewLabels: Record<AlarmView, string> = {
  active: 'Active now', cleared: 'Cleared', open: 'Unresolved', resolved: 'Resolved',
};

const IST = 330 * 60000;
function when(iso: string) {
  const d = new Date(new Date(iso).getTime() + IST);
  const today = new Date(Date.now() + IST).toISOString().slice(0, 10);
  const h = d.getUTCHours(), m = d.getUTCMinutes();
  const t = `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  const day = d.toISOString().slice(0, 10);
  return day === today ? t : `${d.getUTCDate()} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]}, ${t}`;
}
function lasted(fromIso: string, toIso: string | null) {
  const ms = (toIso ? new Date(toIso).getTime() : Date.now()) - new Date(fromIso).getTime();
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

export function AlarmsScreen() {
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  const canSee = hasPermission(user, SCREEN_PERMISSION.alarms);
  const canResolve = hasPermission(user, SCREEN_PERMISSION.resolveAlarm);
  const focused = useIsFocused();
  const appActive = useAppActive();
  const active = focused && appActive;
  const request = useRef(new LatestRequest());
  const loadingMore = useRef(false);

  const [view, setView] = useState<AlarmView>('active');
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [items, setItems] = useState<MachineAlarm[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);

  const params = useCallback((p: number): alarmsApi.GetAlarmsParams => ({
    page: p, limit: PAGE_LIMIT,
    ...alarmFilters[view],
    ...(criticalOnly ? { severity: 'CRITICAL' as const } : {}),
  }), [view, criticalOnly]);

  const load = useCallback(async (p = 1) => {
    if (!active || !canSee) return;
    try {
      const res = await request.current.run(signal => alarmsApi.getAlarms(params(p), signal), p === 1 ? 'replace' : 'reuse');
      if (!res) return;
      setItems((prev) => (p === 1 ? res.data : [...prev, ...res.data]));
      setTotal(res.pagination.total);
      setPage(res.pagination.page);
      setPages(res.pagination.totalPages || 1);
      setError(null);
    } catch (e: any) {
      setError(e?.response?.status === 403 ? 'forbidden' : 'Cannot load alarms. Pull down to try again.');
    }
  }, [params, active, canSee]);

  useEffect(() => {
    if (!canSee) { setLoading(false); return; }
    if (!active) return;
    let alive = true;
    setLoading(true);
    setItems([]); setTotal(0); setPage(1); setPages(1); setConfirmId(null); setMore(false);
    loadingMore.current = false;
    load(1).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; request.current.cancel(); };
  }, [canSee, active, load, revision]);

  const onRefresh = useCallback(async () => { setRefreshing(true); await load(1); setRefreshing(false); }, [load]);
  const loadMore = useCallback(async () => {
    if (!active || loadingMore.current || loading || refreshing || page >= pages) return;
    loadingMore.current = true;
    setMore(true);
    try { await load(page + 1); } finally { loadingMore.current = false; setMore(false); }
  }, [active, loading, refreshing, page, pages, load]);

  const resolve = useCallback(async (id: number) => {
    setResolvingId(id);
    try {
      await alarmsApi.resolveAlarm(id);
      setConfirmId(null);
      // A filter may have changed during the PATCH. Refresh the current list.
      setRevision(value => value + 1);
    } catch (e: any) {
      setError(e?.response?.data?.message ?? 'Could not resolve this alarm. Try again.');
    } finally {
      setResolvingId(null);
    }
  }, []);

  const header = <BrandHeader title="Alarms" eyebrow={canSee && !loading && !error ? `${total} ${viewLabels[view].toLowerCase()}${criticalOnly ? ' · critical only' : ''}` : 'Machine alarms'} />;
  if (!canSee) return <StmScreen>{header}<NoAccess what="alarms" /></StmScreen>;

  const { colors } = theme;
  const priorities = {
    Critical: { icon: 'alert-circle', stripe: colors.alarm, bg: colors.alarmBg, ink: colors.alarmInk },
    'Non-critical': { icon: 'warning', stripe: colors.idle, bg: colors.idleBg, ink: colors.idleInk },
    Information: { icon: 'information-circle', stripe: colors.accent, bg: colors.surfaceAlt, ink: colors.accent },
    Unknown: { icon: 'help-circle', stripe: colors.offline, bg: colors.offlineBg, ink: colors.offlineInk },
  } as const;

  const renderItem = ({ item }: { item: MachineAlarm }) => {
    const priority = alarmPriority(item.severity);
    const badge = priorities[priority];
    const raw = String(item.severity ?? '').trim();
    const detail = raw && !['NORMAL', priority.toUpperCase()].includes(raw.toUpperCase()) ? ` · Controller priority ${raw}` : '';
    const activeNow = item.ended_at == null;
    const message = item.message?.trim() || item.alarm_type?.trim() || 'No description';
    return (
      <View style={{ backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, borderWidth: activeNow && priority === 'Critical' ? 1.5 : 0,
          borderColor: theme.colors.alarm, ...theme.shadow.card }}>
        {/* clipping on an inner layer: on iOS a view that clips draws no shadow */}
        <View style={{ flexDirection: 'row', borderRadius: theme.radius.lg, overflow: 'hidden' }}>
          <View style={{ width: 4, backgroundColor: badge.stripe }} />
          <View style={{ flex: 1, padding: theme.spacing.lg, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <Text style={{ fontSize: 16, fontWeight: theme.weight.heavy as any, color: theme.colors.textPrimary }}>{item.machine_serial_no}</Text>
              <View accessible accessibilityLabel={`Priority ${priority}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: badge.bg }}>
                <Ionicons name={badge.icon} size={14} color={badge.ink} />
                <Text style={{ fontSize: 12, fontWeight: theme.weight.heavy as any, color: badge.ink }}>
                  {priority === 'Unknown' ? 'Unknown priority' : priority}
                </Text>
              </View>
            </View>
            <Text style={{ fontSize: 13, fontWeight: theme.weight.semibold as any, color: theme.colors.textSecondary }}>
              Category · {alarmCategory(item)}{detail}
            </Text>
            <Text style={{ fontSize: 15, color: theme.colors.textPrimary, lineHeight: 21 }}>
              {item.alarm_code ? <Text style={{ fontWeight: theme.weight.heavy as any }}>{item.alarm_code}  </Text> : null}
              {message}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: activeNow ? theme.colors.alarm : theme.colors.offline }} />
              <Text style={{ flex: 1, fontSize: 13, color: theme.colors.textSecondary }}>
                {item.ended_at == null ? `Active since ${when(item.started_at)} (${lasted(item.started_at, null)})`
                                       : `Cleared ${when(item.ended_at)} · lasted ${lasted(item.started_at, item.ended_at)}`}
              </Text>
            </View>
            <Text style={{ fontSize: 13, color: item.is_resolved && !activeNow ? theme.colors.success : theme.colors.textSecondary, fontWeight: theme.weight.semibold as any }}>
              {item.is_resolved ? `Resolved${item.resolved_by_name ? ` by ${item.resolved_by_name}` : ''}${item.resolved_at ? ` · ${when(item.resolved_at)}` : ''}` : 'Unresolved'}
            </Text>
            {!item.is_resolved && canResolve && (
              confirmId === item.id ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                  <Button compact label="Confirm resolve" icon="checkmark-done" onPress={() => resolve(item.id)} loading={resolvingId === item.id} style={{ flex: 1 }} />
                  <Button compact variant="ghost" label="Cancel" disabled={resolvingId !== null} onPress={() => setConfirmId(null)} />
                </View>
              ) : (
                <Button compact variant="secondary" label="Resolve" icon="checkmark" disabled={resolvingId !== null} onPress={() => setConfirmId(item.id)}
                  accessibilityLabel={`Resolve alarm on ${item.machine_serial_no}`} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
              )
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <StmScreen>
      <FlatList
        data={loading ? [] : items}
        keyExtractor={(a) => String(a.id)}
        renderItem={(info) => <View style={{ paddingHorizontal: theme.spacing.lg }}>{renderItem(info)}</View>}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        contentContainerStyle={{ paddingBottom: theme.spacing.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.onField} />}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.md }} />}
        ListHeaderComponent={
          <View style={{ marginBottom: theme.spacing.md }}>
            {header}
            <View style={{ paddingTop: theme.spacing.lg, gap: 10 }}>
              <StatusFilter accessibilityLabel="Which alarms" value={view} onChange={(k) => setView(k as AlarmView)}
                chips={Object.entries(viewLabels).map(([key, label]) => ({ key, label, dot: key === 'active' ? theme.colors.alarm : undefined }))} />
              <Pressable onPress={() => setCriticalOnly((v) => !v)} accessibilityRole="switch" accessibilityState={{ checked: criticalOnly }}
                style={{ marginHorizontal: theme.spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, alignSelf: 'flex-start' }}>
                <Ionicons name={criticalOnly ? 'checkbox' : 'square-outline'} size={20} color={criticalOnly ? '#ffffff' : theme.colors.onFieldMuted} />
                <Text style={{ fontSize: 14, fontWeight: theme.weight.bold as any, color: theme.colors.onField }}>Critical only</Text>
              </Pressable>
              {error && error !== 'forbidden' && items.length > 0 ? (
                <Text accessibilityRole="alert" style={{ marginHorizontal: theme.spacing.lg, color: '#ffd1d6', fontWeight: theme.weight.semibold as any }}>{error}</Text>
              ) : null}
              {loading && <View style={{ paddingHorizontal: theme.spacing.lg, gap: theme.spacing.md }}>{[0, 1, 2].map((i) => <Skeleton key={i} width="100%" height={120} radius={theme.radius.lg} />)}</View>}
            </View>
          </View>
        }
        ListFooterComponent={more ? <ActivityIndicator style={{ margin: theme.spacing.lg }} color={theme.colors.accent} /> : null}
        ListEmptyComponent={loading ? null : error === 'forbidden' ? <NoAccess what="alarms" />
          : error ? <EmptyState icon="cloud-offline-outline" tone="danger" title="Alarms not loaded" message={error} actionLabel="Try again" onAction={onRefresh} />
          : <EmptyState icon={view === 'active' ? 'shield-checkmark-outline' : 'checkmark-done-outline'}
              title={`No ${view === 'active' ? 'active' : viewLabels[view].toLowerCase()}${criticalOnly ? ' critical' : ''} alarms`}
              message={criticalOnly ? 'Turn off Critical only to see all priorities.' : undefined} />}
      />
    </StmScreen>
  );
}
