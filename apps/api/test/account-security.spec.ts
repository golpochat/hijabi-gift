import { describe, expect, it } from 'vitest';
import { changeEmailSchema, changePasswordSchema } from '@hijabigift/validation';

describe('changePasswordSchema', () => {
  it('accepts a current password and matching new passwords', () => {
    expect(
      changePasswordSchema.parse({
        currentPassword: 'old-password',
        password: 'new-password',
        confirmPassword: 'new-password',
      }),
    ).toMatchObject({ password: 'new-password' });
  });

  it('rejects mismatched or short passwords', () => {
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: 'old-password',
        password: 'new-password',
        confirmPassword: 'other-password',
      }),
    ).toThrow();
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: 'old-password',
        password: 'short',
        confirmPassword: 'short',
      }),
    ).toThrow();
  });
});

describe('changeEmailSchema', () => {
  it('accepts a new email and the current password', () => {
    expect(changeEmailSchema.parse({ email: '  Amina@Example.com ', password: 'secret' })).toEqual({
      email: 'Amina@Example.com',
      password: 'secret',
    });
  });

  it('rejects an invalid email', () => {
    expect(() => changeEmailSchema.parse({ email: 'not-an-email', password: 'secret' })).toThrow();
  });
});
