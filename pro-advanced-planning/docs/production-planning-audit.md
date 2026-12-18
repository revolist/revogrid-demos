# Production planning audit

## RevoGrid capabilities

| Capability | Status | Evidence and design decision |
| --- | --- | --- |
| Editable orders, search and synchronized projections | Already implemented as a pattern | Planning Showcase uses an application-owned store, shared field mappings and grid edit events across grid, Gantt, Scheduler, calendar and Kanban. Reuse those public integration surfaces with production data. |
| Dependencies, calendars, resource leveling, baselines and history | Reusable with modifications | Pro Gantt owns task scheduling, working calendars, constraints, leveling, baselines and undo. Use Gantt for the timeline and dependencies. Keep the cross-product transaction and plant rules in the planner so a Gantt or Scheduler edit cannot bypass them. |
| Machines, utilization and editing | Reusable with modifications | Equipment & Machine Scheduler already has resource lanes, assignments, filters and equipment bookings. Manufacturing and ERP Gantt use cases already demonstrate task dependencies, shop-floor stages and milestone handoffs. Use Scheduler lanes for machine assignments, with the same validated plan driving Pivot and Charts. |
| Combined capacity, material release and outage decisions | Missing | The audited examples do not compare outage recovery schedules against delivery, cost and customer order value. Add a typed model and deterministic finite-capacity heuristics to the showcase. |
| Qualified alternatives, transaction history, approvals, host adapter | Missing | Existing project linkage is demonstration-specific. Publish a framework-neutral browser-independent model, change subscription and replaceable persistence interface alongside the demo. |
| Underlying library changes | None required for this workflow | The host can project dates and dependencies, and intercept edits through public APIs. Partially completed operations, inventory allocation and ERP concurrency need domain work before a commercial release. |

The owning repository is `revolist/revogrid-demos`. The current Planning Showcase already lives in `pro-advanced-planning` and is consumed through the Pro catalog. The manufacturing profile extends this showcase package. The project workspace keeps its existing task dataset.

Audited default refs: `revogrid-demos@d1d0297`, `revogrid-pro@77e8659`, `gantt@d44f672`, `revogrid-docs@2c99a60`. The live review covered all four hosted examples. The manufacturing and ERP Gantts show shop-floor workflows, material gates and baseline views, the equipment Scheduler shows machine and crew capacity, and Unified Planning demonstrates editing across views. Branch and issue searches surfaced planning toolbar and planning model work. Pro has an adjacent open change for invalid input and calendar dates. The production scenario uses published packages and application-owned validation. [Pro PR #1229](https://github.com/revolist/revogrid-pro/pull/1229)

- Manufacturing and ERP use cases. [Manufacturing Gantt](https://gantt.rv-grid.com/?use-case=industry-manufacturing) · [ERP Gantt](https://gantt.rv-grid.com/?use-case=industry-erp)
- Existing hosted demos. [Equipment and Machine Scheduler](https://demo.rv-grid.com/equipment-machine-scheduler/ts) · [Planning Showcase](https://demo.rv-grid.com/planning-showcase/ts)

## Workflow references

| Product | Workflow reviewed | Application here |
| --- | --- | --- |
| Bryntum Scheduler Pro and Gantt | Dependencies cascade when a task moves. Project, task and resource calendars constrain scheduling. A histogram exposes allocation. [Interactive comparison](https://bryntum.com/products/schedulerpro/scheduler-vs-schedulerpro/) | Show linked operations and capacity from a single plan. |
| DHTMLX Gantt | The auto-scheduling sample propagates moves through links and exposes the critical path. [Runnable example](https://docs.dhtmlx.com/gantt/demos/react-auto-scheduling/) | Make successor impact visible and recheck constraints on manual moves. |
| Siemens Opcenter APS | Finite scheduling, conflict identification, synchronization and what-if evaluation. [Product and trial](https://www.siemens.com/en-us/solutions/production-planning-scheduling-software/) | Put the outage and its effects at the center of the tour. |
| Asprova | Resource Gantt inspection and manual operation reassignment. [Packing workflow manual](https://www.asprova.com/en/wp-content/uploads/asprova/IntroductionManual1.pdf) | Show compatible machine reassignment in a resource lane. |
| MRPeasy | Drag manufacturing orders or operations. Calendar moves can defer for material and workstation availability and propagate subsequent operations. [Workflow and demo video](https://www.mrpeasy.com/resources/user-manual/production-planning/production-schedule/) | Validate labor, machine and material before applying any drag. |
| Katana MRP | Reprioritize orders against ingredient status and customer commitments. [Schedule walkthrough](https://support.katanamrp.com/en/articles/5914378-how-to-use-the-make-screen-schedule) | Keep the customer deadline and material-ready date on each order. |
| Odoo Manufacturing | Order and work-center timelines, blocked dependencies and compatible alternative work centers. [Dependency workflow](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/manufacturing/advanced_configuration/work_order_dependencies.html) · [Alternative centers](https://www.odoo.com/documentation/15.0/applications/inventory_and_mrp/manufacturing/management/using_work_centers.html) | Make order and machine perspectives easy to switch between. |
| PlanetTogether | Create a separate what-if schedule and review it before committing. [Scheduler training workbook](https://www.planettogether.com/hubfs/Academy/Training/PT_Training_Workbook.pdf?hsLang=en#page=35) | Keep candidate plans separate until approval. |

Proprietary APS references were reviewed through public workflows, manuals and demo materials. [Microsoft Project resource leveling](https://support.microsoft.com/en-us/project/resource-leveling-dialog-box) informed dependency, priority and before/after review behavior.
