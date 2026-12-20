import { translate } from '@docusaurus/Translate';
import TitleCard from '@lailai0916/ui/TitleCard';
import { trackEvent } from '@site/src/utils/analytics';
import { useColorMode } from '@docusaurus/theme-common';
import Button from '@lailai0916/ui/Button';
import Icon from '@lailai0916/ui/Icon';
import { resetPreferences } from '@site/src/utils/preferences';
import { fireConfetti } from '@site/src/utils/confetti';
import styles from '../styles.module.css';

export default function QuickActions() {
  const { colorModeChoice, setColorMode } = useColorMode();

  function handleReset() {
    const changed = resetPreferences();
    setColorMode(null);
    if (changed || colorModeChoice !== null) {
      trackEvent('preference_change', {
        surface: 'settings',
        preference: 'reset',
        value: 'defaults',
      });
    }
  }

  const quickActionOptions = [
    {
      key: 'surprise' as const,
      label: translate({
        id: 'pages.settings.item.quickActions.option.confetti',
        message: 'Surprise Me',
      }),
      icon: 'lucide:sparkles',
      onClick: () => {
        fireConfetti();
        trackEvent('feature_use', {
          surface: 'settings',
          feature: 'confetti',
          action: 'activate',
        });
      },
    },
    {
      key: 'reset' as const,
      label: translate({
        id: 'pages.settings.item.quickActions.option.reset',
        message: 'Reset Settings',
      }),
      icon: 'lucide:rotate-ccw',
      onClick: handleReset,
    },
  ];

  return (
    <TitleCard
      title={translate({
        id: 'pages.settings.item.quickActions.title',
        message: 'Quick Actions',
      })}
      description={translate({
        id: 'pages.settings.item.quickActions.description',
        message: 'Run common actions instantly',
      })}
      icon="lucide:zap"
      bodyAlign="bottom"
    >
      <ul className={styles.actionList}>
        {quickActionOptions.map((option) => (
          <li key={option.key}>
            <Button
              variant="secondary"
              fullWidth
              className={styles.actionItem}
              leftIcon={
                <span className={styles.actionItemIcon}>
                  <Icon icon={option.icon} />
                </span>
              }
              onClick={option.onClick}
            >
              {option.label}
            </Button>
          </li>
        ))}
      </ul>
    </TitleCard>
  );
}
