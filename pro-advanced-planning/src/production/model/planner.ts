import { schedule } from './schedule.ts';
import { rescheduleOperation, simulateBreakdown } from './scenarios.ts';
import {
  placementsById,
  type Downtime,
  type Order,
  type Placement,
  type Plan,
  type ProductionData,
  type Strategy,
} from './types.ts';
import { assertProductionData, validatePlan, validSlot } from './validate.ts';

export type ChangeKind =
  | 'approve'
  | 'move'
  | 'edit-order'
  | 'undo'
  | 'redo'
  | 'rollback'
  | 'reset'
  | 'load';

export interface ChangeEntry {
  revision: number;
  kind: ChangeKind;
  timestamp: number;
  subject?: string;
}

export interface SavedPlan {
  readonly schema: 1;
  readonly revision: number;
  readonly plan: Plan;
  readonly orders: readonly Order[];
  readonly history: readonly ChangeEntry[];
}

/** Save must commit synchronously or throw. A failed save leaves the planner unchanged. */
export interface PersistenceAdapter {
  load(): SavedPlan | null;
  save(value: SavedPlan): void;
}

export interface PlannerOptions {
  data: ProductionData;
  readOnly?: boolean;
  persistence?: PersistenceAdapter;
  /** Optional schedule provided by an ERP when the workspace has no saved revision. */
  initialPlan?: Plan;
  onChange?: (entry: ChangeEntry, state: SavedPlan) => void;
}

type Snapshot = Pick<SavedPlan, 'plan' | 'orders'>;
type Breakdown = ReturnType<typeof simulateBreakdown>;
const changeKinds = new Set<ChangeKind>([
  'approve',
  'move',
  'edit-order',
  'undo',
  'redo',
  'rollback',
  'reset',
  'load',
]);

type Listener = (entry: ChangeEntry, state: SavedPlan) => void;

function immutable<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const property of Object.values(value)) immutable(property);
    Object.freeze(value);
  }
  return value;
}

function validateSnapshot(data: ProductionData, snapshot: Snapshot) {
  const orders = new Map(snapshot.orders.map((order) => [order.id, order]));
  if (
    orders.size !== data.orders.length ||
    snapshot.orders.length !== data.orders.length
  ) {
    throw new Error('Saved orders do not match production data');
  }
  const normalized = data.orders.map((order) => {
    const saved = orders.get(order.id);
    if (
      !saved ||
      !validSlot(saved.due) ||
      saved.due < order.release ||
      ![1, 2, 3].includes(saved.priority)
    ) {
      throw new Error('Invalid saved order');
    }
    return { ...order, due: saved.due, priority: saved.priority };
  });
  const errors = validatePlan({ ...data, orders: normalized }, snapshot.plan);
  if (errors.length)
    throw new Error('The saved schedule violates production constraints');
  return normalized;
}

function restore(data: ProductionData, value: SavedPlan) {
  if (
    value.schema !== 1 ||
    !validSlot(value.revision) ||
    !Array.isArray(value.history)
  ) {
    throw new Error('Unrecognized saved schedule');
  }
  if (
    value.history.some(
      (entry) =>
        !entry ||
        !changeKinds.has(entry.kind) ||
        !validSlot(entry.revision) ||
        !validSlot(entry.timestamp) ||
        entry.timestamp > 8.64e15 ||
        entry.revision > value.revision ||
        (entry.subject !== undefined && typeof entry.subject !== 'string'),
    )
  ) {
    throw new Error('Invalid saved change history');
  }
  const snapshot = structuredClone(value);
  const orders = validateSnapshot(data, snapshot);
  return immutable({ ...snapshot, orders });
}

export function createProductionPlanner(options: PlannerOptions) {
  const data = immutable(structuredClone(options.data));
  assertProductionData(data);
  const initialPlan = options.initialPlan
    ? structuredClone(options.initialPlan)
    : schedule(data, { strategy: 'baseline' });
  const original = immutable({ orders: data.orders, plan: initialPlan });
  validateSnapshot(data, original);
  const saved = options.persistence?.load();
  const restored = saved ? restore(data, saved) : undefined;
  let state: SavedPlan =
    restored ?? immutable({ schema: 1, revision: 0, ...original, history: [] });
  if (
    restored &&
    JSON.stringify(restored.plan) === JSON.stringify(original.plan) &&
    JSON.stringify(restored.orders) === JSON.stringify(original.orders)
  ) {
    state = immutable({ ...restored, ...original });
  }
  const listeners = new Set<Listener>();
  if (options.onChange) listeners.add(options.onChange);
  const undo: Snapshot[] = [];
  const redo: Snapshot[] = [];
  let pending: Breakdown | undefined;

  function editable() {
    if (options.readOnly) throw new Error('This planner is read-only');
  }

  function publish(
    snapshot: Snapshot,
    kind: ChangeKind,
    subject?: string,
    updateStacks?: () => void,
  ) {
    editable();
    const entry = {
      revision: state.revision + 1,
      kind,
      timestamp: Date.now(),
      subject,
    };
    const next = immutable<SavedPlan>({
      schema: 1,
      revision: entry.revision,
      plan: snapshot.plan,
      orders: snapshot.orders,
      history: kind === 'reset' ? [entry] : [...state.history, entry],
    });
    options.persistence?.save(next);
    updateStacks?.();
    state = next;
    pending = undefined;
    for (const listener of listeners) listener(entry, next);
  }

  function commit(snapshot: Snapshot, kind: ChangeKind, subject?: string) {
    const previous = state;
    publish(snapshot, kind, subject, () => {
      undo.push(previous);
      redo.length = 0;
    });
  }

  function currentData() {
    return { ...data, orders: state.orders };
  }

  return {
    get state() {
      return state;
    },
    get data() {
      return currentData();
    },
    get readOnly() {
      return !!options.readOnly;
    },
    get pending() {
      return pending;
    },
    get canUndo() {
      return undo.length > 0;
    },
    get canRedo() {
      return redo.length > 0;
    },
    get canRollback() {
      return state.plan !== original.plan || state.orders !== original.orders;
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    simulate(outage: Downtime) {
      pending = immutable(
        simulateBreakdown(currentData(), state.plan, structuredClone(outage)),
      );
      return pending;
    },
    discard() {
      pending = undefined;
    },
    approve(strategy: Strategy) {
      editable();
      const proposal = pending?.proposals.find(
        (item) => item.strategy === strategy,
      );
      if (
        !proposal ||
        proposal.plan.issues.length ||
        validatePlan(currentData(), proposal.plan).length
      ) {
        throw new Error('A complete feasible proposal is required');
      }
      commit({ ...state, plan: proposal.plan }, 'approve', strategy);
    },
    editOrder(id: string, change: Partial<Pick<Order, 'priority' | 'due'>>) {
      editable();
      if (!state.orders.some((order) => order.id === id))
        throw new Error('Unknown order');
      const orders = state.orders.map((order) =>
        order.id === id
          ? {
              ...order,
              priority: change.priority ?? order.priority,
              due: change.due ?? order.due,
            }
          : order,
      );
      validateSnapshot(data, { ...state, orders });
      commit({ ...state, orders }, 'edit-order', id);
    },
    move(move: Pick<Placement, 'operationId' | 'machineId' | 'start'>) {
      editable();
      if (
        !validSlot(move.start) ||
        move.start >= data.horizon ||
        !data.machines.some(({ id }) => id === move.machineId)
      ) {
        throw new Error('Choose a machine slot inside the planning horizon');
      }
      const updated = rescheduleOperation(currentData(), state.plan, move);
      const target = placementsById(updated).get(move.operationId);
      if (
        !target ||
        target.start !== move.start ||
        target.machineId !== move.machineId ||
        updated.issues.length ||
        validatePlan(currentData(), updated).length
      ) {
        throw new Error(
          'Move conflicts with capacity, material, dependencies or a shift',
        );
      }
      commit({ ...state, plan: updated }, 'move', move.operationId);
    },
    undo() {
      const previous = undo.at(-1);
      const current = state;
      if (previous)
        publish(previous, 'undo', undefined, () => {
          redo.push(current);
          undo.pop();
        });
    },
    redo() {
      const next = redo.at(-1);
      const current = state;
      if (next)
        publish(next, 'redo', undefined, () => {
          undo.push(current);
          redo.pop();
        });
    },
    rollback() {
      commit(original, 'rollback');
    },
    reset() {
      publish(original, 'reset', undefined, () => {
        undo.length = 0;
        redo.length = 0;
      });
    },
    load(input: SavedPlan) {
      commit(restore(data, input), 'load');
    },
  };
}

export type ProductionPlanner = ReturnType<typeof createProductionPlanner>;

export function localPlannerPersistence(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  key: string,
): PersistenceAdapter {
  return {
    load() {
      const saved = storage.getItem(key);
      return saved ? (JSON.parse(saved) as SavedPlan) : null;
    },
    save(value) {
      storage.setItem(key, JSON.stringify(value));
    },
  };
}
