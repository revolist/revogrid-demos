import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { useEffect, useRef, useState } from 'react';
import { Legend, SegmentedSwitch } from '@revolist/ui/react';
import { createChartHost } from '@revolist/charts/core';
import type { createLollipopChart } from '@revolist/charts/lollipop';
import { demoColors } from '../../../../../composables/demo-colors';
import {
  createReliabilityComparison,
  createReliabilityHistory,
  type ReliabilityChartCallbacks,
} from '../reliability-chart';
import { signed, type ViewRow } from '../reliability-model';
type Chart = Awaited<ReturnType<typeof createLollipopChart>>;
export function ReliabilityChart({
  rows,
  selectedId,
  onChartReady,
  onChartHover,
  onSelect,
  onDetails,
}: {
  rows: ViewRow[];
  selectedId: string;
  onChartReady: (chart?: Chart) => void;
  onChartHover: NonNullable<ReliabilityChartCallbacks['onHoverChange']>;
  onSelect: (id: string) => void;
  onDetails: (row: ViewRow) => void;
}) {
  const [view, setView] = useState<'History' | 'Compare'>('Compare');
  const host = useRef<HTMLDivElement>(null);
  const selected = rows.find((row) => row.id === selectedId);
  useEffect(() => {
    if (!host.current || !rows.length) return;
    let active = true;
    const history = view === 'History' && selected;
    const element = createChartHost(document, {
      mount: async (container, signal) => {
        if (history)
          return createReliabilityHistory(container, signal, history);
        const chart = await createReliabilityComparison(
          container,
          signal,
          rows,
          {
            onHoverChange: (hover) => {
              if (active) onChartHover(hover);
            },
            onNodeClick: (detail) => {
              const id = detail.category?.path[0];
              if (typeof id === 'string') onSelect(id);
            },
          },
        );
        if (!active || signal.aborted) {
          chart.destroy();
          return { destroy() {} };
        }
        onChartReady(chart);
        return {
          destroy() {
            chart.destroy();
          },
        };
      },
      onError: (_error, container) => {
        container.textContent = 'Chart unavailable';
      },
    });
    element.className = `reliability-chart__plot${history ? ' reliability-chart__plot--history' : ''}`;
    element.setAttribute('role', 'group');
    element.setAttribute(
      'aria-label',
      history
        ? `${history.name} sample budget history over 30 days`
        : `Budget left for ${rows.length} SLOs`,
    );
    host.current.append(element);
    return () => {
      active = false;
      onChartReady(undefined);
      element.remove();
    };
  }, [rows, selected, view, onChartReady, onChartHover, onSelect]);
  const legend = (
    [
      ['Healthy', demoColors.teal],
      ['At Risk', demoColors.orange],
      ['Exhausted', demoColors.pink],
    ] as const
  ).map(([name, color]) => ({
    id: name,
    label: `${name} ${rows.filter((row) => row.status === name).length}`,
    color,
  }));
  return (
    <section className="reliability-chart" aria-label="Budget index">
      <div className="reliability-chart__head">
        <div>
          <strong>Selected service</strong>
          <small>
            {selected
              ? `${selected.name} • ${selected.status} • ${selected.alert} • ${signed(selected.measured)} remaining`
              : 'No SLOs match'}
          </small>
        </div>
        <UiButtonControl
          className="rv-btn"
          disabled={!selected}
          onClick={() => selected && onDetails(selected)}
        >
          Details
        </UiButtonControl>
      </div>
      {rows.length ? (
        <>
          <div className="reliability-chart__switch">
            <SegmentedSwitch
              value={view}
              role="group"
              ariaLabel="Chart view"
              options={[
                { value: 'History', label: 'History' },
                { value: 'Compare', label: 'Compare' },
              ]}
              onChange={(value) => {
                if (value === 'History' || value === 'Compare') setView(value);
              }}
            />
          </div>
          {view === 'History' && (
            <p className="reliability-chart__caption">
              Illustrative 30-day history · own objective
            </p>
          )}
          <div ref={host} />
          {view === 'History' ? (
            <div className="reliability-chart__dates">
              <span>30 days ago</span>
              <span>Today</span>
            </div>
          ) : (
            <Legend
              className="reliability-chart__legend"
              label="Reliability status"
              items={legend}
            />
          )}
        </>
      ) : (
        <p className="reliability-chart__empty">No matching SLOs</p>
      )}
    </section>
  );
}
