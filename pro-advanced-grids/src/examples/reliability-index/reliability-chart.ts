import { createLollipopChart } from '@revolist/charts/lollipop';
import { createSparklineChart } from '@revolist/charts/sparkline';
import { demoColors } from '../../../../composables/demo-colors';
import { signed, type ViewRow } from './reliability-model';

type LollipopOptions = Parameters<typeof createLollipopChart>[0];
export interface ReliabilityChartCallbacks {
  onHoverChange?: LollipopOptions['onHoverChange'];
  onNodeClick?: LollipopOptions['onNodeClick'];
}
/** Create the comparison plot without owning a framework's view or lifecycle. */
export function createReliabilityComparison(
  container: HTMLElement,
  signal: AbortSignal,
  visibleRows: ViewRow[],
  callbacks: ReliabilityChartCallbacks = {},
) {
  const minimumBudget = Math.min(
    -100,
    Math.floor(
      visibleRows.reduce((minimum, row) => Math.min(minimum, row.measured), 0) /
        100,
    ) * 100,
  );
  const budgetTicks =
    minimumBudget === -100
      ? [-100, -50, 0, 50, 100]
      : [minimumBudget, minimumBudget / 2, 0, 50, 100];
  return createLollipopChart({
    container,
    signal,
    data: visibleRows.map((row) => ({
      id: row.id,
      name: row.name,
      value: row.measured,
    })),
    mapping: {
      category: { field: 'id', label: 'name' },
      series: [{ field: 'value', label: 'Budget left' }],
    },
    presentation: { legendPosition: 'none' },
    axes: {
      x: { position: 'none' },
      y: { min: minimumBudget, max: 100, tickValues: budgetTicks },
    },
    rendererOptions: {
      minimumSize: { width: 1, height: 1 },
      transitions: false,
      theme: {
        background: 'var(--rv-ui-surface)',
        grid: 'var(--rv-ui-border)',
        foreground: 'var(--rv-ui-text-muted)',
        muted: 'var(--rv-ui-text-muted)',
      },
      tooltip: {
        className: 'reliability-chart-tooltip demo-chart-tooltip',
        showDelayMs: 200,
        formatter: ({ value, category }) =>
          `${typeof value === 'number' ? signed(value) : '—'}  •  ${category.label}`,
      },
      labels: {
        formatter: ({ kind, axis, defaultText }) =>
          kind === 'axisTick' && axis === 'y'
            ? `${Number(defaultText) > 0 ? '+' : ''}${defaultText}%`
            : defaultText,
      },
      elements: {
        formatter: ({ tagName, value, attributes }) =>
          attributes['data-pivot-chart-lollipop-stem'] !== undefined
            ? {
                stroke: 'var(--rv-ui-border)',
                strokeWidth: 1.5,
                strokeDasharray: '3 3',
              }
            : tagName === 'circle' &&
                attributes['data-pivot-chart-lollipop'] !== undefined &&
                typeof value === 'number'
              ? {
                  fill:
                    value < 0
                      ? demoColors.pink
                      : value < 25
                        ? demoColors.orange
                        : demoColors.teal,
                }
              : undefined,
      },
    },
    onHoverChange: callbacks.onHoverChange,
    onNodeClick: callbacks.onNodeClick,
  });
}

/** Create the selected SLO history plot. */
export function createReliabilityHistory(
  container: HTMLElement,
  signal: AbortSignal,
  chosen: ViewRow,
) {
  const last = chosen.trend.at(-1) ?? 0;
  const values = chosen.trend.map((value) => chosen.budget + value - last);
  return createSparklineChart({
    container,
    signal,
    data: values,
    x: values.map((_, index) => `Day ${index + 1}`),
    plotType: 'area',
    color: chosen.budget < 0 ? demoColors.pink : demoColors.tealMuted,
    seriesOverrides: { value: { fillOpacity: 0.12, lineWidth: 1.5 } },
    rendererOptions: { transitions: false },
    showTooltip: true,
  });
}

/** Create a budget or burn-rate plot for the selected SLO details. */
export function createReliabilityDetailChart(
  container: HTMLElement,
  signal: AbortSignal,
  row: ViewRow,
  kind: 'budget' | 'burn',
) {
  const values =
    kind === 'budget'
      ? row.trend
      : row.trend.map((value, index, all) =>
          index ? Math.abs(value - all[index - 1]) : 0,
        );
  return createSparklineChart({
    container,
    signal,
    data: values,
    x: values.map((_, index) => `Day ${index + 1}`),
    plotType: 'area',
    color:
      kind === 'budget' && row.measured < 0
        ? demoColors.pink
        : demoColors.tealMuted,
    axes: {
      y:
        kind === 'budget'
          ? { min: -100, max: 100 }
          : { min: 0, max: Math.max(1, ...values) * 1.2 },
    },
    seriesOverrides: { value: { fillOpacity: 0.12, lineWidth: 1.5 } },
    rendererOptions: { transitions: false },
    showTooltip: true,
  });
}
