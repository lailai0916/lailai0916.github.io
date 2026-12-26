import { Fragment, type ReactNode } from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import Icon from '@lailai0916/ui/Icon';
import Badge from '@lailai0916/ui/Badge';
import styles from './styles.module.css';

interface PostCoverProps {
  src: string;
  className: string;
  loading: 'lazy' | 'eager';
}

export function PostCover({ src, ...props }: PostCoverProps) {
  const light = '#gh-light-mode-only';
  return (
    <>
      <img src={src} alt="" {...props} />
      {src.endsWith(light) && (
        <img src={src.slice(0, -light.length) + '#gh-dark-mode-only'} alt="" {...props} />
      )}
    </>
  );
}

export type MetaBarItem = {
  icon: string;
  label: ReactNode;
  dateTime?: string;
  href?: string;
  pinned?: boolean;
};

export function MetaBar({ items, inPostHeader }: { items: MetaBarItem[]; inPostHeader?: boolean }) {
  return (
    <div className={clsx(styles.postEyebrow, inPostHeader && styles.headerEyebrow)}>
      {items.map((item, i) => {
        const body = (
          <>
            <Icon icon={item.icon} width={13} height={13} />
            {item.dateTime ? <time dateTime={item.dateTime}>{item.label}</time> : item.label}
          </>
        );
        return (
          <Fragment key={i}>
            {i > 0 && <span className={styles.eyebrowDot} aria-hidden="true" />}
            {item.href ? (
              <Link href={item.href} className={clsx(styles.eyebrowItem, styles.eyebrowLink)}>
                {body}
              </Link>
            ) : (
              <span className={clsx(styles.eyebrowItem, item.pinned && styles.eyebrowItemPinned)}>
                {body}
              </span>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

export type ChipItem = {
  to: string;
  label: string;
  count?: number;
  active?: boolean;
};

function TagChip({ item }: { item: ChipItem }) {
  return (
    <Link to={item.to} className={styles.tagChipLink}>
      <Badge
        active={item.active}
        hoverable={!item.active}
        count={item.count}
        className={item.active ? undefined : styles.tagChip}
      >
        {item.label}
      </Badge>
    </Link>
  );
}

export function TagChipList({ items }: { items: ChipItem[] }) {
  return (
    <div className={styles.tagList}>
      {items.map((item) => (
        <TagChip key={item.to} item={item} />
      ))}
    </div>
  );
}
