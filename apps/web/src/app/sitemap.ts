import type { MetadataRoute } from 'next';
import { loadAllCatalogProducts, loadCatalog, type Category, type Collection } from '@/lib/catalog';

const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

const staticPaths = [
  '',
  '/shop',
  '/about',
  '/contact',
  '/delivery',
  '/size-guide',
  '/legal/business',
  '/legal/terms',
  '/legal/privacy',
  '/legal/returns',
  '/legal/cookies',
  '/collections',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, collections, categories] = await Promise.all([
    loadAllCatalogProducts(),
    loadCatalog<Collection[]>('/catalog/collections'),
    loadCatalog<Category[]>('/catalog/categories'),
  ]);

  const extra: string[] = [];
  if (collections.ok) {
    for (const row of collections.data) {
      const path = `/collections/${row.slug}`;
      if (!staticPaths.includes(path)) extra.push(path);
    }
  }
  if (categories.ok) {
    for (const row of categories.data) extra.push(`/shop/${row.slug}`);
  }
  if (products.ok) {
    for (const product of products.data) extra.push(`/product/${product.slug}`);
  }

  const now = new Date();
  return [...staticPaths, ...extra].map((path) => ({
    url: `${site}${path}`,
    lastModified: now,
    changeFrequency: path.startsWith('/product/') ? 'daily' : 'weekly',
    priority: path === '' ? 1 : path.startsWith('/product/') ? 0.7 : 0.6,
  }));
}
