type Match = { value: string };
type SearchHit = {
  url: string;
  title?: string;
  hierarchy?: Record<string, string | null>;
  _highlightResult?: { hierarchy?: Record<string, Match | null> };
  _snippetResult?: { content?: Match };
};

function formatHighlight(value?: string) {
  return typeof value === 'string' && value.trim()
    ? value.replace(/algolia-docsearch-suggestion--highlight/g, 'search-result-match')
    : '';
}

// Plain index fields share an HTML renderer with Algolia's highlighted fragments.
function plainText(value?: string | null) {
  return typeof value === 'string'
    ? value.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    : '';
}

export function toSearchResult(
  hit: SearchHit,
  siteUrl: string,
  processUrl: (url: string) => string
) {
  if (typeof hit?.url !== 'string' || !hit.url.trim()) return null;
  let url: string;
  try {
    const parsed = new URL(hit.url, siteUrl);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.pathname.startsWith('//'))
      return null;
    url = processUrl(parsed.href);
  } catch {
    // A bad record must not discard the other hits on this page.
    return null;
  }

  const highlights = hit._highlightResult?.hierarchy;
  const titles: string[] = [];
  for (let level = 0; level <= 6; level++) {
    const key = `lvl${level}`;
    const title = formatHighlight(highlights?.[key]?.value) || plainText(hit.hierarchy?.[key]);
    if (title) titles.push(title);
  }
  const content = formatHighlight(hit._snippetResult?.content?.value);
  return {
    title: titles.pop() || plainText(hit.title) || plainText(url),
    url,
    summary: content ? content + '...' : '',
    breadcrumbs: titles,
  };
}

export type SearchResult = NonNullable<ReturnType<typeof toSearchResult>>;
