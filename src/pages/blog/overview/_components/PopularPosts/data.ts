import { type getAllBlogItems } from '@site/src/utils/blogData';
import { compareInstantsDescending } from '@site/src/utils/dateTime';
import { fetchBlogPageviews } from '@site/src/utils/blogPageviews';

export const POPULAR_POST_LIMIT = 5;

export type BlogItems = ReturnType<typeof getAllBlogItems>;

export interface PopularPost {
  title: string;
  date: string;
  permalink: string;
  views: number;
}

export async function loadPopularPosts(
  items: BlogItems,
  blogPath: string,
  signal: AbortSignal
): Promise<PopularPost[]> {
  const pinnedPaths = new Set(
    items.filter((post) => post.frontMatter?.pinned === true).map((post) => post.permalink)
  );
  const posts = new Map<string, Omit<PopularPost, 'views'>>();
  for (const item of items) {
    const { title, date, permalink } = item;
    if (!pinnedPaths.has(permalink)) {
      posts.set(permalink, { title, date, permalink });
    }
  }
  if (posts.size === 0) return [];

  const viewsByPath = await fetchBlogPageviews({ search: blogPath }, signal);
  const ranked: PopularPost[] = [];
  for (const post of posts.values()) {
    const views = viewsByPath.get(post.permalink) ?? 0;
    if (views > 0) ranked.push({ ...post, views });
  }

  return ranked
    .sort(
      (a, b) =>
        b.views - a.views ||
        compareInstantsDescending(a.date, b.date) ||
        a.permalink.localeCompare(b.permalink)
    )
    .slice(0, POPULAR_POST_LIMIT);
}
