# Demo architecture

Each framework example is customer-facing reference code. Treat the TypeScript,
React, Vue and Angular versions as separate implementations of the same feature.

- Render the grid through the public wrapper for the selected framework.
  React uses `@revolist/react-datagrid`, Vue uses
  `@revolist/vue3-datagrid`, and Angular uses
  `@revolist/angular-datagrid`.
- Own the demo's layout, toolbar, dialogs, custom cell components, event
  bindings and lifecycle in that framework. Prefer its Revo UI components
  and public RevoGrid Pro framework controls when available.
- Share fixtures, types, column metadata, calculations, validation, data
  access, plugin options and framework-independent commands. Framework hooks,
  composables and services may encapsulate their own state and subscriptions.
- Keep shared business logic independent of DOM hosts and framework runtimes.
  A public grid cell-template callback using RevoGrid's own rendering contract
  may be shared if it is deliberately a framework-neutral grid API example;
  when demonstrating custom framework cells, use the framework renderer.
- Do not implement React, Vue or Angular as a host for a vanilla demo
  renderer or another framework application. Do not hide this behind
  `mountAdvancedGrid`, `mountWorkbench` or similar functions.
- Imperative integration with a public grid/plugin API is appropriate when
  needed. Framework bootstrapping at the application entry point is also
  appropriate; neither justifies mounting the entire demo from a shared
  renderer.
- Prefer small, named functions and components over nested callbacks,
  conditional expressions and generic UI configuration factories.
- Retain all features, responsive behavior, accessibility, themes and visual
  parity. Verify the four builds and interactions, including switching,
  teardown and remounting. Do not fix architecture by reducing functionality.

Run `pnpm check:frameworks` to locate prohibited whole-demo mounting patterns
across this repository and its initialized submodules. The strict check fails
while known migrations remain. `pnpm check:frameworks --report` prints findings
without failing, and `pnpm check:frameworks --allow-known` rejects new findings
while allowing only the explicitly recorded legacy cases.

The check is a source-level guard, not a substitute for reviewing imported
renderers, cell components and browser behavior.

## Remaining migration order

1. Advanced grids and category forecast: replace the shared imperative
   workbench and forecast UI with framework-owned components. Extract pure
   scenario models and state transitions first; preserve all twelve scenarios.
2. Pivot import and operations: eliminate cross-framework Vue mounting.
3. Pivot scale and charts: preserve workloads, timing measurements, chart
   configuration and controls in native framework components.
4. Gantt showcase: use framework grid and toolbar components.
5. Audit the remaining partial imperative surfaces, including scheduler
   calendar controls, AI view controls and other custom toolbars.

Make submodule changes in the corresponding repository, not by copying their
files into the parent.
