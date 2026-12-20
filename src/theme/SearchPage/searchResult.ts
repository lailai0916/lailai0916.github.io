type Match = { value: string };
type SearchHit = {
  url: string;
  _highlightResult?: { hierarchy?: Record<string, Match | null> };
  _snippetResult?: { content?: Match };
};

function formatHighlight(value: string) {
  return value.replace(/algolia-docsearch-suggestion--highlight/g, 'search-result-match');
}

export function toSearchResult(hit: SearchHit, processUrl: (url: string) => string) {
  const titles = Object.values(hit._highlightResult?.hierarchy ?? {}).flatMap((match) =>
    match?.value ? [formatHighlight(match.value)] : []
  );
  const content = hit._snippetResult?.content?.value;
  return {
    title: titles.pop() ?? '',
    url: processUrl(hit.url),
    summary: content ? formatHighlight(content) + '...' : '',
    breadcrumbs: titles,
  };
}

export type SearchResult = ReturnType<typeof toSearchResult>;
