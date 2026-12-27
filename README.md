<div align="center">

# RevoGrid Examples

**Twenty production-style showcases. Four feature repositories. One polished gallery.**

[![Frameworks](https://img.shields.io/badge/TypeScript%20%7C%20React%20%7C%20Vue%20%7C%20Angular-4f46e5)](#showcases)
[![RevoGrid](https://img.shields.io/badge/RevoGrid-4.27.6-2563eb)](https://rv-grid.com/)

[View gallery](https://example.rv-grid.com/) · [Request trial](https://pro.rv-grid.com/guides/installation-npm-trial/) · [Get Pro Advanced](https://rv-grid.com/pricing/)

</div>

## Architecture

`revogrid-demos` is the deployment and discovery layer for RevoGrid examples.
Pivot, Gantt, Kanban, and Scheduler are complete public repositories included as
Git submodules. The parent validates each child `feature.json`, builds every
showcase recursively, and assembles the site deployed to
`example.rv-grid.com`.

```text
revogrid-demos/
├── pro-advanced-pivot/        # revolist/pivot submodule
├── pro-advanced-gantt/        # revolist/gantt submodule
├── pro-advanced-kanban/       # revolist/kanban submodule
├── pro-advanced-scheduler/    # revolist/scheduler submodule
├── core-free/                 # retained Core showcase
├── pro-excel/                 # collaboration workbook showcase
├── pro-excel-workbook/        # Northstar financial planning workbook
├── pro-e-commerce/            # retained commerce showcase
├── pro-project-table/         # retained project showcase
├── pro-filtering/             # retained advanced filtering showcase
├── pro-infinity-scroll/       # retained remote loading showcase
├── pro-column-collapse/       # retained grouped-column showcase
├── pro-data-grid-context-menu/ # retained universal context-menu showcase
├── pro-row-master/            # retained master-detail showcase
├── pro-audit-history/         # retained accountable change-log showcase
├── pro-financial-reporting/   # Reporting preview examples for the Pro workspace
├── pro-tree-data/             # retained hierarchical data showcase
├── pro-advanced-planning/     # retained planning suite
├── pro-construction-operations/ # retained construction operations suite
├── gallery/                   # visual system and retained metadata
└── scripts/                   # setup, build, test, media delegation
```

Submodules track each feature repository's `main` branch. `pnpm run setup`
initializes them and advances every checkout to the latest remote `main`.

## Showcases

| Edition      | Showcase                              | Source                                                              | Live route                                                                              |
| ------------ | ------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Core         | RevoGrid Core                         | [`core-free`](./core-free/)                                         | [`/core/`](https://example.rv-grid.com/core/)                                           |
| Pro          | Excel Workbench                       | [`pro-excel`](./pro-excel/)                                         | [`/excel/`](https://example.rv-grid.com/excel/)                                         |
| Pro          | Excel Workbook                        | [`pro-excel-workbook`](./pro-excel-workbook/)                        | [`/excel-workbook/demo/`](https://example.rv-grid.com/excel-workbook/demo/)             |
| Pro          | E-commerce Analytics                  | [`pro-e-commerce`](./pro-e-commerce/)                               | [`/ecommerce/`](https://example.rv-grid.com/ecommerce/)                                 |
| Pro          | Project Portfolio                     | [`pro-project-table`](./pro-project-table/)                         | [`/project-table/`](https://example.rv-grid.com/project-table/)                         |
| Pro          | Advanced Filtering: Order Explorer    | [`pro-filtering`](./pro-filtering/)                                 | [`/filtering/`](https://example.rv-grid.com/filtering/)                                 |
| Pro          | Infinity Scroll: Remote Directory     | [`pro-infinity-scroll`](./pro-infinity-scroll/)                     | [`/infinity-scroll/`](https://example.rv-grid.com/infinity-scroll/)                     |
| Pro          | Column Collapse: Contact Workspace    | [`pro-column-collapse`](./pro-column-collapse/)                     | [`/column-collapse/`](https://example.rv-grid.com/column-collapse/)                     |
| Pro          | Data Grid Context Menu & Formatting   | [`pro-data-grid-context-menu`](./pro-data-grid-context-menu/)       | [`/data-grid-context-menu/`](https://example.rv-grid.com/data-grid-context-menu/)       |
| Pro          | Row Master: Portfolio Explorer        | [`pro-row-master`](./pro-row-master/)                               | [`/row-master/`](https://example.rv-grid.com/row-master/)                               |
| Pro          | Audit History: Invoice Ledger         | [`pro-audit-history`](./pro-audit-history/)                         | [`/audit-history/`](https://example.rv-grid.com/audit-history/)                         |
| Pro          | Tree Data: Organization Explorer      | [`pro-tree-data`](./pro-tree-data/)                                 | [`/tree-data/`](https://example.rv-grid.com/tree-data/)                                 |
| Pro Advanced | Pivot                                 | [`revolist/pivot`](https://github.com/revolist/pivot)               | [`pivot.rv-grid.com`](https://pivot.rv-grid.com/demo/)                                  |
| Pro Advanced | Gantt                                 | [`revolist/gantt`](https://github.com/revolist/gantt)               | [`gantt.rv-grid.com`](https://gantt.rv-grid.com/)                                       |
| Pro Advanced | Kanban                                | [`revolist/kanban`](https://github.com/revolist/kanban)             | [`kanban.rv-grid.com`](https://kanban.rv-grid.com/demo/)                                |
| Pro Advanced | Scheduler                             | [`revolist/scheduler`](https://github.com/revolist/scheduler)       | [`scheduler.rv-grid.com`](https://scheduler.rv-grid.com/demo/)                          |
| Pro Advanced | ERP Production Planning | [`revolist/gantt`](https://github.com/revolist/gantt/tree/main/src/use-cases/erp) | [`/erp-planning/`](https://example.rv-grid.com/erp-planning/) |
| Pro Advanced | Production Planning & Outage Recovery | [`pro-advanced-planning`](./pro-advanced-planning/) | [`/production-planning/`](https://example.rv-grid.com/production-planning/) |
| Pro Advanced | Unified Planning Suite                | [`pro-advanced-planning`](./pro-advanced-planning/)                 | [`/planning/`](https://example.rv-grid.com/planning/)                                   |
| Pro Advanced | Construction + Fabrication Operations | [`pro-construction-operations`](./pro-construction-operations/)     | [`/construction-operations/`](https://example.rv-grid.com/construction-operations/)     |

The gallery links directly to demos at `/<showcase>/demo/`. Older
`/<showcase>/` links redirect to the corresponding demo. Feature live-demo
links use the dedicated subdomains. Descriptions, frameworks, links, media,
and output paths are read from each child repository's `feature.json`.

## Local development

Use Node.js 22.22.3+, 24.15.0+, or a newer supported release. This matches the
Angular 22 toolchain used by the framework variants and CI.

Clone with submodules and provide trial-registry authentication outside the
repository:

```bash
git clone --recurse-submodules https://github.com/revolist/revogrid-demos.git
cd revogrid-demos
export GITHUB_TOKEN="<GitHub token with read:packages>"
pnpm run setup
pnpm build
pnpm dev
```

`pnpm run setup` initializes nested repositories and performs frozen parent and
child installs. `pnpm build` builds the showcases and assembles `dist/`.

The gallery supports searching and filtering examples by category. Advanced grid
examples have individual `/examples/<example-id>/` routes; existing
`/advanced-grids/demo/#<example-id>` links continue to work.

`pnpm dev` serves the gallery from source at http://127.0.0.1:4173 and reloads
open gallery pages when its templates, styles, scripts, or catalog metadata
change. Showcase routes use their existing built output; run a showcase’s own
`dev` command when working on its application. Use `pnpm preview` to serve the
assembled production gallery instead.

Useful validation commands:

```bash
pnpm test
pnpm test:e2e
pnpm media:inspect --feature pivot
pnpm media:record --feature gantt
```

Each feature repository also supports the same standalone commands:

```bash
pnpm dev
pnpm build
pnpm build:frameworks
pnpm test
pnpm test:e2e
pnpm media:inspect
pnpm media:record
```

## Installation

The parent repository is a self-contained gallery once its submodules are
initialized. Each advanced feature is also a standalone repository: follow its
README for the smallest install, or use the commands below after `pnpm run
setup`. Source always imports the production names; the trial commands alias
them to the free packages.

### Free trial

The trial registry is public—no token or login is needed. Configure it once,
then choose the feature you want to run:

```bash
pnpm config set @revolist:registry https://trial.rv-grid.com --location=project
pnpm --dir pro-advanced-pivot i @revolist/revogrid-pro@npm:@revolist/rv-pro-trial@4.13.4 @revolist/pivot@npm:@revolist/pivot-trial@4.13.4
pnpm --dir pro-advanced-gantt i @revolist/revogrid-pro@npm:@revolist/rv-pro-trial@4.13.4 @revolist/gantt@npm:@revolist/gantt-trial@4.13.4
pnpm --dir pro-advanced-kanban i @revolist/revogrid-pro@npm:@revolist/rv-pro-trial@4.13.4 @revolist/kanban@npm:@revolist/kanban-trial@4.13.4
pnpm --dir pro-advanced-scheduler i @revolist/revogrid-pro@npm:@revolist/rv-pro-trial@4.13.4 @revolist/scheduler@npm:@revolist/scheduler-trial@4.13.4
```

### Pro version

Remove the trial registry override if you previously used it, then install the
matching production packages instead:

```bash
pnpm config delete @revolist:registry --location=project
pnpm --dir pro-advanced-pivot i @revolist/revogrid-pro@4.13.4 @revolist/pivot@4.13.4
pnpm --dir pro-advanced-gantt i @revolist/revogrid-pro@4.13.4 @revolist/gantt@4.13.4
pnpm --dir pro-advanced-kanban i @revolist/revogrid-pro@4.13.4 @revolist/kanban@4.13.4
pnpm --dir pro-advanced-scheduler i @revolist/revogrid-pro@4.13.4 @revolist/scheduler@4.13.4
```

No source imports change between editions. RevoGrid core and framework wrappers
are pinned to the validated 4.27.6 line. See the [official installation
guide](https://pro.rv-grid.com/guides/installation-npm-trial/) for current
package and framework details.

Never commit registry tokens, credentials, proprietary implementation source,
or commercial license material.

## Publishing

The Pages workflow checks out submodules recursively, performs frozen installs,
builds the complete gallery, validates routes and links, and deploys only the
parent `dist/` artifact. `CNAME` preserves the existing
`example.rv-grid.com` custom-domain configuration.

## Licensing and support

Feature repositories license their example, recipe, documentation, and media
tooling under MIT. Commercial RevoGrid runtime packages retain their product
license. Use the relevant feature repository for example issues and
[RevoGrid support](https://rv-grid.com/contact/) for product or licensing help.
