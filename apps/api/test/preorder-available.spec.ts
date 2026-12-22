import { describe, expect, it } from 'vitest';
import { preorderAvailable } from '@hijabigift/utils';

describe('preorderAvailable', () => {
  it('returns zero when the cap is closed', () => {
    expect(preorderAvailable(0, 0, 6, 0)).toBe(0);
  });

  it('caps paid places by the remaining pre-order limit', () => {
    expect(preorderAvailable(4, 1, 6, 0)).toBe(3);
  });

  it('also respects physical stock when units are already in the warehouse', () => {
    expect(preorderAvailable(4, 0, 2, 1)).toBe(1);
  });

  it('uses the cap alone when stock has not arrived', () => {
    expect(preorderAvailable(4, 2, 0, 0)).toBe(2);
  });
});
