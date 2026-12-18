# Production planning performance

Measured on December 13, 2026 on an Apple M1 Pro Mac with 16 GiB RAM, macOS 27.2.1, Node v26.7.0 and headless Chromium 147.0.7727.15. RevoGrid 4.34.0 and Pro trial products 4.7.1 were served from the production Vite build with the Revo UI workspace on localhost.

Each cell shows the median and the observed minimum–maximum over 5 runs per size. The initialized Gantt received all authored operations. Its calendar window and virtual viewport determined the visible rows.

| Operations | Build initial plan (ms) | Validated reschedule (ms) | Generate proposals (ms) | Browser initial timeline (ms) | Open outage comparison (ms) | Comparison → machine view (ms) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 200 | 2.4 (2.3–4.7) | 0.4 (0.4–0.5) | 4.2 (3.7–5.5) | 826.6 (799.3–1,392.2) | 89.5 (81.6–97.0) | 232.2 (231.7–249.1) |
| 1,000 | 14.1 (11.9–235.2) | 2.2 (2.1–34.4) | 15.3 (14.5–280.7) | 858.6 (852.4–1,378.9) | 99.2 (98.2–114.2) | 249.0 (248.4–257.5) |
| 10,000 | 186.0 (185.2–189.1) | 23.3 (22.7–33.5) | 141.7 (138.5–151.7) | 1,424.0 (1,404.6–1,532.7) | 266.0 (256.2–301.3) | 399.3 (398.6–418.0) |

| Operations | Initial JS heap (MiB) | Comparison JS heap (MiB) | Machine view JS heap (MiB) |
| ---: | ---: | ---: | ---: |
| 200 | 22.1 (22.0–25.0) | 27.7 (23.5–27.8) | 29.5 (27.4–29.6) |
| 1,000 | 25.9 (25.9–26.0) | 34.7 (34.6–34.8) | 30.3 (30.3–30.4) |
| 10,000 | 66.6 (62.1–74.9) | 86.4 (78.0–93.3) | 103.5 (96.1–109.9) |

The model timings include input validation, building the wait-for-repair schedule and three recovery plans, or committing a valid move with its affected successors. Fixture creation, persistence, browser rendering and network traffic are outside those model timings.

Browser timings include the user action, mount, first visible schedule bar or comparison card, and two animation frames. Initial navigation used a fresh browser context per sample. Heap values are point-in-time Chromium JavaScript heap readings. They exclude renderer RSS, GPU memory and external allocations and can vary with garbage collection.

All three sizes use the same staged workload pattern and one 48-hour outage in the first week. A disruption affecting a large share of the schedule, low-end hardware, production network transfer and remote persistence are outside this run. The build warns about large minified trial-package chunks. Treat these numbers as local product evidence for this workload.

## Reproduce

Serve the production build at `http://127.0.0.1:4186` and run the benchmark. Override the origin with `PRODUCTION_DEMO_ORIGIN` when needed.

```sh
pnpm --filter revogrid-demo-pro-advanced-planning build:vue
pnpm --filter revogrid-demo-pro-advanced-planning exec vite preview --port 4186
# In a second terminal
pnpm --filter revogrid-demo-pro-advanced-planning benchmark:production
```

## Verification

The focused TypeScript check, seven planner unit tests and five Chromium tests passed. The existing Unified Planning browser filter regression and two Gantt source tests also passed. The showcase built in TypeScript, Vue, React and Angular modes. The existing Planning Showcase workspace suite had 60 passes and the same 12 failures on both the default-branch baseline and this change. Its isolated run resolved existing avatar imports to file paths and used the matching Pro and docs source files.
