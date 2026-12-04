import { addDays, diffInCalendarDays, parseIsoDate } from '@revolist/ui/dates';
import type { Entry, Job, JobType } from './data/job-schedule-data';

const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** The fixture uses day offsets from 12 October 2026. */
export const scheduleDate = (day: number) =>
  new Date(Date.UTC(2026, 9, 12 + day));
export const scheduleDayText = (day: number) =>
  dateLabel.format(scheduleDate(day));

export function moveWorkdays(day: number, workdays: number): number {
  const direction = Math.sign(workdays);
  let result = day;
  for (let remaining = Math.abs(workdays); remaining > 0;) {
    result += direction;
    const weekday = scheduleDate(result).getUTCDay();
    if (weekday !== 0 && weekday !== 6) remaining--;
  }
  return result;
}

export type ScheduleEntry = readonly [number, Entry];
export interface ScheduleChange {
  job: Job;
  next: ScheduleEntry[];
  collision: boolean;
  finish: string;
}

/** Calculate a slide without mutating jobs, so any framework can preview it. */
export function calculateScheduleChanges(
  selected: readonly Job[],
  from: string,
  workdays: number,
): ScheduleChange[] | undefined {
  if (
    !from ||
    !Number.isInteger(workdays) ||
    workdays === 0 ||
    Math.abs(workdays) > 60
  )
    return undefined;
  const start = diffInCalendarDays('2026-10-12', from);
  return selected.map((job) => {
    const entries = Object.entries(job.days).map(
      ([day, entry]) => [Number(day), entry] as const,
    );
    const movable = ([day, entry]: ScheduleEntry) =>
      day >= start && entry.kind !== 'done' && entry.kind !== 'missed';
    const next = entries.map(
      (item) =>
        [
          movable(item) ? moveWorkdays(item[0], workdays) : item[0],
          item[1],
        ] as const,
    );
    const crewDays = next
      .filter(([, entry]) => entry.hours)
      .map(([day]) => day);
    return {
      job,
      next,
      collision: new Set(next.map(([day]) => day)).size !== next.length,
      finish:
        crewDays.length && entries.some(movable)
          ? scheduleDayText(Math.max(...crewDays))
          : job.finish,
    };
  });
}

/** Compare total crew hours before and after the proposed slide. */
export function scheduleCapacityChanges(
  jobs: readonly Job[],
  changes: readonly ScheduleChange[],
) {
  const before = new Map<number, number>();
  const after = new Map<number, number>();
  const selected = new Map(changes.map((item) => [item.job.id, item.next]));
  for (const job of jobs) {
    const current = Object.entries(job.days).map(
      ([day, entry]) => [Number(day), entry] as const,
    );
    for (const [day, entry] of current)
      if (entry.hours) before.set(day, (before.get(day) ?? 0) + entry.hours);
    for (const [day, entry] of selected.get(job.id) ?? current)
      if (entry.hours) after.set(day, (after.get(day) ?? 0) + entry.hours);
  }
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter((day) => (before.get(day) ?? 0) !== (after.get(day) ?? 0))
    .sort((a, b) => a - b)
    .map((day) => ({
      day,
      before: before.get(day) ?? 0,
      after: after.get(day) ?? 0,
    }));
}

export function hasScheduleDoubleBooking(
  jobs: readonly Job[],
  changes: readonly ScheduleChange[],
): boolean {
  const ids = new Set(changes.map((item) => item.job.id));
  return changes.some((item) =>
    item.next.some(
      ([day, entry]) =>
        entry.kind === 'planned' &&
        jobs.some(
          (other) =>
            !ids.has(other.id) &&
            other.lead === item.job.lead &&
            other.days[day]?.kind === 'planned',
        ),
    ),
  );
}

/** Search and filter the job list without changing the source order. */
export function filterJobs(
  jobs: readonly Job[],
  type: string,
  status: string,
  query: string,
): Job[] {
  return jobs.filter(
    (job) =>
      (type === 'All Types' || job.type === type) &&
      (status === 'All Jobs' || job.status === status) &&
      (!query ||
        [job.label, job.lead, job.street].some((value) =>
          value.toLowerCase().includes(query),
        )),
  );
}

/** The pinned summary covers all jobs, even when the visible rows are filtered. */
export function crewLoad(
  jobs: readonly Job[],
  leadCount: number,
  firstDay: number,
) {
  const totals: Record<string, unknown> = {
    id: 'crew-load',
    label: 'Crew Load',
    footer: true,
    leadCount,
  };
  for (let d = 0; d < 26; d++) {
    const day = firstDay + d;
    totals[`day-${day}`] = {
      count: new Set(
        jobs
          .filter((job) => job.days[day]?.hours)
          .map((job) => job.lead)
          .filter(Boolean),
      ).size,
      hours: jobs.reduce((sum, job) => sum + (job.days[day]?.hours ?? 0), 0),
    };
  }
  return totals;
}

/** Plan the default working days for a new job, skipping weekends. */
export function planJobDays(type: JobType, start: string, due: string) {
  const plannedDays: Record<JobType, number> = {
    Lighting: 5,
    Audio: 4,
    Setup: 3,
    Welcome: 5,
  };
  const days: Record<number, Entry> = {};
  let date = start || '2026-10-27';
  let assigned = 0;
  while (assigned < plannedDays[type]) {
    const weekday = parseIsoDate(date).getUTCDay();
    if (weekday !== 0 && weekday !== 6) {
      days[diffInCalendarDays('2026-10-12', date)] = {
        kind: 'planned',
        hours: 8,
      };
      assigned++;
    }
    if (assigned < plannedDays[type]) date = addDays(date, 1);
  }
  return {
    days,
    finish: dateLabel.format(parseIsoDate(date)),
    due: dateLabel.format(parseIsoDate(due || date)),
  };
}

/** Selection summary and eligibility are shared across framework action bars. */
export function selectedFutureHours(jobs: readonly Job[]): number {
  return jobs.reduce(
    (sum, job) =>
      sum +
      Object.entries(job.days).reduce(
        (total, [day, entry]) =>
          total +
          (Number(day) >= 15 && entry.kind === 'planned'
            ? (entry.hours ?? 0)
            : 0),
        0,
      ),
    0,
  );
}
export function canSlideJobs(jobs: readonly Job[]): boolean {
  return jobs.some((job) =>
    Object.entries(job.days).some(
      ([day, entry]) =>
        Number(day) >= 15 && entry.kind !== 'done' && entry.kind !== 'missed',
    ),
  );
}

export interface JobDraft {
  event: string;
  phone: string;
  street: string;
  town: string;
  type: JobType;
  lead: string;
  start: string;
  due: string;
}

/** Prepare an independent draft for either a new job or an existing job. */
export function createJobDraft(
  job: Job | undefined,
  defaultLead: string,
): JobDraft {
  return {
    event: job?.label.replace(/ (Lighting|Audio|Setup|Welcome)$/, '') ?? '',
    phone: job?.phone ?? '',
    street: job?.street ?? '',
    town: job?.town ?? '',
    type: job?.type ?? 'Lighting',
    lead: job?.lead ?? defaultLead,
    start: '2026-10-27',
    due: job?.dueDate ?? '',
  };
}

/** Sum one crew member's assignments in the visible 26-day range. */
export function crewMemberHours(
  jobs: readonly Job[],
  member: string,
  firstDay: number,
): number {
  return jobs
    .filter((job) => job.lead === member)
    .reduce((sum, job) => {
      for (let day = firstDay; day < firstDay + 26; day++)
        sum += job.days[day]?.hours ?? 0;
      return sum;
    }, 0);
}
