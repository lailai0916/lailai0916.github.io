import { translate } from '@docusaurus/Translate';
import TitleCard from '@lailai0916/ui/TitleCard';
import { trackEvent } from '@site/src/utils/analytics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Input, InputGroup } from '@lailai0916/ui/Field';
import { accent } from '@site/src/utils/preferences';
import { DEFAULT_ACCENT, parseAccent } from '@site/src/utils/colorUtils';
import { usePreference } from '@site/src/hooks/usePreference';
import Button from '@lailai0916/ui/Button';
import styles from '../styles.module.css';

const SETTINGS_PRESET_COLOR_LIST = [
  '#1d9bf0', // blue
  '#6366f1', // indigo
  '#a855f7', // purple
  '#d946ef', // fuchsia
  '#ec4899', // pink
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#84cc16', // lime
  '#22c55e', // green
  '#14b8a6', // teal
  '#06b6d4', // cyan
];

export default function AccentColor() {
  const baseColor = usePreference(accent);
  const [inputColor, setInputColor] = useState(baseColor);
  const committedColor = useRef(baseColor);
  const editing = useRef(false);

  useEffect(
    () =>
      accent.subscribe(() => {
        if (editing.current) return;
        committedColor.current = accent.get();
        setInputColor(accent.get());
      }),
    []
  );

  function updateColor(raw: string) {
    const text = raw.replace(/^(?=[^#])/, '#');
    setInputColor(text);
    const next = parseAccent(text);
    if (!next) return;
    editing.current = true;
    accent.set(next);
    editing.current = false;
  }

  const pickerRef = useRef<HTMLInputElement>(null);
  const recordColor = useCallback((value: string) => {
    const next = value.toLowerCase();
    if (next === committedColor.current) return;
    committedColor.current = next;
    trackEvent('preference_change', {
      surface: 'settings',
      preference: 'accent_color',
      value: next,
    });
  }, []);
  const commitInputColor = () => {
    setInputColor(accent.get());
    recordColor(accent.get());
  };

  useEffect(() => {
    const picker = pickerRef.current;
    // React's color onChange also fires for previews; native change marks a committed selection.
    const handleCommit = () => {
      if (picker) recordColor(picker.value);
    };
    picker?.addEventListener('change', handleCommit);
    return () => picker?.removeEventListener('change', handleCommit);
  }, [recordColor]);

  return (
    <TitleCard
      title={translate({
        id: 'pages.settings.item.color.title',
        message: 'Accent Color',
      })}
      description={translate({
        id: 'pages.settings.item.color.description',
        message: "Customize the site's primary color",
      })}
      icon="lucide:palette"
      bodyAlign="bottom"
    >
      <div className={styles.colorGeneratorContainer}>
        <div className={styles.colorInputContainer}>
          <InputGroup className={styles.colorField}>
            <input
              ref={pickerRef}
              type="color"
              value={baseColor}
              onChange={(e) => updateColor(e.target.value)}
              onBlur={commitInputColor}
              className={styles.colorPickerInput}
              aria-label={translate({
                id: 'pages.settings.item.color.picker',
                message: 'Pick color',
              })}
            />
            <Input
              type="text"
              monospace
              value={inputColor}
              onChange={(e) => updateColor(e.target.value)}
              onBlur={commitInputColor}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              style={{ minWidth: '7ch' }}
              size={8}
              aria-label={translate({
                id: 'pages.settings.item.color.hex',
                message: 'Hex color value',
              })}
            />
          </InputGroup>
          <Button
            variant="secondary"
            size="sm"
            className={styles.resetButton}
            onClick={() => {
              recordColor(DEFAULT_ACCENT);
              accent.set(undefined);
            }}
          >
            {translate({
              id: 'pages.settings.item.color.default',
              message: 'Default',
            })}
          </Button>
        </div>
        <div className={styles.presetColors}>
          {SETTINGS_PRESET_COLOR_LIST.map((color) => (
            <button
              key={color}
              className={styles.presetColorButton}
              style={{
                background: color,
              }}
              aria-pressed={baseColor.toLowerCase() === color.toLowerCase()}
              onClick={() => {
                updateColor(color);
                recordColor(color);
              }}
              aria-label={translate(
                {
                  id: 'pages.settings.item.color.ariaLabel',
                  message: 'Use color {color}',
                },
                { color }
              )}
            />
          ))}
        </div>
      </div>
    </TitleCard>
  );
}
