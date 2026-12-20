import { translate } from '@docusaurus/Translate';
import TitleCard from '@lailai0916/ui/TitleCard';
import { trackEvent } from '@site/src/utils/analytics';
import { useEffect, useState } from 'react';
import Slider from '@lailai0916/ui/Slider';
import {
  FONT_SIZE_MIN,
  FONT_SIZE_MAX,
  LINE_HEIGHT_MIN,
  LINE_HEIGHT_MAX,
  fontSizePreference,
  lineHeightPreference,
} from '@site/src/utils/preferences';
import styles from '../styles.module.css';

export default function Typography() {
  const [fontSize, setFontSize] = useState(fontSizePreference.get);
  const [lineHeight, setLineHeight] = useState(lineHeightPreference.get);

  // Drag locally and reflow only on commit. External edits and reset replace the draft.
  useEffect(() => fontSizePreference.subscribe(() => setFontSize(fontSizePreference.get())), []);
  useEffect(
    () => lineHeightPreference.subscribe(() => setLineHeight(lineHeightPreference.get())),
    []
  );

  const commitSize = (size: number) => {
    if (size !== fontSizePreference.get()) {
      fontSizePreference.set(size);
      trackEvent('preference_change', {
        surface: 'settings',
        preference: 'font_size',
        value: size,
      });
    }
  };

  const commitLineHeight = (value: number) => {
    const rounded = Math.round(value * 20) / 20;
    if (rounded !== lineHeightPreference.get()) {
      lineHeightPreference.set(rounded);
      trackEvent('preference_change', {
        surface: 'settings',
        preference: 'line_height',
        value: rounded,
      });
    }
  };

  return (
    <TitleCard
      title={translate({
        id: 'pages.settings.item.font.title',
        message: 'Typography',
      })}
      description={translate({
        id: 'pages.settings.item.font.description',
        message: 'Adjust text size and line spacing',
      })}
      icon="lucide:type"
      bodyAlign="bottom"
    >
      <div className={styles.sliderGroup}>
        <Slider
          label={translate({
            id: 'pages.settings.item.font.size.label',
            message: 'Font Size',
          })}
          valueLabel={translate(
            {
              id: 'pages.settings.item.font.size.value',
              message: '{size}px',
            },
            { size: fontSize }
          )}
          value={fontSize}
          min={FONT_SIZE_MIN}
          max={FONT_SIZE_MAX}
          step={1}
          onChange={setFontSize}
          onCommit={commitSize}
        />
        <Slider
          label={translate({
            id: 'pages.settings.item.font.lineHeight.label',
            message: 'Line Height',
          })}
          valueLabel={lineHeight.toFixed(2)}
          value={lineHeight}
          min={LINE_HEIGHT_MIN}
          max={LINE_HEIGHT_MAX}
          step={0.05}
          onChange={(v) => setLineHeight(Math.round(v * 20) / 20)}
          onCommit={commitLineHeight}
        />
      </div>
    </TitleCard>
  );
}
