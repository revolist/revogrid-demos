import type * as React from 'react';
import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import { Dropdown, Legend, SegmentedSwitch, Tabs } from '@revolist/ui/react';
import { demoColors } from '../../../../../composables/demo-colors';
import { number } from '../../../shared/workbench-values';
import { answers, euros, type Company, type Flag } from '../data/scale-up-data';
import {
  companyDetail,
  companyPeerNavigation,
  canSetCompanyStage,
  exportCompanyCsv,
} from '../scale-up-details';
import { scaleQuestions, scaleStages } from '../scale-up-editor';
import { percentChange } from '../scale-up-financials';
const tabs = ['Overview', 'Financials', 'Hiring'].map((value) => ({
  value,
  label: value,
}));
const options = answers.map((value) => ({
  value,
  label: value,
  className: `answer-${value === 'N/A' ? 'na' : value.toLowerCase()}`,
}));
const stages = scaleStages.map((value) => ({ value, label: value }));
const signed = (value: number | null, suffix = '%') =>
  value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(1)}${suffix}`;
const legend = [
  { id: 'up', label: 'Hired', color: demoColors.greenFill },
  { id: 'flat', label: 'Held', color: 'var(--rv-ui-surface-hover)' },
  { id: 'down', label: 'Shrank', color: 'var(--rv-ui-danger-surface)' },
];
export function CompanyDetails({
  company,
  index,
  count,
  provinceRank,
  onPrevious,
  onNext,
  onEdit,
  onRemove,
  onScreen,
  onStage,
}: {
  company: Company;
  index: number;
  count: number;
  provinceRank?: number;
  onPrevious: () => void;
  onNext: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onScreen: (key: Flag | 'Audited', value: string) => void;
  onStage: (value: string) => void;
}) {
  const [tab, setTab] = useState('Overview');
  const [stageError, setStageError] = useState('');
  const detail = companyDetail(company);
  const navigation = companyPeerNavigation(index, count);
  const section = (
    name: string,
    subtitle: string,
    content: React.ReactNode,
  ) => (
    <section className="scale-profile__section" role="region" aria-label={name}>
      <div className="scale-profile__section-heading">
        <h3>{name}</h3>
        <span>{subtitle}</span>
      </div>
      <div className="scale-profile__section-content">{content}</div>
    </section>
  );
  const info = [
    ['Province', company.province],
    ['City', company.city],
    ['Sector', company.sectorName],
    ['Focus', company.focus],
    ['Founded', String(company.founded)],
  ];
  return (
    <div className="scale-profile">
      <div className="scale-profile__heading">
        <div className="scale-profile__meta">
          <span className="scale-profile__id">{company.id}</span>
          <div className="scale-profile__navigation">
            <UiButtonControl
              className="rv-btn"
              type="button"
              aria-label="Previous company"
              disabled={navigation.previousDisabled}
              onClick={onPrevious}
            >
              ‹
            </UiButtonControl>
            <span>{navigation.label}</span>
            <UiButtonControl
              className="rv-btn"
              type="button"
              aria-label="Next company"
              disabled={navigation.nextDisabled}
              onClick={onNext}
            >
              ›
            </UiButtonControl>
          </div>
        </div>
        <div className="scale-profile__name">
          <span className="scale-profile__logo">
            {company.label[0].toUpperCase()}
          </span>
          <strong>{company.label}</strong>
          {company.stage && company.stage !== 'Tracked' && (
            <span
              className={`scale-profile__stage ${company.stage === 'In Talks' ? 'active' : ''}`}
            >
              {company.stage}
            </span>
          )}
        </div>
        <p className="scale-profile__location">
          <span
            className={`province-flag ${company.province.toLowerCase().replaceAll(' ', '-')}`}
            aria-hidden="true"
          />
          {company.province} • {company.city} • {company.sectorName}
        </p>
      </div>
      <Tabs
        className="scale-profile__tabs rv-tabs--underline"
        value={tab}
        options={tabs}
        ariaLabel="Company details"
        onChange={(value) => setTab(String(value))}
      />
      <div className="scale-profile__content" role="tabpanel">
        {tab === 'Overview' && (
          <>
            {section(
              'Index Score',
              'FY25 growth, margin and scale',
              <>
                <div className="scale-profile__score-top">
                  <div>
                    <strong className="scale-profile__score-value">
                      {detail.score == null
                        ? 'Not scored'
                        : detail.score.toFixed(1)}
                    </strong>
                    <small className="scale-profile__score-change">
                      {detail.score == null || detail.previousScore == null
                        ? 'New'
                        : `${detail.score - detail.previousScore >= 0 ? '↗' : '↘'} ${signed(detail.score - detail.previousScore, '')} vs FY24`}
                    </small>
                  </div>
                  <div className="scale-profile__rank">
                    {index >= 0 && (
                      <small>
                        {navigation.label} in {company.province}
                      </small>
                    )}
                    <span>#{provinceRank ?? '–'}</span>
                  </div>
                </div>
                {(
                  [
                    ['Growth', detail.components?.growth, 50],
                    ['Margin', detail.components?.margin, 30],
                    ['Scale', detail.components?.scale, 20],
                  ] as const
                ).map(([label, value, max]) => (
                  <div key={label} className="scale-profile__bar-row">
                    <span>{label}</span>
                    <progress
                      aria-label={`${label} score`}
                      value={value ?? 0}
                      max={max}
                    />
                    <strong>{value == null ? '—' : value.toFixed(1)}</strong>
                    <small>of {max}</small>
                  </div>
                ))}
              </>,
            )}
            {section(
              'Screen',
              'What the first call confirmed',
              scaleQuestions.map(([key, question]) => (
                <div key={key} className="scale-profile__screen-row">
                  <span title={question}>{question}</span>
                  <SegmentedSwitch
                    role="group"
                    className="scale-profile__screen-options"
                    itemClassName="scale-profile__answer"
                    ariaLabel={question}
                    value={
                      key === 'Audited'
                        ? company.audited
                        : company.screening[key]
                    }
                    options={options}
                    onChange={(value) => onScreen(key, String(value))}
                  />
                </div>
              )),
            )}
            {section(
              'Details',
              'Where it runs and what it does',
              <dl className="scale-profile__details">
                {info.map(([label, value]) => (
                  <span key={label} style={{ display: 'contents' }}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </span>
                ))}
                <dt>Stage</dt>
                <dd>
                  <Dropdown
                    className="rv-select"
                    source={stages}
                    value={company.stage ?? 'Tracked'}
                    config={dropdownConfig('Stage')}
                    onChange={(value) => {
                      const stage = String(value);
                      if (!canSetCompanyStage(company, stage))
                        setStageError('Clear every No in the screen first.');
                      else {
                        setStageError('');
                        onStage(stage);
                      }
                    }}
                  />
                  {stageError && (
                    <small className="scale-profile__error" role="alert">
                      {stageError}
                    </small>
                  )}
                </dd>
              </dl>,
            )}
          </>
        )}
        {tab === 'Financials' && (
          <>
            {section(
              'Revenue',
              'Three reported years',
              detail.revenue.map(([label, value, prior]) => (
                <div key={label} className="scale-profile__financial-row">
                  <span>{label}</span>
                  <progress
                    aria-label={`${label} revenue`}
                    value={value ?? 0}
                    max={detail.revenueMaximum}
                  />
                  <strong>{value == null ? '—' : euros(value)}</strong>
                  <small>
                    {prior == null ? '' : signed(percentChange(value, prior))}
                  </small>
                </div>
              )),
            )}
            {section(
              'EBITDA',
              'Earnings and margin',
              detail.earnings.map(([label, ebitda, revenue]) => (
                <div key={label} className="scale-profile__earnings-row">
                  <span>{label}</span>
                  <strong>{ebitda == null ? '—' : euros(ebitda)}</strong>
                  <small>
                    {revenue && ebitda != null
                      ? `•  ${((ebitda / revenue) * 100).toFixed(1)}% margin`
                      : ''}
                  </small>
                </div>
              )),
            )}
          </>
        )}
        {tab === 'Hiring' && (
          <>
            {section(
              'Hiring',
              'Q4 2024 to Q3 2026, one square a quarter',
              <>
                <div className="scale-profile__hiring-total">
                  <strong>
                    {company.staff == null ? 'None' : number(company.staff)}
                  </strong>
                  <small>{signed(company.staffGrowth)} in a year</small>
                </div>
                <div
                  className="scale-profile__quarters"
                  aria-label="Headcount trend by quarter"
                >
                  {detail.directions.map((direction, i) => (
                    <span
                      key={i}
                      className={
                        direction == null
                          ? 'unknown'
                          : direction > 0
                            ? 'up'
                            : direction < 0
                              ? 'down'
                              : 'flat'
                      }
                    />
                  ))}
                </div>
                <Legend label="Headcount changes" items={legend} />
              </>,
            )}
            {section(
              'By Quarter',
              'Headcount at quarter end',
              detail.quarters.map((item) => (
                <div key={item.label} className="scale-profile__financial-row">
                  <span>{item.label}</span>
                  <progress
                    aria-label={`${item.label} headcount`}
                    value={item.value ?? 0}
                    max={detail.staffMaximum}
                  />
                  <strong>
                    {item.value == null ? '—' : number(item.value)}
                  </strong>
                  <small>{item.delta == null ? '' : signed(item.delta)}</small>
                </div>
              )),
            )}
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
            onClick={() => exportCompanyCsv(company)}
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
