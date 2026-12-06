import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { Fragment, useState } from 'react';
import { Tabs } from '@revolist/ui/react';
import { personPortrait } from '../../../composables/demo-portraits';
import { months, sum, type Line } from '../forecast-data';
import { forecastText, type ForecastText } from '../forecast-columns';
import {
  displayForecastId,
  forecastCompactCurrency,
  forecastDetail,
  exportForecastLine,
} from '../forecast-detail';

export function ForecastLineDetails({
  line,
  index,
  count,
  closeMonth,
  growth,
  text = forecastText,
  onPrevious,
  onNext,
  onEdit,
  onRemove,
  onClose,
}: {
  line: Line;
  index: number;
  count: number;
  closeMonth: number;
  growth: number;
  text?: ForecastText;
  onPrevious: () => void;
  onNext: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState('Overview');
  const detail = forecastDetail(line, closeMonth, growth, text);
  const change = (value: number | null) =>
    value === null
      ? '—'
      : `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}%`;
  const list = (items: string[][]) => (
    <dl className="forecast-profile-list">
      {items.map(([label, value]) => (
        <Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
  return (
    <div className="forecast-profile rv-dialog__surface">
      <header className="forecast-profile-header">
        <div className="forecast-profile-top">
          <span className="forecast-profile-id">
            {displayForecastId(line.id)}
          </span>
          <div className="forecast-profile-navigation-actions">
            <div
              className="forecast-profile-navigation"
              role="group"
              aria-label={`${index + 1} of ${count}`}
            >
              <UiButtonControl
                className="forecast-button"
                type="button"
                aria-label="Previous line"
                disabled={index <= 0}
                onClick={onPrevious}
              >
                ‹
              </UiButtonControl>
              <span>
                {index + 1} of {count}
              </span>
              <UiButtonControl
                className="forecast-button"
                type="button"
                aria-label="Next line"
                disabled={index >= count - 1}
                onClick={onNext}
              >
                ›
              </UiButtonControl>
            </div>
            <UiButtonControl
              className="forecast-button"
              type="button"
              aria-label="Close"
              onClick={onClose}
            >
              ×
            </UiButtonControl>
          </div>
        </div>
        <h2 id="forecast-dialog-title">
          {line.name}
          <span
            className={`forecast-profile-status ${line.status.toLowerCase()}`}
          >
            {line.status === 'Active' ? text.active : line.status}
          </span>
        </h2>
        <p className="forecast-profile-meta">
          <span className="forecast-profile-dot" />
          {line.department} ·{' '}
          <img
            className="forecast-profile-avatar"
            src={personPortrait(line.planner)}
            alt=""
          />{' '}
          {line.planner}
        </p>
      </header>
      <Tabs
        value={tab}
        options={['Overview', 'By Quarter', 'By Month'].map((label) => ({
          value: label,
          label,
        }))}
        aria-label="Forecast details"
        className="forecast-profile-tabs rv-tabs--underline"
        onChange={(value) => setTab(String(value))}
      />
      <div className="forecast-profile-content">
        {tab === 'By Quarter' ? (
          <section className="forecast-profile-card">
            <div className="forecast-profile-card-heading">
              <strong>By Quarter</strong>
              <small>Fiscal quarters, November to October</small>
            </div>
            <div className="forecast-profile-card-body">
              <table
                className="forecast-profile-table forecast-profile-table--quarter"
                aria-label={`${line.name} sales by fiscal quarter, FY26 against FY25`}
              >
                <thead>
                  <tr>
                    {['Quarter', 'FY25', 'FY26', 'Change'].map((label) => (
                      <th key={label}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detail.quarters.map((quarter) => (
                    <tr key={quarter.label}>
                      <td>
                        {quarter.label} · {quarter.period}
                        <small> {quarter.phase}</small>
                      </td>
                      <td>{forecastCompactCurrency.format(quarter.prior)}</td>
                      <td>{forecastCompactCurrency.format(quarter.current)}</td>
                      <td>{change(quarter.change)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : tab === 'By Month' ? (
          <section className="forecast-profile-card">
            <div className="forecast-profile-card-heading">
              <strong>By Month</strong>
              <small>FY26 against FY25, forecast after the close</small>
            </div>
            <div className="forecast-profile-card-body">
              <table
                className="forecast-profile-table"
                aria-label={`${line.name} sales by month, FY26 against FY25`}
              >
                <thead>
                  <tr>
                    {['Month', 'FY25', 'FY26', 'Change'].map((label) => (
                      <th key={label}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {months.map((month, i) => (
                    <tr key={month}>
                      <td>
                        {month} {i < 2 ? 2025 : 2026}
                        {i > closeMonth && <small> Forecast</small>}
                      </td>
                      <td>{forecastCompactCurrency.format(line.prior[i])}</td>
                      <td>
                        {forecastCompactCurrency.format(
                          detail.reading.months[i],
                        )}
                      </td>
                      <td>
                        {line.prior[i]
                          ? change(detail.reading.months[i] / line.prior[i] - 1)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <>
            <section className="forecast-profile-card">
              <div className="forecast-profile-card-heading">
                <strong>Outlook vs Plan</strong>
                <small>Actual to {months[closeMonth]}, then the forecast</small>
              </div>
              <div className="forecast-profile-card-body">
                <div
                  className={`forecast-profile-score${detail.ratio === null ? ' forecast-profile-no-plan' : ''}`}
                >
                  {detail.ratio === null
                    ? 'No FY26 plan set yet.'
                    : `${(detail.ratio * 100).toFixed(1)}%`}
                  {detail.ratio !== null ? (
                    <small>
                      {detail.ratio >= 1 ? 'On plan' : 'Short of plan'}
                    </small>
                  ) : (
                    <UiButtonControl className="forecast-button" onClick={onEdit}>
                      Set Plan
                    </UiButtonControl>
                  )}
                </div>
                {detail.ratio !== null && (
                  <>
                    <div className="forecast-profile-bar">
                      <span
                        className="forecast-profile-bar-fill"
                        style={{
                          width: `${Math.min(100, detail.reading.plan ? (detail.reading.actual / detail.reading.plan) * 100 : 0)}%`,
                        }}
                      />
                      <i
                        className="forecast-profile-bar-prior"
                        style={{
                          left: `${Math.min(100, (sum(line.prior) / detail.reading.plan) * 100)}%`,
                        }}
                      />
                      <i className="forecast-profile-bar-plan" />
                      <i
                        className="forecast-profile-bar-outlook"
                        style={{
                          left: `${Math.min(110, (detail.reading.outlook / detail.reading.plan) * 100)}%`,
                        }}
                      />
                    </div>
                    {list(detail.outlook)}
                  </>
                )}
              </div>
            </section>
            <section className="forecast-profile-card">
              <div className="forecast-profile-card-heading">
                <strong>Forecast Basis</strong>
                <small>How the open months are built</small>
              </div>
              <div className="forecast-profile-card-body">
                {list(detail.basis)}
              </div>
            </section>
            <section className="forecast-profile-card">
              <div className="forecast-profile-card-heading">
                <strong>Details</strong>
                <small>Where it sits and who plans it</small>
              </div>
              <div className="forecast-profile-card-body">
                {list(detail.info)}
              </div>
            </section>
          </>
        )}
      </div>
      <footer className="forecast-profile-footer">
        <UiButtonControl
          className="rv-btn rv-btn-danger forecast-profile-delete"
          data-icon="trash"
          onClick={onRemove}
        >
          Delete
        </UiButtonControl>
        <UiButtonControl
          className="forecast-button"
          data-icon="download"
          onClick={() => exportForecastLine(line, detail.reading)}
        >
          Export CSV
        </UiButtonControl>
        <UiButtonControl
          className="forecast-button primary rv-btn rv-btn-primary"
          data-icon="edit"
          onClick={onEdit}
        >
          Edit
        </UiButtonControl>
      </footer>
    </div>
  );
}
