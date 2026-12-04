import base from '../vite.config';
import { mergeConfig } from 'vite';
export default (env: Parameters<typeof base>[0]) =>
  mergeConfig(base(env), {
    build: {
      outDir: 'dist/job-schedule-react-test',
      emptyOutDir: true,
      rollupOptions: { input: 'tests/job-schedule-react.html' },
    },
  });
