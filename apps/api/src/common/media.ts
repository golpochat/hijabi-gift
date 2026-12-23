import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { BadRequestException } from '@nestjs/common';

export const PRODUCT_IMAGE_MAX = 5;
export const PRODUCT_IMAGE_MAX_BYTES = 2_000_000;
export const PRODUCT_VIDEO_MAX_BYTES = 20_000_000;

export function uploadDir() {
  const dir = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

export function detectProductImage(buffer: Buffer): { mime: 'image/jpeg' | 'image/png' | 'image/webp'; ext: '.jpg' | '.png' | '.webp' } | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: '.png' };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }
  return null;
}

export function saveProductImage(file?: {
  buffer?: Buffer;
  path?: string;
  mimetype?: string;
  size?: number;
  originalname?: string;
}) {
  const fromDisk = file?.path && existsSync(file.path) ? readFileSync(file.path) : undefined;
  const buffer = file?.buffer?.length ? file.buffer : fromDisk;
  if (!buffer?.length) throw new BadRequestException('Choose an image file.');
  if ((file?.size ?? buffer.length) > PRODUCT_IMAGE_MAX_BYTES || buffer.length > PRODUCT_IMAGE_MAX_BYTES) {
    throw new BadRequestException('Images must be 2 MB or smaller.');
  }
  const detected = detectProductImage(buffer);
  if (!detected) throw new BadRequestException('Use a JPEG, PNG, or WebP.');
  const name = `${randomUUID()}${detected.ext}`;
  writeFileSync(join(uploadDir(), name), buffer);
  if (file?.path && existsSync(file.path)) unlinkSync(file.path);
  return { filename: name, url: `/api/v1/media/${name}` };
}

export function detectProductVideo(buffer: Buffer) {
  if (buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp') {
    return { mime: 'video/mp4' as const, ext: '.mp4' as const };
  }
  return null;
}

export function saveProductVideo(file?: {
  buffer?: Buffer;
  path?: string;
  mimetype?: string;
  size?: number;
  originalname?: string;
}) {
  const fromDisk = file?.path && existsSync(file.path) ? readFileSync(file.path) : undefined;
  const buffer = file?.buffer?.length ? file.buffer : fromDisk;
  if (!buffer?.length) throw new BadRequestException('Choose an MP4 video.');
  if ((file?.size ?? buffer.length) > PRODUCT_VIDEO_MAX_BYTES || buffer.length > PRODUCT_VIDEO_MAX_BYTES) {
    throw new BadRequestException('Videos must be 20 MB or smaller.');
  }
  const detected = detectProductVideo(buffer);
  if (!detected) throw new BadRequestException('Use an MP4 video.');
  const name = `${randomUUID()}${detected.ext}`;
  writeFileSync(join(uploadDir(), name), buffer);
  if (file?.path && existsSync(file.path)) unlinkSync(file.path);
  return { filename: name, url: `/api/v1/media/${name}` };
}

export function removeUploadedMedia(url?: string | null) {
  const filename = url?.split('/').pop();
  if (!filename || !filename.includes('.')) return;
  const path = join(uploadDir(), filename);
  if (existsSync(path)) unlinkSync(path);
}
