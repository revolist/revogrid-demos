import { optionalPdf } from '../vite.optional-pdf.ts';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { defineConfig, loadEnv, searchForWorkspaceRoot } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';

// Test the new Pro export locally while the standalone demo pins the trial release.
const localPro = ['../../../packages/pro', '../../../../packages/pro']
  .map((path) => resolve(import.meta.dirname, path))
  .find(
    (path) =>
      existsSync(resolve(path, 'plugins/worksheet-tabs/index.ts')) &&
      existsSync(resolve(path, 'node_modules/preact/package.json')),
  );
const require = createRequire(import.meta.url);

function localProBuild(mode: string) {
  const { REVOGRID_PRO_DIST } = loadEnv(
    mode,
    import.meta.dirname,
    'REVOGRID_PRO_DIST',
  );
  if (!REVOGRID_PRO_DIST) return;

  const directory = resolve(import.meta.dirname, REVOGRID_PRO_DIST);
  const name = ['revogrid-pro', 'rv-pro-trial'].find(
    (base) =>
      existsSync(resolve(directory, `${base}.js`)) &&
      existsSync(resolve(directory, `${base}.css`)),
  );
  if (!name) {
    throw new Error(
      `REVOGRID_PRO_DIST must point to a Pro or trial build with matching JS and CSS files: ${directory}`,
    );
  }
  return {
    directory,
    entry: resolve(directory, `${name}.js`),
    stylesheet: resolve(directory, `${name}.css`),
  };
}

export default defineConfig(({ mode }) => {
  const proBuild = localProBuild(mode);
  return {
    base: './',
    server: {
      fs: {
        allow: [
          searchForWorkspaceRoot(import.meta.dirname),
          ...(localPro ? [localPro] : []),
          ...(proBuild ? [proBuild.directory] : []),
        ],
      },
    },
    resolve: {
      dedupe: ['react', 'react-dom', '@revolist/revogrid'],
      alias: [
        { find: /^exceljs$/, replacement: 'exceljs/dist/exceljs.min.js' },
        ...(proBuild
          ? [
              {
                find: /^@revolist\/revogrid-pro(?:\/worksheet-tabs)?$/,
                replacement: proBuild.entry,
              },
              {
                find: /^@revolist\/revogrid-pro\/styles\.css$/,
                replacement: proBuild.stylesheet,
              },
            ]
          : []),
        ...(localPro
          ? [
              {
                find: /^@revolist\/revogrid-pro\/worksheet-tabs$/,
                replacement: resolve(
                  localPro,
                  'plugins/worksheet-tabs/index.ts',
                ),
              },
              {
                find: /^@revolist\/ui\/native$/,
                replacement: require.resolve('@revolist/ui/native'),
              },
              {
                find: /^@revolist\/ui\/dropdown\/control$/,
                replacement: require.resolve('@revolist/ui/dropdown/control'),
              },
              {
                find: /^@revolist\/ui\/color-palette\/palette$/,
                replacement:
                  require.resolve('@revolist/ui/color-palette/palette'),
              },
            ]
          : []),
      ],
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
  };
});
