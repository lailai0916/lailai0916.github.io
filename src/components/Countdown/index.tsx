import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import Translate, { translate } from '@docusaurus/Translate';
import { usePluralForm } from '@docusaurus/theme-common';

import styles from './styles.module.css';

type CountdownUnitKey = 'days' | 'hours' | 'minutes' | 'seconds';

const TIME_UNITS: Array<{ key: CountdownUnitKey; label: string }> = [
  {
    key: 'days',
    label: translate({ id: 'components.countdown.unit.days', message: 'day|days' }),
  },
  {
    key: 'hours',
    label: translate({ id: 'components.countdown.unit.hours', message: 'hour|hours' }),
  },
  {
    key: 'minutes',
    label: translate({ id: 'components.countdown.unit.minutes', message: 'minute|minutes' }),
  },
  {
    key: 'seconds',
    label: translate({ id: 'components.countdown.unit.seconds', message: 'second|seconds' }),
  },
];

export function useCountdownClock() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let timer: number;
    const tick = () => {
      const now = Date.now();
      setNow(Math.floor(now / 1000) * 1000);
      timer = window.setTimeout(tick, 1000 - (now % 1000));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);

  return now;
}

// One digit slot: on change the old numeral rolls out below while the new one
// drops in from above, so only the slots that actually change ever move.
function RollingDigit({ digit }: { digit: string }) {
  const prevRef = useRef(digit);
  const prev = prevRef.current;
  useEffect(() => {
    prevRef.current = digit;
  });
  return (
    <span className={styles.countdownDigit} aria-hidden="true">
      {prev !== digit && (
        <span key={`out-${prev}`} className={styles.countdownDigitOut}>
          {prev}
        </span>
      )}
      <span key={`in-${digit}`} className={styles.countdownDigitIn}>
        {digit}
      </span>
    </span>
  );
}

// Keyed from the right so the ones/tens slots stay put when the day count
// gains or loses a digit.
function RollingNumber({ value }: { value: string }) {
  return (
    <>
      {[...value].map((digit, i) => (
        <RollingDigit key={value.length - i} digit={digit} />
      ))}
    </>
  );
}

const CHINESE_UNITS = { days: '天', hours: '时', minutes: '分', seconds: '秒' };

type CountdownProps = {
  event: ReactNode;
  remaining: number;
} & ({ locale: 'zh-Hans'; approximate?: boolean } | { locale?: undefined; approximate?: never });

export default function Countdown({ event, remaining, locale, approximate }: CountdownProps) {
  const chinese = locale === 'zh-Hans';
  const { selectMessage } = usePluralForm();
  const distance = Math.max(0, remaining);
  const state = {
    days: Math.floor(distance / 86_400_000),
    hours: Math.floor(distance / 3_600_000) % 24,
    minutes: Math.floor(distance / 60_000) % 60,
    seconds: Math.floor(distance / 1000) % 60,
  };

  return (
    <div role="timer" lang={locale}>
      {chinese ? (
        <>
          距离 <strong>{event}</strong> 还有{approximate && '约'}
        </>
      ) : (
        <Translate
          id="components.countdown.description"
          values={{ event: <strong>{event}</strong> }}
        >
          {'Until {event}'}
        </Translate>
      )}{' '}
      {TIME_UNITS.map(({ key, label }, index) => (
        <Fragment key={key}>
          <span className={styles.countdownUnit}>
            <span className={styles.countdownNumber}>
              <RollingNumber value={String(state[key]).padStart(key === 'days' ? 3 : 2, '0')} />
              <span className={styles.countdownSrOnly}>{state[key]}</span>
            </span>{' '}
            {chinese ? CHINESE_UNITS[key] : selectMessage(state[key], label)}
          </span>
          {index < TIME_UNITS.length - 1 && ' '}
        </Fragment>
      ))}
      {chinese ? '。' : <Translate id="components.countdown.sentenceEnd">{'.'}</Translate>}
    </div>
  );
}
