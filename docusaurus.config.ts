import { themes as prismThemes } from 'prism-react-renderer';
import type { Config, LoadContext, Plugin } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

import { execSync } from 'child_process';
import { simpleHash } from '@docusaurus/utils';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import remarkProblem from './src/remark/remarkProblem';
import { toShanghaiDateTimeString } from './src/utils/dateTime';

const defaultLocale = 'en';
const siteUrl = 'https://lailai.one';
const storageNamespace = simpleHash(`${siteUrl}/`, 3);
const legacyChineseStorageNamespace = simpleHash(`${siteUrl}/zh-Hans/`, 3);

function safeGit(cmd: string, fallback = ''): string {
  try {
    return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return fallback;
  }
}

// The classic theme loads Prism on every page just to register extra grammars.
// With none configured, CodeBlock can load Prism with its own route.
function prismOnDemand({ siteConfig }: LoadContext): Plugin {
  const { prism } = siteConfig.themeConfig as Preset.ThemeConfig;
  return {
    name: 'prism-on-demand',
    configureWebpack() {
      if (prism?.additionalLanguages?.length) return;
      const bootstrap = require.resolve('@docusaurus/theme-classic/lib/prism-include-languages');
      return { resolve: { alias: { [bootstrap.replace(/\.js$/, '')]: false } } };
    },
  };
}

const BUILD_TIME = toShanghaiDateTimeString(new Date());
const GIT_SHA = safeGit('git rev-parse --short=8 HEAD', 'dev');
const GIT_COUNT = safeGit('git rev-list --count HEAD', '0');
const DEBUG_ID = `${GIT_SHA}-${GIT_COUNT}`;

const config: Config = {
  title: "lailai's Home",
  tagline:
    "lailai's personal website for sharing technical notes, project experience, and learning insights.",
  favicon: 'img/favicon.ico',
  headTags: [
    {
      tagName: 'script',
      attributes: {},
      // Migrate before Docusaurus restores the theme, avoiding a light-mode flash.
      innerHTML: `(function () {
  try {
    for (const key of ['theme', 'ifm-theme-colors']) {
      const legacyKey = key + '-${legacyChineseStorageNamespace}';
      const sharedKey = key + '-${storageNamespace}';
      const value = localStorage.getItem(legacyKey);
      if (value !== null && localStorage.getItem(sharedKey) === null &&
          (key !== 'theme' || value === 'light' || value === 'dark')) {
        localStorage.setItem(sharedKey, value);
      }
      localStorage.removeItem(legacyKey);
    }
    const themeKey = 'theme-${storageNamespace}';
    const theme = localStorage.getItem(themeKey);
    if (theme !== null && theme !== 'light' && theme !== 'dark') {
      localStorage.removeItem(themeKey);
    }
  } catch {}
})();`,
    },
    {
      tagName: 'link',
      attributes: {
        rel: 'apple-touch-icon',
        href: '/img/logo.png',
      },
    },
  ],

  future: {
    v4: true,
    faster: true,
  },

  url: siteUrl,
  baseUrl: process.env.BUILD_LOCALE === 'zh-Hans' ? '/zh-Hans/' : '/',

  // Keep the root site's existing namespace when switching languages.
  storage: { namespace: storageNamespace },

  organizationName: 'lailai0916',
  projectName: 'lailai0916.github.io',

  trailingSlash: false,
  onBrokenLinks: 'throw',

  customFields: {
    buildTime: BUILD_TIME,
    debugId: DEBUG_ID,
  },

  i18n: {
    defaultLocale,
    locales: [defaultLocale, 'zh-Hans'],
    // Single-locale CI builds must preserve both languages' deployment paths.
    localeConfigs: {
      en: { baseUrl: '/' },
      'zh-Hans': { baseUrl: '/zh-Hans/' },
    },
  },

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',

          // showLastUpdateAuthor: true,
          showLastUpdateTime: true,
          editLocalizedFiles: true,
          editUrl: 'https://github.com/lailai0916/lailai0916.github.io/tree/main/',

          remarkPlugins: [
            remarkMath,
            remarkProblem,
            [require('@docusaurus/remark-plugin-npm2yarn'), { sync: true }],
          ],
          rehypePlugins: [rehypeKatex],
          admonitions: { extendDefaults: true, keywords: ['example'] },
        },
        blog: {
          showReadingTime: true,
          blogTitle: 'Blog',
          blogDescription: "lailai's Blog",
          postsPerPage: 'ALL',
          blogSidebarCount: 0,
          // Logical pinning: frontmatter `pinned: true` floats the post to the
          // top of the listing while preserving its real publish date.
          processBlogPosts: async ({ blogPosts }) => {
            const pinned = blogPosts.filter((p) => p.metadata.frontMatter.pinned === true);
            const rest = blogPosts.filter((p) => p.metadata.frontMatter.pinned !== true);
            return [...pinned, ...rest];
          },
          feedOptions: {
            type: 'all',
            xslt: true,
          },

          // showLastUpdateAuthor: true,
          showLastUpdateTime: true,
          editLocalizedFiles: true,
          editUrl: 'https://github.com/lailai0916/lailai0916.github.io/tree/main/',

          onInlineTags: 'warn',
          onInlineAuthors: 'warn',
          onUntruncatedBlogPosts: 'warn',

          remarkPlugins: [
            remarkMath,
            remarkProblem,
            [require('@docusaurus/remark-plugin-npm2yarn'), { sync: true }],
          ],
          rehypePlugins: [rehypeKatex],
          admonitions: { extendDefaults: true, keywords: ['example'] },
        },
        pages: {
          remarkPlugins: [
            remarkMath,
            remarkProblem,
            [require('@docusaurus/remark-plugin-npm2yarn'), { sync: true }],
          ],
          rehypePlugins: [rehypeKatex],
          admonitions: { extendDefaults: true, keywords: ['example'] },
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: 'img/social-card.png',
    algolia: {
      appId: '5RCTMT18J0',
      apiKey: '14ba8b9ca7ed34dbbc3852d690b15473',
      indexName: 'lailai',
      replaceSearchResultPathname: {
        from: `/${defaultLocale}/`,
        to: '/',
      },
      askAi: '58ORw662EwUH',
    },
    navbar: {
      hideOnScroll: true,
      title: "lailai's Home",
      logo: {
        alt: "lailai's Logo",
        src: 'img/logo.svg',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'contestSidebar',
          position: 'left',
          label: 'Contest',
        },
        {
          type: 'docSidebar',
          sidebarId: 'noteSidebar',
          position: 'left',
          label: 'Note',
        },
        {
          type: 'docSidebar',
          sidebarId: 'projectSidebar',
          position: 'left',
          label: 'Project',
        },
        { label: 'Blog', to: '/blog', position: 'left' },
        {
          label: 'Pages',
          position: 'right',
          items: [
            { label: 'About', to: '/about' },
            { label: 'Travel', to: '/travel' },
            { label: 'Friends', to: '/friends' },
            { label: 'Resources', to: '/resources' },
          ],
        },
        {
          label: 'Site',
          position: 'right',
          items: [
            { label: 'Settings', to: '/settings' },
            { label: 'Insights', to: '/insights' },
            { label: 'Changelog', to: '/changelog' },
            { label: 'Privacy Policy', to: '/privacy' },
          ],
        },
        { type: 'localeDropdown', position: 'right' },
      ],
    },
    footer: {
      links: [
        {
          title: 'Content',
          items: [
            { label: 'Contest', to: '/docs/contest' },
            { label: 'Note', to: '/docs/note' },
            { label: 'Project', to: '/docs/project' },
            { label: 'Blog', to: '/blog' },
          ],
        },
        {
          title: 'Pages',
          items: [
            { label: 'About', to: '/about' },
            { label: 'Travel', to: '/travel' },
            { label: 'Friends', to: '/friends' },
            { label: 'Resources', to: '/resources' },
          ],
        },
        {
          title: 'Site',
          items: [
            { label: 'Settings', to: '/settings' },
            { label: 'Insights', to: '/insights' },
            { label: 'Changelog', to: '/changelog' },
            { label: 'Privacy Policy', to: '/privacy' },
          ],
        },
      ],
      copyright: `Copyright © 2021 – ${new Date().getFullYear()} <a href="https://lailai.one">lailai</a>. Built with&nbsp;<a href="https://docusaurus.io/" target="_blank">Docusaurus</a>.`,
    },
    prism: {
      theme: prismThemes.vsLight,
      darkTheme: prismThemes.vsDark,
    },
    docs: {
      sidebar: {
        hideable: true,
        // autoCollapseCategories: true,
      },
    },
    colorMode: {
      respectPrefersColorScheme: true,
    },
    // announcementBar: {
    //   id: 'announcement',
    //   content: 'Happy New Year!',
    // },
    tableOfContents: {
      minHeadingLevel: 2,
      maxHeadingLevel: 4,
    },
    metadata: [{ name: 'baidu-site-verification', content: 'codeva-eeKBeIm6xX' }],
  } satisfies Preset.ThemeConfig,

  markdown: {
    hooks: {
      onBrokenMarkdownLinks: 'throw',
    },
    mermaid: true,
  },

  clientModules: [
    // First: consoleSignature reads the live --ifm-color-primary, so the stored
    // accent color has to be on :root before it runs.
    require.resolve('./src/clientModules/applyPreferences.ts'),
    require.resolve('./src/clientModules/katexCopyTex.ts'),
    require.resolve('./src/clientModules/consoleSignature.ts'),
    require.resolve('./src/clientModules/konami.ts'),
    require.resolve('./src/clientModules/analytics.ts'),
    require.resolve('./src/clientModules/umamiRecorder.ts'),
  ],

  themes: ['@docusaurus/theme-mermaid', '@docusaurus/theme-live-codeblock'],

  plugins: [
    prismOnDemand,
    require.resolve('./src/plugins/analytics/index.ts'),
    require.resolve('./src/plugins/privacyLastUpdate/index.ts'),
    require.resolve('./src/plugins/externalFonts/index.ts'),
    require.resolve('./src/plugins/problemChunks/index.ts'),
    require.resolve('./src/plugins/blogCatalog/index.ts'),
    require.resolve('./src/plugins/friendFeedManifest/index.ts'),
  ],
};

export default config;
