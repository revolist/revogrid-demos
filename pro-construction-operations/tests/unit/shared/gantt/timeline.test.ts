import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fitConstructionTimeline,
  fitInitialConstructionTimeline,
} from '../../../../src/shared/gantt/timeline';

const commands = vi.hoisted(() => ({
  runtime: vi.fn(),
  fit: vi.fn(),
}));

vi.mock('@revolist/gantt', () => ({
  getGanttTimelineNavigationRuntime: commands.runtime,
  fitGanttToProject: commands.fit,
}));
const portfolio = {
  view: 'master',
  resourcesOpen: false,
  selectedProject: '2801',
  scale: 'fit',
} as const;

function createGrid() {
  return {
    isConnected: true,
    clientWidth: 1000,
    gantt: { id: 'company', zoomPreset: 'month-quarter' },
  } as unknown as HTMLRevoGridElement;
}

function createRuntime(tasks = [{ startDate: '2026-04-01' }]) {
  return {
    getScheduledTasks: () => tasks,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  commands.runtime.mockReset().mockResolvedValue(createRuntime());
  commands.fit.mockReset().mockResolvedValue(true);
});

describe('construction timeline fitting', () => {
  it('uses the public fit command once and keeps later navigation until explicitly requested', async () => {
    const grid = createGrid();
    expect(await fitInitialConstructionTimeline(grid, portfolio)).toBe(true);
    expect(commands.fit).toHaveBeenCalledWith(grid);
    expect(await fitInitialConstructionTimeline(grid, portfolio)).toBe(false);
    expect(commands.fit).toHaveBeenCalledTimes(1);

    expect(await fitConstructionTimeline(grid)).toBe(true);
    expect(commands.fit).toHaveBeenCalledTimes(2);
  });

  it('retries initial fitting after task and grid readiness', async () => {
    const grid = createGrid();
    commands.runtime.mockResolvedValueOnce(createRuntime([]));
    expect(await fitInitialConstructionTimeline(grid, portfolio)).toBe(false);
    Object.defineProperty(grid, 'clientWidth', {
      value: 0,
      configurable: true,
    });
    expect(await fitInitialConstructionTimeline(grid, portfolio)).toBe(false);
    expect(commands.fit).not.toHaveBeenCalled();
    Object.defineProperty(grid, 'clientWidth', { value: 1000 });
    expect(await fitInitialConstructionTimeline(grid, portfolio)).toBe(true);
    expect(commands.fit).toHaveBeenCalledTimes(1);
  });

  it('coalesces repeated renders while a fit is running', async () => {
    const grid = createGrid();
    const ready = deferred<ReturnType<typeof createRuntime>>();
    commands.runtime.mockReturnValueOnce(ready.promise);
    const first = fitInitialConstructionTimeline(grid, portfolio);
    const second = fitInitialConstructionTimeline(grid, portfolio);
    ready.resolve(createRuntime());

    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(commands.fit).toHaveBeenCalledTimes(1);
  });

  it('does not apply an obsolete fit after the user selects Days', async () => {
    const grid = createGrid();
    const ready = deferred<ReturnType<typeof createRuntime>>();
    commands.runtime.mockReturnValueOnce(ready.promise);
    const initial = fitInitialConstructionTimeline(grid, portfolio);
    await Promise.resolve();
    grid.gantt = { ...grid.gantt!, zoomPreset: 'day-week' };
    expect(
      await fitInitialConstructionTimeline(grid, {
        ...portfolio,
        scale: 'day-week',
      }),
    ).toBe(false);
    ready.resolve(createRuntime());

    expect(await initial).toBe(false);
    expect(commands.fit).not.toHaveBeenCalled();
    expect(grid.gantt.zoomPreset).toBe('day-week');

    grid.gantt = { ...grid.gantt, zoomPreset: 'month-quarter' };
    expect(await fitInitialConstructionTimeline(grid, portfolio)).toBe(true);
    expect(commands.fit).toHaveBeenCalledTimes(1);
  });

  it('finishes an older command before fitting a successor view', async () => {
    const grid = createGrid();
    const completion = deferred<boolean>();
    commands.fit.mockReturnValueOnce(completion.promise);
    const initial = fitInitialConstructionTimeline(grid, portfolio);
    await vi.waitFor(() => expect(commands.fit).toHaveBeenCalledTimes(1));
    grid.gantt = { ...grid.gantt!, id: 'project:2802' };
    const project = {
      ...portfolio,
      view: 'project' as const,
      selectedProject: '2802',
    };
    const next = fitInitialConstructionTimeline(grid, project);
    await Promise.resolve();
    expect(commands.fit).toHaveBeenCalledTimes(1);
    completion.resolve(true);

    expect(await initial).toBe(false);
    expect(await next).toBe(true);
    expect(commands.fit).toHaveBeenCalledTimes(2);
    expect(await fitInitialConstructionTimeline(grid, project)).toBe(false);
  });

  it('ignores a pending runtime failure after the grid is detached', async () => {
    const grid = createGrid();
    const ready = deferred<ReturnType<typeof createRuntime>>();
    commands.runtime.mockReturnValueOnce(ready.promise);
    const initial = fitInitialConstructionTimeline(grid, portfolio);
    await Promise.resolve();
    Object.defineProperty(grid, 'isConnected', { value: false });
    ready.reject(new Error('Grid disconnected'));

    expect(await initial).toBe(false);
    expect(commands.fit).not.toHaveBeenCalled();
  });
});
