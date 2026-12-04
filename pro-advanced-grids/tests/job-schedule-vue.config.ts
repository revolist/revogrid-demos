import base from '../vite.config';
import { mergeConfig } from 'vite';
export default (env: Parameters<typeof base>[0]) =>
  mergeConfig(base(env), {
    build: {
      outDir: 'dist/job-schedule-vue-test',
      emptyOutDir: true,
      rollupOptions: { input: 'tests/job-schedule-vue.html' },
    },
  });
