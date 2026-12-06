import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { useEffect, useRef, useState } from 'react';
import { Tabs, SegmentedSwitch } from '@revolist/ui/react';
import { personPortrait } from '../../../../../composables/demo-portraits';
import { number } from '../../../shared/workbench-values';
import { safeRatio } from '../campaign-detail-model';
import {
  campaignDetailPresentation,
  campaignDollars as money,
  campaignDate as date,
  campaignCurrency as currency,
} from '../campaign-detail-presentation';
import { campaignTrendChart } from '../campaign-trend-chart';
import { flags, marks } from '../campaign-model';
import type { Campaign } from '../data/campaign-fixtures';
const options = ['Overview', 'Performance', 'Audience'].map((value) => ({
  value,
  label: value,
}));
const metrics = ['Conversions', 'Spend'].map((value) => ({
  value,
  label: value,
}));
export function CampaignDetails({
  row,
  onEdit,
  onPause,
  onRemove,
}: {
  row: Campaign;
  onEdit: () => void;
  onPause: () => void;
  onRemove: () => void;
}) {
  const [tab, setTab] = useState('Overview'),
    [metric, setMetric] = useState<'Conversions' | 'Spend'>('Conversions');
  const plot = useRef<HTMLDivElement>(null);
  const detail = campaignDetailPresentation(row);
  useEffect(() => {
    if (tab !== 'Performance' || !plot.current) return;
    const chart = campaignTrendChart(
      metric === 'Spend' ? row.dailySpend : row.trend,
      `${row.label} daily ${metric.toLowerCase()}`,
      metric === 'Spend' ? money : number,
    );
    plot.current.replaceChildren(chart.element);
    return () => chart.destroy();
  }, [tab, metric, row]);
  return (
    <div className="scale-profile campaign-profile">
      <div className="campaign-profile__heading">
        <span className="scale-profile__id">{row.id}</span>
        <div className="campaign-profile__identity">
          <span
            className={`campaign-profile__icon fa-brands ${marks[row.channel] ?? ''}`}
            aria-hidden="true"
          />
          <div>
            <div className="campaign-profile__title">
              <strong>{row.label}</strong>
              <span
                className={`pill ${row.status === 'Live' ? 'good' : row.status === 'Limited' ? 'warn' : row.status === 'Learning' ? 'info' : ''}`}
              >
                {row.status}
              </span>
            </div>
            <p>
              {row.channel} • {row.audience} • {flags[row.market] ?? ''}{' '}
              {row.market}
            </p>
          </div>
        </div>
        <div className="campaign-profile__header-actions">
          <UiButtonControl className="rv-btn" data-icon="edit" onClick={onEdit}>
            Edit
          </UiButtonControl>
          <UiButtonControl className="rv-btn" onClick={onPause}>
            {row.status === 'Paused' ? 'Resume' : 'Pause'}
          </UiButtonControl>
          <UiButtonControl
            className="rv-btn rv-btn-danger"
            data-icon="trash"
            onClick={onRemove}
          >
            Delete campaign
          </UiButtonControl>
        </div>
      </div>
      <Tabs
        className="scale-profile__tabs rv-tabs--underline"
        value={tab}
        options={options}
        ariaLabel="Campaign details"
        onChange={(value) => {
          setTab(String(value));
          setMetric('Conversions');
        }}
      />
      <div className="scale-profile__content" role="tabpanel">
        {tab === 'Overview' && (
          <section
            className="scale-profile__section"
            role="region"
            aria-label="Last 30 Days"
          >
            <div className="scale-profile__section-heading">
              <h3>Last 30 Days</h3>
              <span>Sep 6 to Oct 5</span>
            </div>
            <div className="scale-profile__section-content">
              <div className="campaign-profile__stats">
                {detail.stats.map(([label, value, description]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <strong>{value}</strong>
                    <small
                      className={
                        (label === 'Conversions' &&
                          description.startsWith('-')) ||
                        (label === 'CPA' && description.startsWith('+'))
                          ? 'campaign-change-bad'
                          : (label === 'Conversions' &&
                                description.startsWith('+')) ||
                              (label === 'CPA' && description.startsWith('-'))
                            ? 'campaign-change-good'
                            : ''
                      }
                    >
                      {description}
                    </small>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
        {tab === 'Performance' && (
          <>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Daily Trend"
            >
              <div className="scale-profile__section-heading campaign-profile__trend-heading">
                <h3>Daily Trend</h3>
                <span>Sep 6 to Oct 5</span>
                <div className="campaign-profile__trend-controls">
                  <SegmentedSwitch
                    value={metric}
                    options={metrics}
                    role="group"
                    ariaLabel="Daily trend metric"
                    onChange={(value) => {
                      if (value === 'Conversions' || value === 'Spend')
                        setMetric(value);
                    }}
                  />
                </div>
              </div>
              <div className="scale-profile__section-content">
                <div ref={plot} />
              </div>
            </section>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Weekly Breakdown"
            >
              <div className="scale-profile__section-heading">
                <h3>Weekly Breakdown</h3>
                <span>Weeks sum to the totals</span>
              </div>
              <div className="scale-profile__section-content">
                <table
                  className="campaign-profile__table"
                  aria-label={`${row.label} weekly performance`}
                >
                  <thead>
                    <tr>
                      <th>Week</th>
                      <th>Spend</th>
                      <th>Conv.</th>
                      <th>CPA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.weeks.map((week) => {
                      const cpa = safeRatio(week.spend, week.conversions);
                      return (
                        <tr key={week.start}>
                          <td>
                            {date(week.start)} to {date(week.end)}
                          </td>
                          <td>{money(week.spend)}</td>
                          <td>{number(week.conversions)}</td>
                          <td>{cpa === null ? '–' : currency.format(cpa)}</td>
                        </tr>
                      );
                    })}
                    <tr className="campaign-profile__total">
                      <td>30 days</td>
                      <td>{money(row.spend)}</td>
                      <td>{number(row.conversions)}</td>
                      <td>
                        {detail.cpa === null
                          ? '–'
                          : currency.format(detail.cpa)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
        {tab === 'Audience' && (
          <section
            className="scale-profile__section"
            role="region"
            aria-label="Member Mix"
          >
            <div className="scale-profile__section-heading">
              <h3>Member Mix</h3>
              <span>{number(row.conversions)} conversions, last 30 days</span>
            </div>
            <div className="scale-profile__section-content">
              <div className="campaign-profile__buyer-bar">
                <i
                  style={{
                    width: `${Math.max(0, Math.min(100, row.buyers))}%`,
                  }}
                />
              </div>
              <div className="campaign-profile__buyer-row">
                <span>New members</span>
                <strong>{number(detail.buyers)}</strong>
                <small>
                  {row.conversions ? `${Math.round(row.buyers)}%` : '–'}
                </small>
              </div>
              <div className="campaign-profile__buyer-row">
                <span>Returning members</span>
                <strong>
                  {number(Math.max(0, row.conversions - detail.buyers))}
                </strong>
                <small>
                  {row.conversions ? `${Math.round(100 - row.buyers)}%` : '–'}
                </small>
              </div>
            </div>
          </section>
        )}
        {tab !== 'Performance' &&
          (tab === 'Overview' ? detail.overview : detail.audience).map(
            (section) => (
              <section
                key={section.title}
                className="campaign-profile__definitions"
                aria-label={section.title}
              >
                <small>{section.title}</small>
                <dl className="scale-profile__details">
                  {section.items.map(([name, value]) => (
                    <span key={name} style={{ display: 'contents' }}>
                      <dt>{name}</dt>
                      <dd>
                        {name === 'Owner' && value !== 'Unassigned' && (
                          <img
                            className="campaign-owner-photo"
                            src={personPortrait(value)}
                            alt=""
                          />
                        )}
                        {value}
                      </dd>
                    </span>
                  ))}
                </dl>
              </section>
            ),
          )}
      </div>
    </div>
  );
}
