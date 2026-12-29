import { BadRequestException } from '@nestjs/common';
import { lookup } from 'dns/promises';
import { existsSync, readFileSync } from 'fs';
import { isIP } from 'net';
import { join } from 'path';
import { Prisma } from '../../../generated/prisma';
import { defaultProductDescription, slugify, styleComboKey, styleDefaultsForCategory } from '@hijabigift/utils';
import { writeAudit } from '../../common/audit';
import {
  PRODUCT_IMAGE_MAX,
  PRODUCT_IMAGE_MAX_BYTES,
  detectProductImage,
  saveProductImage,
  uploadDir,
} from '../../common/media';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CatalogCsvKind } from '@hijabigift/validation';

const STYLE_HEADERS = [
  'slug',
  'title',
  'category',
  'description',
  'care',
  'origin_country',
  'occasion',
  'coverage',
  'opacity',
  'hijab_style',
  'prayer_ready',
  'audience',
  'published',
  'coming_soon',
  'photo_url_1',
  'photo_color_1',
  'photo_url_2',
  'photo_color_2',
  'photo_url_3',
  'photo_color_3',
  'photo_url_4',
  'photo_color_4',
  'photo_url_5',
  'photo_color_5',
] as const;

const VARIANT_HEADERS = [
  'slug',
  'sku',
  'barcode',
  'size',
  'color',
  'fabric',
  'cost_eur',
  'price_eur',
  'compare_at_eur',
  'active',
  'preorder_limit',
] as const;

const MAX_ROWS = 2000;
const PHOTO_FETCH_MS = 8000;

export type CatalogImportResult = {
  created: number;
  updated: number;
  photosAdded: number;
  errors: { row: number; message: string }[];
};

export function csvCell(value: string) {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
      continue;
    }
    if (ch === ',') {
      row.push(cell);
      cell = '';
      continue;
    }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = '';
      continue;
    }
    cell += ch;
  }
  if (quoted) throw new BadRequestException('This CSV has an unclosed quote.');
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

export function parseEuroCents(value: string, field: string) {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) throw new BadRequestException(`Enter ${field} in euro, like 18.00.`);
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) throw new BadRequestException(`Enter ${field} in euro, like 18.00.`);
  return Math.round(Number(trimmed) * 100);
}

export function isPrivateAddress(ip: string) {
  const value = ip.toLowerCase();
  if (value === '::1' || value === '0.0.0.0') return true;
  if (value.startsWith('127.') || value.startsWith('10.') || value.startsWith('192.168.') || value.startsWith('169.254.')) {
    return true;
  }
  const mapped = value.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped?.[1]) return isPrivateAddress(mapped[1]);
  const parts = value.split('.').map(Number);
  if (parts.length === 4 && parts[0] === 172 && (parts[1] ?? 0) >= 16 && (parts[1] ?? 0) <= 31) return true;
  if (value.startsWith('fc') || value.startsWith('fd') || value.startsWith('fe80:')) return true;
  return false;
}

function headerKey(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function euroLabel(cents: number | null | undefined) {
  if (cents == null) return '';
  return (cents / 100).toFixed(2);
}

function boolLabel(value: boolean) {
  return value ? 'true' : 'false';
}

function parseBool(value: string, field: string) {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (['true', 'yes', '1'].includes(trimmed)) return true;
  if (['false', 'no', '0'].includes(trimmed)) return false;
  throw new BadRequestException(`${field} must be true or false.`);
}

function rowsFromCsv(csv: string, required: readonly string[]) {
  const table = parseCsv(csv);
  if (table.length < 1) throw new BadRequestException('This CSV has no header row.');
  const headerRow = table[0];
  if (!headerRow) throw new BadRequestException('This CSV has no header row.');
  const headers = headerRow.map(headerKey);
  for (const name of required) {
    const aliases = name === 'price_eur' ? ['price_eur', 'price'] : name === 'category' ? ['category', 'category_name'] : [name];
    if (!aliases.some((alias) => headers.includes(alias))) {
      throw new BadRequestException(`This CSV needs a ${name} column.`);
    }
  }
  const data = table.slice(1);
  if (data.length > MAX_ROWS) throw new BadRequestException(`Import up to ${MAX_ROWS} rows at a time.`);
  return data.map((cells, index) => {
    const record: Record<string, string> = {};
    headers.forEach((header, col) => {
      record[header] = (cells[col] ?? '').trim();
    });
    return { row: index + 2, record };
  });
}

function cell(record: Record<string, string>, ...keys: string[]) {
  for (const key of keys) {
    if (record[key]) return record[key];
  }
  return '';
}

export async function exportCatalogCsv(prisma: PrismaService, kind: CatalogCsvKind, template: boolean) {
  if (kind === 'styles') {
    const lines = [STYLE_HEADERS.join(',')];
    if (!template) {
      const products = await prisma.product.findMany({
        include: { category: true, images: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { title: 'asc' },
      });
      for (const product of products) {
        const photos = Array.from({ length: PRODUCT_IMAGE_MAX }, (_, index) => product.images[index]);
        lines.push(
          [
            product.slug,
            product.title,
            product.category.name,
            product.description,
            product.care ?? '',
            product.originCountry ?? '',
            product.occasion ?? '',
            product.coverage ?? '',
            product.opacity ?? '',
            product.hijabStyle ?? '',
            boolLabel(product.prayerReady),
            product.audience,
            boolLabel(product.published),
            boolLabel(product.comingSoon),
            ...photos.flatMap((image) => [image?.url ?? '', image?.color ?? '']),
          ]
            .map((value) => csvCell(String(value)))
            .join(','),
        );
      }
    }
    return `\uFEFF${lines.join('\n')}\n`;
  }

  const lines = [VARIANT_HEADERS.join(',')];
  if (!template) {
    const variants = await prisma.productVariant.findMany({
      include: { product: { select: { slug: true, title: true } } },
      orderBy: [{ product: { title: 'asc' } }, { sku: 'asc' }],
    });
    for (const variant of variants) {
      lines.push(
        [
          variant.product.slug,
          variant.sku,
          variant.barcode ?? '',
          variant.size,
          variant.color,
          variant.fabric ?? '',
          euroLabel(variant.costCents),
          euroLabel(variant.priceCents),
          euroLabel(variant.compareAtCents),
          boolLabel(variant.active),
          String(variant.preorderLimit),
        ]
          .map((value) => csvCell(String(value)))
          .join(','),
      );
    }
  }
  return `\uFEFF${lines.join('\n')}\n`;
}

async function findCategory(prisma: PrismaService, nameOrSlug: string) {
  const needle = nameOrSlug.trim();
  if (!needle) throw new BadRequestException('Enter a category name.');
  const categories = await prisma.category.findMany();
  const match = categories.find(
    (row) => row.name.toLowerCase() === needle.toLowerCase() || row.slug.toLowerCase() === needle.toLowerCase(),
  );
  if (!match) throw new BadRequestException(`Unknown category ${needle}. Add the category first.`);
  return match;
}

function imageColor(variants: { color: string }[], color?: string) {
  const value = color?.trim() ?? '';
  if (!value) return null;
  const match = variants.find((row) => row.color.toLowerCase() === value.toLowerCase());
  return match?.color ?? null;
}

function localMediaFilename(url: string) {
  const match = url.match(/^\/api\/v1\/media\/([A-Za-z0-9._-]+)$/);
  return match?.[1] ?? null;
}

function publicProductPath(url: string) {
  return /^\/products\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i.test(url) ? url : null;
}

async function assertPublicHttps(raw: string) {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new BadRequestException('Photo URL must be https, /products/…, or /api/v1/media/….');
  }
  if (parsed.protocol !== 'https:') {
    throw new BadRequestException('Photo URL must use https.');
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.localhost')) {
    throw new BadRequestException('Photo URL must be a public https address.');
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addresses.length || addresses.some((row) => isPrivateAddress(row.address))) {
    throw new BadRequestException('Photo URL must be a public https address.');
  }
  return parsed;
}

async function downloadHttpsImage(start: string) {
  let current = start;
  for (let hop = 0; hop < 4; hop += 1) {
    const parsed = await assertPublicHttps(current);
    const response = await fetch(parsed, {
      redirect: 'manual',
      signal: AbortSignal.timeout(PHOTO_FETCH_MS),
      headers: { Accept: 'image/jpeg,image/png,image/webp' },
    });
    if (response.status >= 300 && response.status < 400) {
      const next = response.headers.get('location');
      if (!next) throw new BadRequestException('Photo URL redirected without a next address.');
      current = new URL(next, parsed).toString();
      continue;
    }
    if (!response.ok) throw new BadRequestException('Could not download that photo URL.');
    const length = Number(response.headers.get('content-length') ?? '0');
    if (length > PRODUCT_IMAGE_MAX_BYTES) throw new BadRequestException('Images must be 2 MB or smaller.');
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > PRODUCT_IMAGE_MAX_BYTES) throw new BadRequestException('Images must be 2 MB or smaller.');
    if (!detectProductImage(buffer)) throw new BadRequestException('Use a JPEG, PNG, or WebP.');
    return saveProductImage({ buffer, size: buffer.length });
  }
  throw new BadRequestException('Photo URL redirected too many times.');
}

async function saveImportedPhoto(url: string) {
  const publicPath = publicProductPath(url);
  if (publicPath) return { url: publicPath };
  const mediaName = localMediaFilename(url);
  if (mediaName) {
    const path = join(uploadDir(), mediaName);
    if (!existsSync(path)) throw new BadRequestException('That media photo is not on this server.');
    const buffer = readFileSync(path);
    return saveProductImage({ buffer, size: buffer.length });
  }
  return downloadHttpsImage(url);
}

async function attachStylePhotos(
  prisma: PrismaService,
  productId: string,
  title: string,
  record: Record<string, string>,
  actorId: string,
  row: number,
  errors: CatalogImportResult['errors'],
) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { images: true, variants: { select: { color: true } } },
  });
  if (!product) return 0;
  const wanted = [1, 2, 3, 4, 5]
    .map((index) => ({
      url: cell(record, `photo_url_${index}`),
      color: cell(record, `photo_color_${index}`),
    }))
    .filter((photo) => photo.url);
  if (!wanted.length) return 0;
  if (product.images.length) {
    errors.push({ row, message: `${product.slug} already has photos. Add or change them on Photos.` });
    return 0;
  }
  let added = 0;
  for (const photo of wanted) {
    if (product.images.length + added >= PRODUCT_IMAGE_MAX) {
      errors.push({ row, message: `A style can have up to ${PRODUCT_IMAGE_MAX} photos.` });
      break;
    }
    try {
      const saved = await saveImportedPhoto(photo.url);
      const color = imageColor(product.variants, photo.color);
      if (photo.color && !color) {
        errors.push({
          row,
          message: `${photo.color} is not a colour on ${product.slug} yet. Photo saved without a colour tag.`,
        });
      }
      const image = await prisma.productImage.create({
        data: {
          productId,
          url: saved.url,
          alt: title.slice(0, 120),
          color,
          sortOrder: product.images.length + added,
        },
      });
      await writeAudit(prisma, {
        actorId,
        action: 'product.image.create',
        entity: 'ProductImage',
        entityId: image.id,
        meta: { productId, url: saved.url, source: photo.url },
      });
      added += 1;
    } catch (err) {
      const message = err instanceof BadRequestException ? String(err.message) : 'Could not import that photo URL.';
      errors.push({ row, message });
    }
  }
  return added;
}

export async function importCatalogCsv(
  prisma: PrismaService,
  params: { kind: CatalogCsvKind; csv: string; actorId: string },
): Promise<CatalogImportResult> {
  const result: CatalogImportResult = { created: 0, updated: 0, photosAdded: 0, errors: [] };
  if (params.kind === 'styles') {
    const rows = rowsFromCsv(params.csv, ['title', 'category']);
    for (const { row, record } of rows) {
      try {
        const title = cell(record, 'title');
        if (title.length < 2) throw new BadRequestException('Enter a title.');
        const slug = slugify(cell(record, 'slug') || title);
        if (!slug) throw new BadRequestException('Enter a slug or a title that can form a URL slug.');
        const category = await findCategory(prisma, cell(record, 'category'));
        const defaults = styleDefaultsForCategory(category.slug);
        const existing = await prisma.product.findUnique({ where: { slug } });
        const description = cell(record, 'description') || existing?.description || defaultProductDescription(title, category.name);
        if (description.length < 10) throw new BadRequestException('Description needs at least 10 characters.');
        const audienceRaw = cell(record, 'audience').toUpperCase();
        if (audienceRaw && audienceRaw !== 'ADULT' && audienceRaw !== 'KIDS') {
          throw new BadRequestException('Audience must be ADULT or KIDS.');
        }
        const published = parseBool(cell(record, 'published'), 'published');
        const comingSoon = parseBool(cell(record, 'coming_soon'), 'coming_soon');
        const prayerReady = parseBool(cell(record, 'prayer_ready'), 'prayer_ready');
        const data = {
          title,
          categoryId: category.id,
          description,
          care: cell(record, 'care') || existing?.care || null,
          originCountry: cell(record, 'origin_country', 'origin') || existing?.originCountry || null,
          occasion: cell(record, 'occasion') || existing?.occasion || defaults.occasion,
          coverage: cell(record, 'coverage') || existing?.coverage || defaults.coverage || null,
          opacity: cell(record, 'opacity') || existing?.opacity || null,
          hijabStyle: cell(record, 'hijab_style') || existing?.hijabStyle || null,
          prayerReady: prayerReady ?? existing?.prayerReady ?? defaults.prayerReady,
          audience: (audienceRaw || existing?.audience || 'ADULT') as 'ADULT' | 'KIDS',
          published: published ?? existing?.published ?? false,
          comingSoon: comingSoon ?? existing?.comingSoon ?? false,
        };
        const product = existing
          ? await prisma.product.update({ where: { id: existing.id }, data })
          : await prisma.product.create({ data: { ...data, slug } });
        await writeAudit(prisma, {
          actorId: params.actorId,
          action: existing ? 'product.update' : 'product.create',
          entity: 'Product',
          entityId: product.id,
          meta: { slug, source: 'csv' },
        });
        if (existing) result.updated += 1;
        else result.created += 1;
        result.photosAdded += await attachStylePhotos(
          prisma,
          product.id,
          product.title,
          record,
          params.actorId,
          row,
          result.errors,
        );
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          result.errors.push({ row, message: 'A product with this slug already exists.' });
        } else if (err instanceof BadRequestException) {
          result.errors.push({ row, message: String(err.message) });
        } else {
          result.errors.push({ row, message: 'Could not import this style.' });
        }
      }
    }
    return result;
  }

  const rows = rowsFromCsv(params.csv, ['slug', 'sku', 'size', 'color', 'price_eur']);
  for (const { row, record } of rows) {
    try {
      const slug = slugify(cell(record, 'slug'));
      const sku = cell(record, 'sku').toUpperCase();
      const size = cell(record, 'size');
      const color = cell(record, 'color');
      if (!slug) throw new BadRequestException('Enter the style slug.');
      if (sku.length < 2 || sku.length > 40) throw new BadRequestException('SKU must be 2 to 40 characters.');
      if (!size || size.length > 20) throw new BadRequestException('Enter a size.');
      if (!color || color.length > 40) throw new BadRequestException('Enter a colour.');
      const product = await prisma.product.findUnique({
        where: { slug },
        include: { category: true, variants: true },
      });
      if (!product) throw new BadRequestException(`Unknown style ${slug}. Import the style file first.`);
      if (product.variants.length >= 48 && !product.variants.some((variant) => variant.sku === sku)) {
        throw new BadRequestException(`${slug} already has 48 SKUs.`);
      }
      const defaults = styleDefaultsForCategory(product.category.slug);
      const existing = await prisma.productVariant.findUnique({ where: { sku } });
      if (existing && existing.productId !== product.id) {
        throw new BadRequestException(`${sku} already belongs to another style.`);
      }
      const barcode = cell(record, 'barcode') || existing?.barcode || sku;
      const fabric = cell(record, 'fabric') || existing?.fabric || defaults.fabric;
      const costRaw = cell(record, 'cost_eur', 'cost');
      const priceRaw = cell(record, 'price_eur', 'price');
      const compareRaw = cell(record, 'compare_at_eur', 'compare_at');
      const priceCents = priceRaw ? parseEuroCents(priceRaw, 'price') : existing?.priceCents;
      if (priceCents == null) throw new BadRequestException('Enter price_eur.');
      const costCents = costRaw ? parseEuroCents(costRaw, 'cost') : (existing?.costCents ?? 0);
      const compareAtCents = compareRaw ? parseEuroCents(compareRaw, 'compare-at') : (existing?.compareAtCents ?? null);
      const active = parseBool(cell(record, 'active'), 'active');
      const preorderRaw = cell(record, 'preorder_limit');
      let preorderLimit = existing?.preorderLimit ?? 0;
      if (preorderRaw) {
        const parsed = Number(preorderRaw);
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > 999) {
          throw new BadRequestException('preorder_limit must be 0 to 999.');
        }
        preorderLimit = parsed;
      }
      const clash = product.variants.find(
        (variant) => variant.id !== existing?.id && styleComboKey(variant.size, variant.color) === styleComboKey(size, color),
      );
      if (clash) throw new BadRequestException(`${size} / ${color} is already on this product.`);
      if (existing) {
        await prisma.productVariant.update({
          where: { id: existing.id },
          data: {
            barcode,
            size,
            color,
            fabric,
            costCents,
            supplierCostCents: costCents > 0 ? costCents : null,
            costReviewedAt: null,
            priceCents,
            compareAtCents,
            active: active ?? existing.active,
            preorderLimit,
          },
        });
        await writeAudit(prisma, {
          actorId: params.actorId,
          action: 'product.variant.update',
          entity: 'ProductVariant',
          entityId: existing.id,
          meta: { productId: product.id, sku, source: 'csv' },
        });
        result.updated += 1;
      } else {
        const created = await prisma.productVariant.create({
          data: {
            productId: product.id,
            sku,
            barcode,
            size,
            color,
            fabric,
            costCents,
            supplierCostCents: costCents > 0 ? costCents : null,
            priceCents,
            compareAtCents: compareAtCents ?? undefined,
            weightGrams: defaults.weightGrams,
            active: active ?? true,
            preorderLimit,
          },
        });
        await writeAudit(prisma, {
          actorId: params.actorId,
          action: 'product.variant.create',
          entity: 'ProductVariant',
          entityId: created.id,
          meta: { productId: product.id, sku, source: 'csv' },
        });
        result.created += 1;
      }
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        result.errors.push({ row, message: 'That SKU or barcode is already in use.' });
      } else if (err instanceof BadRequestException) {
        result.errors.push({ row, message: String(err.message) });
      } else {
        result.errors.push({ row, message: 'Could not import this SKU.' });
      }
    }
  }
  return result;
}
