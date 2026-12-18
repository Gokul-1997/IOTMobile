import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, StyleSheet, useColorScheme } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { LaunchLogo, MEXA_TAGLINE } from '../components/LaunchLogo';
import { useTheme } from '../theme/ThemeProvider';

export function BootstrapScreen({ ready, onFinish }: { ready: boolean; onFinish: () => void }) {
  const { reduceMotion } = useTheme();
  const dark = useColorScheme() === 'dark';
  const [opacity] = useState(() => new Animated.Value(1));
  const splashHidden = useRef(false);
  const [laidOut, setLaidOut] = useState(false);
  const [motionComplete, setMotionComplete] = useState(false);

  const onLayout = useCallback(() => {
    if (splashHidden.current) return;
    splashHidden.current = true;
    SplashScreen.hide();
    setLaidOut(true);
  }, []);

  const finishMotion = useCallback(() => setMotionComplete(true), []);

  useEffect(() => {
    if (!laidOut || !ready) return;
    if (reduceMotion) {
      const hold = setTimeout(onFinish, 850);
      return () => clearTimeout(hold);
    }
    if (!motionComplete) return;
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    fade.start(({ finished }) => { if (finished) onFinish(); });
    return () => fade.stop();
  }, [laidOut, ready, reduceMotion, motionComplete, opacity, onFinish]);

  return (
    <Animated.View
      onLayout={onLayout}
      accessible
      accessibilityLabel={`Opening STM MEXA. ${MEXA_TAGLINE}`}
      accessibilityViewIsModal
      style={[styles.screen, { backgroundColor: dark ? '#0B0C10' : '#FFFFFF', opacity }]}
    >
      <StatusBar style={dark ? 'light' : 'dark'} hidden={laidOut && !reduceMotion} />
      <LaunchLogo active={laidOut} dark={dark} reduceMotion={reduceMotion} onComplete={finishMotion} />
      {(motionComplete || reduceMotion) && !ready && (
        <ActivityIndicator color={dark ? '#A6C4E3' : '#102B4E'} style={styles.indicator} />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: { position: 'absolute', top: '78%' },
});
