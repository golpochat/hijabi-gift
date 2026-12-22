import { describe, expect, it } from 'vitest';
import { ABANDON_AFTER_MS, abandonCutoff } from '../src/modules/cart/abandoned-cart.service';

describe('abandoned cart recovery window', () => {
  it('waits one hour after the last checkout or cart activity', () => {
    const now = new Date('2026-12-22T22:00:00.000Z');
    expect(ABANDON_AFTER_MS).toBe(60 * 60 * 1000);
    expect(abandonCutoff(now).toISOString()).toBe('2026-12-22T21:00:00.000Z');
  });
});
