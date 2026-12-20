import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { PassThrough } from 'node:stream';
import { createElement as h, version } from 'react';
import { renderToPipeableStream, version as rendererVersion } from 'react-dom/server';

assert.equal(rendererVersion, version, 'React and React DOM must match');
assert.equal(version, '19.3.1', 'Review UTF-8 streaming before changing React versions');

// React selects its server renderer at import time, so each mode needs its own process.
if (process.argv[2] !== '--run') {
  for (const mode of ['development', 'production']) {
    execFileSync(process.execPath, [process.argv[1], '--run'], {
      env: { ...process.env, NODE_ENV: mode },
      stdio: 'inherit',
    });
  }
  console.log('React UTF-8 streaming checks passed in development and production.');
  process.exit(0);
}

// Vary the alignment of multibyte characters across the 4 KiB buffer (react/react#26228).
// Small text nodes exercise encodeInto instead of the large-string fast path.
const title = '中文标题🌏'.repeat(80);
const count = 7;
for (let length = 480; length < 528; length++) {
  const padding = Array.from({ length: count }, () => h('p', null, 'a'.repeat(length)));
  const output = new PassThrough();
  renderToPipeableStream(h('section', null, ...padding, h('h2', { id: '中文' }, title))).pipe(
    output
  );
  const chunks = [];
  for await (const chunk of output) chunks.push(chunk);
  const html = Buffer.concat(chunks).toString('utf8');
  assert.ok(
    !html.includes('\0') && html.includes(`<h2 id="中文">${title}</h2>`),
    `Invalid UTF-8 SSR output in ${process.env.NODE_ENV} with ${count} × ${length} bytes of padding`
  );
}
