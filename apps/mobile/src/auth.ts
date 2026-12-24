import { api } from './api';
import { registerPushToken } from './push';
import { clearSession, getRefreshToken, setSession } from './session';

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  user?: { id: string; email: string; role: string; name: string };
};

export type LoginResult =
  | AuthSession
  | { mfaRequired: true; mfaToken: string }
  | { needsVerification: true; email: string };

export function isSession(result: LoginResult): result is AuthSession {
  return 'accessToken' in result && 'refreshToken' in result;
}

export async function finishAuth(result: AuthSession) {
  setSession({ accessToken: result.accessToken, refreshToken: result.refreshToken });
  await registerPushToken().catch(() => null);
}

export async function login(email: string, password: string) {
  return api<LoginResult>('/auth/login', undefined, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function verifyMfa(mfaToken: string, code: string) {
  return api<AuthSession>('/auth/mfa/verify', undefined, {
    method: 'POST',
    body: JSON.stringify({ mfaToken, code }),
  });
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  gdprConsent: true;
}) {
  return api<{ needsVerification: true; email: string }>('/auth/register', undefined, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function resendVerification(email: string) {
  return api<{ ok: true }>('/auth/resend-verification', undefined, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function verifyEmail(token: string) {
  return api<AuthSession>('/auth/verify-email', undefined, {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function forgotPassword(email: string) {
  return api<{ ok: true }>('/auth/forgot-password', undefined, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(token: string, password: string) {
  return api<LoginResult>('/auth/reset-password', undefined, {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

export async function logout() {
  const refreshToken = getRefreshToken();
  try {
    await api<{ ok: true }>('/auth/logout', undefined, {
      method: 'POST',
      body: JSON.stringify(refreshToken ? { refreshToken } : {}),
    });
  } catch {
    /* still clear local session */
  }
  clearSession();
}
