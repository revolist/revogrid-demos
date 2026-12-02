import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadConfigFromFile } from 'vite';

// The standalone repository has no sibling packages/ui checkout.
test('loads the Vite config for a standalone production build', async () => {
  const configFile = fileURLToPath(
    new URL('../vite.config.ts', import.meta.url),
  );
  const result = await loadConfigFromFile(
    { command: 'build', mode: 'ts' },
    configFile,
  );
  assert.ok(result?.config);
});
