import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { featureSlugs, loadCatalog, root } from './catalog.mjs';
import { galleryStyle } from './gallery-styles.mjs';

const output = join(root, 'dist');
const uiBrowserBundle = createRequire(import.meta.url).resolve(
  '@revolist/ui/browser',
);
const catalog = await loadCatalog();
const fontVersion = createHash('sha256')
  .update(await readFile(join(root, 'gallery/standalone-font.scss')))
  .digest('hex')
  .slice(0, 12);
const standaloneFontLink = `<link rel="stylesheet" href="/assets/standalone-font.css?v=${fontVersion}" />`;
const themeIcon = (
  await readFile(join(root, 'gallery/icons/circle-half-stroke.svg'), 'utf8')
).replace(
  '<svg ',
  '<svg class="theme-icon" aria-hidden="true" focusable="false" ',
);
const displayTitles = {
  core: 'Employee Data Grid',
  'core-project-portfolio': 'Grouped Project Portfolio',
  excel: 'Spreadsheet Workbench',
  pivot: 'Pivot Table & Charts',
  gantt: 'Project Gantt Chart',
  kanban: 'Kanban Workflow Board',
  scheduler: 'Resource Scheduler',
  'ai-agent': 'Grid AI Assistant',
  'category-forecast': 'Retail Forecast Workbench',
};
const showcaseGroups = [
  {
    title: 'Analytics & business',
    description:
      'Explore data, uncover insights, and work with real-world business records.',
    slugs: [
      'pivot',
      'advanced:campaign-performance',
      'advanced:product-kpis',
      'advanced:category-forecast',
      'advanced:supplier-quality',
      'advanced:reliability-index',
      'advanced:scale-up-index',
      'advanced:sales-to-target',
      'advanced:brand-scorecard',
      'advanced:patient-cohorts',
      'category-forecast',
      'ai-agent',
      'excel-workbook',
      'ecommerce',
    ],
  },
  {
    title: 'Planning & workflows',
    description: 'Plan projects, schedule people, and keep work moving.',
    slugs: [
      'advanced:service-visits',
      'advanced:job-schedule',
      'advanced:project-budget',
      'advanced:roadmap-queue',
      'gantt',
      'kanban',
      'scheduler',
      'project-table',
      'planning',
      'construction-operations',
      'production-planning',
      'erp-planning',
    ],
  },
  {
    title: 'Grid features',
    description:
      'See editing, filtering, hierarchies, and other grid capabilities in action.',
    slugs: [
      'core',
      'core-project-portfolio',
      'excel',
      'filtering',
      'infinity-scroll',
      'column-collapse',
      'data-grid-context-menu',
      'row-master',
      'audit-history',
      'tree-data',
    ],
  },
];
const showcaseTitle = (showcase) =>
  displayTitles[showcase.slug] ?? showcase.title;
const demoSummary = (showcase) =>
  showcase.slug === 'ecommerce'
    ? 'Explore customer spending, loyalty, and purchase behavior.'
    : showcase.summary;
const advancedGridExamples = [
  ['campaign-performance', 'Ads Analytics'],
  ['product-kpis', 'Sales Performance'],
  ['service-visits', 'Visit Planner'],
  ['category-forecast', 'Demand Forecast'],
  ['job-schedule', 'Crew Timesheets'],
  ['supplier-quality', 'Supplier Quality'],
  ['reliability-index', 'Service Health'],
  ['scale-up-index', 'Growth Explorer'],
  ['sales-to-target', 'Store Sales vs. Targets'],
  ['brand-scorecard', 'Brand Scorecard'],
  ['project-budget', 'Project Budget Tracker'],
  ['patient-cohorts', 'Patient Access'],
  ['roadmap-queue', 'Exhibition Preparation', 'png'],
];
const scenarioShowcases = advancedGridExamples.map(
  ([id, title, imageExtension = 'jpg']) => ({
    slug: `advanced:${id}`,
    title,
    summary: 'Interactive grid example',
    edition: 'Pro',
    frameworks: ['ts', 'react', 'vue', 'angular'],
    href: `/examples/${id}/`,
    preview: `/assets/previews/${id}.${imageExtension}`,
  }),
);
const galleryCatalog = [
  ...catalog.filter((showcase) => showcase.slug !== 'advanced-grids'),
  ...scenarioShowcases,
];
const showcasesBySlug = new Map(
  galleryCatalog.map((showcase) => [showcase.slug, showcase]),
);
const assignedSlugs = new Set(showcaseGroups.flatMap((group) => group.slugs));
const additionalShowcases = galleryCatalog.filter(
  (showcase) => !assignedSlugs.has(showcase.slug),
);
if (additionalShowcases.length)
  showcaseGroups.push({
    title: 'More examples',
    description: 'Explore more ways to work with your data.',
    slugs: additionalShowcases.map((showcase) => showcase.slug),
  });

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function page({ title, description, content }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="color-scheme" content="light dark" />
    <title>${escapeHtml(title)}</title>
    <script>try { const theme = localStorage.getItem('revo-gallery-theme'); if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme; } catch {}</script>
    ${standaloneFontLink}
    <link rel="stylesheet" href="/assets/gallery.css" />
    <script src="/assets/gallery.js" defer></script>
  </head>
  <body>
    <div class="announcement"><a href="https://rv-grid.com/">Built with RevoGrid <span>· Explore the grid for ambitious applications</span> <b aria-hidden="true">↗</b></a></div>
    <header class="header-bar"><div class="site-header shell">
      <a class="brand" href="/"><img class="brand-mark" src="https://rv-grid.com/logo.svg?skipsvgo" alt="" width="26" height="26" /><span>RevoGrid <span class="brand-muted">Examples</span></span></a>
      <nav class="site-nav" aria-label="Main navigation"><a href="/#showcases">Showcases</a><a href="https://rv-grid.com/guide/">Documentation ↗</a></nav>
      <div class="header-actions"><button class="theme-toggle" type="button" aria-label="Toggle color theme" title="Toggle color theme">${themeIcon}</button><a class="top-link" href="https://github.com/revolist/revogrid-demos">GitHub <span aria-hidden="true">↗</span></a></div>
    </div></header>
    <main>${content}</main>
    <footer class="site-footer"><div class="shell">Production-style examples for RevoGrid Core, Pro, and Pro Advanced.</div></footer>
  </body>
</html>`;
}

function posterName(showcase) {
  return basename(showcase.media.poster);
}

function card(showcase) {
  const searchText = [
    showcaseTitle(showcase),
    showcase.summary,
    showcase.edition,
    ...(showcase.frameworks ?? []).map((framework) =>
      framework === 'ts' ? 'TypeScript' : framework,
    ),
    ...(showcase.highlights ?? []),
  ].join(' ');
  return `<article class="showcase-card" data-search="${escapeHtml(searchText)}">
    <a href="${escapeHtml(showcase.href ?? `/${showcase.slug}/demo/`)}">
      <div class="card-body">
        <div class="card-meta"><h4>${escapeHtml(showcaseTitle(showcase))}</h4><span class="edition">${escapeHtml(showcase.edition)}</span></div>
        <p>${escapeHtml(showcase.summary)}</p>
      </div>
      <div class="card-media"><div class="preview-frame"><img src="${escapeHtml(showcase.preview ?? `/${showcase.slug}/media/${posterName(showcase)}`)}" alt="" loading="lazy" /></div></div>
    </a>
  </article>`;
}

export const home = page({
  title: `RevoGrid Examples · ${galleryCatalog.length} production-style showcases`,
  description:
    'Explore RevoGrid Core prompt, portfolio, and large-data workflows, plus Pro filtering, infinity scroll, context menus, Pivot, Gantt, Kanban, Scheduler, and planning examples in TypeScript, React, Vue, and Angular.',
  content: `<section class="hero shell">
    <span class="eyebrow hero-eyebrow"><span class="status-dot"></span> REAL-WORLD EXAMPLES, READY TO EXPLORE</span>
    <h1>See what you can build<br />with <span>RevoGrid.</span></h1>
    <p>From powerful data grids to complete planning applications. Explore ${galleryCatalog.length} interactive showcases built for the way you work.</p>
    <div class="hero-actions"><a class="button primary" href="#showcases">Explore showcases <span aria-hidden="true">↘</span></a><a class="button" href="https://pro.rv-grid.com/guides/installation-npm-trial/">Get Pro Free Trial <span aria-hidden="true">↗</span></a></div>
    <div class="hero-frameworks" aria-label="Supported frameworks">${['TypeScript', 'React', 'Vue', 'Angular'].map((name) => `<img src="/assets/frameworks/${name.toLowerCase()}.svg" alt="${name}" title="${name}" width="25" height="25" />`).join('')}</div>
  </section>
  <section class="catalog-section shell" id="showcases">
    <div class="catalog-intro"><div><span class="eyebrow">THE SHOWCASE COLLECTION</span><h2>Explore what's possible.</h2><p>Discover practical examples, from your first grid to advanced workflows.</p></div></div>
    <div class="catalog-controls" hidden>
      <div class="catalog-search"><label class="visually-hidden" for="showcase-search">Search examples</label><div class="catalog-search-control"></div></div>
      <div class="category-filters"></div>
      <p class="filter-results visually-hidden" role="status" aria-live="polite"></p>
    </div>
    <div class="filter-empty" hidden><p>No examples match your search.</p><button type="button" class="filter-reset">Clear filters</button></div>
    ${showcaseGroups
      .map((group, index) => {
        const items = group.slugs
          .map((slug) => showcasesBySlug.get(slug))
          .filter(Boolean);
        return items.length
          ? `<section class="showcase-group" data-category="${index}" aria-label="${escapeHtml(group.title)}"><div class="showcase-group-heading"><div><h3>${escapeHtml(group.title)}</h3><p>${escapeHtml(group.description)}</p></div></div><div class="showcase-grid">${items.map(card).join('')}</div></section>`
          : '';
      })
      .join('')}
  </section>`,
});

export { catalog, scenarioShowcases };

function legacyRedirect(showcase) {
  const target = `/${showcase.slug}/demo/`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${escapeHtml(target)}"><script>location.replace(${JSON.stringify(target)} + location.search + location.hash)</script><title>Opening demo</title></head><body><a href="${escapeHtml(target)}">Open demo</a></body></html>`;
}

// Product demos remain independently runnable; the gallery supplies a common frame
// around examples that do not already provide their own demo shell.
const framedByDemo = new Set([
  'excel-workbook',
  'ai-agent',
  'pivot',
  'advanced-grids',
  'category-forecast',
  'production-planning',
  'erp-planning',
]);
function withStandaloneFont(html) {
  return html.replace('</head>', `${standaloneFontLink}</head>`);
}

export function galleryDemoHtml(html, showcase) {
  html = withStandaloneFont(html);
  if (showcase.demoParams) {
    const params = JSON.stringify(showcase.demoParams);
    html = html.replace(
      '</head>',
      `<script>const u = new URL(location.href); for (const [key, value] of Object.entries(${params})) if (!u.searchParams.has(key)) u.searchParams.set(key, value); history.replaceState(null, '', u);</script></head>`,
    );
  }
  if (framedByDemo.has(showcase.slug)) return html;
  const projectHeader = showcase.slug === 'project-table';
  const addButton = projectHeader
    ? '<button class="rv-btn rv-btn-primary rv-btn-icon gallery-project-add" type="button" aria-label="New project" title="New project"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg></button>'
    : '';
  const productionLink = showcase.slug === 'planning'
    ? '<a class="rv-btn rv-btn-secondary" href="./production.html">Embedded production planning</a>'
    : '';
  const frame = `<main class="standalone-demo-shell gallery-demo-shell${projectHeader ? ' gallery-project-shell' : ''}"><header class="standalone-demo-shell__heading">${addButton}<div><h1>${escapeHtml(showcaseTitle(showcase))}</h1><p>${escapeHtml(demoSummary(showcase))}</p></div>${productionLink}</header><div class="standalone-demo-shell__body"><div id="app"></div></div></main>`;
  const wrapped = html.replace(/<main\s+id=["']app["']\s*><\/main>/, frame);
  if (wrapped === html)
    throw new Error(`Cannot locate demo host for ${showcase.slug}`);
  const result = wrapped.replace(
    '</head>',
    '<link rel="stylesheet" href="/assets/standalone-demo-shell.css" /></head>',
  );
  return projectHeader
    ? result.replace('</body>', '<script>document.querySelector(".gallery-project-add").addEventListener("click", () => document.querySelector("[data-toolbar-action=new]")?.click());</script></body>')
    : result;
}

export function standaloneExampleHtml(html) {
  return withStandaloneFont(
    html.replaceAll('../../../assets/', '/advanced-grids/demo/assets/'),
  );
}

export async function buildGallery() {
  await rm(output, { recursive: true, force: true });
  await mkdir(join(output, 'assets'), { recursive: true });
  await writeFile(
    join(output, 'assets/standalone-font.css'),
    await galleryStyle('/assets/standalone-font.css'),
  );
  await cp(join(root, 'gallery/fonts'), join(output, 'assets/fonts'), {
    recursive: true,
  });
  await writeFile(
    join(output, 'assets/gallery.css'),
    await galleryStyle('/assets/gallery.css'),
  );
  await cp(join(root, 'gallery/gallery.js'), join(output, 'assets/gallery.js'));
  await cp(uiBrowserBundle, join(output, 'assets/revo-ui.js'));
  await writeFile(
    join(output, 'assets/standalone-demo-shell.css'),
    await galleryStyle('/assets/standalone-demo-shell.css'),
  );
  await cp(
    join(root, 'gallery/frameworks'),
    join(output, 'assets/frameworks'),
    { recursive: true },
  );
  await cp(join(root, 'gallery/previews'), join(output, 'assets/previews'), {
    recursive: true,
  });

  for (const showcase of catalog) {
    const source = join(root, showcase.sourceDir);
    const route = join(output, showcase.slug);
    await mkdir(route, { recursive: true });
    await cp(join(source, showcase.demoOutput ?? 'dist'), join(route, 'demo'), {
      recursive: true,
    });
    const demoIndex = join(route, 'demo/index.html');
    if (showcase.slug === 'advanced-grids') {
      await writeFile(
        demoIndex,
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><script>const examples = ${JSON.stringify(advancedGridExamples.map(([id]) => id))}; const id = location.hash.slice(1); location.replace('/examples/' + (examples.includes(id) ? id : examples[0]) + '/' + location.search);</script><title>Opening demo</title></head><body><a href="/examples/campaign-performance/">Open demo</a></body></html>`,
      );
    } else {
      await writeFile(
        demoIndex,
        galleryDemoHtml(
          await readFile(join(route, 'demo', showcase.demoEntry ?? 'index.html'), 'utf8'),
          showcase,
        ),
      );
    }
    await cp(join(source, 'assets'), join(route, 'media'), { recursive: true });
    await writeFile(join(route, 'index.html'), legacyRedirect(showcase));
  }

  for (const scenario of scenarioShowcases) {
    const id = scenario.slug.slice('advanced:'.length);
    const route = join(
      output,
      'examples',
      id,
    );
    await mkdir(route, { recursive: true });
    const exampleHtml = await readFile(
      join(root, 'pro-advanced-grids', 'dist', 'previews', id, 'javascript', 'index.html'),
      'utf8',
    );
    await writeFile(join(route, 'index.html'), standaloneExampleHtml(exampleHtml));
  }

  await writeFile(join(output, 'index.html'), home);
  await writeFile(
    join(output, 'manifest.json'),
    `${JSON.stringify({ generatedAt: new Date().toISOString(), showcases: catalog.map(({ slug, title, edition }) => ({ slug, title, edition, route: `/${slug}/demo/`, demoRoute: `/${slug}/demo/`, legacyRoute: `/${slug}/` })) }, null, 2)}\n`,
  );
  await writeFile(join(output, 'CNAME'), 'example.rv-grid.com\n');
  await writeFile(join(output, '.nojekyll'), '');

  console.log(
    `Gallery assembled with ${catalog.length} showcases in ${output}`,
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await buildGallery();
