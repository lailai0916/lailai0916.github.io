import { experiments, type ExperimentalSettings } from '@site/src/utils/preferences';
import { usePreference } from './usePreference';

export function useExperimentalFlag(key: keyof ExperimentalSettings): boolean {
  return usePreference(experiments)[key];
}
