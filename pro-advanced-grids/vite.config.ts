import { optionalPdf } from '../vite.optional-pdf';
import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const localPro = fileURLToPath(
  new URL('../../../packages/pro/dist/', import.meta.url),
);
const localUiRoot = new URL('../../../packages/ui/', import.meta.url);
const localUiManifest = new URL('package.json', localUiRoot);
const localUiExports = existsSync(localUiManifest)
  ? (JSON.parse(readFileSync(localUiManifest, 'utf8')).exports as Record<
      string,
      string
    >)
  : {};
const localUiAliases = Object.entries(localUiExports).map(([key, path]) => ({
  find: new RegExp(
    `^@revolist/ui${key === '.' ? '' : key.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
  ),
  replacement: fileURLToPath(new URL(path, localUiRoot)),
}));

export default defineConfig(({ mode, command }) => ({
  base: './',
  build: {
    rollupOptions: {
      input: [
        ...readdirSync(new URL('./previews/', import.meta.url)).map((id) =>
          fileURLToPath(
            new URL(
              `./previews/${id}/${['vue', 'react', 'angular'].includes(mode) ? mode : 'javascript'}/index.html`,
              import.meta.url,
            ),
          ),
        ),
      ],
    },
  },
  resolve: {
    dedupe: [
      '@revolist/revogrid',
      '@revolist/ui',
      'react',
      'react-dom',
      ...(mode === 'angular'
        ? [
            '@angular/core',
            '@angular/common',
            '@angular/compiler',
            '@angular/forms',
            '@angular/platform-browser',
          ]
        : []),
    ],
    ...(command === 'serve'
      ? {
          alias: [
            ...localUiAliases,
            ...(existsSync(`${localPro}revogrid-pro.js`)
              ? [
                  {
                    find: /^@revolist\/revogrid-pro$/,
                    replacement: `${localPro}revogrid-pro.js`,
                  },
                  {
                    find: /^@revolist\/revogrid-pro\/styles\.css$/,
                    replacement: `${localPro}revogrid-pro.css`,
                  },
                ]
              : []),
          ],
        }
      : {}),
    ...(mode === 'angular' ? { mainFields: ['module'] } : {}),
  },
  plugins: [
    optionalPdf(),
    ...(mode === 'angular' ? [angular()] : []),
    react(),
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) =>
            tag.startsWith('revo-') || tag.startsWith('revogr-'),
        },
      },
    }),
  ],
}));
