import type { CSSProperties } from 'react';
import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { Fragment, useState } from 'react';
import { SegmentedSwitch, Tabs } from '@revolist/ui/react';
import { number } from '../../../shared/workbench-values';
import {
  decisions,
  brandMarks,
  brandPct,
  brandCurrency,
  monthLabels,
  metrics,
  type Brand,
} from '../brand-model';
import {
  buyers,
  callNotes,
  metricValue,
  exportBrandCsv,
  brandDetail,
} from '../brand-details';
import { styleProfit } from '../brand-style-model';
import { monthlyMetric } from '../brand-month-model';
const tabs = ['Overview', 'Styles', 'Months', 'Details'].map((value) => ({
  value,
  label: value,
}));
const choices = decisions.map((value) => ({ value, label: value }));
export function BrandDetails({
  brand,
  brands,
  visible,
  index,
  count,
  onPrevious,
  onNext,
  onEdit,
  onRemove,
  onDecision,
}: {
  brand: Brand;
  brands: Brand[];
  visible: Brand[];
  index: number;
  count: number;
  onPrevious: () => void;
  onNext: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onDecision: (value: string) => void;
}) {
  const [tab, setTab] = useState('Overview');
  const mark =
      brandMarks[Math.max(0, brands.indexOf(brand)) % brandMarks.length],
    detail = brandDetail(brand, visible);
  const signed = (value: number) =>
    `${value < 0 ? '−' : ''}${brandCurrency(Math.abs(value))}`;
  const info = [
    ['Brand code', brand.referenceId],
    ['Tier', brand.tier],
    ['Status', brand.status],
    ['Buy call', brand.decision],
    ['Buyer', buyers[brand.buyerId] ?? ''],
    ['Stocked since', String(brand.since)],
    ['Styles', `${brand.styleRecords.length} styles`],
    ['Categories', detail.categories.join(', ') || 'None'],
    [
      'Last year',
      brand.isNew
        ? 'New'
        : `${brand.change > 0 ? '+' : ''}${brandPct(brand.change)} on net sales`,
    ],
  ];
  function monthValue(
    i: number,
    key: 'sales' | 'change' | 'margin' | 'markdown',
  ) {
    const value = monthlyMetric([brand.monthData[i]], key, brand.styles),
      metric = metrics.find((item) => item.key === key)!;
    return value === null ? '–' : metricValue(metric, value);
  }
  return (
    <div className="scale-profile brand-profile">
      <div className="scale-profile__heading">
        <div className="scale-profile__meta">
          <span className="scale-profile__id">{brand.referenceId}</span>
          <div className="scale-profile__navigation">
            <UiButtonControl
              className="rv-btn"
              type="button"
              aria-label="Previous brand"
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
              aria-label="Next brand"
              disabled={index >= count - 1}
              onClick={onNext}
            >
              ›
            </UiButtonControl>
          </div>
        </div>
        <div className="scale-profile__name">
          <svg
            className="brand-profile__mark"
            viewBox={mark.viewBox}
            style={{ color: brand.color }}
            aria-hidden="true"
          >
            <path d={mark.path} />
          </svg>
          <strong>{brand.label}</strong>
          <span className="scale-profile__stage">{brand.status}</span>
          <span
            className={`scale-profile__stage ${brand.decision === 'Grow' ? 'active' : ''}`}
          >
            {brand.decision}
          </span>
        </div>
        <p className="scale-profile__location">
          {brand.tier} • {buyers[brand.buyerId] ?? ''} • Since {brand.since}
        </p>
      </div>
      <Tabs
        className="scale-profile__tabs rv-tabs--underline"
        value={tab}
        options={tabs}
        ariaLabel="Brand details"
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
              aria-label="Buy Call"
            >
              <div className="scale-profile__section-heading">
                <h3>Buy Call</h3>
                <span>Next season's buy</span>
              </div>
              <div className="scale-profile__section-content">
                <SegmentedSwitch
                  role="group"
                  className="brand-profile__calls"
                  ariaLabel="Next season call"
                  value={brand.decision}
                  options={choices}
                  onChange={(value) => {
                    if (typeof value === 'string') onDecision(value);
                  }}
                />
                <small className="brand-profile__call-note">
                  {callNotes[brand.decision]}
                </small>
              </div>
            </section>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Against the Portfolio"
            >
              <div className="scale-profile__section-heading">
                <h3>Against the Portfolio</h3>
                <span>Oct 2025 to Sep 2026, brands in view</span>
              </div>
              <div className="scale-profile__section-content">
                <table
                  className="brand-profile__table"
                  aria-label={`${brand.label} against the portfolio on every line`}
                >
                  <thead>
                    <tr>
                      <th>Line</th>
                      <th>Brand</th>
                      <th>Portfolio</th>
                      <th>Standing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.groups.map((group) => (
                      <Fragment key={group.group}>
                        <tr className="brand-profile__group-row">
                          <td colSpan={4}>{group.group}</td>
                        </tr>
                        {group.metrics.map((item) => (
                          <tr key={item.metric.key}>
                            <td>{item.metric.label}</td>
                            <td>{item.value}</td>
                            <td>{item.portfolio}</td>
                            <td className={item.tone}>{item.standing}</td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : tab === 'Styles' ? (
          <>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Profit by Style"
            >
              <div className="scale-profile__section-heading">
                <h3>Profit by Style</h3>
                <span>
                  {brand.styleRecords.length} styles, {detail.losses} at a loss,
                  sized by orders
                </span>
              </div>
              <div className="scale-profile__section-content">
                {!brand.styleRecords.length ? (
                  <p className="brand-profile__empty">No styles yet.</p>
                ) : (
                  <>
                    {detail.chart.map((item) => (
                      <div
                        key={item.category}
                        className="brand-profile__category"
                      >
                        <span>{item.category}</span>
                        <small>{item.minimum}</small>
                        <div
                          className="brand-profile__category-track"
                          style={
                            { '--zero': `${item.zero}%` } as CSSProperties
                          }
                        >
                          {item.points.map((point) => (
                            <i
                              key={point.name}
                              className={point.profit < 0 ? 'loss' : 'profit'}
                              style={{
                                left: `${point.left}%`,
                                width: `${point.size}px`,
                                height: `${point.size}px`,
                              }}
                              title={point.title}
                            />
                          ))}
                        </div>
                        <strong>{item.maximum}</strong>
                      </div>
                    ))}
                    <div className="brand-profile__legend">
                      Loses money Makes money
                    </div>
                  </>
                )}
              </div>
            </section>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Every Style"
            >
              <div className="scale-profile__section-heading">
                <h3>Every Style</h3>
                <span>Contribution, best first</span>
              </div>
              <div className="scale-profile__section-content">
                <table
                  className="brand-profile__table"
                  aria-label={`${brand.label} styles`}
                >
                  <thead>
                    <tr>
                      <th>Style</th>
                      <th>Net Sales</th>
                      <th>Orders</th>
                      <th>Profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.sortedStyles.map((style) => (
                      <tr key={style.name}>
                        <td>
                          <span>{style.name}</span>
                          <small>{style.category}</small>
                        </td>
                        <td>{brandCurrency(style.net)}</td>
                        <td>{number(Math.round(style.orders))}</td>
                        <td className={styleProfit(style) < 0 ? 'behind' : ''}>
                          {signed(styleProfit(style))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
              <span>Oct 2025 to Sep 2026</span>
            </div>
            <div className="scale-profile__section-content">
              {!brand.monthData.length || !detail.sold ? (
                <p className="brand-profile__empty">No sales yet.</p>
              ) : (
                <table
                  className="brand-profile__table"
                  aria-label={`${brand.label} by month`}
                >
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Net Sales</th>
                      <th>Growth on LY</th>
                      <th>Gross Margin</th>
                      <th>Markdown</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brand.monthData.map((_, i) => (
                      <tr key={i}>
                        <td>
                          {monthLabels[i]} {i < 3 ? 2025 : 2026}
                        </td>
                        {(
                          ['sales', 'change', 'margin', 'markdown'] as const
                        ).map((key) => (
                          <td key={key}>{monthValue(i, key)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        ) : (
          <section
            className="scale-profile__section"
            role="region"
            aria-label="Details"
          >
            <div className="scale-profile__section-heading">
              <h3>Details</h3>
              <span>Who buys it and what it sells</span>
            </div>
            <div className="scale-profile__section-content">
              <dl className="scale-profile__details">
                {info.map(([label, value]) => (
                  <Fragment key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </Fragment>
                ))}
              </dl>
            </div>
          </section>
        )}
      </div>
      <div className="workbench-actions">
        <div className="scale-profile__footer-extra">
          <UiButtonControl
            className="rv-btn rv-btn-danger scale-profile__delete"
            data-icon="trash"
            onClick={onRemove}
          >
            Remove
          </UiButtonControl>
          <UiButtonControl
            className="rv-btn"
            data-icon="download"
            onClick={() => exportBrandCsv(brand, visible)}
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
