import { umamiFetchJson } from './umami';

const PAGE_SIZE = 500;
const CACHE_MS = 60_000;
const cache = new Map<string, { views: number; expires: number }>();

// Expanded metrics expose pageviews. The basic endpoint counts visitors.
export async function fetchBlogPageviews(
  filter: { path: string } | { search: string },
  signal: AbortSignal
): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  const endAt = Date.now();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const rows = await umamiFetchJson<unknown>(
      '/api/websites/{id}/metrics/expanded',
      { startAt: 0, endAt, type: 'path', ...filter, limit: PAGE_SIZE, offset },
      { signal }
    );
    if (!Array.isArray(rows)) throw new Error('Invalid blog metrics response');
    for (const row of rows) {
      const count = row?.pageviews;
      if (
        typeof row?.name !== 'string' ||
        !(typeof count === 'number' || (typeof count === 'string' && count.trim())) ||
        !Number.isSafeInteger(Number(count)) ||
        Number(count) < 0
      ) {
        throw new Error('Invalid blog pageview count');
      }
      result.set(row.name, Number(count));
    }
    // Overview must read every page because the API orders by visitors.
    if (rows.length < PAGE_SIZE) return result;
  }
}

export async function loadPostViews(paths: string[], signal: AbortSignal) {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expires <= now) cache.delete(key);
  }
  const result = new Map<string, number>();
  const missing = new Set<string>();
  for (const path of paths) {
    const cached = cache.get(path);
    if (cached) result.set(path, cached.views);
    else missing.add(path);
  }
  if (missing.size) {
    const rows = await fetchBlogPageviews({ path: [...missing].join(',') }, signal);
    signal.throwIfAborted();
    for (const path of missing) {
      const views = rows.get(path) ?? 0;
      cache.set(path, { views, expires: now + CACHE_MS });
      result.set(path, views);
    }
  }
  return result;
}
