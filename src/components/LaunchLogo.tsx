import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeProvider';
import { StmMexaLogo } from './StmMexaLogo';

export const MEXA_TAGLINE = 'Machine Experience Analytics (MEXA)';
const DURATION_MS = 2_600;

// The E, X and A form one path in the brand artwork. Isolate each at its
// actual join in the 246 × 88 viewBox, keeping the gradient in logo space.
const letters = [
  { name: 'STM', left: 20, right: 140, top: 0, bottom: 32, start: 40 },
  { name: 'M', left: 0, right: 87, top: 36, bottom: 88, start: 145 },
  { name: 'E', left: 87, right: 136.115, top: 36, bottom: 88, start: 345 },
  { name: 'X', left: 136.115, right: 193.436, top: 36, bottom: 88, start: 545 },
  { name: 'A', left: 193.436, right: 246, top: 36, bottom: 88, start: 745 },
];

export function LaunchLogo({ active, dark, reduceMotion, onComplete }: {
  active: boolean;
  dark: boolean;
  reduceMotion: boolean;
  onComplete: () => void;
}) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const logoWidth = Math.min(width * .81, height * .71, 420);
  const unit = logoWidth / 246;
  const [time] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active || reduceMotion) return;
    const animation = Animated.timing(time, {
      toValue: DURATION_MS,
      duration: DURATION_MS,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => { if (finished) onComplete(); });
    return () => animation.stop();
  }, [active, reduceMotion, onComplete, time]);

  const animate = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const guideColor = dark ? '#A6C4E3' : '#254D82';
  const glint = animate([1_310, 1_890], [-20 * unit, logoWidth]);

  return (
    <View style={styles.fullscreen} pointerEvents="none">
      {!reduceMotion && (
        <Animated.View style={[styles.fullscreen, { opacity: animate([0, 170], [1, 0]) }]}>
          <StmMexaLogo width={dark ? 94 : 116} onDark={dark} />
        </Animated.View>
      )}
      <View style={{ width: logoWidth, height: unit * 88 }}>
        {!reduceMotion && (
          <Animated.View style={[StyleSheet.absoluteFill, {
            opacity: animate([0, 250, 830, 1_470], [0, .16, .16, 0]),
          }]}>
            {[0, 38, 88].map(y => (
              <View key={y} style={{
                position: 'absolute', left: '-12%', right: '-12%', top: y * unit,
                height: StyleSheet.hairlineWidth, backgroundColor: guideColor,
              }} />
            ))}
            {[0, 87, 136.115, 193.436, 246].map(x => (
              <View key={x} style={{
                position: 'absolute', top: '-25%', bottom: '-50%', left: x * unit,
                width: StyleSheet.hairlineWidth, backgroundColor: guideColor,
              }} />
            ))}
          </Animated.View>
        )}
        {!reduceMotion && letters.map(({ name, left, right, top, bottom, start }) => (
          <Animated.View key={name} style={[styles.slice, {
            left: left * unit, top: top * unit,
            width: (right - left) * unit, height: (bottom - top) * unit,
            opacity: animate([start, start + 180, 1_380, 1_420], [0, 1, 1, 0]),
            transform: [
              { perspective: 440 * unit },
              { translateX: animate([start, start + 240, start + 420, start + 560],
                [38 * unit, 9 * unit, -unit, 0]) },
              { translateY: animate([start, start + 280, start + 540],
                [unit * (name === 'STM' ? 21 : 12), -unit, 0]) },
              { rotateY: time.interpolate({
                inputRange: [start, start + 230, start + 395, start + 560],
                outputRange: ['-68deg', '-25deg', '4deg', '0deg'],
                extrapolate: 'clamp',
              }) },
              { scale: animate([start, start + 275, start + 425, start + 560], [.54, .92, 1.025, 1]) },
            ],
          }]}>
            <View style={{ left: -left * unit, top: -top * unit, position: 'absolute' }}>
              <StmMexaLogo width={logoWidth} onDark={dark} />
            </View>
          </Animated.View>
        ))}
        {/* Switch to the continuous vector after assembly to eliminate fractional-pixel seams. */}
        <Animated.View style={{ opacity: reduceMotion ? 1 : animate([1_310, 1_380], [0, 1]) }}>
          <StmMexaLogo width={logoWidth} onDark={dark} />
        </Animated.View>
        {!reduceMotion && <>
          <Animated.View style={[styles.slice, {
            top: 0, left: 0, width: 20 * unit, height: 88 * unit,
            opacity: animate([1_310, 1_550, 1_890], [0, .22, 0]),
            transform: [{ translateX: glint }],
          }]}>
            <Animated.View style={{ width: logoWidth, transform: [{ translateX: Animated.multiply(glint, -1) }] }}>
              <StmMexaLogo width={logoWidth} onDark={dark} variant="highlight" />
            </Animated.View>
          </Animated.View>
          <Animated.View style={[styles.track, {
            top: 97 * unit,
            opacity: animate([220, 380, 1_170, 1_590], [0, 1, 1, 0]),
            transform: [
              { translateX: animate([220, 1_170, 1_590], [-logoWidth / 2, 0, logoWidth / 2]) },
              { scaleX: animate([220, 1_170, 1_590], [0, 1, 0]) },
            ],
          }]}>
            <LinearGradient colors={['#2B3990', '#EF4136']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={{ width: '100%', height: unit }} />
          </Animated.View>
        </>}
      </View>
      <View style={{ flexDirection: 'row', gap: 3.2 * unit, marginTop: 16 * unit }}>
        {MEXA_TAGLINE.split(' ').map((word, i) => {
          const start = 1_195 + i * 115;
          return (
            <Animated.Text key={word} allowFontScaling={false} style={{
              fontFamily: theme.font.medium, fontSize: 11.2 * unit,
              color: word === '(MEXA)' ? (dark ? '#FF877F' : '#B23F52') : (dark ? '#E3ECFB' : '#102B4E'),
              opacity: reduceMotion ? 1 : animate([start, start + 225], [0, 1]),
              transform: [{ translateY: reduceMotion ? 0 :
                animate([start, start + 180, start + 340], [unit * 10, unit * 1.5, 0]) }],
            }}>
              {word}
            </Animated.Text>
          );
        })}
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
  slice: { position: 'absolute', overflow: 'hidden' },
  track: { position: 'absolute', left: 0, width: '100%' },
});
