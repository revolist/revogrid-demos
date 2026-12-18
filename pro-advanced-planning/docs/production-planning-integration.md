# Embed production planning

Start in the existing showcase package and open `/production.html`.

```sh
pnpm --filter revogrid-demo-pro-advanced-planning dev:vue
```

Open `/production.html?embed=1&readonly=1` for the branded ForgeWorks host example. The embedding view can also run with editing enabled to show the host revision updating. The showcase gallery links to the production workspace from Unified Planning Suite.

## Application contract

The [model](../src/production/model/index.ts) consumes a complete production dataset with orders, operation routes, machines, qualified employees, shifts and maintenance. The planner owns the committed schedule. Orders, Gantt, Scheduler, workload and history derive their view data from the same revision. The model runs in TypeScript without RevoGrid, Vue, the DOM or storage.

```ts
import { createProductionPlanner } from './src/production/model/index.ts';

const planner = createProductionPlanner({
  data: await erp.fetchProductionData(),
  initialPlan: await erp.fetchPlan(),
  readOnly: !permissions.canSchedule,
  persistence: localRevisionCache,
});

const unsubscribe = planner.subscribe((change, snapshot) => {
  erp.collectLocalChange(change, snapshot);
});
// Call unsubscribe when the host disposes its workspace.
```

- The plant calendar starts on a Monday at midnight UTC. Time values are integer offsets in half-hours. Shifts declare their weekdays, regular hours, authorized overtime and incremental hourly labor rate. Each operation reserves one qualified employee and one capable machine for its whole duration. Material readiness is the timestamp at which the required lot is available for that operation.
- Supply `initialPlan` or let the planner construct the initial schedule. `planner.state` is a validated, versioned snapshot. `planner.load(snapshot)` imports a whole validated schedule into a new local revision. The adapter exposes synchronous `load()` and `save(snapshot)`. A thrown save leaves the approved plan, history and undo state intact. Load remote data before constructing the planner. For ERP writes, submit approved snapshots through the application with its own server validation and revision checks.
- `simulate(outage)` prepares three candidates and a wait-for-repair forecast. `approve(strategy)` commits one complete, feasible candidate. `discard()` clears the simulation. `rollback()` restores the loaded or generated starting plan. `reset()` also clears undo and redo and starts a fresh local history. Committed revisions and their history survive reload. Undo/redo is session-scoped.
- Confirmed dates, priorities and assignments are validated before publication. The date/priority editor changes commitments used in subsequent planning and recalculates delivery KPIs. It preserves current shop-floor assignments until the planner moves or regenerates them. Schedule dates are read-only in Gantt. Machine capacity drag requests go through the same validated move command as a host application.
- Set `readOnly` when constructing the planner to permit browsing and what-if previews without publishing changes. An ERP should enforce write authority at its own data boundary.

## Host the UI

Use the Vue component in a Vue ERP. The workspace uses the public Revo UI Vue components for its controls, metrics, and dialog. Its props accept the planner instance, the sample downtime to simulate, brand name/site/accent, locale and a translation map. The `change` event carries the committed revision and the `analytics` event carries only demo interaction metadata.

```vue
<ProductionPlanner
  :planner="planner"
  :downtime="outage"
  :brand="{ name: 'ForgeWorks ERP', site: 'East Plant', accent: '#2858a1' }"
  :messages="{ 'Production planning': 'Planificación de producción' }"
  locale="es-ES"
  @change="handleScheduleChange"
/>
```

For React, Angular and plain HTML, serve the built workspace as a frame. Use a host entry point like [main.ts](../src/production/main.ts) to inject external data and host rules. The example uses its own host chrome, branding and access mode.

```html
<iframe
  src="/planning/production.html?embed=1&readonly=1"
  title="East Plant production schedule"
  style="width: 100%; min-height: 920px; border: 0"
></iframe>
```

Self-host with `pnpm --filter revogrid-demo-pro-advanced-planning build:vue` and serve its `dist` directory. The demo build uses the repository's existing trial package aliases. Use appropriately licensed RevoGrid packages for your own release.

## Heuristics and KPIs

The model processes dependency-ready operations in priority/due-date or existing-start order. It finds available half-hour windows and ranks compatible reservations using earliest completion, overtime cost or a bounded machine-load penalty. The wait policy retains current machine assignments. Other strategies consider compatible machines and keep unaffected operations fixed. A separate validator checks each candidate. The heuristics search feasible slots and offer three policies. They provide no guarantee of a globally optimal schedule.

- On-time delivery counts orders whose final scheduled operation finishes by the customer due date. A missing operation leaves the order unscheduled. Lateness is elapsed UTC time past the commitment.
- The reporting window is fixed across all proposals. Utilization is booked machine hours as a share of staffed, available machine hours after downtime within that window. The capacity denominator describes each machine's potential staffed time. The scheduler separately enforces shared labor across machines.
- Capacity conflicts include unresolved no-capacity operations. When showing the disrupted live plan, the conflict count also reflects the operations on the failed machine. Downstream operations are highlighted separately.
- Overtime cost uses the assigned employee's shift rate, applied only to the scheduled time beyond the regular shift. Order value at risk sums the value of late and unscheduled orders once per order. Affected order value counts impacted orders regardless of whether they become late.

## Analytics

The host receives `demo_opened`, `breakdown_simulated`, `alternative_generated` per strategy, `proposal_approved`, `integration_example_opened` and `consultation_requested`. The standalone entry bridges these to the existing demo event/data-layer convention when the analytics consent cookie permits it. The consultation action opens the existing sales email with a subject. It measures the click and leaves sending to the visitor.

## Before commercial release

- Validate with real ERP routes, calendar exceptions, alternate crews, changeovers, inventory allocation and partial or in-progress operations. The demo models preallocated material readiness and whole operations and uses a single UTC site.
- Add server-side revision checks, multi-planner authorization and audit retention before using the workspace to publish production changes. Validate operating constraints and acceptance criteria with each integration partner.
- Benchmark on target shop-floor hardware and connections, agree an initial bundle budget, and confirm whether larger plans need background scheduling or partial projections.
- If customers need strict optimization guarantees, evaluate an external solver using the same feasibility checks and use agreed datasets to compare its outcomes.
- Establish willingness to pay through ERP integration interviews and tracked consultation outcomes. The demo action events measure engagement with the workflow.
