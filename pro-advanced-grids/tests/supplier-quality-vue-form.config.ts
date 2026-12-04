import base from '../vite.config';
import { mergeConfig } from 'vite';
export default (env: Parameters<typeof base>[0]) =>
  mergeConfig(base(env), {
    build: {
      outDir: 'dist/supplier-quality-vue-form-test',
      emptyOutDir: true,
      rollupOptions: { input: 'tests/supplier-quality-vue-form.html' },
    },
  });
