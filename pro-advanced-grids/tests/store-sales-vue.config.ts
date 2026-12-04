import base from '../vite.config';
import { mergeConfig } from 'vite';
export default (env: Parameters<typeof base>[0]) =>
  mergeConfig(base(env), {
    build: {
      outDir: 'dist/store-sales-vue-test',
      emptyOutDir: true,
      rollupOptions: { input: 'tests/store-sales-vue.html' },
    },
  });
