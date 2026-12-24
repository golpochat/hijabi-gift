export const COOKIE_CHOICE_KEY = 'mf_cookies';
export const COOKIE_VERSION_KEY = 'mf_cookies_version';
export const COOKIE_CONSENT_EVENT = 'mf-cookies';

export type CookieChoice = 'all' | 'essential' | 'rejected';

export function readCookieChoice(): CookieChoice | null {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem(COOKIE_CHOICE_KEY);
  if (stored === 'all' || stored === 'essential' || stored === 'rejected') return stored;
  return null;
}

export function analyticsAllowed() {
  return readCookieChoice() === 'all';
}
