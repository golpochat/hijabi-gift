export const RECENTLY_VIEWED_KEY = 'mf_recent';
export const RECENTLY_VIEWED_LIMIT = 8;

export function readRecentlyViewed(): string[] {
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((row): row is string => typeof row === 'string' && row.length > 0).slice(0, RECENTLY_VIEWED_LIMIT);
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(slug: string) {
  const next = [slug, ...readRecentlyViewed().filter((row) => row !== slug)].slice(0, RECENTLY_VIEWED_LIMIT);
  localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
}
