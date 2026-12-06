import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { useEffect, useRef, useState } from 'react';
import { DialogActionFooter, SegmentedSwitch } from '@revolist/ui/react';
import { createChartHost } from '@revolist/charts/core';
import { createReliabilityDetailChart } from '../reliability-chart';
import { signed, type ViewRow } from '../reliability-model';
const options = ['Overview', 'Burn Rate', 'Events', 'Settings'].map(
  (value) => ({ value, label: value }),
);
export function ReliabilityDetails({
  row,
  onClose,
  onEdit,
  onRemove,
}: {
  row: ViewRow;
  onClose: () => void;
  onEdit: (row: ViewRow) => void;
  onRemove: (row: ViewRow) => void;
}) {
  const [tab, setTab] = useState('Overview');
  const chartHost = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!chartHost.current || !['Overview', 'Burn Rate'].includes(tab)) return;
    const kind = tab === 'Overview' ? 'budget' : 'burn';
    const chart = createChartHost(document, {
      mount: (container, signal) =>
        createReliabilityDetailChart(container, signal, row, kind),
      onError: (_error, container) => {
        container.textContent = 'Chart unavailable';
      },
    });
    chart.className = 'reliability-detail__chart';
    chart.setAttribute('role', 'group');
    chart.setAttribute(
      'aria-label',
      `${row.name} ${kind === 'budget' ? 'budget left' : 'burn rate'} over 30 days`,
    );
    chartHost.current.append(chart);
    return () => chart.remove();
  }, [row, tab]);
  return (
    <>
      <h2>{row.name}</h2>
      <div className="reliability-detail">
        <p className="reliability-detail__subtitle">
          {row.status} · {row.service}
        </p>
        <SegmentedSwitch
          value={tab}
          options={options}
          role="group"
          className="reliability-detail__switch"
          ariaLabel="Reliability details"
          onChange={(value) => setTab(String(value))}
        />
        <div className="reliability-detail__panel">
          {tab === 'Overview' ? (
            <>
              <h3>Burn-Down</h3>
              <p>
                {Math.abs(row.measured).toFixed(1)}%{' '}
                {row.measured < 0 ? 'over budget' : 'budget left'}
              </p>
              <p>
                {row.kind} · {row.objective}% over {row.window} days ·{' '}
                {row.service}
              </p>
              <div ref={chartHost} />
              <h3>Budget</h3>
              <p>
                Attainment {row.objective}% · Owner {row.owner}
              </p>
            </>
          ) : tab === 'Burn Rate' ? (
            <>
              <h3>Burn Rate</h3>
              <p>
                Budget left {signed(row.measured)} ·{' '}
                {row.days ? `${row.days} days remaining` : 'Spent'}
              </p>
              <div ref={chartHost} />
            </>
          ) : tab === 'Events' ? (
            <>
              <h3>Events</h3>
              <p>
                {row.alert === 'Paging'
                  ? 'Paging alert active'
                  : 'No active incidents'}
              </p>
            </>
          ) : (
            <>
              <h3>Settings</h3>
              <p>
                Objective {row.objective}% · Window {row.window} days ·{' '}
                {row.team}
              </p>
              <div className="reliability-detail__actions">
                <UiButtonControl className="rv-btn" onClick={() => onEdit(row)}>
                  Edit SLO
                </UiButtonControl>
                <UiButtonControl
                  className="rv-btn rv-btn-danger"
                  onClick={() => onRemove(row)}
                >
                  Delete SLO
                </UiButtonControl>
              </div>
            </>
          )}
        </div>
      </div>
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Close', onClick: onClose }}
        save={false}
      />
    </>
  );
}
