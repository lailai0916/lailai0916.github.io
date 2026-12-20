import { ACCENT_KEY, DEFAULT_ACCENT, applyAccent, migrateAccent, parseAccent } from './colorUtils';

export type FontFamilyChoice = 'system' | 'sans' | 'serif';

export const FONT_SIZE_MIN = 12;
export const FONT_SIZE_MAX = 20;
export const LINE_HEIGHT_MIN = 1.3;
export const LINE_HEIGHT_MAX = 2.0;

export const FONT_STACKS: Record<FontFamilyChoice, string> = {
  system:
    "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', system-ui, 'Segoe UI', Roboto, sans-serif",
  sans: "'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', 'Source Han Sans SC', 'Noto Sans CJK SC', system-ui, 'Segoe UI', Roboto, sans-serif",
  serif:
    "Georgia, 'Times New Roman', 'Songti SC', 'Source Han Serif SC', 'Noto Serif CJK SC', SimSun, serif",
};

interface PreferenceOptions<T> {
  key: string;
  fallback: T;
  parse: (value: unknown) => T | undefined;
  apply?: (value: T | undefined) => void;
  serialize?: (value: T | undefined) => unknown;
}

function preference<T>({ key, fallback, parse, apply, serialize }: PreferenceOptions<T>) {
  let current = fallback;
  const listeners = new Set<() => void>();

  function publish(value: T | undefined) {
    apply?.(value);
    current = value ?? fallback;
    listeners.forEach((listener) => listener());
  }

  function restore() {
    let value: T | undefined;
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) value = parse(JSON.parse(raw));
    } catch {
      // Missing, invalid and inaccessible slots use the same defaults.
    }
    publish(value);
  }

  function set(value: T | undefined) {
    const stored = serialize ? serialize(value) : value;
    try {
      if (stored === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(stored));
    } catch {
      // The current tab still works when persistence is unavailable.
    }
    publish(value);
  }

  return {
    key,
    restore,
    set,
    get: () => current,
    getDefault: () => fallback,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function boundedNumber(min: number, max: number) {
  return (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : undefined;
}

function setVariable(name: string, value?: string) {
  const { style } = document.documentElement;
  if (value === undefined) style.removeProperty(name);
  else style.setProperty(name, value);
}

export const accent = preference<string>({
  key: ACCENT_KEY,
  fallback: DEFAULT_ACCENT,
  parse: (value) =>
    value && typeof value === 'object' && 'baseColor' in value
      ? parseAccent(value.baseColor)
      : undefined,
  // An explicit {} blocks an older namespaced accent from returning after reset.
  serialize: (baseColor) => ({ baseColor }),
  apply: applyAccent,
});

export const fontFamily = preference<FontFamilyChoice>({
  key: 'font-family',
  fallback: 'system',
  parse: (value) =>
    value === 'system' || value === 'sans' || value === 'serif' ? value : undefined,
  apply: (value) => setVariable('--ifm-font-family-base', value && FONT_STACKS[value]),
});

export const fontSizePreference = preference<number>({
  key: 'global-font-size',
  fallback: 16,
  parse: boundedNumber(FONT_SIZE_MIN, FONT_SIZE_MAX),
  apply: (value) =>
    setVariable('--global-font-size', value === undefined ? undefined : `${value}px`),
});

export const lineHeightPreference = preference<number>({
  key: 'global-line-height',
  fallback: 1.65,
  parse: boundedNumber(LINE_HEIGHT_MIN, LINE_HEIGHT_MAX),
  apply: (value) => setVariable('--global-line-height', value?.toString()),
});

const defaultFlags = { classicDesign: false, debugMode: false, grayMode: false };
export type ExperimentalSettings = typeof defaultFlags;

export const experiments = preference({
  key: 'settings-experimental',
  fallback: defaultFlags,
  parse(value): ExperimentalSettings | undefined {
    if (!value || typeof value !== 'object') return;
    const { classicDesign, debugMode, grayMode } = value as Partial<ExperimentalSettings>;
    if (
      typeof classicDesign === 'boolean' &&
      typeof debugMode === 'boolean' &&
      typeof grayMode === 'boolean'
    ) {
      return { classicDesign, debugMode, grayMode };
    }
  },
});

const preferences = [accent, fontFamily, fontSizePreference, lineHeightPreference, experiments];

export function initializePreferences() {
  migrateAccent();
  preferences.forEach((item) => item.restore());
  let storage: Storage;
  try {
    storage = window.localStorage;
  } catch {
    return;
  }
  window.addEventListener('storage', (event) => {
    if (event.storageArea !== storage) return;
    for (const item of preferences) {
      if (event.key === null || event.key === item.key) item.restore();
    }
  });
}

export function resetPreferences() {
  const changed = preferences.some((item) =>
    item === experiments
      ? Object.values(experiments.get()).some(Boolean)
      : item.get() !== item.getDefault()
  );
  preferences.forEach((item) => item.set(undefined));
  return changed;
}
