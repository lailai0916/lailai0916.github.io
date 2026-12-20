import { translate } from '@docusaurus/Translate';
import TitleCard from '@lailai0916/ui/TitleCard';
import { trackEvent } from '@site/src/utils/analytics';
import { useColorMode } from '@docusaurus/theme-common';
import Segmented, { type SegmentedItem } from '@lailai0916/ui/Segmented';

type ThemeChoice = 'light' | 'dark' | null;

export default function ThemeSettings() {
  const themeOptions: SegmentedItem<ThemeChoice>[] = [
    {
      value: null,
      label: translate({
        id: 'pages.settings.item.theme.option.system',
        message: 'System Mode',
      }),
      icon: 'lucide:monitor',
    },
    {
      value: 'light',
      label: translate({
        id: 'pages.settings.item.theme.option.light',
        message: 'Light Mode',
      }),
      icon: 'lucide:sun',
    },
    {
      value: 'dark',
      label: translate({
        id: 'pages.settings.item.theme.option.dark',
        message: 'Dark Mode',
      }),
      icon: 'lucide:moon',
    },
  ];
  const { colorModeChoice, setColorMode } = useColorMode();
  const title = translate({
    id: 'pages.settings.item.theme.title',
    message: 'Theme',
  });

  return (
    <TitleCard
      icon="lucide:monitor"
      title={title}
      description={translate({
        id: 'pages.settings.item.theme.description',
        message: 'Switch between light, dark, or system',
      })}
      bodyAlign="bottom"
    >
      <Segmented<ThemeChoice>
        value={colorModeChoice as ThemeChoice}
        items={themeOptions}
        onChange={(value) => {
          setColorMode(value);
          if (value !== colorModeChoice) {
            trackEvent('preference_change', {
              surface: 'settings',
              preference: 'theme',
              value: value ?? 'system',
            });
          }
        }}
        ariaLabel={title}
      />
    </TitleCard>
  );
}
