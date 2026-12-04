import compassIcon from '@fortawesome/fontawesome-free/svgs/solid/compass.svg?raw';
import designIcon from '@fortawesome/fontawesome-free/svgs/solid/pen-ruler.svg?raw';
import codeIcon from '@fortawesome/fontawesome-free/svgs/solid/code.svg?raw';
import puzzleIcon from '@fortawesome/fontawesome-free/svgs/solid/puzzle-piece.svg?raw';
import hoursIcon from '@fortawesome/fontawesome-free/svgs/solid/clock.svg?raw';
import licenseIcon from '@fortawesome/fontawesome-free/svgs/solid/key.svg?raw';
import feeIcon from '@fortawesome/fontawesome-free/svgs/solid/file-invoice-dollar.svg?raw';
import { matches, money, total } from '../../shared/workbench-values';
import { budgetLineTotals } from './budget-math';
import { projectedFinish } from './budget-schedule';
import {
  compareBudget,
  type BudgetFigures,
  type BudgetSortKey,
} from './budget-sort';
import type { Line } from './budget-model';

export function projectBudgetRows({
  rows,
  query,
  filter,
  groupBy,
  sorting,
  expanded,
  filteredCollapsed,
}: {
  rows: Line[];
  query: string;
  filter: string;
  groupBy: string;
  sorting: { key: BudgetSortKey; direction: 1 | -1 } | null;
  expanded: Set<string>;
  filteredCollapsed: Set<string>;
}) {
  const matching = rows.filter((row) =>
    matches(query, row.label, row.stream, row.vendor),
  );
  const counts: Record<string, number> = {
    'All lines': matching.length,
    'Over budget': matching.filter((row) => budgetLineTotals(row).delta < 0)
      .length,
    'Within budget': matching.filter((row) => budgetLineTotals(row).delta >= 0)
      .length,
    Late: matching.filter((row) => projectedFinish(row) > row.plannedEnd)
      .length,
  };
  const visible = matching.filter((row) => {
    const { delta } = budgetLineTotals(row);
    return (
      filter === 'All lines' ||
      (filter === 'Over budget' && delta < 0) ||
      (filter === 'Within budget' && delta >= 0) ||
      (filter === 'Late' && projectedFinish(row) > row.plannedEnd) ||
      (filter === 'Decision open' && row.decision === 'Open')
    );
  });
  const aggregate = (items: Line[]) => {
    const computed = items.map(budgetLineTotals);
    const budget = total(computed, (row) => row.budget);
    const actual = total(computed, (row) => row.actual);
    const forecast = total(computed, (row) => row.forecast);
    return {
      budget,
      actual,
      forecast,
      delta: budget - forecast,
      spent: budget && actual > 0 ? (actual / budget) * 100 : null,
    };
  };
  const summary = aggregate(visible);
  const view = visible.map((line) => ({
    ...line,
    ...budgetLineTotals(line),
    line,
    mark:
      line.unit === 'Fixed fee'
        ? feeIcon
        : line.unit === 'Licenses'
          ? licenseIcon
          : hoursIcon,
    basis:
      line.unit === 'Fixed fee'
        ? `${money(line.rate)} fixed`
        : `${line.units} ${line.unit === 'Hours' ? 'h' : line.plan.unit === 'seats' ? 'seats' : 'mo'} × ${money(line.rate)}${line.baseFee ? ` + ${money(line.baseFee)}` : ''}`,
  }));
  const groups = [
    ...new Set(
      rows.map((row) => (groupBy === 'Vendor' ? row.vendor : row.stream)),
    ),
  ]
    .map((label) => {
      const lines = view.filter(
        (row) => (groupBy === 'Vendor' ? row.vendor : row.stream) === label,
      );
      return { label, lines, figures: aggregate(lines) };
    })
    .filter(({ lines }) => lines.length);
  if (sorting) {
    const { key, direction } = sorting;
    groups.sort((a, b) =>
      compareBudget(
        a.figures as BudgetFigures,
        b.figures as BudgetFigures,
        key,
        direction,
      ),
    );
    groups.forEach(({ lines }) =>
      lines.sort((a, b) => compareBudget(a, b, key, direction)),
    );
  }
  const grouped = groups.flatMap(({ label, lines, figures }) => {
    const open =
      filter !== 'All lines' || !!query
        ? !filteredCollapsed.has(label)
        : expanded.has(label);
    return [
      {
        label,
        id: `group:${label}`,
        group: true,
        expanded: open,
        count: lines.length,
        ...figures,
        mark:
          label === 'Build'
            ? codeIcon
            : label === 'Design'
              ? designIcon
              : label === 'Integration'
                ? puzzleIcon
                : compassIcon,
        schedule: {
          start: Math.min(...lines.map((line) => line.start)),
          plannedEnd: Math.max(...lines.map((line) => line.plannedEnd)),
          finish: Math.max(...lines.map((line) => projectedFinish(line))),
        },
      },
      ...lines.map((line) => ({ ...line, parentId: `group:${label}` })),
    ];
  });
  const tree = {
    expandedRowIds: new Set(
      groups
        .filter(({ label }) =>
          filter !== 'All lines' || !!query
            ? !filteredCollapsed.has(label)
            : expanded.has(label),
        )
        .map(({ label }) => `group:${label}`),
    ),
  };

  return { matching, counts, visible, summary, groups, grouped, tree };
}
