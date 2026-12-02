import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const ignoredDirectories = new Set([
  'node_modules', 'dist', 'build', 'coverage', 'tests', 'test', 'fixtures',
]);

const forbiddenMounts = [
  'mountAdvancedGrid',
  'mountWorkbench',
  'mountForecast',
  'mountImportDemo',
  'mountOperationsDemo',
  'mountScaleDemo',
  'mountChartsDemo',
  'mountShowcase',
  'mountTreeToolbar',
];

const legacy = new Map([
  ['pro-advanced-grids/src/demo-preview.vue', 'mountAdvancedGrid'],
  ['pro-advanced-grids/src/demo-preview.react.tsx', 'mountAdvancedGrid'],
  ['pro-advanced-grids/src/demo-preview.angular.ts', 'mountAdvancedGrid'],
  ['pro-advanced-grids/src/workbench.vue', 'mountWorkbench'],
  ['pro-advanced-grids/src/workbench.react.tsx', 'mountWorkbench'],
  ['pro-advanced-grids/src/workbench.angular.ts', 'mountWorkbench'],
  ['pro-category-forecast/src/forecast.vue', 'mountForecast'],
  ['pro-category-forecast/src/forecast.react.tsx', 'mountForecast'],
  ['pro-category-forecast/src/forecast.angular.ts', 'mountForecast'],
  ['pro-advanced-pivot/examples/import/src/ImportDemo.vue', 'mountImportDemo'],
  ['pro-advanced-pivot/examples/import/src/ImportDemo.tsx', 'mountImportDemo'],
  ['pro-advanced-pivot/examples/import/src/ImportDemoAngular.ts', 'mountImportDemo'],
  ['pro-advanced-pivot/examples/operations/src/OperationsDemo.vue', 'mountOperationsDemo'],
  ['pro-advanced-pivot/examples/operations/src/OperationsDemo.tsx', 'mountOperationsDemo'],
  ['pro-advanced-pivot/examples/operations/src/OperationsDemoAngular.ts', 'mountOperationsDemo'],
  ['pro-advanced-pivot/examples/scale/src/ScaleDemo.vue', 'mountScaleDemo'],
  ['pro-advanced-pivot/examples/scale/src/ScaleDemo.tsx', 'mountScaleDemo'],
  ['pro-advanced-pivot/examples/scale/src/ScaleDemoAngular.ts', 'mountScaleDemo'],
  ['pro-advanced-pivot/src/charts.react.tsx', 'mountChartsDemo'],
  ['pro-advanced-pivot/src/charts.angular.ts', 'mountChartsDemo'],
  ['pro-advanced-gantt/src/examples/showcase/gantt.vue', 'mountShowcase'],
  ['pro-advanced-gantt/src/examples/showcase/gantt.react.tsx', 'mountShowcase'],
  ['pro-advanced-gantt/src/examples/showcase/gantt.angular.ts', 'mountShowcase'],
]);

function isFrameworkComponent(path, source) {
  if (path.endsWith('.vue')) return true;
  if (path.endsWith('.tsx')) {
    return /from\s*['"](?:react(?:\/[^'"]*)?|@revolist\/react-datagrid)['"]/.test(source);
  }
  return path.endsWith('.ts') &&
    /@Component\s*\(/.test(source) &&
    /from\s*['"]@angular\/core['"]/.test(source);
}

export function inspectFrameworkSource(path, source) {
  if (!isFrameworkComponent(path, source)) return [];

  const findings = forbiddenMounts.filter((name) =>
    new RegExp(`\\b${name}\\s*\\(`).test(source),
  );

  if (/\bcreateElement\s*\(\s*['"]revo-grid['"]/.test(source)) {
    findings.push('imperative grid creation');
  }

  // Catch a renamed whole-demo mount without prohibiting normal plugin APIs,
  // isolated widgets, or legitimate framework application bootstrapping.
  const emptyHost =
    /<template>\s*<div\s+ref=["'][^"']+["'][^>]*(?:\/>|><\/div>)\s*<\/template>/s.test(source) ||
    /return\s*\(?\s*<div\s+ref=\{[^}]+\}[^>]*\/>\s*\)?\s*;/.test(source) ||
    /template:\s*[`'"]<div\s+#\w+[^>]*><\/div>[`'"]/.test(source);
  if (emptyHost && findings.length === 0) {
    const mount = source.match(/\b(mount[A-Z]\w*)\s*\(/);
    if (mount) findings.push(mount[1]);
  }

  return findings.map((rule) => ({ path, rule }));
}

async function scanDirectory(directory) {
  const findings = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || ignoredDirectories.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      findings.push(...await scanDirectory(path));
    } else if (entry.isFile() && /\.(vue|tsx|ts)$/.test(entry.name)) {
      const source = await readFile(path, 'utf8');
      findings.push(...inspectFrameworkSource(relative(root, path), source));
    }
  }
  return findings;
}

async function main() {
  const findings = [];
  const directories = await readdir(root, { withFileTypes: true });
  const packages = directories.filter(
    (entry) => entry.isDirectory() && /^(?:core|pro)-/.test(entry.name),
  );
  for (const entry of packages) {
    const directory = join(root, entry.name);
    // Fail explicitly for uninitialized submodules instead of silently
    // reporting a clean audit.
    try {
      await stat(join(directory, 'package.json'));
    } catch {
      console.error(`${entry.name}: missing package.json; initialize demo submodules`);
      process.exitCode = 1;
      continue;
    }
    findings.push(...await scanDirectory(directory));
  }

  const allowKnown = process.argv.includes('--allow-known');
  const reportOnly = process.argv.includes('--report');
  for (const { path, rule } of findings) {
    const known = legacy.get(path) === rule;
    console.log(`${known ? 'KNOWN' : 'NEW'} ${path}: ${rule}`);
    if (!reportOnly && (!allowKnown || !known)) process.exitCode = 1;
  }
  console.log(`${findings.length} framework demo architecture finding(s)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main();
}
