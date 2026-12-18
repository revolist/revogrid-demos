import {
  fitGanttToProject,
  getGanttTimelineNavigationRuntime,
} from '@revolist/gantt';
import type { ConstructionGridOptions } from '../grid';

type TimelineView = Pick<
  ConstructionGridOptions,
  'view' | 'resourcesOpen' | 'selectedProject' | 'scale'
>;

interface TimelineViewState {
  key: string;
  fitted: boolean;
}

interface PendingFit {
  view: TimelineViewState | undefined;
  projectId: string | undefined;
  preset: string | undefined;
  promise: Promise<boolean>;
}

const views = new WeakMap<HTMLRevoGridElement, TimelineViewState>();
const pendingFits = new WeakMap<HTMLRevoGridElement, PendingFit>();

async function applyTimelineFit(
  grid: HTMLRevoGridElement,
  isCurrent: () => boolean,
): Promise<boolean> {
  if (!isCurrent() || !grid.gantt || grid.clientWidth === 0) return false;

  const runtime = await getGanttTimelineNavigationRuntime(grid);
  if (!isCurrent() || !runtime?.getScheduledTasks?.().length) return false;

  // The public command measures its own timeline panel. Trial bundles have
  // separate plugin constructors, so cross-package class lookup is unreliable.
  const fitted = await fitGanttToProject(grid);
  return isCurrent() && fitted;
}

export function fitConstructionTimeline(
  grid: HTMLRevoGridElement,
): Promise<boolean> {
  const view = views.get(grid);
  const projectId = grid.gantt?.id;
  const preset = grid.gantt?.zoomPreset;
  const pending = pendingFits.get(grid);
  if (
    pending &&
    pending.view === view &&
    pending.projectId === projectId &&
    pending.preset === preset
  ) {
    return pending.promise;
  }
  const isCurrent = () =>
    grid.isConnected &&
    views.get(grid) === view &&
    grid.gantt?.id === projectId &&
    grid.gantt?.zoomPreset === preset;

  const next = Promise.resolve().then(async () => {
    try {
      // Let an older view's public command finish before fitting its successor.
      if (pending) await pending.promise.catch(() => false);
      return await applyTimelineFit(grid, isCurrent);
    } catch (error) {
      if (!isCurrent()) return false;
      throw error;
    } finally {
      if (pendingFits.get(grid)?.promise === next) pendingFits.delete(grid);
    }
  });
  pendingFits.set(grid, { view, projectId, preset, promise: next });
  return next;
}

/** Fit a new view after rendering without resetting later user navigation. */
export async function fitInitialConstructionTimeline(
  grid: HTMLRevoGridElement,
  options: TimelineView,
): Promise<boolean> {
  const key = `${options.view}:${options.resourcesOpen}:${options.selectedProject}:${options.scale}`;
  let state = views.get(grid);
  if (state?.key !== key) {
    state = { key, fitted: false };
    views.set(grid, state);
  }
  if (
    options.resourcesOpen ||
    options.view === 'lookahead' ||
    options.scale !== 'fit'
  ) {
    return false;
  }

  if (state.fitted) return false;

  const fitted = await fitConstructionTimeline(grid);
  if (fitted && views.get(grid) === state) state.fitted = true;
  return fitted;
}
