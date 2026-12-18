import { expect, test, type Page } from '@playwright/test';

const timeline = '[data-testid="timeline-grid"]';
const orders = '[data-testid="orders-grid"]';
const capacity = '[data-testid="capacity-grid"]';

function pickView(page: Page, name: string) {
  return page
    .getByRole('navigation', { name: 'Planner views' })
    .getByRole('button', { name, exact: true })
    .click();
}

async function gridValue(page: Page, grid: string, id: string, prop: string) {
  return page.locator(grid).evaluate(
    (element, entry) => {
      const source = (element as HTMLRevoGridElement).source;
      return source.find((item) => item.id === entry.id)?.[entry.prop];
    },
    { id, prop },
  );
}

test('outage preview synchronizes the timeline, orders, capacity and workload, then approval persists', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/production.html');
  await expect(page.locator('.gantt-bar--task').first()).toBeVisible();
  await expect(
    page.getByText('50 orders · 250 operations · 12 machines'),
  ).toBeVisible();
  await pickView(page, 'Production orders');
  const before = await gridValue(page, orders, 'WO-2403', 'forecast');
  await page
    .getByRole('button', { name: 'Simulate machine breakdown' })
    .click();
  await expect(page.getByTestId('proposal-delivery')).toContainText(
    'Minimize delivery delays',
  );
  await expect(page.getByTestId('proposal-overtime')).toContainText(
    'Minimize overtime costs',
  );
  await expect(page.getByTestId('proposal-balance')).toContainText(
    'Balance machine utilization',
  );
  await expect(
    page.getByRole('button', { name: 'Approve proposal' }),
  ).toBeDisabled();

  await page.getByTestId('proposal-delivery').getByRole('button').click();
  await expect(
    page.getByText('Proposal preview', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Revision 0', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'View timeline' }).click();
  await expect(
    page.getByText('Direct impact', { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole('searchbox', { name: 'Filter orders' }).fill('WO-2403');
  await expect
    .poll(() => gridValue(page, timeline, 'WO-2403-1', 'impactLabel'))
    .toBe('Direct impact');
  await expect
    .poll(() => gridValue(page, timeline, 'WO-2403-2', 'impactLabel'))
    .toBe('Downstream');
  await pickView(page, 'Production orders');
  await expect
    .poll(() => gridValue(page, orders, 'WO-2403', 'forecast'))
    .not.toBe(before);

  await pickView(page, 'Machine capacity');
  await expect(
    page.getByRole('button', { name: /Spindle failure/ }).first(),
  ).toBeVisible();
  await pickView(page, 'Workload & utilization');
  await expect(page.locator('.pp-chart svg').first()).toBeVisible();
  await expect(
    page.locator('.pp-pivot').getByText('Booked hours', { exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Back to comparison' }).click();
  await page.getByRole('button', { name: 'Approve proposal' }).click();
  await expect(page.locator('.rv-alert[role=status]')).toHaveText(
    'Proposal approved',
  );
  await expect(page.getByText('Revision 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('.rv-alert[role=status]')).toHaveText(
    'Change undone',
  );
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.locator('.rv-alert[role=status]')).toHaveText(
    'Change redone',
  );
  await page.reload();
  await pickView(page, 'Change history');
  await expect(
    page.getByText('Proposal approved', { exact: true }),
  ).toBeVisible();
  await pickView(page, 'Machine capacity');
  await expect(
    page.getByRole('button', { name: /Spindle failure/ }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Roll back to original' }).click();
  await expect(
    page.getByRole('button', { name: /Spindle failure/ }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(page.locator('.rv-alert[role=status]')).toHaveText(
    'Workspace reset',
  );
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Roll back to original' }),
  ).toBeDisabled();
  expect(pageErrors).toEqual([]);
});

test('discard preserves the live plan; the branded embed honors read-only mode and host translation', async ({
  page,
}) => {
  await page.goto('/production.html');
  await page
    .getByRole('button', { name: 'Simulate machine breakdown' })
    .click();
  await page.getByTestId('proposal-balance').getByRole('button').click();
  await page.getByRole('button', { name: 'Discard scenario' }).click();
  await expect(page.locator('.rv-alert[role=status]')).toHaveText(
    'Scenario discarded',
  );
  await expect(page.getByText('Revision 0', { exact: true })).toBeVisible();

  const embed = page.getByRole('button', { name: 'Embed in your ERP' });
  const dialog = page.getByRole('dialog', { name: 'Embed in your ERP' });
  await embed.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(embed).toBeFocused();
  await embed.click();
  await dialog.getByRole('link', { name: 'Open embedded example' }).click();
  await expect(
    page.getByRole('link', { name: 'ForgeWorks ERP' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Simulate machine breakdown' })
    .click();
  await page.getByTestId('proposal-delivery').getByRole('button').click();
  await expect(
    page.getByRole('button', { name: 'Approve proposal' }),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reset demo' })).toHaveCount(0);
  await page.goto('/production.html?embed=1&readonly=1&locale=es');
  await expect(
    page.getByRole('heading', { name: 'Planificación de producción' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Órdenes de producción' }),
  ).toBeVisible();
});

test('editable order grid rejects bad priorities and commits valid inline edits', async ({
  page,
}) => {
  await page.goto('/production.html');
  await pickView(page, 'Production orders');
  await page.getByRole('searchbox', { name: 'Filter orders' }).fill('WO-2401');
  const priorityCell = page
    .locator(orders)
    .locator('revogr-data .rgCell')
    .getByText('1', { exact: true });
  await priorityCell.dblclick();
  const editor = page.locator(`${orders} revogr-edit input`);
  await editor.fill('9');
  await editor.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Enter priority 1, 2 or 3');
  await expect
    .poll(() => gridValue(page, orders, 'WO-2401', 'priority'))
    .toBe('1');
  await priorityCell.dblclick();
  await editor.fill('2');
  await editor.press('Enter');
  await expect(page.locator('.rv-alert[role=status]')).toHaveText(
    'Order commitment edited',
  );
  await expect
    .poll(() => gridValue(page, orders, 'WO-2401', 'priority'))
    .toBe('2');
});

test('dragging a Scheduler operation commits the same assignment in Gantt', async ({
  page,
}) => {
  await page.goto('/production.html');
  await pickView(page, 'Machine capacity');
  const operation = page.getByRole('button', {
    name: 'WO-2407 | 15:00-18:30',
    exact: true,
  });
  await expect(operation).toBeVisible();
  const from = (await operation.boundingBox())!;
  const target = page.locator(
    '.event-scheduler-resource-cell__content[data-event-scheduler-resource="CNC-03"]',
  );
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + to.height / 2, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(page.locator('.rv-alert[role=status]')).toHaveText(
    'Operation moved',
  );
  await expect
    .poll(() => gridValue(page, capacity, 'WO-2407-2', 'resourceId'))
    .toBe('CNC-03');
  await pickView(page, 'Production timeline');
  await expect
    .poll(() => gridValue(page, timeline, 'WO-2407-2', 'machine'))
    .toBe('CNC-03');
});

test('analytics use the consented existing demo event fields', async ({
  context,
  page,
  baseURL,
}) => {
  await page.goto('/production.html');
  await page
    .getByRole('button', { name: 'Simulate machine breakdown' })
    .click();
  expect(
    await page.evaluate(
      () => (window as Window & { dataLayer?: object[] }).dataLayer,
    ),
  ).toBeUndefined();
  await context.addCookies([
    { name: 'cookieyes-consent', value: 'analytics:yes', url: baseURL! },
  ]);
  await page.reload();
  await page
    .getByRole('button', { name: 'Simulate machine breakdown' })
    .click();
  await page.getByTestId('proposal-delivery').getByRole('button').click();
  await page.getByRole('button', { name: 'Approve proposal' }).click();
  await page.getByRole('button', { name: 'Embed in your ERP' }).click();
  const consultation = page.getByRole('link', {
    name: 'Request integration consultation',
  });
  await expect(consultation).toHaveAttribute(
    'href',
    /^mailto:contact@revolist.eu\?/,
  );
  await consultation.evaluate((link) =>
    link.addEventListener('click', (event) => event.preventDefault()),
  );
  await consultation.click();
  const events = await page.evaluate(
    () =>
      (
        window as Window & {
          dataLayer: { action_id: string; experiment_variant?: string }[];
        }
      ).dataLayer,
  );
  expect(events.map(({ action_id }) => action_id)).toEqual([
    'demo_opened',
    'breakdown_simulated',
    'alternative_generated',
    'alternative_generated',
    'alternative_generated',
    'proposal_approved',
    'integration_example_opened',
    'consultation_requested',
  ]);
  expect(
    events
      .filter(({ action_id }) => action_id === 'alternative_generated')
      .map(({ experiment_variant }) => experiment_variant),
  ).toEqual(['delivery', 'overtime', 'balance']);
});
