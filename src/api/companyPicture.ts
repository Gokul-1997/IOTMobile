import type { AuthUser } from '../types/auth';
import { apiClient } from './client';
import { sessionSignal, sessionVersion } from './session';

export function companyPicturePath(companyId: AuthUser['company_id'], url: unknown) {
  if (typeof url !== 'string') return null;
  const match = /^\/api(\/files\/companies\/([1-9]\d*)\/images\/company\/[a-f0-9-]{36}\.(?:jpg|png|webp))$/.exec(url);
  return match && match[2] === String(companyId) ? match[1] : null;
}

export function mayEditPicture(user: AuthUser | null): user is AuthUser {
  return !!user?.company_id && !user.is_snt_super && !user.roles.includes('SNT_SUPER') &&
    (user.roles.includes('COMPANY_ADMIN') || user.roles.includes('ADMIN'));
}

// Headers stay on the authenticated API client. Neither a token nor a
// remote URL supplied by a tenant is passed to the native image loader.
let shared: { key: string; loading: Promise<string> } | undefined;
export function loadPicture(path: string) {
  const key = sessionVersion() + ':' + path;
  if (shared?.key === key) return shared.loading;
  const loading = apiClient.get<Blob>(path, { responseType: 'blob' }).then(({ data }) => {
    if (data.size > 5242880 || !/^image\/(jpeg|png|webp)$/i.test(data.type)) throw Error('Invalid logo');
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(data);
    });
  });
  shared = { key, loading };
  const forget = () => { if (shared?.loading === loading) shared = undefined; };
  const signal = sessionSignal();
  signal.addEventListener('abort', forget, { once: true });
  void loading.catch(forget);
  return loading;
}

export async function savePicture(user: AuthUser, file: FormData | null) {
  const version = sessionVersion();
  if (!mayEditPicture(user)) throw Error('Company admin access required');
  let url: string | null = null;
  if (file) {
    const { data } = await apiClient.post<{ fileUrl: string }>('/upload/company', file,
      { headers: { 'Content-Type': 'multipart/form-data' } });
    if (version !== sessionVersion() || !companyPicturePath(user.company_id, data.fileUrl)) throw Error('Invalid upload');
    url = data.fileUrl;
  }
  const { data } = await apiClient.put('/companies/me/picture', { logo_url: url });
  if (!data.success || data.data?.logo_url !== url) throw Error('Cannot verify picture');
  return url;
}
