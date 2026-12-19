import { cpus, platform, release, totalmem } from 'node:os';
import { chromium } from '@playwright/test';
import {
  makeProductionData,
  demoBreakdown,
} from '../src/production/model/fixtures.ts';
import { createProductionPlanner } from '../src/production/model/planner.ts';

const origin = process.env.PRODUCTION_DEMO_ORIGIN ?? 'http://127.0.0.1:4186';
const sizes = [200, 1_000, 10_000];
const samples = 5;
const MiB = 1024 ** 2;

function measure(callback) {
  const started = performance.now();
  const result = callback();
  return { result, time: performance.now() - started };
}

async function measureBrowser(callback) {
  const start = performance.now();
  await callback();
  return performance.now() - start;
}

function timing(sample) {
  const values = [...sample].sort((a, b) => a - b);
  return Object.fromEntries(
    [
      ['median', values[Math.floor(values.length / 2)]],
      ['min', values[0]],
      ['max', values.at(-1)],
    ].map(([label, value]) => [label, +value.toFixed(1)]),
  );
}

function measureModel(size) {
  const initial = [];
  const scenario = [];
  const move = [];
  const data = makeProductionData(size);
  const target = { operationId: 'WO-2401-4', machineId: 'QA-02', start: 27 };

  // Warm the same code paths once per size before collecting model samples.
  const warmup = createProductionPlanner({ data });
  warmup.simulate(demoBreakdown);
  warmup.move(target);
  for (let i = 0; i < samples; i++) {
    const { result: planner, time } = measure(() =>
      createProductionPlanner({ data }),
    );
    initial.push(time);
    scenario.push(measure(() => planner.simulate(demoBreakdown)).time);
    move.push(measure(() => planner.move(target)).time);
    if (planner.state.plan.placements.length !== size)
      throw new Error('Benchmark has unplaced operations');
  }
  return {
    modelInitMs: timing(initial),
    alternativesMs: timing(scenario),
    manualMoveMs: timing(move),
  };
}

async function heapMiB(session) {
  const { metrics } = await session.send('Performance.getMetrics');
  return metrics.find(({ name }) => name === 'JSHeapUsedSize').value / MiB;
}

async function measureWorkspace(browser, size) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  try {
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    await session.send('Performance.enable');
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const frames = () =>
      page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
    const initial = await measureBrowser(async () => {
      await page.goto(`${origin}/production.html?operations=${size}`, {
        waitUntil: 'domcontentloaded',
      });
      await page
        .locator('.gantt-bar--task')
        .first()
        .waitFor({ timeout: 45_000 });
      await frames();
    });
    const operations = await page
      .getByTestId('timeline-grid')
      .evaluate((grid) => grid.source.length);
    if (operations !== size)
      throw new Error(
        `Expected ${size} authored operations, saw ${operations}`,
      );
    const initialHeap = await heapMiB(session);
    const scenario = await measureBrowser(async () => {
      await page
        .getByRole('button', { name: 'Simulate machine breakdown' })
        .click();
      await page.getByTestId('proposal-balance').waitFor();
      await frames();
    });
    const scenarioHeap = await heapMiB(session);
    const switchTime = await measureBrowser(async () => {
      await page
        .getByRole('navigation', { name: 'Planner views' })
        .getByRole('button', { name: 'Machine capacity', exact: true })
        .click();
      await page
        .getByRole('button', { name: 'WO-2401 | 13:30-15:30', exact: true })
        .waitFor();
      await frames();
    });
    const capacityHeap = await heapMiB(session);
    if (errors.length) throw new Error(errors.join('\n'));
    return {
      initial,
      scenario,
      switchTime,
      initialHeap,
      scenarioHeap,
      capacityHeap,
    };
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({
  args: ['--enable-precise-memory-info'],
});
const results = [];
try {
  for (const size of sizes) {
    const model = measureModel(size);
    const observed = [];
    for (let i = 0; i < samples; i++)
      observed.push(await measureWorkspace(browser, size));
    results.push({
      operations: size,
      ...model,
      browserInitialMs: timing(observed.map(({ initial }) => initial)),
      browserScenarioMs: timing(observed.map(({ scenario }) => scenario)),
      browserSwitchMs: timing(observed.map(({ switchTime }) => switchTime)),
      initialHeapMiB: timing(observed.map(({ initialHeap }) => initialHeap)),
      scenarioHeapMiB: timing(observed.map(({ scenarioHeap }) => scenarioHeap)),
      capacityHeapMiB: timing(observed.map(({ capacityHeap }) => capacityHeap)),
    });
  }
  console.log(
    JSON.stringify(
      {
        environment: {
          hardware: cpus()[0]?.model,
          memoryGiB: +(totalmem() / 1024 ** 3).toFixed(1),
          platform: platform(),
          release: release(),
          node: process.version,
          browser: browser.version(),
          samples,
          origin,
        },
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
