import React, { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StmMexaLogo } from './StmMexaLogo';

const DURATION_MS = 2_370;

/* The window moves over fixed artwork. Opposite translations keep all
   three renderings of the logo aligned while the window crosses them. */
function LogoWindow({ x, width, logoWidth, opacity, children }: {
  x: Animated.AnimatedInterpolation<number>;
  width: number;
  logoWidth: number;
  opacity?: Animated.AnimatedInterpolation<number>;
  children: ReactNode;
}) {
  return (
    <Animated.View style={[styles.window, { width, opacity, transform: [{ translateX: x }] }]}>
      <Animated.View style={{ width: logoWidth, transform: [{ translateX: Animated.multiply(x, -1) }] }}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

export function LaunchLogo({ active, dark, onComplete }: {
  active: boolean;
  dark: boolean;
  onComplete: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const logoWidth = Math.min(width * .73, height * .72, 335);
  const glintWidth = logoWidth * .16;
  const [time] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active) return;
    const animation = Animated.timing(time, {
      toValue: DURATION_MS,
      duration: DURATION_MS,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => { if (finished) onComplete(); });
    return () => animation.stop();
  }, [active, onComplete, time]);

  const animate = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

  return (
    <View style={styles.fullscreen} pointerEvents="none">
      <Animated.View style={[styles.fullscreen, { opacity: animate([0, 165], [1, 0]) }]}>
        <StmMexaLogo width={dark ? 94 : 116} onDark={dark} />
      </Animated.View>
      <Animated.View style={{
        width: logoWidth,
        height: logoWidth * 88 / 246,
        overflow: 'hidden',
        transform: [{ scale: animate([105, 1_280, 1_890], [.93, 1.025, 1]) }],
      }}>
        <LogoWindow width={logoWidth} logoWidth={logoWidth}
          x={animate([105, 510, 760], [-logoWidth, -logoWidth * .29, 0])}
          opacity={animate([105, 460, 1_160, 1_470], [.16, .59, .59, 0])}>
          <StmMexaLogo width={logoWidth} onDark={dark} variant="outline" />
        </LogoWindow>
        <LogoWindow width={logoWidth} logoWidth={logoWidth}
          x={animate([445, 738, 1_067, 1_405], [-logoWidth, -logoWidth * .78, -logoWidth * .25, 0])}>
          <StmMexaLogo width={logoWidth} onDark={dark} />
        </LogoWindow>
        <LogoWindow width={glintWidth} logoWidth={logoWidth}
          x={animate([1_355, 1_875], [-glintWidth, logoWidth])}
          opacity={animate([1_355, 1_500, 1_735, 1_875], [0, .22, .17, 0])}>
          <StmMexaLogo width={logoWidth} onDark={dark} variant="highlight" />
        </LogoWindow>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fullscreen: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  window: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
});
