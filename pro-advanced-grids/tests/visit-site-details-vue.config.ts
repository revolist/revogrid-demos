import base from '../vite.config';
import { mergeConfig } from 'vite';
export default (env: Parameters<typeof base>[0]) =>
  mergeConfig(base(env), {
    build: {
      outDir: 'dist/visit-site-details-vue-test',
      emptyOutDir: true,
      rollupOptions: { input: 'tests/visit-site-details-vue.html' },
    },
  });
