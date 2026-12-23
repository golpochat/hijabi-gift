import { mkdtempSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { detectProductImage, detectProductVideo, saveProductImage, saveProductVideo } from '../src/common/media';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x00, 0x00, 0x00, 0x00]), Buffer.from('WEBP')]);
const gif = Buffer.from('GIF89a');

describe('product image upload', () => {
  const previous = process.env.UPLOAD_DIR;

  afterEach(() => {
    if (previous === undefined) delete process.env.UPLOAD_DIR;
    else process.env.UPLOAD_DIR = previous;
  });

  it('detects JPEG, PNG, and WebP from magic bytes and rejects GIF', () => {
    expect(detectProductImage(jpeg)?.ext).toBe('.jpg');
    expect(detectProductImage(png)?.ext).toBe('.png');
    expect(detectProductImage(webp)?.ext).toBe('.webp');
    expect(detectProductImage(gif)).toBeNull();
  });

  it('saves a JPEG even if the declared MIME type is wrong', () => {
    process.env.UPLOAD_DIR = mkdtempSync(join(tmpdir(), 'hijabi-upload-'));
    const saved = saveProductImage({ buffer: jpeg, mimetype: 'application/octet-stream', size: jpeg.length });
    expect(saved.filename.endsWith('.jpg')).toBe(true);
    expect(readFileSync(join(process.env.UPLOAD_DIR, saved.filename))).toEqual(jpeg);
  });

  it('rejects GIF and files over 2 MB', () => {
    process.env.UPLOAD_DIR = mkdtempSync(join(tmpdir(), 'hijabi-upload-'));
    expect(() => saveProductImage({ buffer: gif, mimetype: 'image/gif', size: gif.length })).toThrow(BadRequestException);
    const huge = Buffer.concat([jpeg, Buffer.alloc(2_000_000)]);
    expect(() => saveProductImage({ buffer: huge, mimetype: 'image/jpeg', size: huge.length })).toThrow(/2 MB/);
  });
});

describe('product video upload', () => {
  const previous = process.env.UPLOAD_DIR;
  const mp4 = Buffer.concat([Buffer.from([0x00, 0x00, 0x00, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(8)]);

  afterEach(() => {
    if (previous === undefined) delete process.env.UPLOAD_DIR;
    else process.env.UPLOAD_DIR = previous;
  });

  it('detects MP4 from the ftyp box and rejects other files', () => {
    expect(detectProductVideo(mp4)?.ext).toBe('.mp4');
    expect(detectProductVideo(Buffer.from('not-a-video'))).toBeNull();
  });

  it('saves an MP4 and rejects oversized files', () => {
    process.env.UPLOAD_DIR = mkdtempSync(join(tmpdir(), 'hijabi-upload-'));
    const saved = saveProductVideo({ buffer: mp4, mimetype: 'video/mp4', size: mp4.length });
    expect(saved.filename.endsWith('.mp4')).toBe(true);
    const huge = Buffer.concat([mp4, Buffer.alloc(20_000_000)]);
    expect(() => saveProductVideo({ buffer: huge, mimetype: 'video/mp4', size: huge.length })).toThrow(/20 MB/);
  });
});
