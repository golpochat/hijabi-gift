export type ShopFilters = {
  collection?: string;
  category?: string;
  q?: string;
  size?: string;
  color?: string;
  inStock?: string;
  occasion?: string;
  audience?: string;
  sort?: string;
  after?: string;
};

export const SHOP_SORTS = [
  { value: 'title', label: 'Name A–Z' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
] as const;

export function shopHref(filters: ShopFilters, patch: Partial<ShopFilters> = {}) {
  const next = { ...filters, ...patch };
  const params = new URLSearchParams();
  if (next.q) params.set('q', next.q);
  if (next.size) params.set('size', next.size);
  if (next.color) params.set('color', next.color);
  if (next.inStock) params.set('inStock', next.inStock);
  if (next.occasion) params.set('occasion', next.occasion);
  if (next.audience) params.set('audience', next.audience);
  if (next.sort && next.sort !== 'title') params.set('sort', next.sort);
  if (next.after) params.set('after', next.after);
  if (next.collection && next.category) params.set('category', next.category);
  const path = next.collection
    ? `/collections/${next.collection}`
    : next.category
      ? `/shop/${next.category}`
      : '/shop';
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
