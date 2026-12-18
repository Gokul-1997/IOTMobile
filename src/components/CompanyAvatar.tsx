import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { companyPicturePath, loadPicture } from '../api/companyPicture';
import { sessionVersion } from '../api/session';
import { ThemeText as Text } from './ThemeText';

export function CompanyAvatar({ size }: { size: number }) {
  const user = useAuthStore(s => s.user);
  const path = companyPicturePath(user?.company_id ?? null, user?.company_logo_url);
  const key = sessionVersion() + ':' + path;
  const [image, setImage] = useState<{ key: string; uri: string } | null>(null);
  useEffect(() => {
    let active = true;
    if (path) void loadPicture(path).then(uri => {
      if (active) setImage({ key, uri });
    }).catch(() => { if (active) setImage(null); });
    return () => { active = false; };
  }, [key, path]);
  const initials = (user?.username || user?.email || '').split(/[\s._@-]+/).filter(Boolean).slice(0, 2)
    .map(word => word[0].toUpperCase()).join('') || '?';
  const src = image?.key === key ? image.uri : null;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center',
      justifyContent: 'center', backgroundColor: src ? '#fff' : '#2b3990', borderWidth: 1, borderColor: '#ffffff60' }}>
      {src ? <Image source={{ uri: src }} accessibilityLabel="Company logo" resizeMode="contain"
        onError={() => setImage(null)} style={{ width: size * .8, height: size * .8 }} />
        : <Text maxFontSizeMultiplier={1.2} style={{ fontSize: size * .37, fontWeight: '800', color: '#fff' }}>{initials}</Text>}
    </View>
  );
}
