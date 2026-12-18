import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { hasPermission, mayUseAssistant } from '../../auth/permissions';
import { BrandHeader } from '../../components/BrandHeader';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { StmScreen } from '../../components/StmScreen';
import { ThemeText as Text } from '../../components/ThemeText';
import type { MainTabParamList } from '../../navigation/MainTabs';
import { useAssistantStore } from '../../store/assistantStore';
import { useAuthStore } from '../../store/authStore';
import { chartPrompt, chartScope, editChart, loadCharts, onChartsChanged } from '../../store/chartLibrary';
import { useTheme } from '../../theme/ThemeProvider';
import type { AuthUser } from '../../types/auth';
import type { SavedChart } from '../../types/chart';
import { ChartEditor } from './ChartEditor';
import { ChartView } from './ChartView';

function GuideVideo() {
  const player = useVideoPlayer(require('../../../assets/charts-guide.mp4'));
  return (
    <VideoView player={player} nativeControls playsInline fullscreenOptions={{ enable: true }}
      accessibilityLabel="How to generate, save and customize charts in MEXA"
      style={{ width: '100%', aspectRatio: 4 / 3, backgroundColor: '#24348b' }} />
  );
}

function EmptyLibrary({ ask, create }: { ask?: () => void; create?: () => void }) {
  const { colors, radius } = useTheme();
  const focused = useIsFocused();
  return (
    <Card style={{ gap: 13 }}>
      <Text accessibilityRole="header" style={{ fontSize: 21, fontWeight: '700' }}>Create your first chart</Text>
      <Text style={{ fontSize: 14, lineHeight: 21, color: colors.textSecondary }}>
        {ask ? 'Open AI and ask for a chart. Include the measure, how to group it and the time period.'
          : 'When AI is enabled, you can ask for a chart by measure, grouping and time period. AI is unavailable for this account.'}
      </Text>
      <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 13, gap: 7 }}>
        <Text selectable style={{ fontWeight: '500', fontSize: 16, lineHeight: 22 }}>“{chartPrompt}”</Text>
        <Text style={{ fontSize: 13, lineHeight: 19, color: colors.textSecondary }}>AI charts are saved here automatically.</Text>
      </View>
      {ask && <Button label="Open AI" icon="sparkles-outline" onPress={ask} />}
      {create && (
        <Button label="New production chart" icon="add-outline" variant={ask ? 'secondary' : 'primary'} onPress={create} />
      )}
      <Text style={{ marginTop: 4, fontWeight: '600', fontSize: 14 }}>Watch the walkthrough · 28 sec</Text>
      {focused && <GuideVideo />}
    </Card>
  );
}

function ChartCard({ item, user, open }: { item: SavedChart; user: AuthUser; open: () => void }) {
  const { colors } = useTheme();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const remove = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await editChart(user, item.id, null);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <Card style={{ marginBottom: 15, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name={item.origin === 'ai' ? 'sparkles-outline' : 'bar-chart-outline'} size={17} color={colors.accent} />
        <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, fontWeight: '500', color: colors.textSecondary }}>
          {[item.origin === 'ai' ? 'AI' : 'Custom', item.chart.source].filter(Boolean).join(' · ')}
        </Text>
        <Button label="Edit" accessibilityLabel={'Edit ' + item.chart.title} variant="secondary" compact
          onPress={open} disabled={confirm} />
      </View>
      <ChartView chart={item.chart} palette={item.palette} />
      {confirm ? (
        <View style={{ gap: 10 }}>
          <Text accessibilityRole="alert" style={{ fontSize: 14, lineHeight: 20 }}>
            {failed ? 'Unable to remove this chart. Try again.' : 'Remove this saved chart? The original readings will stay in your reports.'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Cancel" variant="ghost" onPress={() => { setConfirm(false); setFailed(false); }} disabled={busy} />
            <Button label="Remove" variant="danger" loading={busy} onPress={remove} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: colors.textMuted }}>
            Saved {new Date(item.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + item.chart.title}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => setConfirm(true)}>
            <Ionicons name="trash-outline" size={19} color={colors.danger} />
          </Pressable>
        </View>
      )}
    </Card>
  );
}

function Library({ user, canUseAI, canCreate }: { user: AuthUser; canUseAI: boolean; canCreate: boolean }) {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList, 'Charts'>>();
  const { colors } = useTheme();
  const [charts, setCharts] = useState<SavedChart[] | null>(null);
  const [editing, setEditing] = useState<SavedChart | 'new' | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const ask = canUseAI ? () => navigation.navigate('Assistant') : undefined;
  const create = canCreate ? () => setEditing('new') : undefined;

  useEffect(() => {
    let alive = true;
    const read = async () => {
      try {
        const saved = await loadCharts(user);
        if (alive) {
          setCharts(saved.filter(item => item.origin === 'ai' ? canUseAI : canCreate));
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    };
    const unsubscribe = onChartsChanged(read);
    void read();
    return () => { alive = false; unsubscribe(); };
  }, [user, reload, canUseAI, canCreate]);

  if (editing) return (
    <ChartEditor user={user} saved={editing === 'new' ? undefined : editing} close={() => setEditing(null)} />
  );
  return (
    <>
      <BrandHeader eyebrow={Platform.OS === 'web' ? 'Saved in this tab' : 'Saved on this device'} title="Charts"
        right={create ? <Button label="New" compact variant="onField" icon="add" onPress={create} />
          : ask && <Button label="Open AI" compact variant="onField" icon="sparkles-outline" onPress={ask} />} />
      {failed ? (
        <Card style={{ marginHorizontal: 16, gap: 12 }}>
          <Text accessibilityRole="alert">Unable to read your saved charts.</Text>
          <Button label="Try again" variant="secondary" onPress={() => { setFailed(false); setReload(n => n + 1); }} />
        </Card>
      ) : charts === null ? <ActivityIndicator color={colors.onField} /> : (
        <FlatList data={charts} keyExtractor={item => item.id}
          contentContainerStyle={{ width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 24 }}
          ListEmptyComponent={<EmptyLibrary ask={ask} create={create} />}
          renderItem={({ item }) => <ChartCard user={user} item={item} open={() => setEditing(item)} />} />
      )}
    </>
  );
}

export function ChartsScreen() {
  const user = useAuthStore(s => s.user);
  const aiEnabled = useAssistantStore(s => s.status?.enabled);
  if (!user) return null;
  const canUseAI = mayUseAssistant(user) && aiEnabled === true;
  const canCreate = hasPermission(user, 'page:charts:view') || hasPermission(user, 'page:dashboard:live:view');
  if (!canUseAI && !canCreate) return null;
  // Never carry a previous company's list, preview or editor across a grant change.
  return (
    <StmScreen>
      <Library key={chartScope(user) + canUseAI} user={user} canUseAI={canUseAI} canCreate={canCreate} />
    </StmScreen>
  );
}
