import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkspace } from '../src/grid';

test('worksheet deletion releases its note storage while keeping notes on other sheets', async () => {
  const workspace = createWorkspace();
  const grid = {
    getSource: async () => workspace.active.rows,
    getPlugin: async () => undefined,
  } as unknown as HTMLRevoGridElement;
  const { signal } = new AbortController();
  const budgetNotes = workspace.gridOptions().gridNotes.adapter;

  await workspace.addSheet(grid, signal);
  const added = workspace.active;
  const sheetNotes = workspace.gridOptions().gridNotes.adapter;
  const target = {
    kind: 'cell' as const,
    rowKey: `${added.id}:0`,
    colProp: 'A',
  };
  await sheetNotes.upsert({
    target,
    body: 'Temporary worksheet note',
    severity: 'info',
    mentions: [],
    actor: { id: 'planner', name: 'Planner' },
    mutationId: 'save-temporary-note',
  });
  assert.equal((await workspace.noteCounts()).get(added.id), 1);
  await workspace.select('Budget', grid, signal);
  await workspace.select(added.id, grid, signal);
  const saved = await workspace.gridOptions().gridNotes.adapter.getNote({ target });
  assert.equal(saved?.body, 'Temporary worksheet note');

  await workspace.deleteSheet(added.id, grid, signal);
  assert.equal((await workspace.noteCounts()).has(added.id), false);
  await workspace.select('Budget', grid, signal);
  assert.equal(workspace.gridOptions().gridNotes.adapter, budgetNotes);
  assert.equal((await budgetNotes.listNotes({ limit: 500 })).items.length, 1);
});
