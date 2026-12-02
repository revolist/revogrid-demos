import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectFrameworkSource } from '../scripts/check-framework-demo-architecture.mjs';

test('rejects shared whole-demo mounts in framework components', () => {
  const source = `
    <script setup>
    import { mountAdvancedGrid } from './demo-entry';
    onMounted(() => mountAdvancedGrid(host.value, 'example'));
    </script>
    <template><div ref="host"></div></template>
  `;
  assert.deepEqual(inspectFrameworkSource('demo.vue', source), [
    { path: 'demo.vue', rule: 'mountAdvancedGrid' },
  ]);
});

test('rejects renamed mount helpers behind empty framework hosts', () => {
  const source = `
    import { useEffect } from 'react';
    import { mountCustomDemo } from './vanilla';
    function Demo() {
      useEffect(() => mountCustomDemo(host.current), []);
      return <div ref={host} />;
    }
  `;
  assert.deepEqual(inspectFrameworkSource('demo.tsx', source), [
    { path: 'demo.tsx', rule: 'mountCustomDemo' },
  ]);
});

test('allows framework-owned rendering and grid API integration', () => {
  const source = `
    import { RevoGrid } from '@revolist/react-datagrid';
    import { useEffect } from 'react';
    function Demo() {
      useEffect(() => connectGridCommands(grid.current), []);
      return <RevoGrid ref={grid} />;
    }
  `;
  assert.deepEqual(inspectFrameworkSource('demo.tsx', source), []);
});

test('allows standalone JavaScript implementations and framework bootstrapping', () => {
  assert.deepEqual(inspectFrameworkSource('demo.ts', "document.createElement('revo-grid')"), []);
  assert.deepEqual(inspectFrameworkSource('main.ts', "import { createApp } from 'vue'; createApp(Demo).mount(host);"), []);
});
