import { expect, test } from '@playwright/test';
import type { EventSchedulerEventEntity } from '@revolist/scheduler';

const taskId = 'task:2801:lookahead:1';
const crewB = 'resource:install-crew-b';

test('keeps the edited crew and Sydney dates when reopening Resources', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByTitle('Open Riverbank Apartments schedule', { exact: true })
    .click();

  const lookAhead = page.getByRole('tab', { name: 'Look-Ahead', exact: true });
  const resources = page.getByRole('tab', { name: 'Resources', exact: true });
  const schedule = page.getByRole('tab', { name: 'Schedule', exact: true });

  await lookAhead.click();
  const taskName = 'Set out and fix base plates L1 East';
  const timelineTask = page.getByRole('button', {
    name: taskName,
    exact: true,
  });
  await expect(timelineTask).toHaveAttribute(
    'data-tooltip',
    /Duration: 3 days/,
  );

  await resources.click();
  const grid = page.locator('revo-grid');
  const currentEvent = () =>
    grid.evaluate((element, id) => {
      const scheduler = element as HTMLElement & {
        eventSchedulerEvents?: EventSchedulerEventEntity[];
      };
      return scheduler.eventSchedulerEvents?.find((event) => event.id === id);
    }, taskId);

  await expect.poll(currentEvent).toBeDefined();
  const original = await currentEvent();
  expect(original?.resourceId).toBe('resource:install-crew-a');

  await grid.evaluate(
    async (element, { id, resourceId }) => {
      const plugins = await (element as HTMLRevoGridElement).getPlugins();
      const plugin = plugins.find((candidate) => 'editEvent' in candidate);
      const scheduler = plugin as {
        editEvent: (id: string, changes: { resourceId: string }) => void;
      };
      scheduler.editEvent(id, { resourceId });
    },
    { id: taskId, resourceId: crewB },
  );

  await schedule.click();
  await lookAhead.click();
  await resources.click();
  await expect.poll(currentEvent).toMatchObject({
    ...original,
    resourceId: crewB,
  });
});
