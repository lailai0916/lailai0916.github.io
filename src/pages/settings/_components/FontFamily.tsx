import { translate } from '@docusaurus/Translate';
import TitleCard from '@lailai0916/ui/TitleCard';
import { trackEvent } from '@site/src/utils/analytics';
import Segmented, { type SegmentedItem } from '@lailai0916/ui/Segmented';
import { usePreference } from '@site/src/hooks/usePreference';
import { fontFamily, FONT_STACKS, type FontFamilyChoice } from '@site/src/utils/preferences';

export default function FontFamily() {
  const choice = usePreference(fontFamily);
  const items: SegmentedItem<FontFamilyChoice>[] = [
    {
      value: 'system',
      label: translate({
        id: 'pages.settings.item.fontFamily.option.system',
        message: 'System',
      }),
      style: { fontFamily: FONT_STACKS.system },
    },
    {
      value: 'sans',
      label: translate({
        id: 'pages.settings.item.fontFamily.option.sans',
        message: 'Sans',
      }),
      style: { fontFamily: FONT_STACKS.sans },
    },
    {
      value: 'serif',
      label: translate({
        id: 'pages.settings.item.fontFamily.option.serif',
        message: 'Serif',
      }),
      style: { fontFamily: FONT_STACKS.serif },
    },
  ];

  const title = translate({
    id: 'pages.settings.item.fontFamily.title',
    message: 'Font Family',
  });

  return (
    <TitleCard
      title={title}
      description={translate({
        id: 'pages.settings.item.fontFamily.description',
        message: 'Choose between system, sans, or serif',
      })}
      icon="lucide:case-sensitive"
      bodyAlign="bottom"
    >
      <Segmented<FontFamilyChoice>
        value={choice}
        items={items}
        onChange={(value) => {
          fontFamily.set(value);
          if (value !== choice) {
            trackEvent('preference_change', {
              surface: 'settings',
              preference: 'font_family',
              value,
            });
          }
        }}
        ariaLabel={title}
      />
    </TitleCard>
  );
}
