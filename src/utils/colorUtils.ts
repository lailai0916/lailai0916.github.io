import Color from 'color';
import { createStorageSlot } from '@docusaurus/theme-common';

export const DEFAULT_ACCENT = '#1d9bf0';
export const ACCENT_KEY = 'ifm-theme-colors';
const legacyAccent = createStorageSlot(ACCENT_KEY, { persistence: 'localStorage' });

const COLOR_SHADES = {
  '--ifm-color-primary': 0,
  '--ifm-color-primary-dark': 0.1,
  '--ifm-color-primary-darker': 0.15,
  '--ifm-color-primary-darkest': 0.3,
  '--ifm-color-primary-light': -0.1,
  '--ifm-color-primary-lighter': -0.15,
  '--ifm-color-primary-lightest': -0.3,
};

export function migrateAccent() {
  try {
    if (localStorage.getItem(ACCENT_KEY) !== null) return;
    const legacy = legacyAccent.get();
    if (legacy !== null) localStorage.setItem(ACCENT_KEY, legacy);
  } catch {
    // Storage may be blocked.
  }
}

export function parseAccent(value: unknown): string | undefined {
  if (typeof value !== 'string') return;
  try {
    return Color(value).hex().toLowerCase();
  } catch {
    return undefined;
  }
}

export function applyAccent(value: string | undefined) {
  const { style } = document.documentElement;
  const color = value ? Color(value) : null;
  for (const [name, amount] of Object.entries(COLOR_SHADES)) {
    if (color) style.setProperty(name, color.darken(amount).hex().toLowerCase());
    else style.removeProperty(name);
  }
  if (color) {
    style.setProperty(
      '--ifm-color-primary-rgb',
      color.rgb().array().slice(0, 3).map(Math.round).join(', ')
    );
  } else {
    style.removeProperty('--ifm-color-primary-rgb');
  }
}
