import { UserProfile } from '../types';
import { API_BASE_URL } from './apiConfig';

const AUTH_API_BASE =
  (import.meta as any).env?.VITE_AUTH_API_URL || `${API_BASE_URL}/api/auth`;

export interface GmailCheckResponse {
  valid: boolean;
  available: boolean;
  email: string;
  error: string | null;
}

export interface SendOtpResponse {
  success: boolean;
  email?: string;
  emailVerified?: boolean;
  field?: string;
  code?: string;
  retryAfterSeconds?: number;
  expiresInSeconds?: number;
  resendCooldownSeconds?: number;
  maxAttempts?: number;
  deliveryMode?: 'smtp' | 'dev_preview';
  devOtpPreview?: string;
  message: string;
  backendReachable?: boolean;
}

export interface VerifyOtpResponse {
  success: boolean;
  user?: UserProfile;
  token?: string;
  code?: string;
  attemptsRemaining?: number;
  message: string;
  backendReachable?: boolean;
}

export interface LoginApiResponse {
  success: boolean;
  user?: UserProfile;
  token?: string;
  message: string;
  backendReachable: boolean;
}

export interface RegisterApiResponse {
  success: boolean;
  user?: UserProfile;
  token?: string;
  field?: string;
  message: string;
  backendReachable?: boolean;
}

export interface MeApiResponse {
  success: boolean;
  status?: number;
  user?: UserProfile;
  backendReachable: boolean;
}

async function postJson<T>(url: string, body: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await res.json()) as T;
  return { ok: res.ok, status: res.status, data };
}

export async function apiCheckGmailAvailability(username: string): Promise<GmailCheckResponse | null> {
  try {
    const res = await fetch(`${AUTH_API_BASE}/check-gmail?username=${encodeURIComponent(username)}`, {
      signal: AbortSignal.timeout(15000),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return (await res.json()) as GmailCheckResponse;
  } catch {
    return null;
  }
}

export async function apiRegisterAccount(payload: {
  name: string;
  username: string;
  phone: string;
  password: string;
}): Promise<RegisterApiResponse> {
  try {
    const res = await fetch(`${AUTH_API_BASE}/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { success: false, backendReachable: false, message: 'Registration server unreachable' };
    }
    const data = (await res.json()) as RegisterApiResponse;
    return { ...data, backendReachable: true };
  } catch {
    return { success: false, backendReachable: false, message: 'Registration server unreachable' };
  }
}

export async function apiLogin(payload: {
  email: string;
  password: string;
  phone?: string;
}): Promise<LoginApiResponse> {
  try {
    const res = await fetch(`${AUTH_API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { success: false, backendReachable: false, message: 'Auth server unreachable' };
    }
    const data = (await res.json()) as { success: boolean; user?: UserProfile; token?: string; message: string };
    return { ...data, backendReachable: true };
  } catch {
    return { success: false, backendReachable: false, message: 'Auth server unreachable' };
  }
}

export async function apiGetMe(token: string): Promise<MeApiResponse> {
  try {
    const res = await fetch(`${AUTH_API_BASE}/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15000),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { success: false, backendReachable: false };
    }
    const data = (await res.json()) as { success: boolean; user?: UserProfile };
    return { success: Boolean(data.success && data.user), status: res.status, user: data.user, backendReachable: true };
  } catch {
    return { success: false, backendReachable: false };
  }
}

export async function apiResetPassword(email: string, newPassword: string): Promise<boolean> {
  try {
    const { ok } = await postJson(`${AUTH_API_BASE}/reset-password`, { email, newPassword });
    return ok;
  } catch {
    return false;
  }
}

export async function apiUpdateNotifications(accountId: string, notificationsEnabled: boolean): Promise<boolean> {
  try {
    const res = await fetch(`${AUTH_API_BASE}/notifications`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, notificationsEnabled }),
      signal: AbortSignal.timeout(15000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// Legacy OTP/sync helpers kept safe for compatibility
export async function apiSendRegistrationOtp(_payload: {
  name: string;
  username: string;
  phone: string;
  password: string;
}): Promise<SendOtpResponse> {
  return { success: false, backendReachable: false, message: 'OTP flow disabled' };
}

export async function apiVerifyRegistrationOtp(_payload: {
  email: string;
  otp: string;
}): Promise<VerifyOtpResponse> {
  return { success: false, backendReachable: false, message: 'OTP flow disabled' };
}

export async function apiSyncLegacyAccounts(_accounts: unknown[]): Promise<void> {
  // Handled by real MongoDB User signup/login endpoints
}
