import { afterEach, describe, expect, it } from 'vitest';
import { authCookieClearOptions, authCookieOptions } from '../src/common/http';

const originalDomain = process.env.COOKIE_DOMAIN;
const originalEnv = process.env.NODE_ENV;

afterEach(() => {
  if (originalDomain === undefined) delete process.env.COOKIE_DOMAIN;
  else process.env.COOKIE_DOMAIN = originalDomain;
  process.env.NODE_ENV = originalEnv;
});

describe('auth cookies', () => {
  it('clears production cookies with the same domain used to set them', () => {
    process.env.COOKIE_DOMAIN = 'hijabigift.com';
    process.env.NODE_ENV = 'production';
    expect(authCookieOptions(1000)).toMatchObject({
      domain: 'hijabigift.com',
      path: '/',
      secure: true,
      sameSite: 'lax',
      httpOnly: true,
    });
    expect(authCookieClearOptions()).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      domain: 'hijabigift.com',
    });
  });
});
