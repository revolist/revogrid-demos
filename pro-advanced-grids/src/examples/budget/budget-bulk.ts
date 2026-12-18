import bulkDeleteIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import bulkExportIcon from '@fortawesome/fontawesome-free/svgs/solid/download.svg?raw';
import { mountActionBar } from '@revolist/ui/action-bar';
import { KeyedRowSelectionPlugin } from '@revolist/revogrid-pro';
import { money, total } from '../../shared/workbench-values';
import { budgetRemainingForStatus } from './budget-components';
import { budgetLineTotals } from './budget-math';
import type { Line } from './budget-model';

export function mountBudgetBulk({
  grid,
  toolbar,
  bulkHost,
  rows,
  getVisible,
  refresh,
  report,
}: {
  grid: HTMLRevoGridElement;
  toolbar: HTMLElement;
  bulkHost: HTMLElement;
  rows: Line[];
  getVisible: () => Line[];
  refresh: () => void;
  report: (message: string, undo?: () => void) => void;
}) {
  let selectedKeys = new Set<string>();

  const selectedLines = () =>
    getVisible().filter((row) => selectedKeys.has(row.id));
  const clearSelection = () => {
    void grid
      .getPlugins()
      .then((plugins) =>
        plugins
          .find((plugin) => plugin instanceof KeyedRowSelectionPlugin)
          ?.clear(),
      );
  };
  const bulkBar = mountActionBar(bulkHost, {
    label: 'Selected budget lines',
    count: 0,
    selectionLabel: '',
    positioning: { mode: 'inline' },
  });
  function markDone(selected: Line[]) {
    const changed = selected
      .filter((row) => row.lineStatus !== 'done')
      .map((row) => ({
        row,
        previous: {
          lineStatus: row.lineStatus,
          leftParts: row.leftParts,
          remaining: row.remaining,
        },
      }));
    changed.forEach(({ row }) => {
      row.lineStatus = 'done';
      Object.assign(
        row,
        budgetRemainingForStatus(row.lineStatus, row.leftParts, row.plan),
      );
    });
    clearSelection();
    refresh();
    report(
      `${changed.length} ${changed.length === 1 ? 'line' : 'lines'} marked done.`,
      () => {
        changed.forEach(({ row, previous }) => Object.assign(row, previous));
        refresh();
      },
    );
  }
  function renderBulk() {
    const selected = selectedLines();
    bulkHost.hidden = selected.length === 0;
    toolbar.hidden = selected.length > 0;
    bulkBar.update({
      label: 'Selected budget lines',
      count: selected.length,
      selectionLabel: `${selected.length} ${selected.length === 1 ? 'line' : 'lines'} selected  •  ${money(total(selected, (row) => budgetLineTotals(row).forecast))} forecast`,
      positioning: { mode: 'inline' },
      actions: [
        {
          id: 'done',
          label: 'Mark done',
          disabled: !selected.some((row) => row.lineStatus !== 'done'),
        },
        { id: 'export', label: 'Export', icon: bulkExportIcon },
        {
          id: 'delete',
          label: 'Delete',
          icon: bulkDeleteIcon,
          variant: 'danger',
        },
        { id: 'clear', label: 'Clear' },
      ],
      onAction: (action) => {
        if (action === 'clear') {
          clearSelection();
          return;
        }
        if (action === 'export') {
          const lines = [
            ['Line', 'Workstream', 'Vendor', 'Budget', 'Actual', 'Forecast'],
            ...selected.map((row) => {
              const figures = budgetLineTotals(row);
              return [
                row.label,
                row.stream,
                row.vendor,
                figures.budget,
                figures.actual,
                figures.forecast,
              ];
            }),
          ];
          const csv = lines
            .map((line) =>
              line
                .map((value) => `"${String(value).replace(/"/g, '""')}"`)
                .join(','),
            )
            .join('\r\n');
          const url = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv;charset=utf-8' }),
          );
          const link = document.createElement('a');
          link.href = url;
          link.download = 'selected-budget-lines.csv';
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 0);
          return;
        }
        if (action === 'done') {
          markDone(selected);
        }
        if (action === 'delete') {
          const ids = new Set(selected.map((row) => row.id));
          const removed = rows.flatMap((row, index) =>
            ids.has(row.id) ? [{ row, index }] : [],
          );
          for (const { index } of [...removed].reverse()) rows.splice(index, 1);
          clearSelection();
          refresh();
          report(
            `${removed.length} ${removed.length === 1 ? 'line' : 'lines'} deleted.`,
            () => {
              removed.forEach(({ row, index }) =>
                rows.splice(Math.min(index, rows.length), 0, row),
              );
              refresh();
            },
          );
        }
      },
    });
  }
  const selectionChanged = (event: Event) => {
    const detail = (event as CustomEvent<{ keys: (string | number)[] }>).detail;
    selectedKeys = new Set(
      detail.keys.filter((key): key is string => typeof key === 'string'),
    );
    renderBulk();
  };
  grid.addEventListener('keyedrowselectionchange', selectionChanged);

  return {
    update: renderBulk,
    destroy() {
      grid.removeEventListener('keyedrowselectionchange', selectionChanged);
      bulkBar.destroy();
    },
  };
}
