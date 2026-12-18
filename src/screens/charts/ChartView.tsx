import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ThemeText as Text } from '../../components/ThemeText';
import { useTheme } from '../../theme/ThemeProvider';
import type { ChartSnapshot, SavedChart } from '../../types/chart';

type Palette = SavedChart['palette'];

const swatches = {
  indigo: ['#2B3990', '#DA7842', '#158278', '#B63C73'],
  teal: ['#097C74', '#7250B3', '#BC5720', '#2775B9'],
  berry: ['#A6356C', '#167C91', '#C27710', '#5646B4'],
};
const accents = ['#5181C2', '#BA8712', '#368A45', '#B84242', '#8856A7', '#5A7A83', '#9E5B49', '#078DAD'];

export function chartColors(palette: Palette, dark: boolean) {
  const colors = [...swatches[palette], ...accents];
  if (!dark) return colors;
  return colors.map(hex => '#' + hex.slice(1).replace(/../g, byte =>
    Math.round(93 + parseInt(byte, 16) * 0.63).toString(16)));
}

function axisLabel(n: number) {
  if (Math.abs(n) >= 100000 || (n !== 0 && Math.abs(n) < 0.01)) return n.toExponential(1);
  return String(Number(n.toFixed(3)));
}

function Plot({ chart, colors }: { chart: ChartSnapshot; colors: string[] }) {
  const theme = useTheme();
  const [available, setAvailable] = useState(0);
  const { series, categories, type } = chart;
  const data = series.flatMap(s => s.values).filter((v): v is number => v !== null);
  const low = Math.min(0, ...data), high = Math.max(0, ...data) || (low < 0 ? 0 : 1);
  const y = (v: number) => 10 + (high - v) / (high - low) * 132;
  const slot = Math.max(available / categories.length, categories.some(c => c.length > 6) ? 72 : 48);
  const width = slot * categories.length;
  const bar = Math.min(34, (slot * 0.76) / series.length);
  const x = (i: number) => (i + 0.5) * slot;
  const ticks = low < 0 && high > 0 ? [high, 0, low] : [high, (high + low) / 2, low];

  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        <Svg width={48} height={168} accessible={false}>
          {ticks.map(t => (
            <SvgText key={t} x={44} y={y(t) + 4} fontSize={11} textAnchor="end" fontFamily={theme.font.regular}
              fill={theme.colors.textSecondary}>{axisLabel(t)}</SvgText>
          ))}
        </Svg>
        <View style={{ flex: 1 }} onLayout={e => setAvailable(e.nativeEvent.layout.width)}>
          <ScrollView horizontal showsHorizontalScrollIndicator={width > available} nestedScrollEnabled>
            <Svg width={width} height={168} accessible={false}>
              {ticks.map(t => <Line key={t} x1={0} x2={width} y1={y(t)} y2={y(t)}
                stroke={t === 0 ? theme.colors.textMuted : theme.colors.border} />)}
              {categories.map((label, i) => (
                <SvgText key={i} x={x(i)} y={159} textAnchor="middle" fontSize={11}
                  fontFamily={theme.font.regular} fill={theme.colors.textSecondary}>
                  {label.length > 8 ? label.slice(0, 7) + '…' : label}
                </SvgText>
              ))}
              {series.map((s, j) => s.values.map((v, i) => {
                if (v === null) return null;
                const previous = s.values[i - 1];
                if (type === 'line') return (
                  <React.Fragment key={i}>
                    {previous != null && <Line x1={x(i - 1)} y1={y(previous)} x2={x(i)} y2={y(v)}
                      stroke={colors[j]} strokeWidth={2.5} />}
                    <Circle cx={x(i)} cy={y(v)} r={4} fill={colors[j]} />
                  </React.Fragment>
                );
                return <Rect key={i} x={x(i) + (j - series.length / 2) * bar} y={Math.min(y(v), y(0))}
                  width={bar - 1} height={Math.abs(y(0) - y(v))} rx={2} fill={colors[j]} />;
              }))}
            </Svg>
          </ScrollView>
        </View>
      </View>
      {available > 0 && width > available + 1 && (
        <Text style={{ fontSize: 12, textAlign: 'right', color: theme.colors.textMuted }}>Swipe to see more →</Text>
      )}
    </View>
  );
}

function Donut({ chart, colors }: { chart: ChartSnapshot; colors: string[] }) {
  const theme = useTheme();
  const values = chart.series[0].values;
  const total = values.reduce<number>((sum, v) => sum + (v ?? 0), 0);
  const length = 2 * Math.PI * 63;
  let offset = 0;
  return (
    <Svg width={170} height={170} style={{ alignSelf: 'center' }} accessible={false}>
      <Circle cx={85} cy={85} r={63} stroke={theme.colors.border} strokeWidth={27} fill="none" />
      {total > 0 && values.map((v, i) => {
        if (!v) return null;
        const segment = length * v / total;
        const start = offset;
        offset += segment;
        return <Circle key={i} cx={85} cy={85} r={63} rotation={-90} origin="85,85"
          stroke={colors[i]} strokeWidth={27} strokeDasharray={[segment, length - segment]}
          strokeDashoffset={-start} fill="none" />;
      })}
      <SvgText x={85} y={90} textAnchor="middle" fill={theme.colors.textPrimary} fontSize={16}
        fontFamily={theme.font.bold}>{total > 0 ? axisLabel(total) : '0'}</SvgText>
    </Svg>
  );
}

/** The values list gives full labels and exact readings even when the plot is narrow. */
export function ChartView({ chart, palette = 'indigo' }: { chart: ChartSnapshot; palette?: Palette }) {
  const theme = useTheme();
  const colors = chartColors(palette, theme.isDark);
  const [expanded, setExpanded] = useState(false);
  const donut = chart.type === 'donut';
  const dot = (i: number) => <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colors[i] }} />;
  return (
    <View style={{ gap: 9 }}>
      <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700' }}>{chart.title}</Text>
      {!!chart.subtitle && <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>{chart.subtitle}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {chart.series.map((series, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            {!donut && dot(i)}
            <Text style={{ fontSize: 13, fontWeight: '500', flexShrink: 1 }}>
              {series.name}{chart.unit ? ' (' + chart.unit + ')' : ''}
            </Text>
          </View>
        ))}
      </View>
      {donut ? <Donut chart={chart} colors={colors} /> : <Plot chart={chart} colors={colors} />}
      {!donut && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
          style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44, flexDirection: 'row', gap: 6,
            borderRadius: theme.radius.md, backgroundColor: theme.colors.surfaceAlt }}>
          <Text style={{ color: theme.colors.accent, fontSize: 13, fontWeight: '600' }}>{expanded ? 'Hide' : 'Show'} values</Text>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={theme.colors.accent} />
        </Pressable>
      )}
      {(expanded || donut) && chart.categories.map((category, i) => (
        <View key={i} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 8,
          paddingVertical: 5, borderBottomWidth: 1, borderColor: theme.colors.border }}>
          {donut && dot(i)}
          <Text style={{ flex: 1, fontSize: 13 }}>{category}</Text>
          <View style={{ maxWidth: '62%', alignItems: 'flex-end', gap: 4 }}>
            {chart.series.map((s, j) => (
              <Text key={j} selectable style={{ fontSize: 13, textAlign: 'right', color: theme.colors.textSecondary }}>
                {chart.series.length > 1 ? s.name + ' · ' : ''}{s.values[i] === null ? 'Unreported' : s.values[i] + (chart.unit ? ' ' + chart.unit : '')}
              </Text>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}
