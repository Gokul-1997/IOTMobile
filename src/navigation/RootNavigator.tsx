import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeProvider';
import { useAuthStore } from '../store/authStore';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { MachineDetailScreen } from '../screens/machine/MachineDetailScreen';
import { MainTabs } from './MainTabs';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { AppBar } from '../components/AppBar';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator({ onReady }: { onReady?: () => void } = {}) {
  const theme = useTheme();
  const status = useAuthStore((s) => s.status);
  const authorizationVersion = useAuthStore((s) => s.authorizationVersion);

  const navTheme = {
    ...(theme.isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.isDark ? DarkTheme.colors : DefaultTheme.colors),
      // the navy end of the STM field: what shows for a frame between screens
      background: theme.colors.field[3],
      primary: theme.colors.accent,
      card: theme.colors.surface,
      border: theme.colors.border,
      text: theme.colors.textPrimary,
    },
  };

  if (status === 'checking') {
    return null;
  }

  return (
    <NavigationContainer key={authorizationVersion} theme={navTheme} onReady={onReady}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {status === 'signedIn' ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen name="Profile" component={ProfileScreen} options={({ navigation }) => ({
              animation: theme.reduceMotion ? 'none' : 'slide_from_right',
              headerShown: true,
              header: () => <AppBar helpScreen="Profile" profileActive onBack={() => navigation.goBack()} />,
            })} />
            {/* the app bar again, with a back button before the logo */}
            <Stack.Screen name="MachineDetail" component={MachineDetailScreen} options={({ navigation }) => ({
              animation: theme.reduceMotion ? 'none' : 'slide_from_right',
              headerShown: true,
              header: () => (
                <AppBar helpScreen="MachineDetail" onBack={() => navigation.goBack()} onProfile={() => navigation.navigate('Profile')} />
              ),
            })} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ animation: theme.reduceMotion ? 'none' : 'slide_from_right' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
