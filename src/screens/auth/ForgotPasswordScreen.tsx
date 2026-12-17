import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { ThemeText as Text } from '../../components/ThemeText';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthLayout, FormAlert } from '../../components/AuthLayout';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import * as authApi from '../../api/auth';
import { RootStackParamList } from '../../navigation/types';
import { ForgotReply, forgotProblem, forgotSentText } from './forgotOutcome';

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

type Nav = NativeStackNavigationProp<RootStackParamList, 'ForgotPassword'>;

/*
 * Ask for a reset link. Since 17 Dec 2026 the answer says what happened: the
 * email sent (and to which address), no account with that email (said under
 * the field), an account or company turned off, or the email not sent.
 */
export function ForgotPasswordScreen() {
  const theme = useTheme();
  const navigation = useNavigation<Nav>();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState<ForgotReply | null>(null);
  const [genericError, setGenericError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const trimmed = email.trim();
    if (!trimmed) { setEmailError('Enter your email address.'); return; }
    if (!isValidEmail(trimmed)) { setEmailError('That is not a valid email address.'); return; }
    setEmailError(undefined);
    setGenericError(null);
    setSubmitting(true);
    try {
      setSent(await authApi.forgotPassword(trimmed));
    } catch (e: any) {
      const problem = forgotProblem(e);
      if (problem.where === 'field') setEmailError(problem.text);
      else setGenericError(problem.text);
    } finally {
      setSubmitting(false);
    }
  };

  const back = (
    <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Back to sign in" hitSlop={12}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 36 }}>
      <Ionicons name="chevron-back" size={20} color={theme.colors.onHeader} />
      <Text style={{ color: theme.colors.onHeader, fontSize: 15, fontWeight: theme.weight.bold as any }}>Sign in</Text>
    </Pressable>
  );

  if (sent) {
    return (
      <AuthLayout title="Check your email" top={back}>
        <View style={{ alignItems: 'center', gap: theme.spacing.md, marginBottom: theme.spacing.xl }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: theme.colors.successBg, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="mail-open-outline" size={30} color={theme.colors.success} />
          </View>
          <Text accessibilityRole="text" accessibilityLiveRegion="polite"
            style={{ fontSize: theme.type.body, color: theme.colors.textSecondary, textAlign: 'center', lineHeight: 22 }}>
            {forgotSentText(sent, email.trim())}
          </Text>
        </View>
        <Button label="Back to sign in" variant="secondary" onPress={() => navigation.goBack()} />
        <Pressable onPress={() => setSent(null)} accessibilityRole="button" hitSlop={8}
          style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: theme.spacing.md }}>
          <Text style={{ color: theme.colors.accent, fontSize: 15, fontWeight: theme.weight.bold as any }}>Use a different email</Text>
        </Pressable>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset your password" subtitle="Enter the email on your account and we will send a link to set a new password." top={back}>
      {genericError ? <FormAlert text={genericError} /> : null}
      <TextField
        label="Email"
        value={email}
        onChangeText={value => { setEmail(value); if (emailError) setEmailError(undefined); }}
        error={emailError}
        placeholder="you@company.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={handleSubmit}
      />
      <Button label="Send reset link" icon="send-outline" onPress={handleSubmit} loading={submitting} />
    </AuthLayout>
  );
}
