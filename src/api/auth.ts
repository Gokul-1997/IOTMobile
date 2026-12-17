import { apiClient } from './client';
import { LoginResponse } from '../types/auth';
import type { ForgotReply } from '../screens/auth/forgotOutcome';

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>('/auth/login', { email, password });
  return data;
}

export async function logout(refreshToken: string): Promise<void> {
  await apiClient.post('/auth/logout', { refreshToken });
}

/** The address the link went to, and whether the mail server took it at once (17 Dec 2026). */
export async function forgotPassword(email: string): Promise<ForgotReply> {
  const { data } = await apiClient.post<ForgotReply>('/auth/forgot-password', { email });
  return data ?? {};
}
