# Construction + Fabrication Operations

A standalone RevoGrid operations showcase backed by the supplied Pebblestone CSV fixtures. Company Master and Project Schedule use Gantt; Assigned Resources uses Scheduler's resource timeline. Every view projects the same mutable task and assignment data at a purpose-specific level of detail.

## Run locally

```bash
pnpm dev:construction
pnpm dev:construction:react
pnpm dev:construction:vue
pnpm dev:construction:angular
```

The adapter keeps projects separate from tasks, namespaces IDs per project, preserves all dependency endpoints and resource calendars, retains unmatched project `2776` rows as diagnostics, and creates explicitly marked residual scope only when partial Look-Ahead detail would shorten a master task.

Company Master starts with projects only and excludes execution-level Look-Ahead rows. Project Schedule is the authoritative full hierarchy, initially expanding the project and Installation phase. Look-Ahead projects only overlapping execution rows plus their immediate main-task or Constraints & logistics parent, so a subtask never loses its schedule context.

Company Master and Project Schedule initially fit the full schedule into the timeline panel. In Project Schedule, use **Fit project** to restore that view after choosing Days, Weeks, or Months. The wider task table keeps activity names readable, and Look-Ahead places Resource and Work area beside the activity.

Scheduler events and Gantt assignments are derived from the current canonical tasks. Scheduler moves and resizes update dates and the assigned crew by task ID, so changes survive switching between Schedule, Look-Ahead, and Resources. Date conversion uses the project's Australia/Sydney time zone, including daylight-saving changes, and preserves Gantt's inclusive finish dates.

Resources shows executable activities rather than their parent rollups. Remaining scope starts at 0% and reserves only gaps outside the detailed activities, omitting gaps with no working days. These generated reservations are read-only; edit the authored parent or its activities to change them. Independent overlapping activities still appear as resource conflicts.

Task-table filters use the Pro field-specific controls: Resource, Department, Work area, and Status use selection lists; Progress offers number and slider modes; Duration uses a range slider. Duration filtering remains numeric internally, while its visible bounds and tooltips are converted from canonical working hours to the project's configured working days; Progress slider labels include `%`. Categorical filters synchronize their option rendering with the owning cell template, so Department and Status retain the same visual language inside the filter popup.
