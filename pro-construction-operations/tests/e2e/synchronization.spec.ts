import { expect, test, type Locator } from '@playwright/test';
import type { EventSchedulerEventEntity } from '@revolist/scheduler';

const taskId = 'task:2801:lookahead:1';
const crewB = 'resource:install-crew-b';

async function schedulerEvents(
  grid: Locator,
): Promise<readonly EventSchedulerEventEntity[]> {
  return grid.evaluate(async (element: any) => {
    const plugins = await element.getPlugins();
    const scheduler = plugins.find(
      (plugin: any) =>
        typeof plugin.getProjection === 'function' &&
        typeof plugin.editEvent === 'function',
    );
    return scheduler?.getProjection()?.events ?? [];
  });
}

test('a crew-only drag preserves dates and assignments across planning views', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByTitle('Open Riverbank Apartments schedule', { exact: true })
    .click();
  await page.getByRole('tab', { name: 'Resources', exact: true }).click();

  const grid = page.locator('revo-grid');
  const booking = grid.locator('.event-scheduler-event').filter({
    has: page.getByRole('button', {
      name: /^Set out and fix base plates L1 East \|/,
    }),
  });
  const destination = grid
    .locator('.event-scheduler-resource-cell__name')
    .filter({
      hasText: /^Install Crew B$/,
    });
  await expect(booking).toBeVisible();
  await expect(destination).toBeVisible();
  const before = (await schedulerEvents(grid)).find(
    (event) => event.id === taskId,
  )!;
  const from = (await booking.boundingBox())!;
  const to = (await destination.boundingBox())!;
  const x = from.x + Math.min(from.width / 2, 80);
  await page.mouse.move(x, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();

  await expect
    .poll(async () => {
      const event = (await schedulerEvents(grid)).find(
        (item) => item.id === taskId,
      );
      return {
        resourceId: event?.resourceId,
        start: event?.startDateTime,
        end: event?.endDateTime,
      };
    })
    .toEqual({
      resourceId: crewB,
      start: before.startDateTime,
      end: before.endDateTime,
    });

  await page.getByRole('tab', { name: 'Schedule', exact: true }).click();
  await expect
    .poll(() =>
      grid.evaluate((element: any, id) => {
        const task = element.source.find((item: any) => item.id === id);
        const assignments =
          element.ganttAssignments ?? element['gantt-assignments'] ?? [];
        const assignment = assignments.find((item: any) => item.taskId === id);
        return {
          start: task?.startDate,
          end: task?.endDate,
          crew: task?.resourceName,
          resourceId: assignment?.resourceId,
        };
      }, taskId),
    )
    .toEqual({
      start: '2026-08-24',
      end: '2026-08-26',
      crew: 'Install Crew B',
      resourceId: crewB,
    });

  await page.getByRole('tab', { name: 'Look-Ahead', exact: true }).click();
  await expect
    .poll(() =>
      grid.evaluate(
        (element: any, id) =>
          element.source.find((item: any) => item.id === id)?.resourceName,
        taskId,
      ),
    )
    .toBe('Install Crew B');
  await page.getByRole('tab', { name: 'Resources', exact: true }).click();
  await expect(booking).toHaveAttribute(
    'data-event-scheduler-resource-id',
    crewB,
  );
  await expect
    .poll(async () => {
      const event = (await schedulerEvents(grid)).find(
        (item) => item.id === taskId,
      );
      return { start: event?.startDateTime, end: event?.endDateTime };
    })
    .toEqual({ start: before.startDateTime, end: before.endDateTime });
});

test('resource bookings exclude rollups and reserve only undetailed work', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByTitle('Open Riverbank Apartments schedule', { exact: true })
    .click();
  await page.getByRole('tab', { name: 'Resources', exact: true }).click();
  const grid = page.locator('revo-grid');
  await expect
    .poll(async () => (await schedulerEvents(grid)).length)
    .toBeGreaterThan(0);
  const events = await schedulerEvents(grid);
  expect(events.some((event) => event.id === 'task:2801:17')).toBe(false);
  expect(events.some((event) => event.id === 'task:2801:22')).toBe(false);
  const workshop = events.filter(
    (event) => event.resourceId === 'resource:workshop-crew',
  );
  const detailedWork = workshop.find(
    (event) => event.id === 'task:2801:lookahead:8',
  )!;
  const remaining = workshop.filter((event) =>
    String(event.id).startsWith('task:2801:17:residual:'),
  );
  expect(remaining).toHaveLength(2);
  for (const reservation of remaining) {
    expect(reservation.readonly).toBe(true);
    expect(
      Date.parse(reservation.endDateTime) <=
        Date.parse(detailedWork.startDateTime) ||
        Date.parse(reservation.startDateTime) >=
          Date.parse(detailedWork.endDateTime),
    ).toBe(true);
  }
});
