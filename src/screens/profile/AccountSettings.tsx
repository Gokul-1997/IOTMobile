import React, { useState } from 'react';
import { Image, View } from 'react-native';
import * as Picker from 'expo-image-picker';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemeText as Text } from '../../components/ThemeText';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { Card } from '../../components/Card';
import { apiClient } from '../../api/client';
import { sessionVersion } from '../../api/session';
import { secureTokenStore } from '../../api/secureTokenStore';
import { mayEditPicture, savePicture } from '../../api/companyPicture';
import { useAuthStore } from '../../store/authStore';
import type { AuthUser } from '../../types/auth';

export function patchPicture(owner: AuthUser, version: number, url: string | null) {
  const { user } = useAuthStore.getState();
  if (!user || version !== sessionVersion() || user.id !== owner.id || user.company_id !== owner.company_id ||
      user.company_logo_url === url) return;
  const updated = { ...user, company_logo_url: url };
  useAuthStore.setState({ user: updated });
  void secureTokenStore.setUser(updated).catch(() => {});
}

export function PictureSettings() {
  const { colors } = useTheme();
  const user = useAuthStore(s => s.user);
  const [pending, setPending] = useState<Picker.ImagePickerAsset | null | undefined>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!mayEditPicture(user)) return null;
  const version = sessionVersion();

  async function select() {
    setMessage('');
    setBusy(true);
    try {
      const result = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: .95 });
      if (result.canceled || version !== sessionVersion()) return;
      const image = result.assets[0];
      if (!image || !['image/png', 'image/jpeg', 'image/webp'].includes(image.mimeType ?? '') ||
          (image.fileSize ?? 0) > 5242880 || Math.max(image.width, image.height) > 2560) {
        setMessage('Choose a JPG, PNG or WebP up to 5 MB and 2560 pixels per side.');
        return;
      }
      setPending(image);
    } catch { setMessage('Could not open your photos. Check photo access and try again.'); }
    finally { setBusy(false); }
  }

  async function apply() {
    if (!user || version !== sessionVersion() || pending === undefined || busy) return;
    setBusy(true);
    try {
      const body = pending && new FormData();
      if (body && pending) {
        const ext = pending.mimeType === 'image/jpeg' ? 'jpg' : pending.mimeType?.split('/')[1];
        body.append('file', pending.file ?? ({ uri: pending.uri, type: pending.mimeType, name: 'company.' + ext } as unknown as Blob));
      }
      const url = await savePicture(user, body);
      patchPicture(user, version, url);
      setPending(undefined);
      setMessage(url ? 'Company logo saved.' : 'Company logo removed.');
    } catch { setMessage('Could not save the company picture. Check your access and connection, then retry.'); }
    finally { setBusy(false); }
  }

  return (
    <Card title="Company picture">
      <View style={{ gap: 10 }}>
        {pending && <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>
          {user.username || user.email} · {user.company_name || 'Your company'}
        </Text>}
        {pending && <Image source={{ uri: pending.uri }} accessibilityLabel="Selected logo preview" resizeMode="contain"
          style={{ height: 90, width: '100%', borderRadius: 10, backgroundColor: '#fff' }} />}
        <Text style={{ color: colors.textSecondary, lineHeight: 20 }}>
          {pending === undefined ? 'Your team shares this picture on mobile and web. Use a JPG, PNG or WebP up to 5 MB and 2560 pixels per side.'
            : pending ? 'Upload this logo and show it to everyone in your company on mobile and web?' : 'Remove this logo for everyone in your company? Initials will appear instead.'}
        </Text>
        {pending === undefined ? <>
          <Button variant="secondary" icon="image-outline" label={user.company_logo_url ? 'Change logo' : 'Choose logo'} onPress={select} loading={busy} />
          {!!user.company_logo_url && <Button variant="ghost" label="Remove logo" disabled={busy} onPress={() => { setMessage(''); setPending(null); }} />}
        </> : <>
          <Button label={pending ? 'Save company logo' : 'Confirm removal'} variant={pending ? 'primary' : 'danger'} loading={busy} onPress={apply} />
          <Button label="Cancel" disabled={busy} variant="ghost" onPress={() => { setPending(undefined); setMessage(''); }} />
        </>}
        {!!message && <Text accessibilityLiveRegion="polite" style={{ color: colors.textPrimary }}>{message}</Text>}
      </View>
    </Card>
  );
}

export function PasswordSettings() {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reset = () => { setOpen(false); setCurrent(''); setNext(''); setRepeat(''); setError(''); };
  const submit = async () => {
    if (next !== repeat) { setError('The new passwords do not match.'); return; }
    const version = sessionVersion();
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/auth/change-password', { current_password: current, new_password: next });
      if (version === sessionVersion()) {
        reset();
        await useAuthStore.getState().signOut();
      }
    } catch (e: any) {
      setError(e.response?.status === 400 ? e.response.data?.message || 'Check your password.' : 'Could not change your password. Try again.');
    } finally { setBusy(false); }
  };
  return (
    <Card title="Security">
      {!open ? <Button label="Change password" icon="lock-closed-outline" variant="secondary" onPress={() => setOpen(true)} /> : <>
        <Text style={{ color: colors.textSecondary, lineHeight: 20, marginBottom: 14 }}>
          Use 8–64 characters with uppercase and lowercase letters, a number and a special character. Changing your password signs you out.
        </Text>
        <TextField label="Current password" autoComplete="current-password" value={current} onChangeText={setCurrent} secureTextEntry secureToggle />
        <TextField label="New password" autoComplete="new-password" value={next} onChangeText={setNext} secureTextEntry secureToggle />
        <TextField label="Repeat new password" autoComplete="new-password" value={repeat} onChangeText={setRepeat} secureTextEntry secureToggle />
        {!!error && <Text accessibilityRole="alert" style={{ marginBottom: 10, color: colors.danger }}>{error}</Text>}
        <Button label="Save and sign out" onPress={submit} loading={busy} disabled={!current || !next || !repeat} />
        <Button label="Cancel" variant="ghost" disabled={busy} onPress={reset} />
      </>}
    </Card>
  );
}
