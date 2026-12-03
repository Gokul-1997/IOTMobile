import React, { memo, useEffect, useId, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient as Background } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { StmMexaLogo } from './StmMexaLogo';

type Point = readonly [number, number];

const PLATE_WIDTH = 360;
const PLATE_HEIGHT = 220;
const LOGO_X = 57;
const LOGO_Y = 66;
const TRAVEL_MS = 45;
const CUT_START = 255;
const SCAN_START: Point = [246, 44];
const SCAN_END: Point = [0, 44];

// Positions are in the official mark's 246 × 88 coordinate space. The
// actual artwork stays in place while the cutter moves over the lettering.
const program: ReadonlyArray<{ duration: number; points: readonly Point[] }> = [
  { duration: 145, points: [[54, 4], [35, 4], [29, 8], [32, 13], [47, 17], [49, 21], [44, 25], [25, 25]] },
  { duration: 105, points: [[64, 4], [91, 4], [80, 4], [75, 25]] },
  { duration: 145, points: [[99, 26], [105, 5], [115, 22], [132, 4], [129, 26]] },
  { duration: 220, points: [[8, 83], [26, 50], [39, 45], [40, 81], [50, 81], [66, 45], [79, 45], [79, 82]] },
  { duration: 160, points: [[131, 45], [107, 45], [95, 54], [95, 64], [131, 64], [95, 64], [95, 74], [107, 81], [131, 81]] },
  { duration: 155, points: [[143, 43], [179, 82], [164, 65], [183, 43], [164, 65], [146, 83]] },
  { duration: 185, points: [[200, 83], [200, 56], [207, 48], [227, 48], [238, 56], [238, 82], [238, 70], [201, 70]] },
];

function svgPath(points: readonly Point[]) {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
}

const cuts = program.map((cut, index) => {
  const start = CUT_START + program.slice(0, index).reduce((total, item) => total + item.duration + TRAVEL_MS, 0);
  const lengths = cut.points.slice(1).map(([x, y], i) => Math.hypot(x - cut.points[i][0], y - cut.points[i][1]));
  return { ...cut, start, end: start + cut.duration, lengths, length: lengths.reduce((a, b) => a + b, 0), fullPath: svgPath(cut.points) };
});
const lastCut = cuts[cuts.length - 1];
const SCAN_AT = lastCut.end + 120;
const SCAN_END_AT = SCAN_AT + 300;
const FINISH_AT = SCAN_END_AT + 210;

function fraction(now: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (now - start) / (end - start)));
}

function between(from: Point, to: Point, progress: number): Point {
  return [from[0] + (to[0] - from[0]) * progress, from[1] + (to[1] - from[1]) * progress];
}

function trace(cut: typeof cuts[number], progress: number) {
  let distance = cut.length * progress;
  let segment = 0;
  while (segment < cut.lengths.length - 1 && distance > cut.lengths[segment]) {
    distance -= cut.lengths[segment++];
  }
  const tip = between(cut.points[segment], cut.points[segment + 1], distance / cut.lengths[segment]);
  const path = svgPath([...cut.points.slice(0, segment + 1), tip]);
  return { tip, path };
}

function cursorAt(now: number): Point {
  const next = cuts.findIndex(cut => now < cut.end);
  if (next < 0) {
    if (now < SCAN_AT) return between(lastCut.points[lastCut.points.length - 1], SCAN_START, fraction(now, lastCut.end, SCAN_AT));
    return between(SCAN_START, SCAN_END, fraction(now, SCAN_AT, SCAN_END_AT));
  }
  const cut = cuts[next];
  if (now >= cut.start) return trace(cut, fraction(now, cut.start, cut.end)).tip;
  const previous = cuts[next - 1];
  const from = previous ? previous.points[previous.points.length - 1] : [-34, -14] as const;
  return between(from, cut.points[0], fraction(now, previous?.end ?? 120, cut.start));
}

const Workpiece = memo(function Workpiece({ width, height }: { width: number; height: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const rim = `mexa-rim-${id}`;
  const steel = `mexa-steel-${id}`;
  return (
    <Svg width={width} height={height} viewBox="0 0 360 220">
      <Defs>
        <LinearGradient id={rim} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#4B5F75" />
          <Stop offset=".4" stopColor="#293B50" />
          <Stop offset="1" stopColor="#0E1827" />
        </LinearGradient>
        <LinearGradient id={steel} x1="12%" y1="0%" x2="83%" y2="100%">
          <Stop offset="0" stopColor="#E9F4FF" />
          <Stop offset=".28" stopColor="#BACBDE" />
          <Stop offset=".59" stopColor="#F1F6FC" />
          <Stop offset="1" stopColor="#A1B2C7" />
        </LinearGradient>
      </Defs>
      <Path d="M47 26H313L342 55V174L319 197H41L18 174V55Z" fill="#020408" opacity=".65" />
      <Path d="M39 30H321L342 51V169L321 190H39L18 169V51Z"
        fill={`url(#${rim})`} stroke="#62778B" strokeWidth=".7" />
      <Path d="M43 40H317L332 55V165L317 180H43L28 165V55Z"
        fill={`url(#${steel})`} stroke="#7D91A7" strokeWidth=".65" />
      <Path d="M43 40H317L332 55M28 165L43 180H317" fill="none" stroke="#F5FBFF" strokeWidth=".75" opacity=".65" />
      <Path d="M47 54H65M47 54V69M313 54H295M313 54V69M47 166H65M47 166V151M313 166H295M313 166V151"
        fill="none" stroke="#6B859F" strokeWidth=".8" opacity=".66" />
      <G opacity=".22" stroke="#7996AE" strokeWidth=".45">
        <Path d="M68 54V166M92 54V166M116 54V166M140 54V166M164 54V166M188 54V166M212 54V166M236 54V166M260 54V166M284 54V166" />
        <Path d="M47 66H313M47 88H313M47 110H313M47 132H313M47 154H313" />
      </G>
      {([30, 330] as const).map(x => ([53, 167] as const).map(y => (
        <G key={`${x}-${y}`}>
          <Circle cx={x} cy={y} r="4" fill="#1B2C40" stroke="#8196AB" strokeWidth=".8" />
          <Line x1={x - 1.7} x2={x + 1.7} y1={y + 1.4} y2={y - 1.4} stroke="#BACDDD" strokeWidth=".7" />
        </G>
      )))}
    </Svg>
  );
});

const Logo = memo(function Logo({ width }: { width: number }) {
  return <StmMexaLogo width={width} />;
});

export function LaunchToolpath({ active, dark, onComplete }: {
  active: boolean;
  dark: boolean;
  onComplete: () => void;
}) {
  const { width: viewport } = useWindowDimensions();
  const width = Math.min(viewport * 0.94, 440);
  const scale = width / PLATE_WIDTH;
  const height = PLATE_HEIGHT * scale;
  const logoWidth = 246 * scale;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!active) return;
    let started: number | undefined;
    let frame: number;
    const tick = (now: number) => {
      started ??= now;
      const reached = Math.min(now - started, FINISH_AT);
      setElapsed(reached);
      if (reached < FINISH_AT) frame = requestAnimationFrame(tick);
      else onComplete();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, onComplete]);

  const entered = fraction(elapsed, 0, 230);
  const instrumentOpacity = fraction(elapsed, 115, CUT_START) * (1 - fraction(elapsed, SCAN_END_AT, FINISH_AT));
  const [tipX, tipY] = cursorAt(elapsed);
  const scanned = fraction(elapsed, SCAN_AT, SCAN_END_AT);
  const scanning = scanned > 0 && scanned < 1;

  return (
    <View style={styles.fullscreen}>
      {entered < 1 && <View style={[styles.fullscreen, { opacity: 1 - entered }]}>
        <StmMexaLogo width={dark ? 94 : 116} onDark={dark} />
      </View>}
      <View style={[styles.fullscreen, { opacity: entered }]}>
        <Background colors={['#162637', '#0C1522', '#060B13']} locations={[0, .56, 1]}
          start={{ x: .12, y: 0 }} end={{ x: .87, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={{ width, height, transform: [{ translateY: 14 * (1 - entered) }] }}>
          <Workpiece width={width} height={height} />
          <View style={{ position: 'absolute', left: LOGO_X * scale, top: LOGO_Y * scale, width: logoWidth, height: 88 * scale }}>
            {scanned < 1 && <View style={[StyleSheet.absoluteFill, { opacity: .12 }]}><Logo width={logoWidth} /></View>}
            {scanned > 0 && (
              <View style={[styles.scanWindow, { width: logoWidth * scanned }]}>
                <View style={{ position: 'absolute', right: 0, width: logoWidth }}><Logo width={logoWidth} /></View>
              </View>
            )}
          </View>
          <Svg width={width} height={height} viewBox="0 0 360 220" style={StyleSheet.absoluteFill}>
            <G opacity={instrumentOpacity}>
              <Line x1="31" x2="329" y1={tipY + LOGO_Y} y2={tipY + LOGO_Y}
                stroke="#2A7BB8" strokeWidth=".6" strokeDasharray="3 4" opacity=".65" />
              <Line x1={tipX + LOGO_X} x2={tipX + LOGO_X} y1="43" y2="175"
                stroke="#2A7BB8" strokeWidth=".6" strokeDasharray="3 4" opacity=".65" />
              <G x={LOGO_X} y={LOGO_Y}>
                {scanned < 1 && cuts.filter(cut => elapsed >= cut.start).map(cut => (
                  <Path key={cut.start} d={elapsed >= cut.end ? cut.fullPath : trace(cut, fraction(elapsed, cut.start, cut.end)).path}
                    fill="none" stroke="#167BD3" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
                    opacity={elapsed >= cut.end ? .55 * (1 - scanned) : 1} />
                ))}
                <Circle cx={tipX} cy={tipY} r="9" fill="#D6F6FF" fillOpacity=".45" stroke="#0867AF" strokeWidth="1.2" />
                <Circle cx={tipX} cy={tipY} r="3" fill="#F6FCFF" stroke="#0789DC" strokeWidth="1.8" />
              </G>
            </G>
            {scanning && (
              <Line x1={tipX + LOGO_X} x2={tipX + LOGO_X} y1="54" y2="165"
                stroke="#0789DC" strokeWidth="1.4" opacity=".85" />
            )}
          </Svg>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fullscreen: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanWindow: { position: 'absolute', right: 0, top: 0, bottom: 0, overflow: 'hidden' },
});
