import type { ReactNode } from 'react';
import BrowserOnly from '@docusaurus/BrowserOnly';
import Skeleton from '@lailai0916/ui/Skeleton';
import { translate } from '@docusaurus/Translate';
import Layout from '@theme/Layout';
import ThemeSettings from './_components/ThemeSettings';
import AccentColor from './_components/AccentColor';
import FontFamily from './_components/FontFamily';
import Typography from './_components/Typography';
import ExperimentalFeatures from './_components/ExperimentalFeatures';
import QuickActions from './_components/QuickActions';
import { PageTitle, PageHeader, PageContent } from '@lailai0916/ui/Page';
import styles from './styles.module.css';

const TITLE = translate({
  id: 'pages.settings.title',
  message: 'Settings',
});
const DESCRIPTION = translate({
  id: 'pages.settings.description',
  message: 'Customize website features and preferences',
});
const MODIFICATION = translate({
  id: 'pages.settings.modification',
  message: 'Personalized <b>Settings</b>',
});

export default function Settings(): ReactNode {
  const tiles = [
    <ThemeSettings key="theme" />,
    <AccentColor key="color" />,
    <FontFamily key="fontFamily" />,
    <Typography key="typography" />,
    <ExperimentalFeatures key="experimental" />,
    <QuickActions key="quickActions" />,
  ];

  return (
    <Layout title={TITLE} description={DESCRIPTION}>
      <PageHeader>
        <PageTitle title={MODIFICATION} description={DESCRIPTION} />
      </PageHeader>
      <PageContent className="site-page-content">
        <BrowserOnly
          fallback={
            <div
              className={styles.layout}
              role="status"
              aria-label={translate({ id: 'pages.settings.loading', message: 'Loading settings…' })}
            >
              {tiles.map((tile) => (
                <Skeleton key={tile.key} height={250} radius={16} />
              ))}
            </div>
          }
        >
          {() => <div className={styles.layout}>{tiles}</div>}
        </BrowserOnly>
      </PageContent>
    </Layout>
  );
}
