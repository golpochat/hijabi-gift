export type ShopFilters = {
  category?: string;
  q?: string;
  size?: string;
  color?: string;
  inStock?: string;
  after?: string;
};

export function shopHref(filters: ShopFilters, patch: Partial<ShopFilters> = {}) {
  const next = { ...filters, ...patch };
  const params = new URLSearchParams();
  if (next.q) params.set('q', next.q);
  if (next.size) params.set('size', next.size);
  if (next.color) params.set('color', next.color);
  if (next.inStock) params.set('inStock', next.inStock);
  if (next.after) params.set('after', next.after);
  const path = next.category ? `/shop/${next.category}` : '/shop';
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
