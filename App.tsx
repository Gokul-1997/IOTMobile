import React, { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { RootNavigator } from './src/navigation/RootNavigator';
import { BootstrapScreen } from './src/screens/BootstrapScreen';
import { useAuthStore } from './src/store/authStore';

SplashScreen.preventAutoHideAsync().catch(() => {
  // No-op if already handled (e.g. fast refresh during development).
});
// Start the launch animation as soon as the native splash clears.
if (Platform.OS === 'android') SplashScreen.setOptions({ duration: 0 });

function AppShell() {
  const theme = useTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [navigationReady, setNavigationReady] = useState(false);
  const [showLaunch, setShowLaunch] = useState(true);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const onNavigationReady = useCallback(() => setNavigationReady(true), []);
  const onLaunchFinished = useCallback(() => setShowLaunch(false), []);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <View
        style={{ flex: 1 }}
        pointerEvents={showLaunch ? 'none' : 'auto'}
        accessibilityElementsHidden={showLaunch}
        importantForAccessibility={showLaunch ? 'no-hide-descendants' : 'auto'}
      >
        <RootNavigator onReady={onNavigationReady} />
      </View>
      {showLaunch && <BootstrapScreen ready={navigationReady} onFinish={onLaunchFinished} />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppShell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
