import { translate } from '@docusaurus/Translate';
import TitleCard from '@lailai0916/ui/TitleCard';
import { trackEvent } from '@site/src/utils/analytics';
import { usePreference } from '@site/src/hooks/usePreference';
import Icon from '@lailai0916/ui/Icon';
import Switch from '@lailai0916/ui/Switch';
import { experiments, type ExperimentalSettings } from '@site/src/utils/preferences';
import styles from '../styles.module.css';

export default function ExperimentalFeatures() {
  const buttonOptions = [
    {
      key: 'classicDesign' as const,
      label: translate({
        id: 'pages.settings.item.experimental.option.classicDesign',
        message: 'Classic Design',
      }),
      icon: 'lucide:paintbrush',
    },
    {
      key: 'grayMode' as const,
      label: translate({
        id: 'pages.settings.item.experimental.option.grayMode',
        message: 'Gray Mode',
      }),
      icon: 'lucide:contrast',
    },
    {
      key: 'debugMode' as const,
      label: translate({
        id: 'pages.settings.item.experimental.option.debugMode',
        message: 'Debug Mode',
      }),
      icon: 'lucide:terminal',
    },
  ];
  const toggles = usePreference(experiments);
  const handleToggle = (key: keyof ExperimentalSettings, checked: boolean) => {
    if (toggles[key] === checked) return;
    experiments.set({ ...experiments.get(), [key]: checked });
    const preference = (
      {
        classicDesign: 'classic_design',
        grayMode: 'gray_mode',
        debugMode: 'debug_mode',
      } as const
    )[key];
    trackEvent('preference_change', { surface: 'settings', preference, value: checked });
  };

  return (
    <TitleCard
      title={translate({
        id: 'pages.settings.item.experimental.title',
        message: 'Experimental Features',
      })}
      description={translate({
        id: 'pages.settings.item.experimental.description',
        message: 'Try features still in development',
      })}
      icon="lucide:flask-conical"
      bodyAlign="bottom"
    >
      <ul className={styles.toggleList}>
        {buttonOptions.map((option) => (
          <li key={option.key} className={styles.toggleItem}>
            <span className={styles.toggleItemLabel}>
              <Icon icon={option.icon} className={styles.toggleItemIcon} />
              <span>{option.label}</span>
            </span>
            <Switch
              checked={toggles[option.key]}
              onChange={(checked) => handleToggle(option.key, checked)}
              aria-label={option.label}
            />
          </li>
        ))}
      </ul>
    </TitleCard>
  );
}
