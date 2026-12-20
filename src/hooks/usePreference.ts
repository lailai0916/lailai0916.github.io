import { useSyncExternalStore } from 'react';

export function usePreference<T>(preference: {
  subscribe: (listener: () => void) => () => void;
  get: () => T;
  getDefault: () => T;
}): T {
  return useSyncExternalStore(preference.subscribe, preference.get, preference.getDefault);
}
