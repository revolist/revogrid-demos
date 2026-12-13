import { scaleSummary } from '../scale-up-summary';
import {
  companyDetail,
  companyPeerNavigation,
  canSetCompanyStage,
  exportCompanyCsv,
} from '../scale-up-details';
import {
  companyDraftError,
  companyDraftValues,
  companyScorePreview,
  updateCompanyScreen,
  createCompany,
  type CompanyDraft,
} from '../scale-up-editor';
import { scaleUpTooltip } from '../scale-up-config';
import { provincePaths, provincePathIndex } from '../scale-up-map';
import { createScaleColumns } from '../scale-up-columns';
import { mountScaleSummaryAlignment } from '../scale-up-summary-alignment';
import {
  projectScaleUps,
  scoreCompany,
  previousCompanyScore,
} from '../scale-up-projection';
import { createRecordNavigation } from '@revolist/ui/native';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Legend, RadioGroup, SegmentedSwitch } from '@revolist/ui/react';
import { createMetricProgressRow, mountTabs } from '@revolist/ui/native';
import { createDetailPanel } from '../../../../../composables/detail-panel';
import { demoColors } from '../../../../../composables/demo-colors';
import '@revolist/revogrid-pro/styles.css';
import { createSegmentedSummaryElement } from '@revolist/revogrid-pro';
import { summarizeScreening } from '../scale-up-screening';
import {
  indexScore,
  scoreComponents,
  percentChange,
  quarterDirections,
} from '../scale-up-financials';
import type { DataType } from '@revolist/revogrid';
import {
  button,
  field,
  input,
  make,
  matches,
  number,
  pct,
  removeRecord,
  select,
  total,
  type Example,
} from '../../../shared/workbench-ui';

import {
  provinces,
  flags,
  answers,
  euros,
  capital,
  createCompanies,
  type Flag,
  type Company,
} from '../data/scale-up-data';

export const scaleUpIndex: Example = {
  id: 'scale-up-index',
  title: 'Growth Explorer',
  description: 'Dutch provincial rankings and company screening for FY25',
  setup(bench) {
    bench.grid.tooltip = scaleUpTooltip;
    const companies = createCompanies();
    let provinceRanks = new Map<string, number>();
    const expanded = new Set([provinces[0]]);
    const rankBy = select(
      'Rank provinces by',
      ['Index Score', 'Revenue', 'Growth'],
      'Index Score',
      refresh,
    );
    const provinceFilter = select(
      'Province',
      ['All provinces', ...provinces],
      'All provinces',
      refresh,
    );
    const stageFilter = select(
      'Company view',
      ['All companies', 'Shortlisted or in talks'],
      'All companies',
      (value) => {
        if (value !== 'All companies') {
          companies
            .filter(
              (company) =>
                company.stage === 'Shortlisted' || company.stage === 'In Talks',
            )
            .forEach((company) => expanded.add(company.province));
        }
        refresh();
      },
    );
    const fold = button('Expand all', () => {
      if (expanded.size === provinces.length) expanded.clear();
      else provinces.forEach((province) => expanded.add(province));
      refresh();
    });
    bench.heading.append(button('Add Company', () => edit(), true));
    provinceFilter.dataset.filterDefault = 'All provinces';
    stageFilter.dataset.filterDefault = 'All companies';
    bench.toolbar.append(provinceFilter, stageFilter, fold);
    bench.onSearch(refresh);
    bench.onCompactChange(() => {
      Reflect.set(
        bench.grid,
        'stretch',
        window.matchMedia('(max-width: 650px)').matches ? 0 : 1,
      );
      refresh();
    });
    const summaryAlignment = mountScaleSummaryAlignment(
      bench.grid,
      bench.summary,
    );
    const alignSummary = summaryAlignment.align;
    bench.onDispose(summaryAlignment.destroy);
    const { columns, compactColumns } = createScaleColumns({
      companies,
      expanded,
      toggleAll: () => fold.click(),
      toggle,
      showCompany,
      showProvince,
      edit,
      openScreen: (company, flag, current) => {
        const next = select(flag, answers, current);
        bench.form(`${flag} · ${company.label}`, [field(flag, next)], () =>
          setScreen(company, flag, next.value),
        );
      },
    });
    function toggle(name: string) {
      if (expanded.has(name)) expanded.delete(name);
      else expanded.add(name);
      refresh();
    }
    refresh();

    function score(company: Company) {
      return scoreCompany(company);
    }
    function previousScore(company: Company) {
      return previousCompanyScore(company);
    }
    function refresh() {
      const compact = window.matchMedia('(max-width: 650px)').matches;
      const projection = projectScaleUps(
        companies,
        bench.currentQuery(),
        provinceFilter.value,
        stageFilter.value,
        rankBy.value,
        expanded,
        compact,
      );
      const {
        visible,
        rankings,
        provinceRanks: nextRanks,
        ranges,
        source,
        screening,
        revenue,
        currentScore,
      } = projection;
      provinceRanks = nextRanks;
      fold.textContent =
        expanded.size === provinces.length ? 'Collapse all' : 'Expand all';
      bench.stats(scaleSummary(projection));
      const rankingCard = bench.summary.children[
        rankBy.value === 'Index Score' ? 5 : 2
      ] as HTMLElement | undefined;
      if (rankingCard) {
        rankingCard.classList.add('is-ranking');
        const label = rankingCard.querySelector(':scope > span');
        label?.append(
          make(
            'span',
            rankBy.value === 'Growth' ? 'Growth ranking' : 'Ranking',
            'scale-ranking-indicator',
          ),
        );
      }
      const screenCard = bench.summary.children[1] as HTMLElement | undefined;
      if (screenCard) {
        const yes = screening.filter((value) => value === 'Yes').length;
        const no = screening.filter((value) => value === 'No').length;
        const missing = screening.filter((value) => value === 'N/A').length;
        const chart = createSegmentedSummaryElement(document, {
          label: `Screening: Yes ${yes}, No ${no}, N/A ${missing}`,
          parts: [
            { label: 'Yes', value: yes, color: demoColors.teal },
            { label: 'N/A', value: missing, color: 'var(--rv-ui-border)' },
            { label: 'No', value: no, color: demoColors.pink },
          ],
          legendOrder: [0, 2, 1],
        });
        screenCard.querySelector('small')?.replaceWith(chart);
      }
      const rank = field('Rank provinces by', rankBy);
      rank.classList.add('province-rank-filter');
      bench.summary.firstElementChild?.append(rank);
      bench.mergeCells(ranges);
      bench.render(
        compact ? compactColumns : columns,
        projection.gridRows,
        compact && visible.length ? [projection.countryRow] : [],
      );
      alignSummary();
    }

    function setScreen(
      company: Company,
      key: Flag | 'Audited',
      value: string,
      after?: () => void,
    ) {
      const change = updateCompanyScreen(company, key, value);
      refresh();
      after?.();
      bench.report(change.message, () => {
        change.undo();
        refresh();
      });
    }

    function showProvince(model: DataType) {
      const name = String(model.province);
      const content = make('div', '', 'province-details');
      const summary = make('div', '', 'province-details__summary');
      const map = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      map.setAttribute('viewBox', '0 0 84 100');
      map.setAttribute('aria-hidden', 'true');
      for (const [index, path] of provincePaths.entries()) {
        const shape = document.createElementNS(
          'http://www.w3.org/2000/svg',
          'path',
        );
        shape.setAttribute('d', path);
        if (index === provincePathIndex[name]) shape.classList.add('is-active');
        map.append(shape);
      }
      const scoreBlock = make('div');
      scoreBlock.append(
        make('span', 'Index score'),
        make(
          'strong',
          model.provinceScore == null
            ? 'Not scored'
            : Number(model.provinceScore).toFixed(1),
        ),
      );
      if (model.provinceScoreChange != null)
        scoreBlock.append(
          make(
            'small',
            `${model.provinceScoreChange >= 0 ? '+' : ''}${Number(model.provinceScoreChange).toFixed(1)} vs prior year`,
          ),
        );
      summary.append(map, scoreBlock);
      const fields = make('dl', '', 'province-details__fields');
      for (const [label, value] of [
        ['Capital', capital[name] ?? '—'],
        ['Companies', number(model.provinceCount)],
        ['Revenue', euros(Number(model.provinceRevenue))],
        ['Staff', number(model.provinceStaff)],
      ])
        fields.append(make('dt', label), make('dd', value));
      content.append(summary, fields);
      bench.details(`${name} · province overview`, [content]);
    }

    function showCompany(
      company: Company,
      active: 'Overview' | 'Financials' | 'Hiring' = 'Overview',
    ) {
      const body = make('div', '', 'scale-profile');
      const companyHeading = make('div', '', 'scale-profile__heading');
      const meta = make('div', '', 'scale-profile__meta');
      meta.append(make('span', company.id, 'scale-profile__id'));
      const peers = companies.filter(
        (item) =>
          item.province === company.province &&
          (provinceFilter.value === 'All provinces' ||
            item.province === provinceFilter.value) &&
          (stageFilter.value === 'All companies' ||
            item.stage === 'Shortlisted' ||
            item.stage === 'In Talks') &&
          matches(
            bench.currentQuery(),
            item.label,
            item.province,
            item.sector,
            item.sectorName,
          ),
      );
      const measure = (item: Company) =>
        rankBy.value === 'Revenue'
          ? item.revenue
          : rankBy.value === 'Growth'
            ? item.growth
            : score(item);
      peers.sort(
        (a, b) =>
          (measure(b) ?? -Infinity) - (measure(a) ?? -Infinity) ||
          a.label.localeCompare(b.label),
      );
      const position = peers.findIndex((peer) => peer.id === company.id);
      const peerNavigation = companyPeerNavigation(position, peers.length);
      const navigation = createRecordNavigation(document, {
        index: position,
        count: peerNavigation.count,
        label: peerNavigation.label,
        previousLabel: 'Previous company',
        nextLabel: 'Next company',
        className: 'scale-profile__navigation',
        onPrevious: () => showCompany(peers[position - 1], active),
        onNext: () => showCompany(peers[position + 1], active),
      });
      meta.append(navigation);
      const heading = make('div', '', 'scale-profile__name');
      heading.append(
        make(
          'span',
          company.label.slice(0, 1).toUpperCase(),
          'scale-profile__logo',
        ),
        make('strong', company.label),
      );
      if (company.stage && company.stage !== 'Tracked')
        heading.append(
          make(
            'span',
            company.stage,
            `scale-profile__stage ${company.stage === 'In Talks' ? 'active' : ''}`,
          ),
        );
      const location = make('p', '', 'scale-profile__location');
      const provinceFlag = make(
        'span',
        '',
        `province-flag ${company.province.toLowerCase().replaceAll(' ', '-')}`,
      );
      provinceFlag.setAttribute('aria-hidden', 'true');
      location.append(
        provinceFlag,
        document.createTextNode(
          `${company.province}  •  ${company.city}  •  ${company.sectorName}`,
        ),
      );
      companyHeading.append(meta, heading, location);
      const tabs = make('div');
      const panel = make('div', '', 'scale-profile__content');
      panel.setAttribute('role', 'tabpanel');
      const names = ['Overview', 'Financials', 'Hiring'] as const;
      panel.id = `scale-profile-panel-${company.id}`;
      const tabOptions = names.map((name) => ({
        value: name,
        label: name,
        id: `scale-profile-${company.id}-${name}`,
        ariaControls: panel.id,
      }));
      const tabProps = (value: typeof active) => ({
        value,
        options: tabOptions,
        onChange: showTab,
        ariaLabel: 'Company details',
        className: 'scale-profile__tabs rv-tabs--underline',
      });
      const tabControl = mountTabs(tabs, tabProps(active));
      const controls = [
        ...tabs.querySelectorAll<HTMLButtonElement>('[role=tab]'),
      ];
      body.append(companyHeading, tabs, panel);
      const section = (title: string, subtitle: string) => {
        const { card, body } = createDetailPanel(title, subtitle, {
          card: 'scale-profile__section',
          heading: 'scale-profile__section-heading',
          body: 'scale-profile__section-content',
        });
        panel.append(card);
        return body;
      };
      const signed = (value: number | null, suffix = '%') =>
        value == null
          ? '—'
          : `${value > 0 ? '+' : ''}${value.toFixed(1)}${suffix}`;
      let legendRoot: ReturnType<typeof createRoot> | undefined;
      const screeningRoots: ReturnType<typeof createRoot>[] = [];
      const releaseScreening = () =>
        screeningRoots.splice(0).forEach((root) => root.unmount());
      function showTab(tab: typeof active) {
        legendRoot?.unmount();
        legendRoot = undefined;
        releaseScreening();
        active = tab;
        tabControl.update(tabProps(tab));
        controls.forEach((control, index) => {
          const selected = names[index] === tab;
          control.setAttribute('aria-selected', String(selected));
          control.tabIndex = selected ? 0 : -1;
        });
        panel.setAttribute('aria-labelledby', controls[names.indexOf(tab)].id);
        panel.replaceChildren();
        if (tab === 'Overview') {
          const profile = companyDetail(company);
          const current = profile.score,
            previous = profile.previousScore,
            parts = profile.components;
          const content = section(
            'Index Score',
            'FY25 growth, margin and scale',
          );
          const top = make('div', '', 'scale-profile__score-top');
          const scoreCopy = make('div');
          const change = make('small', '', 'scale-profile__score-change');
          if (current == null || previous == null) change.textContent = 'New';
          else {
            const difference = current - previous;
            change.append(
              make(
                'span',
                `${difference >= 0 ? '↗' : '↘'} ${signed(difference, '')}`,
                difference >= 0 ? 'positive' : 'negative',
              ),
              document.createTextNode(' vs FY24'),
            );
          }
          scoreCopy.append(
            make(
              'strong',
              current == null ? 'Not scored' : current.toFixed(1),
              'scale-profile__score-value',
            ),
            change,
          );
          const rank = make('div', '', 'scale-profile__rank');
          if (position >= 0) {
            rank.append(
              make('small', `${peerNavigation.label} in ${company.province}`),
            );
          }
          rank.append(
            make('span', `#${provinceRanks.get(company.province) ?? '–'}`),
          );
          top.append(scoreCopy, rank);
          content.append(top);
          for (const [label, value, max] of [
            ['Growth', parts?.growth, 50],
            ['Margin', parts?.margin, 30],
            ['Scale', parts?.scale, 20],
          ] as const) {
            content.append(
              createMetricProgressRow(document, {
                label,
                meterLabel: `${label} score`,
                value: value ?? null,
                maximum: max,
                formattedValue: value == null ? '—' : value.toFixed(1),
                detail: `of ${max}`,
                className: 'scale-profile__bar-row',
              }),
            );
          }
          const screening = section('Screen', 'What the first call confirmed');
          for (const [key, question] of [
            ['Founder', 'Founder still leads it'],
            ['Exports', 'A quarter of sales abroad'],
            ['Raising', 'Open to a round in 12 months'],
            ['Audited', 'Audited FY25 accounts'],
          ] as const) {
            const row = make('div', '', 'scale-profile__screen-row');
            const label = make('span', question);
            label.title = question;
            row.append(label);
            const group = make('div');
            const selected =
              key === 'Audited' ? company.audited : company.screening[key];
            const root = createRoot(group);
            screeningRoots.push(root);
            root.render(
              createElement(SegmentedSwitch, {
                role: 'group',
                ariaLabel: question,
                className: 'scale-profile__screen-options',
                itemClassName: 'scale-profile__answer',
                value: selected,
                options: answers.map((answer) => ({
                  value: answer,
                  label: answer,
                  className: `answer-${answer === 'N/A' ? 'na' : answer.toLowerCase()}`,
                })),
                onChange: (answer: string | number) => {
                  if (typeof answer === 'string')
                    setScreen(company, key, answer, () =>
                      showCompany(company, 'Overview'),
                    );
                },
              }),
            );
            row.append(group);
            screening.append(row);
          }
          const details = section('Details', 'Where it runs and what it does');
          const list = make('dl', '', 'scale-profile__details');
          for (const [label, value] of [
            ['Province', company.province],
            ['City', company.city],
            ['Sector', company.sectorName],
            ['Focus', company.focus],
            ['Founded', String(company.founded)],
          ])
            list.append(make('dt', label), make('dd', value));
          const stage = select(
            'Stage',
            ['Tracked', 'Shortlisted', 'In Talks', 'Passed'],
            company.stage ?? 'Tracked',
          );
          const stageError = make('small', '', 'scale-profile__error');
          stageError.setAttribute('role', 'alert');
          stage.onchange = () => {
            if (!canSetCompanyStage(company, stage.value)) {
              stage.value = company.stage ?? 'Tracked';
              stageError.textContent = 'Clear every No in the screen first.';
              return;
            }
            const previousStage = company.stage;
            company.stage = stage.value;
            refresh();
            showCompany(company, 'Overview');
            bench.report(`Moved to ${stage.value}.`, () => {
              company.stage = previousStage;
              refresh();
            });
          };
          const stageValue = make('dd');
          stageValue.append(stage, stageError);
          list.append(make('dt', 'Stage'), stageValue);
          details.append(list);
        } else if (tab === 'Financials') {
          const revenue = section('Revenue', 'Three reported years');
          const values: [string, number | null, number | null][] = [
            ['FY23', company.priorRevenue, null],
            ['FY24', company.previousRevenue, company.priorRevenue],
            ['FY25', company.revenue, company.previousRevenue],
          ];
          const maximum = Math.max(1, ...values.map(([, value]) => value ?? 0));
          for (const [label, value, previous] of values) {
            const delta =
              previous == null ? null : percentChange(value, previous);
            revenue.append(
              createMetricProgressRow(document, {
                label,
                meterLabel: `${label} revenue`,
                value,
                maximum,
                formattedValue: value == null ? '—' : euros(value),
                detail:
                  delta == null
                    ? ''
                    : `${delta >= 0 ? '↗' : '↘'} ${signed(delta)}`,
                detailClassName:
                  delta == null ? '' : delta >= 0 ? 'positive' : 'negative',
                className: 'scale-profile__financial-row',
              }),
            );
          }
          const earnings = section('EBITDA', 'Earnings and margin');
          for (const [label, ebitda, rev] of [
            ['FY24', company.previousEbitda, company.previousRevenue],
            [
              'FY25',
              company.margin == null
                ? null
                : (company.revenue * company.margin) / 100,
              company.revenue,
            ],
          ] as const) {
            const row = make('div', '', 'scale-profile__earnings-row');
            row.append(
              make('span', label),
              make('strong', ebitda == null ? '—' : euros(ebitda)),
              make(
                'small',
                rev && ebitda != null
                  ? `•  ${((ebitda / rev) * 100).toFixed(1)}% margin`
                  : '',
              ),
            );
            earnings.append(row);
          }
        } else {
          const hiring = section(
            'Hiring',
            'Q4 2024 to Q3 2026, one square a quarter',
          );
          const heading = make('div', '', 'scale-profile__hiring-total');
          heading.append(
            make(
              'strong',
              company.staff == null ? 'None' : number(company.staff),
            ),
            make('small', `${signed(company.staffGrowth)} in a year`),
          );
          hiring.append(heading);
          const track = make('div', '', 'scale-profile__quarters');
          for (const direction of quarterDirections(company.staffSeries))
            track.append(
              make(
                'span',
                '',
                direction == null
                  ? 'unknown'
                  : direction > 0
                    ? 'up'
                    : direction < 0
                      ? 'down'
                      : 'flat',
              ),
            );
          track.setAttribute('aria-label', 'Headcount trend by quarter');
          const legend = make('div');
          legendRoot = createRoot(legend);
          legendRoot.render(
            createElement(Legend, {
              label: 'Headcount changes',
              items: [
                { id: 'up', label: 'Hired', color: demoColors.greenFill },
                {
                  id: 'flat',
                  label: 'Held',
                  color: 'var(--rv-ui-surface-hover)',
                },
                {
                  id: 'down',
                  label: 'Shrank',
                  color: 'var(--rv-ui-danger-surface)',
                },
              ],
            }),
          );
          hiring.append(track, legend);
          const quarters = section('By Quarter', 'Headcount at quarter end');
          const labels = [
            'Q3 2024',
            'Q4 2024',
            'Q1 2025',
            'Q2 2025',
            'Q3 2025',
            'Q4 2025',
            'Q1 2026',
            'Q2 2026',
            'Q3 2026',
          ];
          const maximum = Math.max(
            1,
            ...company.staffSeries.map((value) => value ?? 0),
          );
          for (
            let index = company.staffSeries.length - 1;
            index >= 0;
            index--
          ) {
            const value = company.staffSeries[index];
            const prior = index ? company.staffSeries[index - 1] : null;
            const delta = index ? percentChange(value, prior) : null;
            quarters.append(
              createMetricProgressRow(document, {
                label: labels[index],
                meterLabel: `${labels[index]} headcount`,
                value,
                maximum,
                formattedValue: value == null ? '—' : number(value),
                detail:
                  delta == null
                    ? ''
                    : `${delta >= 0 ? '↗' : '↘'} ${signed(delta)}`,
                detailClassName:
                  delta == null ? '' : delta >= 0 ? 'positive' : 'negative',
                className: 'scale-profile__financial-row',
              }),
            );
          }
        }
      }

      showTab(active);
      const extra = make('div', '', 'scale-profile__footer-extra');
      const remove = button('Delete', () =>
        removeRecord(bench, companies, company, company.label, refresh),
      );
      remove.classList.add('rv-btn-danger', 'scale-profile__delete');
      remove.dataset.icon = 'trash';
      const exportButton = button('Export CSV', () => {
        exportCompanyCsv(company);
      });
      exportButton.dataset.icon = 'download';
      extra.append(remove, exportButton);
      bench.form(
        company.label,
        [body],
        () => {
          edit(company, true);
          return false;
        },
        extra,
        'Edit',
        () => {
          releaseScreening();
          legendRoot?.unmount();
          tabControl.destroy();
        },
        {
          cancel: false,
          submit: { icon: 'edit' },
          close: { label: 'Close', className: 'scale-drawer-close' },
        },
      );
    }

    function edit(company?: Company, fromView = false) {
      const name = input('Company name', company?.label);
      name.required = true;
      const city = input('City', company?.city);
      city.required = true;
      const focus = input('Focus', company?.focus);
      const founded = input(
        'Founded',
        company ? String(company.founded) : '',
        'number',
      );
      founded.required = true;
      founded.min = '1900';
      founded.max = '2026';
      founded.step = '1';
      const province = select(
        'Province',
        provinces,
        company?.province ?? 'Utrecht',
      );
      const sector = select(
        'Sector',
        [
          'Energy',
          'Food & Agri',
          'Health',
          'Industrial',
          'Logistics',
          'Mobility',
          'Software',
          'Water & Marine',
        ],
        company?.sectorName ?? 'Software',
      );
      const stage = select(
        'Stage',
        ['Tracked', 'Shortlisted', 'In Talks', 'Passed'],
        company?.stage ?? 'Tracked',
      );
      const revenue24 = input(
        'Revenue FY24',
        company?.previousRevenue == null
          ? ''
          : String(company.previousRevenue / 1_000_000),
        'number',
      );
      revenue24.min = '0.1';
      revenue24.step = '0.1';
      const revenue25 = input(
        'Revenue FY25',
        company ? String(company.revenue / 1_000_000) : '',
        'number',
      );
      revenue25.min = '0.1';
      revenue25.step = '0.1';
      revenue25.required = true;
      const ebitda25 = input(
        'EBITDA FY25',
        company?.margin == null
          ? ''
          : String(
              Math.round(
                ((company.revenue * company.margin) / 100 / 1_000_000) * 10,
              ) / 10,
            ),
        'number',
      );
      ebitda25.step = '0.1';
      ebitda25.required = true;
      const staff = input(
        'Staff',
        company?.staff == null ? '' : String(company.staff),
        'number',
      );
      staff.min = '1';
      staff.step = '1';
      const groups = new Map<Flag | 'Audited', string>();
      const choiceRoots: ReturnType<typeof createRoot>[] = [];
      const checks = make('div', '', 'scale-edit__checks');
      for (const [key, question] of [
        ['Founder', 'Founder still leads it'],
        ['Exports', 'A quarter of sales abroad'],
        ['Raising', 'Open to a round in 12 months'],
        ['Audited', 'Audited FY25 accounts'],
      ] as const) {
        groups.set(
          key,
          key === 'Audited'
            ? (company?.audited ?? 'N/A')
            : (company?.screening[key] ?? 'N/A'),
        );
        const host = make('div');
        const root = createRoot(host);
        choiceRoots.push(root);
        const render = () =>
          root.render(
            createElement(RadioGroup, {
              label: question,
              name: `company-check-${key}`,
              className: 'scale-edit__check',
              value: groups.get(key)!,
              options: answers.map((answer) => ({
                value: answer,
                label: answer,
              })),
              onChange: (answer: string | number) => {
                if (typeof answer === 'string') {
                  groups.set(key, answer);
                  render();
                }
              },
            }),
          );
        render();
        checks.append(host);
      }
      const scorePreview = make('p', '', 'scale-score-preview');
      const formValues = (): CompanyDraft => ({
        label: name.value,
        city: city.value,
        focus: focus.value,
        founded: founded.value,
        province: province.value,
        sectorName: sector.value,
        stage: stage.value,
        revenue24: revenue24.value,
        revenue25: revenue25.value,
        ebitda25: ebitda25.value,
        staff: staff.value,
        answers: Object.fromEntries(groups) as CompanyDraft['answers'],
      });
      const updatePreview = () => {
        const value = companyScorePreview(formValues());
        scorePreview.textContent =
          value == null
            ? 'Not scored until FY24 and FY25'
            : `Index score ${value.toFixed(1)}`;
      };
      for (const control of [revenue24, revenue25, ebitda25])
        control.addEventListener('input', updatePreview);
      updatePreview();
      const body = make('div', '', 'scale-edit');
      body.append(
        make('p', company?.id ?? 'New company', 'scale-edit__subtitle'),
      );
      const pair = (first: HTMLElement, second: HTMLElement) => {
        const row = make('div', '', 'scale-edit__pair');
        row.append(first, second);
        return row;
      };
      const moneyField = (
        label: string,
        control: HTMLInputElement,
        hint = '',
      ) => {
        const wrapped = field(label, control);
        const box = make('div', '', 'scale-edit__money');
        box.append(make('span', '€'), control, make('span', 'M'));
        wrapped.append(box);
        if (hint) wrapped.append(make('small', hint));
        return wrapped;
      };
      const staffField = field('Staff', staff);
      staffField.append(make('small', 'Headcount at the end of Q3 2026.'));
      const error = make('p', '', 'scale-profile__error');
      error.setAttribute('role', 'alert');
      error.hidden = true;
      body.append(
        field('Name', name),
        pair(field('Province', province), field('City', city)),
        pair(field('Sector', sector), field('Focus', focus)),
        pair(field('Founded', founded), field('Stage', stage)),
        pair(
          moneyField(
            'Revenue FY24',
            revenue24,
            'Leave empty for a first year.',
          ),
          moneyField('Revenue FY25', revenue25),
        ),
        pair(
          moneyField('EBITDA FY25', ebitda25, 'A loss is negative.'),
          staffField,
        ),
        checks,
        scorePreview,
        error,
      );
      const extra =
        fromView && company
          ? button('Back', () => showCompany(company))
          : undefined;
      bench.form(
        company ? 'Edit Company' : 'Add Company',
        [body],
        () => {
          const form = formValues();
          const message = companyDraftError(form, companies, company);
          if (message) {
            error.textContent = message;
            error.hidden = false;
            return false;
          }
          const draft = companyDraftValues(form, company);
          if (company) {
            const previous = structuredClone(company);
            Object.assign(company, draft);
            expanded.add(province.value);
            refresh();
            bench.report('Company saved.', () => {
              Object.assign(company, previous);
              refresh();
            });
            if (fromView) {
              showCompany(company);
              return false;
            }
          } else {
            const created = createCompany(form, companies);
            companies.push(created);
            expanded.add(province.value);
            refresh();
            bench.report('Company created.', () => {
              const index = companies.indexOf(created);
              if (index >= 0) companies.splice(index, 1);
              refresh();
            });
            showCompany(created);
            return false;
          }
          return true;
        },
        extra,
        company ? 'Save Changes' : 'Create Company',
        () => choiceRoots.forEach((root) => root.unmount()),
        { close: { label: 'Close', className: 'scale-drawer-close' } },
      );
    }
  },
};
