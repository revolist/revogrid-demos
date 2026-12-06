import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { useState } from 'react';
import { Tabs } from '@revolist/ui/react';
import { number } from '../../../shared/workbench-values';
import { months, storeMoney, type Store } from '../sales-model';
import { attainment } from '../sales-periods';
import {
  dollar,
  managers,
  periodLabel,
  signedVariance,
  exportStoreCsv,
  storeDetail,
  storeStandingLabel,
} from '../sales-details';
const tabs = ['Overview', 'Months', 'Details'].map((value) => ({
  value,
  label: value,
}));
export function StoreDetails({
  store,
  month,
  index,
  count,
  onPrevious,
  onNext,
  onEdit,
  onRemove,
}: {
  store: Store;
  month: number;
  index: number;
  count: number;
  onPrevious: () => void;
  onNext: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const [tab, setTab] = useState('Overview');
  const detail = storeDetail(store, month),
    targets = detail.targets;
  const ratio = (index: number) =>
    store.missingSales[index]
      ? null
      : attainment(store.sales[index], targets[index]);
  const info = [
    ['Store code', store.id],
    ['Region', store.region],
    ['Country', `${store.flag ?? ''} ${store.country ?? ''}`],
    ['Format', store.format],
    ['Status', store.status],
    ['Manager', managers[store.managerId] ?? ''],
    ['Active memberships', number(store.members)],
    ['Opened', detail.opened],
  ];
  return (
    <div className="scale-profile sales-profile">
      <div className="scale-profile__heading">
        <div className="scale-profile__meta">
          <span className="scale-profile__id">{store.id}</span>
          <div className="scale-profile__navigation">
            <UiButtonControl
              className="rv-btn"
              type="button"
              aria-label="Previous store"
              disabled={index <= 0}
              onClick={onPrevious}
            >
              ‹
            </UiButtonControl>
            <span>
              {index + 1} of {count}
            </span>
            <UiButtonControl
              className="rv-btn"
              type="button"
              aria-label="Next store"
              disabled={index >= count - 1}
              onClick={onNext}
            >
              ›
            </UiButtonControl>
          </div>
        </div>
        <div className="scale-profile__name">
          <strong>{store.label}</strong>
          <span
            className={`scale-profile__stage ${store.status === 'Trading' ? 'active' : ''}`}
          >
            {store.status}
          </span>
        </div>
        <p className="scale-profile__location">
          {store.flag ?? ''} {store.country ?? ''} • {store.format} •{' '}
          {managers[store.managerId] ?? ''}
        </p>
      </div>
      <Tabs
        className="scale-profile__tabs rv-tabs--underline"
        value={tab}
        options={tabs}
        ariaLabel="Store details"
        onChange={(value) => {
          if (typeof value === 'string') setTab(value);
        }}
      />
      <div className="scale-profile__content" role="tabpanel">
        {tab === 'Overview' ? (
          <>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Against Target"
            >
              <div className="scale-profile__section-heading">
                <h3>Against Target</h3>
                <span>Three periods to {periodLabel(month)}</span>
              </div>
              <div className="scale-profile__section-content">
                {detail.periods.map(
                  ([title, label, actual, target, variance, value]) => (
                    <div key={title} className="sales-profile__period">
                      <div className="sales-profile__period-heading">
                        <span>
                          <strong>{title}</strong>
                          <small>{label}</small>
                        </span>
                        <span
                          className={`sales-profile__standing ${storeStandingLabel(value).toLowerCase().replace(' ', '-')}`}
                        >
                          {storeStandingLabel(value)}
                        </span>
                      </div>
                      <progress
                        aria-label={`${title} attainment`}
                        value={value ?? 0}
                        max="100"
                      />
                      <div className="sales-profile__period-summary">
                        <span>
                          <strong>
                            {value == null ? '—' : `${Math.round(value)}%`}
                          </strong>
                          <small>
                            {value == null
                              ? 'No comparable sales and target'
                              : `${storeMoney(actual)} comparable sales / ${storeMoney(target)} target`}
                          </small>
                        </span>
                        <span
                          className={variance < 0 ? 'negative' : 'positive'}
                        >
                          {value == null
                            ? ''
                            : `${variance < 0 ? '▼' : '▲'} ${signedVariance(variance)}`}
                        </span>
                      </div>
                    </div>
                  ),
                )}
              </div>
            </section>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="By Month"
            >
              <div className="scale-profile__section-heading">
                <h3>By Month</h3>
                <span>FY26 sales, a tick at each month's target</span>
              </div>
              <div className="scale-profile__section-content">
                <div
                  className="sales-profile__chart"
                  aria-label={`${store.label}, FY26 sales against target by month`}
                >
                  {months.map((name, i) => (
                    <div key={name} className="sales-profile__chart-column">
                      <div className="sales-profile__plot">
                        <span
                          className={`sales-profile__bar ${i === month ? 'current' : ''} ${store.missingSales[i] ? 'empty' : ''}`}
                          style={{
                            height: `${Math.max(0, ((store.missingSales[i] ? targets[i] : store.sales[i]) / detail.chartMax) * 100)}%`,
                          }}
                        />
                        {!store.missingSales[i] && (
                          <i
                            style={{
                              bottom: `${(targets[i] / detail.chartMax) * 100}%`,
                            }}
                          />
                        )}
                      </div>
                      <small>{name}</small>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        ) : tab === 'Months' ? (
          <section
            className="scale-profile__section"
            role="region"
            aria-label="Every Month"
          >
            <div className="scale-profile__section-heading">
              <h3>Every Month</h3>
              <span>FY26, November to October</span>
            </div>
            <div className="scale-profile__section-content">
              <table
                className="sales-profile__table"
                aria-label={`${store.label}, FY26 sales against target by month`}
              >
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Actual</th>
                    <th>Target</th>
                    <th>Variance</th>
                    <th>%</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((name, i) => {
                    const value = ratio(i);
                    return (
                      <tr key={name}>
                        <td>
                          {periodLabel(i)}
                          {i > month && <small> Open</small>}
                        </td>
                        <td>
                          {store.missingSales[i]
                            ? 'None'
                            : storeMoney(store.sales[i])}
                        </td>
                        <td>{targets[i] ? storeMoney(targets[i]) : 'None'}</td>
                        <td
                          className={
                            store.missingSales[i] || !targets[i]
                              ? 'muted'
                              : store.sales[i] < targets[i]
                                ? 'negative'
                                : 'positive'
                          }
                        >
                          {store.missingSales[i] || !targets[i]
                            ? 'No variance'
                            : `${store.sales[i] < targets[i] ? '▼' : '▲'} ${signedVariance(store.sales[i] - targets[i])}`}
                        </td>
                        <td>
                          <span
                            className={`sales-profile__rate ${value === null ? '' : value >= 108 ? 'ahead' : value >= 100 ? 'good' : value < 95 ? 'bad' : 'warn'}`}
                          >
                            {value === null ? '—' : `${Math.round(value)}%`}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Details"
            >
              <div className="scale-profile__section-heading">
                <h3>Details</h3>
                <span>Where it trades and who runs it</span>
              </div>
              <div className="scale-profile__section-content">
                <dl className="scale-profile__details">
                  {info.map(([label, value]) => (
                    <div key={label} style={{ display: 'contents' }}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Targets"
            >
              <div className="scale-profile__section-heading">
                <h3>Targets</h3>
                <span>Net sales per fiscal year</span>
              </div>
              <div className="scale-profile__section-content">
                <dl className="scale-profile__details">
                  <dt>FY26 target</dt>
                  <dd>{store.target ? dollar(store.target) : 'None'}</dd>
                  <dt>FY25 target</dt>
                  <dd>
                    {store.priorTarget ? dollar(store.priorTarget) : 'None'}
                  </dd>
                  <dt>Refit closure</dt>
                  <dd>
                    {store.status === 'Refit' && store.missingSales[10]
                      ? 'Sep 2026'
                      : 'None'}
                  </dd>
                </dl>
              </div>
            </section>
          </>
        )}
      </div>
      <div className="workbench-actions">
        <div className="scale-profile__footer-extra">
          <UiButtonControl
            className="rv-btn rv-btn-danger scale-profile__delete"
            data-icon="trash"
            onClick={onRemove}
          >
            Delete
          </UiButtonControl>
          <UiButtonControl
            className="rv-btn"
            data-icon="download"
            onClick={() => exportStoreCsv(store)}
          >
            Export CSV
          </UiButtonControl>
        </div>
        <UiButtonControl
          className="rv-btn rv-btn-primary primary"
          data-icon="edit"
          onClick={onEdit}
        >
          Edit
        </UiButtonControl>
      </div>
    </div>
  );
}
