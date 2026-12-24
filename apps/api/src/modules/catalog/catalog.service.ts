import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ReviewStatus } from '../../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { availableStock } from '@hijabigift/utils';
import { MailService } from '../../common/mail.service';
import { PreorderService } from '../inventory/preorder.service';
import { SHOP_LOCATION_CODE } from '../inventory/stock.service';

const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 48;

type CatalogSort = 'title' | 'newest' | 'price-asc' | 'price-desc';

function encodeCursor(payload: Record<string, string | number>) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeCursor(raw?: string) {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizeSort(value?: string): CatalogSort {
  if (value === 'newest' || value === 'price-asc' || value === 'price-desc') return value;
  return 'title';
}

function normalizeAudience(value?: string) {
  const next = value?.trim().toUpperCase();
  if (next === 'ADULT' || next === 'KIDS') return next;
  return undefined;
}

function minPriceCents(variants: { priceCents: number }[]) {
  const prices = variants.map((row) => row.priceCents).filter((n) => Number.isFinite(n));
  return prices.length ? Math.min(...prices) : Number.POSITIVE_INFINITY;
}

@Injectable()
export class CatalogService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MailService) private readonly mail: MailService,
    @Inject(PreorderService) private readonly preorder: PreorderService,
  ) {}

  categories() {
    return this.prisma.category.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async sizeCharts(publishedOnly = true) {
    const charts = await this.prisma.sizeChart.findMany({
      where: publishedOnly ? { published: true } : undefined,
      include: { rows: { orderBy: { sortOrder: 'asc' } } },
      orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
    });
    return charts.map((chart) => ({
      id: chart.id,
      categorySlug: chart.categorySlug,
      audience: chart.audience,
      title: chart.title,
      intro: chart.intro,
      guidance: chart.guidance,
      measurePhoto: chart.measurePhoto,
      published: chart.published,
      sortOrder: chart.sortOrder,
      columns: chart.columns,
      rows: chart.rows.map((row) => ({ size: row.size, values: row.values })),
    }));
  }

  collections() {
    return this.prisma.collection.findMany({
      where: { published: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        slug: true,
        name: true,
        description: true,
        inNav: true,
        bannerPath: true,
        sortOrder: true,
      },
    });
  }

  async list(filters: {
    category?: string;
    collection?: string;
    q?: string;
    occasion?: string;
    audience?: string;
    sort?: string;
    sku?: string;
    size?: string;
    color?: string;
    inStock?: boolean;
    forSale?: boolean;
    cursor?: string;
    limit?: number;
  }) {
    const limit = Math.min(MAX_LIMIT, Math.max(1, filters.limit ?? DEFAULT_LIMIT));
    const sort = normalizeSort(filters.sort);
    const audience = normalizeAudience(filters.audience);
    const cursor = decodeCursor(filters.cursor);
    const variantSome: Prisma.ProductVariantWhereInput = {
      active: true,
      ...(filters.size ? { size: { equals: filters.size, mode: 'insensitive' as const } } : {}),
      ...(filters.color ? { color: { equals: filters.color, mode: 'insensitive' as const } } : {}),
      ...(filters.inStock
        ? {
            inventory: {
              some: {
                onHand: { gt: 0 },
                ...(filters.forSale ? { location: { code: SHOP_LOCATION_CODE } } : {}),
              },
            },
          }
        : {}),
    };
    const variantFilter =
      filters.size || filters.color || filters.inStock || filters.sku
        ? {
            variants: {
              some: {
                ...variantSome,
                ...(filters.sku
                  ? {
                      OR: [
                        { sku: { equals: filters.sku, mode: 'insensitive' as const } },
                        { barcode: { equals: filters.sku, mode: 'insensitive' as const } },
                      ],
                    }
                  : {}),
              },
            },
          }
        : {};
    const where: Prisma.ProductWhereInput = {
      published: true,
      ...(filters.forSale || filters.inStock ? { comingSoon: false } : {}),
      ...(filters.category ? { category: { slug: filters.category } } : {}),
      ...(filters.occasion ? { occasion: filters.occasion.trim().toLowerCase() } : {}),
      ...(audience ? { audience } : {}),
      ...(filters.q
        ? {
            OR: [
              { title: { contains: filters.q, mode: 'insensitive' } },
              { description: { contains: filters.q, mode: 'insensitive' } },
              { variants: { some: { sku: { contains: filters.q, mode: 'insensitive' } } } },
              { variants: { some: { barcode: { contains: filters.q, mode: 'insensitive' } } } },
            ],
          }
        : {}),
      ...(filters.collection
        ? { collections: { some: { collection: { slug: filters.collection, published: true } } } }
        : {}),
      ...variantFilter,
    };
    const include = {
      images: { orderBy: { sortOrder: 'asc' as const }, take: 1 },
      category: true,
      variants: {
        where: { active: true },
        include: {
          inventory: filters.forSale ? { where: { location: { code: SHOP_LOCATION_CODE } } } : true,
        },
      },
    };

    if (sort === 'price-asc' || sort === 'price-desc') {
      const products = await this.prisma.product.findMany({
        where,
        include,
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
      });
      const ranked = [...products].sort((a, b) => {
        const priceDelta = minPriceCents(a.variants) - minPriceCents(b.variants);
        if (priceDelta !== 0) return sort === 'price-asc' ? priceDelta : -priceDelta;
        return a.id.localeCompare(b.id);
      });
      const cursorId = typeof cursor?.i === 'string' ? cursor.i : '';
      const start = cursorId ? ranked.findIndex((row) => row.id === cursorId) + 1 : 0;
      const from = start > 0 ? start : 0;
      const page = ranked.slice(from, from + limit);
      const last = page[page.length - 1];
      return {
        items: page.map((p) => this.toDto(p)),
        nextCursor:
          from + limit < ranked.length && last
            ? encodeCursor({ s: sort, p: minPriceCents(last.variants), i: last.id })
            : null,
      };
    }

    const titleCursor =
      sort === 'title' && typeof cursor?.t === 'string' && typeof cursor?.i === 'string'
        ? { t: cursor.t, i: cursor.i }
        : null;
    const newestCursor =
      sort === 'newest' && typeof cursor?.k === 'string' && typeof cursor?.i === 'string'
        ? { k: new Date(cursor.k), i: cursor.i }
        : null;
    const pagedWhere: Prisma.ProductWhereInput = {
      ...where,
      ...(titleCursor
        ? { OR: [{ title: { gt: titleCursor.t } }, { title: titleCursor.t, id: { gt: titleCursor.i } }] }
        : {}),
      ...(newestCursor && !Number.isNaN(newestCursor.k.getTime())
        ? {
            OR: [
              { createdAt: { lt: newestCursor.k } },
              { createdAt: newestCursor.k, id: { lt: newestCursor.i } },
            ],
          }
        : {}),
    };
    const products = await this.prisma.product.findMany({
      where: pagedWhere,
      include,
      orderBy: sort === 'newest' ? [{ createdAt: 'desc' }, { id: 'desc' }] : [{ title: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const page = products.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map((p) => this.toDto(p)),
      nextCursor:
        products.length > limit && last
          ? sort === 'newest'
            ? encodeCursor({ k: last.createdAt.toISOString(), i: last.id })
            : encodeCursor({ t: last.title, i: last.id })
          : null,
    };
  }

  async bySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, published: true },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        category: true,
        variants: { where: { active: true }, include: { inventory: true } },
        reviews: {
          where: { status: ReviewStatus.APPROVED },
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!product) throw new NotFoundException();
    const dto = this.toDto(product);
    if (!product.comingSoon) return dto;
    dto.variants = await Promise.all(
      dto.variants.map(async (variant) => {
        const snap = await this.preorder.snapshot(variant.id);
        return { ...variant, available: snap.available, preorderLimit: snap.variant.preorderLimit };
      }),
    );
    return dto;
  }

  async notify(slug: string, email: string, variantId: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, published: true, comingSoon: true },
      select: { id: true, title: true, slug: true },
    });
    if (!product) throw new NotFoundException();
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId: product.id, active: true },
    });
    if (!variant) throw new BadRequestException('Choose a size and colour.');
    const normalised = email.trim().toLowerCase();
    const existing = await this.prisma.productNotify.findFirst({
      where: { productId: product.id, email: normalised, variantId: variant.id },
    });
    if (!existing) {
      await this.prisma.productNotify.create({
        data: {
          productId: product.id,
          variantId: variant.id,
          email: normalised,
          size: variant.size,
          color: variant.color,
        },
      });
    }
    await this.mail.sendComingSoonWatch(normalised, product.title, product.slug, `${variant.size} / ${variant.color}`);
    return { ok: true };
  }

  async announceRelease(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, title: true, slug: true, published: true, comingSoon: true },
    });
    if (!product || !product.published || product.comingSoon) return;
    const rows = await this.prisma.productNotify.findMany({ where: { productId } });
    for (const row of rows) {
      await this.mail.sendComingSoonReady(row.email, product.title, product.slug);
    }
    await this.prisma.productNotify.deleteMany({ where: { productId } });
  }

  parseReleaseAt(value: string | null | undefined) {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    const date = new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Enter a valid release date.');
    return date;
  }

  private toDto(product: {
    id: string;
    slug: string;
    title: string;
    description: string;
    occasion: string | null;
    coverage: string | null;
    opacity: string | null;
    hijabStyle: string | null;
    prayerReady: boolean;
    audience?: 'ADULT' | 'KIDS';
    comingSoon: boolean;
    releaseAt: Date | null;
    videoUrl?: string | null;
    care: string | null;
    originCountry: string | null;
    category: { slug: string; name: string };
    images: { url: string; alt: string; color?: string | null }[];
    variants: {
      id: string;
      sku: string;
      barcode: string | null;
      size: string;
      color: string;
      fabric: string | null;
      priceCents: number;
      compareAtCents: number | null;
      preorderLimit: number;
      inventory: { onHand: number; reserved: number }[];
    }[];
    reviews?: { rating: number; body: string; user: { name: string }; createdAt?: Date }[];
  }) {
    const reviews = (product.reviews ?? []).map((review) => ({
      rating: review.rating,
      body: review.body,
      name: review.user.name,
      createdAt: review.createdAt,
    }));
    const ratingCount = reviews.length;
    const ratingAvg = ratingCount
      ? reviews.reduce((sum, row) => sum + row.rating, 0) / ratingCount
      : null;
    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      description: product.description,
      occasion: product.occasion,
      coverage: product.coverage,
      opacity: product.opacity,
      hijabStyle: product.hijabStyle,
      prayerReady: product.prayerReady,
      audience: product.audience ?? 'ADULT',
      comingSoon: product.comingSoon,
      releaseAt: product.releaseAt,
      videoUrl: product.videoUrl ?? null,
      care: product.care,
      originCountry: product.originCountry,
      categorySlug: product.category.slug,
      categoryName: product.category.name,
      images: product.images,
      variants: product.variants.map((v) => {
        const onHand = v.inventory.reduce((s, i) => s + i.onHand, 0);
        const reserved = v.inventory.reduce((s, i) => s + i.reserved, 0);
        return {
          id: v.id,
          sku: v.sku,
          barcode: v.barcode,
          size: v.size,
          color: v.color,
          fabric: v.fabric,
          priceCents: v.priceCents,
          compareAtCents: v.compareAtCents,
          preorderLimit: v.preorderLimit,
          available: availableStock(onHand, reserved),
        };
      }),
      reviews,
      ratingAvg,
      ratingCount,
    };
  }
}
