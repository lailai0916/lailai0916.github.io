import { useState } from 'react';
import clsx from 'clsx';
import { useAllDocsData } from '@docusaurus/plugin-content-docs/client';
import styles from './styles.module.css';

export function useSearchVersions() {
  const docs = Object.entries(useAllDocsData());
  const [searchVersions, setSearchVersions] = useState<Record<string, string>>(() =>
    Object.fromEntries(docs.map(([id, data]) => [id, data.versions[0].name]))
  );
  const versionedPlugins = docs.filter(([, data]) => data.versions.length > 1);
  function setVersion(id: string, version: string) {
    setSearchVersions((previous) => ({ ...previous, [id]: version }));
  }
  return { searchVersions, versionedPlugins, setVersion };
}

export function SearchVersionSelectList({
  versionedPlugins,
  searchVersions,
  setVersion,
}: ReturnType<typeof useSearchVersions>) {
  return (
    <div className={clsx('col', 'col--3', 'padding-left--none', styles.searchVersionColumn)}>
      {versionedPlugins.map(([pluginId, docsData]) => {
        const labelPrefix = versionedPlugins.length > 1 ? `${pluginId}: ` : '';
        return (
          <select
            key={pluginId}
            onChange={(e) => setVersion(pluginId, e.target.value)}
            value={searchVersions[pluginId]}
            className={styles.searchVersionInput}
          >
            {docsData.versions.map((version) => (
              <option
                key={version.name}
                label={`${labelPrefix}${version.label}`}
                value={version.name}
              />
            ))}
          </select>
        );
      })}
    </div>
  );
}
