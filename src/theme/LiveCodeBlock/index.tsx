/// <reference types="@docusaurus/theme-live-codeblock" />

import { lazy, Suspense, type ReactNode } from 'react';
import type { Props } from '@theme/LiveCodeBlock';

// Only live examples need the editor and JSX compiler.
const LiveCodeBlock = lazy(() => import('@theme-original/LiveCodeBlock'));

export default function LiveCodeBlockWrapper(props: Props): ReactNode {
  return (
    <Suspense fallback={<pre>{props.children}</pre>}>
      <LiveCodeBlock {...props} />
    </Suspense>
  );
}
