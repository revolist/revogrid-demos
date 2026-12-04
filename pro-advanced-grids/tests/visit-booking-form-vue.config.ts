import base from '../vite.config';
import { mergeConfig } from 'vite';
export default (env: Parameters<typeof base>[0]) =>
  mergeConfig(base(env), {
    build: {
      outDir: 'dist/visit-booking-form-vue-test',
      emptyOutDir: true,
      rollupOptions: { input: 'tests/visit-booking-form-vue.html' },
    },
  });
