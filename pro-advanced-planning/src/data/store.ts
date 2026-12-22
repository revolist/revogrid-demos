import type { PlanningTask } from './types';
import { deletePlanningTasks, reorderVisibleTasks } from './workspace';
import { updateFromPlanningEdit, type PlanningEditDetail } from './sync';

/**
 * Demo-owned canonical state. Published arrays are view snapshots: committed
 * producer edits update this store without replacing the active grid source.
 */
export class PlanningWorkspaceStore {
  private tasks: PlanningTask[];

  constructor(tasks: PlanningTask[]) {
    this.tasks = tasks;
  }

  add(task: PlanningTask): void {
    this.tasks = [task, ...this.tasks];
  }

  /** Refresh imported rows while keeping this workspace's local field edits and deletions. */
  refreshSeed(
    previous: readonly PlanningTask[],
    incoming: readonly PlanningTask[],
  ): void {
    const original = new Map(previous.map((task) => [task.id, task]));
    const fresh = new Map(incoming.map((task) => [task.id, task]));
    const updated = this.tasks.flatMap((task) => {
      const before = original.get(task.id);
      if (!before) return [task];
      const next = fresh.get(task.id);
      if (!next) return [];
      const changes = Object.entries(task).filter(
        ([field, value]) => value !== before[field as keyof PlanningTask],
      );
      return [{ ...next, ...Object.fromEntries(changes) }];
    });
    this.tasks = [
      ...updated,
      ...incoming
        .filter((task) => !original.has(task.id))
        .map((task) => ({ ...task })),
    ];
  }

  get size(): number {
    return this.tasks.length;
  }

  createSnapshot(): PlanningTask[] {
    return [...this.tasks];
  }

  delete(taskIds: readonly string[]): void {
    this.tasks = deletePlanningTasks(this.tasks, taskIds);
  }

  commitVisibleOrder(visibleTasks: readonly PlanningTask[]): void {
    this.tasks = reorderVisibleTasks(this.tasks, visibleTasks);
  }

  commitPlanningEdit(detail: PlanningEditDetail): void {
    this.tasks = updateFromPlanningEdit(this.tasks, detail);
  }
}
