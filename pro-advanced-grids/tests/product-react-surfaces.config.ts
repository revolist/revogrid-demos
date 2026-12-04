import base from '../vite.config';
import { mergeConfig } from 'vite';
export default (env: Parameters<typeof base>[0]) =>
  mergeConfig(base(env), {
    build: {
      outDir: 'dist/product-react-surfaces-test',
      emptyOutDir: true,
      rollupOptions: { input: 'tests/product-react-surfaces.html' },
    },
  });
