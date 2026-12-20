import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';
import { initializePreferences } from '@site/src/utils/preferences';

if (ExecutionEnvironment.canUseDOM) initializePreferences();
