import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';
import { trackEvent } from '../utils/analytics';

if (ExecutionEnvironment.canUseDOM) {
  const SEQUENCE = [
    'arrowup',
    'arrowup',
    'arrowdown',
    'arrowdown',
    'arrowleft',
    'arrowright',
    'arrowleft',
    'arrowright',
    'b',
    'a',
  ];
  let progress = 0;

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === SEQUENCE[progress]) {
      progress += 1;
    } else {
      // A wrong key restarts, but still counts if it happens to be the opener.
      progress = key === SEQUENCE[0] ? 1 : 0;
    }

    // Start loading after the first four keys so the show can start on the last key.
    if (progress === 4) {
      void import('../utils/confetti').catch(() => {});
    }

    if (progress === SEQUENCE.length) {
      progress = 0;
      void import('../utils/confetti')
        .then(({ fireConfetti }) => fireConfetti('show'))
        .catch((error) => console.error('Could not start the confetti show', error));
      trackEvent('feature_use', { surface: 'content', feature: 'konami', action: 'activate' });
    }
  });
}
