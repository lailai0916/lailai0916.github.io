import { useEffect, useRef, useState } from 'react';
import algoliaSearchHelper from 'algoliasearch-helper';
import { liteClient, type SearchParamsObject } from 'algoliasearch/lite';
import { useEvent } from '@docusaurus/theme-common';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {
  useAlgoliaThemeConfig,
  useSearchResultUrlProcessor,
} from '@docusaurus/theme-search-algolia/client';
import { toSearchResult, type SearchResult } from './searchResult';

const searchOptions = { hitsPerPage: 15, advancedSyntax: true } satisfies SearchParamsObject;
type SearchResultState = {
  items: SearchResult[];
  query: string | null;
  totalResults: number | null;
  skipped: number;
  lastPage: number;
  hasMore: boolean;
  loading: boolean;
  error: boolean;
};

const initialSearchResultState: SearchResultState = {
  items: [],
  query: null,
  totalResults: null,
  skipped: 0,
  lastPage: -1,
  hasMore: false,
  loading: false,
  error: false,
};

export function useSearchResults(
  searchQuery: string | undefined,
  searchVersions: Record<string, string>
) {
  const {
    i18n: { currentLocale },
    siteConfig: { url: siteUrl },
  } = useDocusaurusContext();
  const {
    algolia: { appId, apiKey, indexName, contextualSearch },
  } = useAlgoliaThemeConfig();
  const processSearchResultUrl = useSearchResultUrlProcessor();
  const [searchResultState, setSearchResultState] = useState(initialSearchResultState);
  const requestPage = useRef<((page: number) => void) | null>(null);
  const processUrl = useEvent(processSearchResultUrl);

  useEffect(() => {
    setSearchResultState({ ...initialSearchResultState, loading: Boolean(searchQuery) });
    if (!searchQuery) return;

    // A helper belongs to one query and facet set; obsolete responses cannot update the page.
    let active = true;
    let pendingPage: number | null = null;
    const helper = algoliaSearchHelper(liteClient(appId, apiKey), indexName, {
      ...searchOptions,
      disjunctiveFacets: contextualSearch ? ['language', 'docusaurus_tag'] : [],
    });

    if (contextualSearch) {
      helper.addDisjunctiveFacetRefinement('docusaurus_tag', 'default');
      helper.addDisjunctiveFacetRefinement('language', currentLocale);
      Object.entries(searchVersions).forEach(([pluginId, version]) => {
        helper.addDisjunctiveFacetRefinement('docusaurus_tag', `docs-${pluginId}-${version}`);
      });
    }

    helper.on('result', ({ results: { query, hits, page, nbHits, nbPages } }) => {
      if (!active || page !== pendingPage) return;
      pendingPage = null;
      const items = hits
        .map((hit) => toSearchResult(hit, siteUrl, processUrl))
        .filter((item) => item !== null);
      setSearchResultState((previous) => ({
        items: page === 0 ? items : previous.items.concat(items),
        query,
        totalResults: nbHits,
        skipped: (page === 0 ? 0 : previous.skipped) + hits.length - items.length,
        lastPage: page,
        hasMore: nbPages > page + 1,
        loading: false,
        error: false,
      }));
    });
    helper.on('error', () => {
      if (!active) return;
      pendingPage = null;
      setSearchResultState((previous) => ({ ...previous, loading: false, error: true }));
    });

    const search = (page: number) => {
      if (!active || pendingPage !== null) return;
      pendingPage = page;
      setSearchResultState((previous) => ({ ...previous, loading: true, error: false }));
      helper.setQuery(searchQuery).setPage(page).search();
    };
    requestPage.current = search;
    const timer = window.setTimeout(() => search(0), 300);
    return () => {
      active = false;
      requestPage.current = null;
      window.clearTimeout(timer);
    };
  }, [
    appId,
    apiKey,
    indexName,
    contextualSearch,
    currentLocale,
    siteUrl,
    searchQuery,
    searchVersions,
    processUrl,
  ]);

  const retry = () => requestPage.current?.(searchResultState.lastPage + 1);
  const setLoaderRef = useNextPage(
    searchResultState.hasMore && !searchResultState.loading && !searchResultState.error,
    retry
  );
  return { searchResultState, contextualSearch, retry, setLoaderRef };
}

function useNextPage(enabled: boolean, requestNext: () => void) {
  const loadMore = useEvent(requestNext);
  const [loaderRef, setLoaderRef] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!enabled || !loaderRef || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) loadMore();
      },
      { threshold: 1 }
    );
    observer.observe(loaderRef);
    return () => observer.disconnect();
  }, [enabled, loaderRef, loadMore]);
  return setLoaderRef;
}
