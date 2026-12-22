import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import clsx from 'clsx';
import Icon from '@lailai0916/ui/Icon';
import Link from '@docusaurus/Link';
import { useTOCHighlight, type TOCHighlightConfig } from '@docusaurus/theme-common/internal';
import type { TOCItem } from '@docusaurus/mdx-loader';
import { translate } from '@docusaurus/Translate';
import Card from '@lailai0916/ui/Card';
import { trackEvent } from '@site/src/utils/analytics';
import styles from './styles.module.css';

const CONTENTS_LABEL = translate({
  id: 'components.tableOfContents.title',
  message: 'Contents',
});
function useScrollProgress() {
  const [percent, setPercent] = useState(0);
  const fillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const updateProgress = () => {
      frame = 0;
      const scrollTop = window.scrollY;
      const scrollHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const progress = scrollHeight > 0 ? Math.min(1, Math.max(0, scrollTop / scrollHeight)) : 0;
      // Keep the bar smooth without re-rendering the heading list on every scroll.
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${progress})`;
      setPercent(Math.round(progress * 100));
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateProgress);
    };
    const observer = new ResizeObserver(scheduleUpdate);
    // The body stays viewport-high; the app root grows with article content.
    observer.observe(document.getElementById('__docusaurus') ?? document.body);

    updateProgress();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return { percent, fillRef };
}

function ReadingProgress({
  percent,
  fillRef,
}: {
  percent: number;
  fillRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      className={styles.tocProgress}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={translate(
        {
          id: 'components.tableOfContents.progress',
          message: 'Reading progress: {percent}%',
        },
        { percent: String(percent) }
      )}
    >
      <div className={styles.tocProgressFill} ref={fillRef} />
    </div>
  );
}

export default function TableOfContents({
  toc,
  withCard = true,
  collapsible = false,
}: {
  toc: readonly TOCItem[];
  withCard?: boolean;
  collapsible?: boolean;
}) {
  const { percent, fillRef } = useScrollProgress();
  const disclosureRef = useRef<HTMLDetailsElement>(null);
  const disclosureActionRef = useRef<boolean | null>(null);
  const linkClassName = collapsible ? 'article-toc-link-collapsible' : 'article-toc-link-full';
  const highlightConfig = useMemo<TOCHighlightConfig | undefined>(() => {
    if (!toc.length) return undefined;
    const levels = toc.map((item) => item.level);
    return {
      linkClassName,
      linkActiveClassName: styles.tocLinkActive,
      minHeadingLevel: Math.min(...levels),
      maxHeadingLevel: Math.max(...levels),
    };
  }, [toc, linkClassName]);

  useTOCHighlight(highlightConfig);

  const header = (
    <>
      <span className={styles.tocHeaderTitle}>{CONTENTS_LABEL}</span>
      <span className={styles.tocHeaderPercent}>{percent}%</span>
    </>
  );
  const links = useMemo(
    () =>
      toc.length > 0 && (
        <ul className={styles.tocList}>
          {toc.map((item) => {
            const level = Math.min(Math.max(item.level, 2), 6);
            return (
              <li key={item.id} className={clsx(styles.tocItem, styles[`tocItemL${level}`])}>
                <Link
                  to={`#${encodeURIComponent(item.id)}`}
                  className={clsx(styles.tocLink, linkClassName)}
                  onClick={() => {
                    trackEvent('feature_use', {
                      surface: 'article',
                      feature: 'article_contents',
                      action: 'navigate',
                      item_id: item.id,
                      value: collapsible ? 'collapsible' : 'full',
                    });
                    if (disclosureRef.current) disclosureRef.current.open = false;
                  }}
                  dangerouslySetInnerHTML={{ __html: item.value }}
                />
              </li>
            );
          })}
        </ul>
      ),
    [toc, linkClassName, collapsible]
  );
  const body = (
    <>
      <ReadingProgress percent={percent} fillRef={fillRef} />
      {links}
    </>
  );
  const content = (
    <>
      <div className={styles.tocHeader}>{header}</div>
      {body}
    </>
  );

  return (
    <nav
      className={clsx(styles.tocContainer, collapsible && styles.tocContainerCollapsible)}
      aria-label={CONTENTS_LABEL}
    >
      {collapsible ? (
        <details
          ref={disclosureRef}
          className={styles.tocDisclosure}
          onToggle={(event) => {
            const open = event.currentTarget.open;
            if (disclosureActionRef.current === open) {
              trackEvent('feature_use', {
                surface: 'article',
                feature: 'article_contents',
                action: open ? 'open' : 'close',
              });
            }
            disclosureActionRef.current = null;
          }}
        >
          <summary
            className={styles.tocDisclosureSummary}
            onClick={(event) => {
              if (!event.defaultPrevented && disclosureRef.current) {
                disclosureActionRef.current = !disclosureRef.current.open;
              }
            }}
          >
            {header}
            <span className={styles.tocDisclosureChevron} aria-hidden="true">
              <Icon icon="lucide:chevron-down" width="1em" height="1em" />
            </span>
          </summary>
          <div className={clsx(styles.tocContent, styles.tocDisclosureContent)}>{body}</div>
        </details>
      ) : withCard ? (
        <Card className={styles.tocContent}>{content}</Card>
      ) : (
        <div className={styles.tocContent}>{content}</div>
      )}
    </nav>
  );
}
