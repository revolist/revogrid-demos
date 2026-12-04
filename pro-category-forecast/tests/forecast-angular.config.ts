import base from '../vite.config';
import { mergeConfig } from 'vite';
export default (env: Parameters<typeof base>[0]) =>
  mergeConfig(base(env), {
    resolve: {
      dedupe: [
        '@angular/core',
        '@angular/common',
        '@angular/compiler',
        '@angular/forms',
        '@angular/platform-browser',
      ],
    },
    build: {
      outDir: 'dist/forecast-angular-test',
      emptyOutDir: true,
      rollupOptions: { input: 'tests/forecast-angular.html' },
    },
  });
