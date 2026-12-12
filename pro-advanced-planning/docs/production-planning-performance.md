# Production planning performance

Measured on December 12, 2026 on an Apple M1 Pro Mac with 16 GiB RAM, macOS 27.2.1, Node v26.7.0 and headless Chromium 147.0.7727.15. RevoGrid 4.34.0 and Pro trial products 4.7.1 were served from the production Vite build on localhost.

Each cell shows the median and the observed minimum–maximum over 5 runs per size. The initialized Gantt received all authored operations. Its calendar window and virtual viewport determined the visible rows.

| Operations | Build initial plan (ms) | Validated reschedule (ms) | Generate proposals (ms) | Browser initial timeline (ms) | Open outage comparison (ms) | Comparison → machine view (ms) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 200 | 2.8 (2.5–7.7) | 0.5 (0.4–1.9) | 5.7 (4.1–17.7) | 968.6 (812.7–1,135.3) | 93.8 (81.0–127.5) | 249.6 (240.9–259.3) |
| 1,000 | 13.1 (12.5–16.2) | 2.3 (1.9–5.9) | 15.7 (15.3–21.0) | 1,174.0 (1,067.0–1,745.4) | 113.6 (106.0–131.8) | 265.9 (257.9–273.4) |
| 10,000 | 335.7 (265.5–393.9) | 44.2 (33.0–73.2) | 293.4 (223.3–378.9) | 1,686.3 (1,569.2–2,533.0) | 291.8 (273.9–312.0) | 405.5 (378.6–440.3) |

| Operations | Initial JS heap (MiB) | Comparison JS heap (MiB) | Machine view JS heap (MiB) |
| ---: | ---: | ---: | ---: |
| 200 | 23.1 (21.6–23.2) | 28.4 (22.6–28.5) | 26.2 (26.2–28.5) |
| 1,000 | 25.5 (24.0–25.5) | 34.0 (25.2–34.1) | 29.5 (29.3–36.7) |
| 10,000 | 73.8 (65.8–77.6) | 87.0 (77.6–98.9) | 95.4 (88.2–104.2) |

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
