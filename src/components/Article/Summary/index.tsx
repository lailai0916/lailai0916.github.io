import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { translate } from '@docusaurus/Translate';
import Icon from '@lailai0916/ui/Icon';
import Card from '@lailai0916/ui/Card';
import { useMeasuredHeight } from '@lailai0916/ui';
import { trackEvent } from '@site/src/utils/analytics';
import { usePrefersReducedMotion } from '@site/src/hooks/usePrefersReducedMotion';
import styles from './styles.module.css';

const LABEL = translate({
  id: 'components.article.summaryLabel',
  message: 'Summary',
});

// Reveal one character per tick (~50 chars/s) so the text streams out like an
// AI writing on demand, not a plain expand-to-reveal.
const STEP = 1;
const TICK_MS = 20;

// The AI overview shown right after a doc's title. Clicking streams the
// pre-generated `summary` front matter out character by character; once revealed
// the chevron collapses / re-opens it without re-typing. It makes no request —
// the text is static, the streaming is purely presentational.
export default function Summary({ content }: { content: string }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const reduced = usePrefersReducedMotion();
  const [contentRef, contentHeight] = useMeasuredHeight<HTMLDivElement>(content);

  const typing = open && count < content.length;
  useEffect(() => {
    if (!typing) return;
    if (reduced) {
      setCount(content.length);
      return undefined;
    }
    const id = setInterval(() => {
      setCount((prev) => Math.min(prev + STEP, content.length));
    }, TICK_MS);
    return () => clearInterval(id);
  }, [typing, content.length, reduced]);

  const toggle = () => {
    trackEvent('feature_use', {
      surface: 'article',
      feature: 'article_summary',
      action: open ? 'close' : 'open',
    });
    if (open || reduced) setCount(content.length);
    setOpen(!open);
  };

  return (
    <Card padding="0" className={styles.summary}>
      <button type="button" className={styles.header} onClick={toggle} aria-expanded={open}>
        <Icon icon="lucide:sparkles" className={styles.icon} aria-hidden="true" />
        <span className={styles.label}>{LABEL}</span>
        <Icon
          icon="lucide:chevron-down"
          className={clsx(styles.chevron, open && styles.chevronOpen)}
          aria-hidden="true"
        />
      </button>
      <div
        className={styles.viewport}
        style={{ height: open ? contentHeight : 0 }}
        aria-hidden={!open}
      >
        <div className={styles.body} ref={contentRef}>
          {content.slice(0, count)}
        </div>
      </div>
      <div className={styles.printSummary}>
        <strong>{LABEL}</strong>
        <p>{content}</p>
      </div>
    </Card>
  );
}
