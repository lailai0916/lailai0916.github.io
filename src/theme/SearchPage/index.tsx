import type { ReactNode } from 'react';
import clsx from 'clsx';

import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import {
  HtmlClassNameProvider,
  PageMetadata,
  usePluralForm,
  useSearchQueryString,
} from '@docusaurus/theme-common';
import Translate, { translate } from '@docusaurus/Translate';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import SearchField from '@lailai0916/ui/SearchField';
import Button from '@lailai0916/ui/Button';
import DataState from '@lailai0916/ui/DataState';
import useSearchAnalytics from '@site/src/hooks/useSearchAnalytics';
import AlgoliaLogo from './AlgoliaLogo';
import { useSearchVersions, SearchVersionSelectList } from './SearchVersions';
import { useSearchResults } from './useSearchResults';
import styles from './styles.module.css';

function useDocumentsFoundPlural() {
  const { selectMessage } = usePluralForm();
  return (count: number) =>
    selectMessage(
      count,
      translate(
        {
          id: 'theme.SearchPage.documentsFound.plurals',
          description:
            'Pluralized label for "{count} documents found". Use as much plural forms (separated by "|") as your language support (see https://www.unicode.org/cldr/cldr-aux/charts/34/supplemental/language_plural_rules.html)',
          message: 'One document found|{count} documents found',
        },
        { count }
      )
    );
}

function getSearchPageTitle(searchQuery: string | undefined): string {
  return searchQuery
    ? translate(
        {
          id: 'theme.SearchPage.existingResultsTitle',
          message: 'Search results for "{query}"',
          description: 'The search page title for non-empty query',
        },
        {
          query: searchQuery,
        }
      )
    : translate({
        id: 'theme.SearchPage.emptyResultsTitle',
        message: 'Search the documentation',
        description: 'The search page title for empty query',
      });
}

function SearchPageContent(): ReactNode {
  const documentsFoundPlural = useDocumentsFoundPlural();

  const versions = useSearchVersions();
  const [searchQuery, setSearchQuery] = useSearchQueryString();
  const pageTitle = getSearchPageTitle(searchQuery);

  const { searchResultState, contextualSearch, retry, setLoaderRef } = useSearchResults(
    searchQuery,
    versions.searchVersions
  );
  const showVersions = contextualSearch && versions.versionedPlugins.length > 0;
  const availableResults = (searchResultState.totalResults ?? 0) - searchResultState.skipped;
  const searchAnalytics = useSearchAnalytics({
    surface: 'search_page',
    query: searchQuery,
    resultCount: searchResultState.totalResults,
    resultKind: 'records',
    ready: searchResultState.query === searchQuery,
  });
  return (
    <Layout>
      <PageMetadata title={pageTitle} />

      <Head>
        {/*
         We should not index search pages
          See https://github.com/facebook/docusaurus/pull/3233
        */}
        <meta property="robots" content="noindex, follow" />
      </Head>

      <div className="container margin-vert--lg">
        <Heading as="h1">{pageTitle}</Heading>

        <form className="row" onSubmit={(e) => e.preventDefault()}>
          <div
            className={clsx('col', styles.searchQueryColumn, {
              'col--9': showVersions,
              'col--12': !showVersions,
            })}
          >
            <SearchField
              name="q"
              placeholder={translate({
                id: 'theme.SearchPage.inputPlaceholder',
                message: 'Type your search here',
                description: 'The placeholder for search page input',
              })}
              aria-label={translate({
                id: 'theme.SearchPage.inputLabel',
                message: 'Search',
                description: 'The ARIA label for search page input',
              })}
              onValueChange={setSearchQuery}
              onCompositionStart={searchAnalytics.onCompositionStart}
              onCompositionEnd={searchAnalytics.onCompositionEnd}
              value={searchQuery}
              autoComplete="off"
              autoFocus
            />
          </div>

          {showVersions && <SearchVersionSelectList {...versions} />}
        </form>

        <div className="row">
          <div className={clsx('col', 'col--8', styles.searchResultsColumn)}>
            {availableResults > 0 && documentsFoundPlural(availableResults)}
          </div>

          <div className={clsx('col', 'col--4', styles.searchLogoColumn)}>
            <span>
              {translate({
                id: 'theme.SearchPage.algoliaLabel',
                message: 'Powered by',
                description: 'The text explain that the search powered by Algolia',
              })}
            </span>
            <Link to="https://www.algolia.com/" aria-label="Algolia">
              <AlgoliaLogo />
            </Link>
          </div>
        </div>

        {searchResultState.items.length > 0 ? (
          <main>
            {searchResultState.items.map(({ title, url, summary, breadcrumbs }, i) => (
              <article key={i} className={styles.searchResultItem}>
                <Heading as="h2" className={styles.searchResultItemHeading}>
                  <Link
                    to={url}
                    onClick={() => searchAnalytics.trackResultClick(url, i + 1)}
                    onAuxClick={(event) => {
                      if (event.button === 1) searchAnalytics.trackResultClick(url, i + 1);
                    }}
                    dangerouslySetInnerHTML={{ __html: title }}
                  />
                </Heading>

                {breadcrumbs.length > 0 && (
                  <nav
                    aria-label={translate({
                      id: 'components.searchPage.breadcrumbs.ariaLabel',
                      message: 'Breadcrumbs',
                    })}
                  >
                    <ul className={clsx('breadcrumbs', styles.searchResultItemPath)}>
                      {breadcrumbs.map((html, index) => (
                        <li
                          key={index}
                          className="breadcrumbs__item"
                          // Developer provided the HTML, so assume it's safe.
                          dangerouslySetInnerHTML={{ __html: html }}
                        />
                      ))}
                    </ul>
                  </nav>
                )}

                {summary && (
                  <p
                    className={styles.searchResultItemSummary}
                    // Developer provided the HTML, so assume it's safe.
                    dangerouslySetInnerHTML={{ __html: summary }}
                  />
                )}
              </article>
            ))}
          </main>
        ) : (
          [
            searchQuery &&
              !searchResultState.hasMore &&
              !searchResultState.loading &&
              !searchResultState.error && (
                <p key="no-results">
                  <Translate
                    id="theme.SearchPage.noResultsText"
                    description="The paragraph for empty search result"
                  >
                    No results were found
                  </Translate>
                </p>
              ),
            !!searchResultState.loading && <div key="spinner" className={styles.loadingSpinner} />,
          ]
        )}

        {searchResultState.error && (
          <div role="alert">
            <DataState
              message={translate({
                id: 'components.searchPage.error',
                message: 'Search is unavailable. Please try again.',
              })}
              action={
                <Button size="sm" variant="secondary" onClick={retry}>
                  {translate({ id: 'components.searchPage.retry', message: 'Retry' })}
                </Button>
              }
            />
          </div>
        )}

        {searchResultState.hasMore && !searchResultState.error && (
          <div className={styles.loader} ref={setLoaderRef}>
            <Translate
              id="theme.SearchPage.fetchingNewResults"
              description="The paragraph for fetching new search results"
            >
              Fetching new results...
            </Translate>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default function SearchPage(): ReactNode {
  return (
    <HtmlClassNameProvider className="search-page-wrapper">
      <SearchPageContent />
    </HtmlClassNameProvider>
  );
}
