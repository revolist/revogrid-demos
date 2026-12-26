# Unified Planning Suite: Grid + Kanban + Gantt + Scheduler + Calendar

An integrated Data Grid, Kanban board, Gantt, Scheduler, and Calendar demo
backed by one canonical task store. Switch between each planning surface to
see committed edits carried into the next view.

## Embedded production planning

Open `/production.html` from the demo server to simulate a CNC outage, compare recovery plans and approve a revision across the order, timeline, machine and workload views. See the [integration guide](./docs/production-planning-integration.md), [capability audit](./docs/production-planning-audit.md) [performance report](./docs/production-planning-performance.md), and [90-second tour](./docs/production-planning-sales-demo.md).

## Shared source and edit synchronization

Every planning view receives the same application-owned task records. One
shared `ViewFieldMap` tells Gantt, Kanban, Scheduler, and Calendar which task
properties represent identity, title, status, dates, color, progress, and
owner. The plugins translate those fields internally, so the demo does not
create Scheduler event objects or maintain view-specific aliases.

Accepted Grid and mapped planning edits all arrive through EventManager's
`gridedit` event with the authored property names. A small generic handler
applies those row patches to the demo store by stable task ID, refreshing only
derived avatar and elapsed-duration values.
Fresh snapshots are published on view switches, filtering, and reset without
echoing a new source into the view that originated an edit.

The demo's small `PlanningWorkspacePlugin` exposes visible rows and row
selection through grid providers. Framework components therefore do not retain
grid-element refs or move plugin-rendered filter badges through the DOM; the
filter plugin keeps its badge UI in its native header slot.

This compact showcase intentionally keeps structural CRUD, Gantt hierarchy
reordering, and multiple Gantt assignments outside its cross-view contract.
Gantt assignments are derived from the scalar `owner` field.

## State when switching planning views

The workspace toolbar (task search, project, status and priority) uses the
same application-owned predicate for every view. Each table's native filters
are separate: an Owner filter in Grid must not silently restrict Gantt,
Kanban or Scheduler. The Grid also remembers its active sorting columns and
precedence, capturing `aftersortingapply` and restoring once on the next
Grid's `aftergridinit`. This works with the demo's pinned Core release, which
requires a post-initialization sorting configuration update. Only column
properties and directions are stored, never column providers or row indexes.

This is in-memory workspace state, not a localStorage or server saved-view
implementation. A remounted view's scroll, cell/card selection, board collapse
and timeline zoom are transient in this example. Applications that need those
preferences should capture them separately per view using the respective
public APIs, identify selected tasks by stable IDs rather than coordinates,
and restore against the current filtered data. Scheduler resource/event filters
are distinct from Grid or Gantt table-filter ASTs. See the
[State Persistence guide](https://rv-grid.com/guide/state-persistence) for
versioned workspace preferences and restore ordering.

The shared task source and accepted edits remain independent of these view
preferences. The browser regression in `tests/e2e/planning-filter-visibility.spec.ts`
switches across all five views, verifies retained and cleared filters/sort,
commits a Kanban card edit and reconciles the complete task ID set on return.

## Run this example

This is one workspace inside the **full**
[`revogrid-demos`](https://github.com/revolist/revogrid-demos) repository. It
does not run from a copied source file: clone the repository, install once at
its root, then start the framework you want.

The repository includes `.npmrc` for the public `@revolist` trial registry, so
no token or npm login is required. This example installs these trial packages
under the production import names:

- `@revolist/revogrid-pro` → `@revolist/rv-pro-trial@4.13.4`
- `@revolist/kanban` → `@revolist/kanban-trial@4.13.4`
- `@revolist/gantt` → `@revolist/gantt-trial@4.13.4`
- `@revolist/scheduler` → `@revolist/scheduler-trial@4.13.4`

```bash
git clone https://github.com/revolist/revogrid-demos.git
cd revogrid-demos
pnpm install
```

Choose the framework whose file you inspected in **Code**:

```bash
# Vanilla TypeScript — src/planning.ts
pnpm --filter revogrid-demo-pro-advanced-planning dev:ts

# React — src/planning.react.tsx
pnpm --filter revogrid-demo-pro-advanced-planning dev:react

# Vue 3 — src/planning.vue
pnpm --filter revogrid-demo-pro-advanced-planning dev:vue

# Angular — src/planning.angular.ts
pnpm --filter revogrid-demo-pro-advanced-planning dev:angular
```

Open the localhost URL Vite prints. To add the same trial packages to an
existing application instead, follow the [trial installation guide](https://pro.rv-grid.com/guides/installation-npm-trial/).

## Demo preview

[![Unified Planning Suite walkthrough](./assets/pro-advanced-planning-walkthrough.gif)](./assets/pro-advanced-planning-walkthrough.mp4)

_Click the animated preview to open the full-quality MP4._

Kanban, Gantt Charts, Event Scheduler, and Calendar all map the existing task
fields directly. The plain data grid keeps standard editing, range selection,
resizing, filtering, sorting, and column-moving behavior.

## Embedded production planning

Open `/production.html` from the demo server to simulate a CNC outage, compare recovery plans and approve a revision across the order, timeline, machine and workload views. See the [integration guide](./docs/production-planning-integration.md), [capability audit](./docs/production-planning-audit.md) [performance report](./docs/production-planning-performance.md), and [90-second tour](./docs/production-planning-sales-demo.md).
