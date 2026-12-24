import { describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { isPrivateAddress, parseCsv, parseEuroCents } from '../src/modules/admin/catalog-csv';

describe('catalog CSV', () => {
  it('parses quoted commas and escaped quotes', () => {
    expect(parseCsv('title,description\n"Silk, abaya","A ""soft"" piece"\n')).toEqual([
      ['title', 'description'],
      ['Silk, abaya', 'A "soft" piece'],
    ]);
  });

  it('reads euro prices as cents', () => {
    expect(parseEuroCents('18', 'price')).toBe(1800);
    expect(parseEuroCents('18.5', 'price')).toBe(1850);
    expect(parseEuroCents('18.50', 'price')).toBe(1850);
    expect(() => parseEuroCents('18.555', 'price')).toThrow(BadRequestException);
  });

  it('treats loopback and private ranges as blocked photo hosts', () => {
    expect(isPrivateAddress('127.0.0.1')).toBe(true);
    expect(isPrivateAddress('10.0.0.8')).toBe(true);
    expect(isPrivateAddress('192.168.1.4')).toBe(true);
    expect(isPrivateAddress('172.16.0.2')).toBe(true);
    expect(isPrivateAddress('8.8.8.8')).toBe(false);
  });
});
