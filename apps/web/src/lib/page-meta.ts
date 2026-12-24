import type { Metadata } from 'next';
import { BRAND } from '@hijabigift/config';
import { absoluteUrl } from '@/lib/share';

export type PageMetaOptions = {
  path?: string;
  index?: boolean;
};

export function pageMeta(
  title: string,
  description: string,
  image?: string,
  options?: PageMetaOptions,
): Metadata {
  const imageUrl = image ? absoluteUrl(image) : undefined;
  const canonical = options?.path ? absoluteUrl(options.path) : undefined;
  const index = options?.index !== false;
  return {
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      title: `${title} · ${BRAND.name}`,
      description,
      siteName: BRAND.name,
      locale: 'en_IE',
      url: canonical,
      images: imageUrl ? [{ url: imageUrl, alt: title }] : undefined,
    },
    twitter: imageUrl ? { card: 'summary_large_image', title, description, images: [imageUrl] } : undefined,
  };
}

export function privateMeta(title: string, description: string): Metadata {
  return pageMeta(title, description, undefined, { index: false });
}
