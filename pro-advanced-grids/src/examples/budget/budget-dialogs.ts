import { createSegmentedBarElement } from '../../shared/segmented-bar';
import hoursIcon from '@fortawesome/fontawesome-free/svgs/solid/clock.svg?raw';
import licenseIcon from '@fortawesome/fontawesome-free/svgs/solid/key.svg?raw';
import feeIcon from '@fortawesome/fontawesome-free/svgs/solid/file-invoice-dollar.svg?raw';
import {
  createControl,
  createLegendElement,
  createNumberStepperElement,
  mountTabs,
} from '@revolist/ui/native';
import { createDetailPanel } from '../../../../composables/detail-panel';
import { demoColors } from '../../../../composables/demo-colors';
import { demoPortrait } from '../../../../composables/demo-portraits';
import { createChartHost } from '@revolist/charts/core';
import { createAreaLineChart } from '@revolist/charts/area-line';
import { createColumnLineChart } from '@revolist/charts/column-line';
import { calendarField } from '../../shared/ui-calendar-field';
import {
  planAmount,
  partsAmount,
  primaryBasis,
  type BudgetParts,
  type BudgetPlan,
} from './budget-components';
import {
  availableDecisions,
  previewDecision,
  type BudgetDecision,
} from './budget-decisions';
import { budgetLineTotals } from './budget-math';
import { budgetBurn, weeklyBudget } from './budget-weekly';
import { projectedFinish } from './budget-schedule';
import { button, field, input, select } from '../../shared/workbench-controls';
import { make, money, total } from '../../shared/workbench-values';
import type { Workbench, WorkbenchFormHandle } from '../../shared/workbench-ui';
import { workstreams, decisions, vendors, type Line } from './budget-model';

export function createBudgetDialogs(
  bench: Pick<Workbench, 'form' | 'report'>,
  rows: Line[],
  expanded: Set<string>,
  state: { reserve: number; nextLine: number; groupBy: () => string },
  refresh: () => void,
) {
  type LineTab = 'Overview' | 'Decision' | 'Activity';
  const dateFromOffset = (days: number) =>
    new Date(Date.UTC(2026, 7, 1 + days));
  const shortDate = (date: Date) =>
    date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  const dateLabel = (iso: string) => shortDate(new Date(`${iso}T00:00:00Z`));
  const signed = (value: number) =>
    `${value < 0 ? '−' : value > 0 ? '+' : ''}${money(Math.abs(value))}`;
  function showLine(row: Line, active: LineTab = 'Overview') {
    const body = make('div', '', 'scale-profile budget-profile');
    const head = make('div', '', 'budget-profile__heading');
    const label = make('div', '', 'budget-profile__title');
    const totals = budgetLineTotals(row);
    const status =
      row.lineStatus === 'done'
        ? 'Done'
        : row.lineStatus === 'inProgress'
          ? 'In Progress'
          : 'Not Started';
    const lineIcon = make('span', '', 'budget-profile__icon');
    lineIcon.setAttribute('aria-hidden', 'true');
    lineIcon.innerHTML =
      row.unit === 'Hours'
        ? hoursIcon
        : row.unit === 'Licenses'
          ? licenseIcon
          : feeIcon;
    label.append(
      lineIcon,
      make('strong', row.label),
      make('span', status, 'budget-profile__status'),
    );
    head.append(label, make('small', `${row.stream}, ${row.vendor}`));
    const tabs = make('div', '', 'budget-profile__switch');
    const panel = make('div', '', 'scale-profile__content');
    panel.setAttribute('role', 'tabpanel');
    panel.id = `budget-panel-${row.id}`;
    const names: LineTab[] = ['Overview', 'Decision', 'Activity'];
    const tabId = (name: LineTab) => `budget-${row.id}-${name}`;
    const tabOptions = names.map((name) => ({
      value: name,
      label: name,
      id: tabId(name),
      ariaControls: panel.id,
    }));
    const switchProps = (value: LineTab) => ({
      value,
      options: tabOptions,
      role: 'tablist' as const,
      ariaLabel: 'Budget details',
      onChange: (next: LineTab) => renderTab(next),
    });
    const tabControl = mountTabs(tabs, switchProps(active));
    const renderSwitch = (value: LineTab) =>
      tabControl.update(switchProps(value));
    body.append(head, tabs, panel);
    const availability = availableDecisions(row);
    let choice: BudgetDecision | null = availability.Adjust
      ? 'Adjust'
      : availability.Cover
        ? 'Cover'
        : null;
    const quantities = {
      hours: input('Hours Left', String(row.leftParts.hours), 'number'),
      qty: input(
        row.plan.unit === 'seats' ? 'Seats Left' : 'Months Left',
        String(row.leftParts.qty),
        'number',
      ),
      fixed: input('Fee Left', String(row.leftParts.fixed), 'number'),
    };
    for (const control of Object.values(quantities)) {
      control.min = '0';
      control.step = 'any';
    }
    const draftParts = (): BudgetParts => ({
      hours:
        quantities.hours.value === '' ? NaN : Number(quantities.hours.value),
      qty: quantities.qty.value === '' ? NaN : Number(quantities.qty.value),
      fixed:
        quantities.fixed.value === '' ? NaN : Number(quantities.fixed.value),
    });
    const note = createControl(document, 'textarea');
    note.setAttribute('aria-label', `Note to ${row.vendor}`);
    note.placeholder = 'What changed, if anything';
    note.maxLength = 240;
    const error = make('p', '', 'scale-profile__error');
    error.setAttribute('role', 'alert');
    error.hidden = true;
    const section = (title: string, subtitle: string) => {
      const { card, body } = createDetailPanel(title, subtitle, {
        card: 'scale-profile__section',
        heading: 'scale-profile__section-heading',
        body: 'scale-profile__section-content',
      });
      panel.append(card);
      return body;
    };
    let form: WorkbenchFormHandle | undefined;
    const changeAuthor = (id: string) =>
      (
        ({
          noah: 'Noah Brennan',
          amara: 'Maya Bennett',
          sana: 'Sana Qureshi',
          mei: 'Mei Chen',
          rosa: 'Rosa Delgado',
          ines: 'Nia Bennett',
        }) as Record<string, string>
      )[id] ?? id;
    const setFooter = () =>
      form?.setSubmit({
        label:
          active === 'Overview'
            ? 'Decide'
            : active === 'Decision'
              ? 'Save Decision'
              : 'Edit Line',
        icon:
          active === 'Overview'
            ? 'trend'
            : active === 'Decision'
              ? 'check'
              : 'edit',
        disabled: active === 'Decision' && !choice,
      });
    const upcoming = row.activity.filter((entry) => entry.id.includes('-u'));
    const billed = row.activity.filter((entry) => !entry.id.includes('-u'));
    const finish = projectedFinish(row),
      daysLate = Math.max(0, finish - row.plannedEnd);
    function renderChart(container: HTMLElement, threeMonths = false) {
      const model = budgetBurn(row, threeMonths),
        data = model.visible;
      const wrapper = make('div', '', 'budget-profile__chart');
      const legend = createLegendElement(document, {
        label: 'Budget chart key',
        className: 'budget-profile__chart-legend',
        items: [
          { id: 'planned', label: 'Planned', color: demoColors.purple },
          ...(data.some((point) => point.actual !== null)
            ? [{ id: 'actual', label: 'Actual', color: demoColors.teal }]
            : []),
          ...(data.some((point) => point.forecast !== null)
            ? [
                {
                  id: 'forecast',
                  label: 'Forecast',
                  color: demoColors.pink,
                  marker: 'dashed' as const,
                },
              ]
            : []),
          {
            id: 'limit',
            label: 'Budget limit',
            color: 'var(--rv-ui-text-muted)',
            marker: 'dashed' as const,
          },
        ],
      });
      if (model.points.length > 13) {
        const range = make('div', '', 'budget-profile__chart-range');
        range.setAttribute('role', 'group');
        range.setAttribute('aria-label', 'Chart range');
        const all = button('All', () => {
          container.replaceChildren();
          renderChart(container, false);
        });
        const three = button('3M', () => {
          container.replaceChildren();
          renderChart(container, true);
        });
        all.setAttribute('aria-pressed', String(!threeMonths));
        three.setAttribute('aria-pressed', String(threeMonths));
        range.append(all, three);
        legend.append(range);
      }
      wrapper.append(legend);
      const maximum = Math.max(
        1,
        model.budget,
        ...data.flatMap((point) => [
          point.planned,
          point.actual ?? 0,
          point.forecast ?? 0,
        ]),
      );
      const increments = [
        100, 200, 250, 1000, 2000, 3000, 4000, 5000, 10000, 15000, 20000,
      ];
      const tick =
        increments.find((value) => value * 4 >= maximum) ??
        Math.ceil(maximum / 80000) * 20000;
      const label = `${row.label}: planned, actual and forecast against a ${money(model.budget)} budget`;
      const chartData = data.map((point) => ({
        ...point,
        dateLabel: shortDate(dateFromOffset(point.day - 4)),
      }));
      const chart = createChartHost(document, {
        mount: (container, signal) => {
          const styles = getComputedStyle(container);
          const surface = styles.getPropertyValue('--rv-ui-surface').trim();
          const border = styles.getPropertyValue('--rv-ui-border').trim();
          const muted = styles.getPropertyValue('--rv-ui-text-muted').trim();
          const references: NonNullable<
            Parameters<typeof createAreaLineChart>[0]['annotations']
          >['references'] = [
            {
              id: 'budget',
              kind: 'line',
              axis: 'primary',
              value: model.budget,
              color: muted,
              lineDash: 'dash',
            },
            ...(data.some((point) => point.day === model.current)
              ? [
                  {
                    id: 'today',
                    kind: 'line' as const,
                    axis: 'category' as const,
                    at: {
                      scale: 'category' as const,
                      path: [{ field: 'day', value: model.current }],
                    },
                    color: demoColors.purpleLight,
                    lineDash: 'dash' as const,
                  },
                ]
              : []),
          ];
          return createAreaLineChart({
            container,
            signal,
            data: chartData,
            mapping: {
              category: { field: 'day', label: 'dateLabel' },
              series: [
                { field: 'planned', label: 'Planned' },
                { field: 'actual', label: 'Actual' },
                { field: 'forecast', label: 'Forecast' },
              ],
            },
            presentation: { legendPosition: 'none' },
            axes: {
              x: { lineColor: surface },
              y: {
                min: 0,
                max: tick * 4,
                tickValues: [0, tick, tick * 2, tick * 3, tick * 4],
                lineColor: surface,
              },
            },
            annotations: { references },
            seriesOverrides: {
              planned: {
                type: 'area',
                color: demoColors.purple,
                fillOpacity: 0.12,
                lineWidth: 1.5,
                markerSize: 2,
              },
              actual: {
                type: 'area',
                color: demoColors.teal,
                fillOpacity: 0.12,
                lineWidth: 1.5,
                markerSize: 2,
              },
              forecast: {
                type: 'line',
                color: demoColors.pink,
                lineWidth: 1.5,
                lineDash: 'dash',
                markers: false,
              },
            },
            rendererOptions: {
              minimumSize: { width: 1, height: 1 },
              theme: { grid: border, foreground: muted, muted },
              labels: {
                formatter: ({ kind, axis, value, defaultText }) =>
                  kind === 'axisTick' &&
                  axis === 'y' &&
                  typeof value === 'number'
                    ? value >= 1000
                      ? `$${Math.round(value / 1000)}k`
                      : money(value)
                    : defaultText,
              },
            },
          });
        },
        onError: (_error, container) => {
          container.textContent = 'Chart unavailable';
        },
      });
      chart.className = 'budget-profile__shared-chart';
      chart.setAttribute('role', 'group');
      chart.setAttribute('aria-label', label);
      wrapper.append(chart);
      container.append(wrapper);
    }
    function renderDecisionChart() {
      const peers = rows.filter((item) => item.stream === row.stream);
      const spend = weeklyBudget(peers, row.id, 'spend'),
        hours = weeklyBudget(peers, row.id, 'hours');
      const card = make('section', '', 'budget-profile__weekly');
      card.setAttribute('aria-label', `${row.stream} weekly spend`);
      const header = make('div', '', 'budget-profile__weekly-head');
      header.setAttribute('role', 'group');
      header.setAttribute('aria-label', 'Chart measure');
      const chart = make('div', '', 'budget-profile__weekly-chart');
      let measure: 'spend' | 'hours' = 'spend';
      const hasHours = hours.points.some(
        (point) => point.billed + point.ahead > 0,
      );
      const choices = (hasHours ? ['spend', 'hours'] : ['spend']) as (
        'spend' | 'hours'
      )[];
      const controls = choices.map((key) => {
        const data = key === 'spend' ? spend : hours;
        const control = button('', () => render(key));
        control.append(
          make('small', `${row.stream} ${key === 'spend' ? 'Spend' : 'Hours'}`),
        );
        const value = make(
          'strong',
          data.pace === null
            ? 'Not Started'
            : key === 'spend'
              ? money(data.pace)
              : `${Math.round(data.pace)} h`,
        );
        if (data.pace !== null) value.append(make('small', ' per week'));
        control.append(value);
        header.append(control);
        return control;
      });
      const render = (key: 'spend' | 'hours') => {
        measure = key;
        controls.forEach((control, index) =>
          control.setAttribute('aria-pressed', String(choices[index] === key)),
        );
        chart.replaceChildren();
        const data = (key === 'spend' ? spend : hours).visible;
        if (!data.length) {
          chart.append(make('p', 'No spending yet.', 'budget-profile__muted'));
          return;
        }
        const candidates =
          key === 'spend'
            ? [50, 100, 200, 250, 1000, 2000, 3000, 4000, 5000, 10000, 20000]
            : [1, 2, 5, 10, 15, 20, 25, 50, 100, 200];
        const maximum = Math.max(
          1,
          ...data.map((point) => point.billed + point.ahead),
        );
        const tick =
          candidates.find((value) => value * 4 >= maximum) ??
          Math.ceil(maximum / 4 / candidates[candidates.length - 1]) *
            candidates[candidates.length - 1];
        const points = data.map((point) => ({
          ...point,
          dateLabel: shortDate(dateFromOffset(point.day - 4)),
        }));
        const weekly = createChartHost(document, {
          mount: (container, signal) => {
            const styles = getComputedStyle(container);
            const surface = styles.getPropertyValue('--rv-ui-surface').trim();
            const border = styles.getPropertyValue('--rv-ui-border').trim();
            const muted = styles.getPropertyValue('--rv-ui-text-muted').trim();
            const text = styles.getPropertyValue('--rv-ui-text').trim();
            return createColumnLineChart({
              container,
              signal,
              data: points,
              mapping: {
                category: { field: 'day', label: 'dateLabel' },
                series: [
                  { field: 'billed', label: 'Actual' },
                  { field: 'ahead', label: 'Forecast' },
                  { field: 'line', label: row.label },
                ],
              },
              presentation: { legendPosition: 'none' },
              axes: {
                x: { lineColor: surface },
                y: {
                  min: 0,
                  max: tick * 4,
                  tickValues: [0, tick, tick * 2, tick * 3, tick * 4],
                  lineColor: surface,
                },
              },
              annotations: {
                references: data.some((point) => point.day === 90)
                  ? [
                      {
                        id: 'today',
                        kind: 'line',
                        axis: 'category',
                        at: {
                          scale: 'category',
                          path: [{ field: 'day', value: 90 }],
                        },
                        color: muted,
                      },
                    ]
                  : [],
              },
              seriesOverrides: {
                billed: {
                  type: 'column',
                  stackGroup: 'spend',
                  color: demoColors.purple,
                },
                ahead: {
                  type: 'column',
                  stackGroup: 'spend',
                  color: demoColors.purpleLight,
                },
                line: {
                  type: 'line',
                  color: text,
                  lineDash: 'dash',
                  lineWidth: 1.4,
                  markers: false,
                },
              },
              rendererOptions: {
                minimumSize: { width: 1, height: 1 },
                theme: { grid: border, foreground: muted, muted },
                labels: {
                  formatter: ({ kind, axis, value, defaultText }) =>
                    kind === 'axisTick' &&
                    axis === 'y' &&
                    typeof value === 'number'
                      ? key === 'spend'
                        ? value >= 1000
                          ? `$${Math.round(value / 1000)}k`
                          : money(value)
                        : String(value)
                      : defaultText,
                },
                datumStyle: ({ series }) =>
                  series.id === 'billed' || series.id === 'ahead'
                    ? {
                        fill: {
                          type: 'linearGradient',
                          direction: 'vertical',
                          stops: [
                            {
                              offset: 0,
                              color: demoColors.purple,
                              opacity: series.id === 'billed' ? 0.24 : 0.1,
                            },
                            {
                              offset: 1,
                              color: demoColors.purple,
                              opacity: 0.02,
                            },
                          ],
                        },
                      }
                    : undefined,
              },
            });
          },
          onError: (_error, container) => {
            container.textContent = 'Chart unavailable';
          },
        });
        weekly.className = 'budget-profile__weekly-host';
        weekly.setAttribute('role', 'group');
        weekly.setAttribute(
          'aria-label',
          `${row.stream} ${key} by week, actual and forecast, ${row.label} dashed`,
        );
        chart.append(weekly);
        const legend = createLegendElement(document, {
          label: 'Weekly chart key',
          className: 'budget-profile__weekly-legend',
          items: [
            { id: 'actual', label: 'Actual', color: demoColors.purple },
            {
              id: 'forecast',
              label: 'Forecast',
              color: demoColors.purpleLight,
            },
            {
              id: 'line',
              label: 'This line',
              color: 'var(--rv-ui-text)',
              marker: 'dashed',
            },
            {
              id: 'today',
              label: 'Today',
              color: 'var(--rv-ui-text-muted)',
              marker: 'line',
            },
          ],
        });
        chart.append(legend);
      };
      card.append(header, chart);
      render(measure);
      return card;
    }
    function renderTab(tab: LineTab) {
      active = tab;
      renderSwitch(tab);
      panel.replaceChildren();
      panel.setAttribute('aria-labelledby', tabId(tab));
      setFooter();
      if (tab === 'Overview') {
        const spend = make('section', '', 'budget-profile__spend');
        spend.setAttribute('aria-label', 'Spend');
        const top = make('div', '', 'budget-profile__spend-top');
        top.append(
          make('span', 'Spend'),
          make(
            'small',
            daysLate
              ? `Finish ${shortDate(dateFromOffset(finish))}, ${daysLate} days late`
              : `Finish ${shortDate(dateFromOffset(finish))}`,
            daysLate ? 'late' : '',
          ),
        );
        const main = make('div', '', 'budget-profile__spend-value');
        main.append(
          make('strong', money(totals.actual)),
          make(
            'span',
            `${totals.budget ? `${totals.forecast > totals.budget ? '+' : ''}${Math.round((totals.forecast / totals.budget - 1) * 100)}%` : '–'} vs. budget`,
            totals.delta < 0 ? 'over' : '',
          ),
        );
        const max = Math.max(1, totals.budget, totals.forecast);
        const bar = createSegmentedBarElement(document, {
          label: `Spend ${money(totals.actual)}, forecast ${money(totals.forecast)}, budget ${money(totals.budget)}`,
          total: max,
          parts: [
            {
              value: Math.max(0, Math.min(max, totals.actual)),
              color: demoColors.purple,
            },
            {
              value: Math.max(
                0,
                Math.min(totals.forecast, totals.budget) - totals.actual,
              ),
              color: demoColors.purpleLight,
            },
            {
              value: Math.max(0, totals.forecast - totals.budget),
              color: demoColors.pink,
            },
          ],
        });
        bar.classList.add('budget-profile__spend-bar');
        const summary = make('p', '', 'budget-profile__spend-summary');
        summary.append(
          document.createTextNode(
            `${Math.round(totals.spent ?? 0)}% of ${money(totals.budget)} spent, forecast `,
          ),
          make('span', money(totals.forecast), totals.delta < 0 ? 'over' : ''),
        );
        const keys = createLegendElement(document, {
          label: 'Spend breakdown',
          className: 'budget-profile__spend-legend',
          items: [
            {
              id: 'actual',
              label: 'Actual',
              color: demoColors.purple,
              visible: totals.actual > 0,
            },
            {
              id: 'forecast',
              label: 'Forecast',
              color: demoColors.purpleLight,
              visible: totals.forecast > totals.actual,
            },
            {
              id: 'over',
              label: 'Over',
              color: demoColors.pink,
              visible: totals.delta < 0,
            },
            {
              id: 'budget',
              label: 'Budget',
              color: 'var(--rv-ui-surface-hover)',
              visible: totals.forecast !== totals.budget,
            },
          ].filter((item) => item.visible),
        });
        spend.append(top, main, summary, bar, keys);
        panel.append(spend);
        const chart = section(
          'Budget vs Forecast',
          'Planned, actual and forecast to date',
        );
        const graph = make('div');
        renderChart(graph);
        chart.append(graph);
        if (totals.delta < 0) {
          const warning = make('div', '', 'budget-profile__warning');
          const icon = make('span', '⚠', 'budget-profile__warning-icon');
          icon.setAttribute('aria-hidden', 'true');
          const copy = make('span');
          copy.append(
            make('strong', `Forecast is ${money(-totals.delta)} over budget.`),
            document.createTextNode(
              ' Cover it from contingency or adjust what is left.',
            ),
          );
          warning.append(
            icon,
            copy,
            button('Decide ›', () => renderTab('Decision')),
          );
          chart.append(warning);
        }
        const peers = rows.filter(
          (item) => item !== row && item.vendor === row.vendor,
        );
        const same = section(
          'Same Vendor',
          `${peers.length} other lines, forecast and balance`,
        );
        if (!peers.length)
          same.append(
            make(
              'p',
              'No other lines for this vendor.',
              'budget-profile__muted',
            ),
          );
        for (const peer of peers) {
          const values = budgetLineTotals(peer);
          const item = button(peer.label, () => showLine(peer));
          item.className = 'budget-profile__peer';
          item.append(
            make('small', peer.stream),
            make('strong', money(values.forecast)),
            make('small', signed(values.delta)),
          );
          same.append(item);
        }
      } else if (tab === 'Decision') {
        const latest = row.changes.find((change) => change.kind !== 'added');
        if (latest) {
          const notice = make('div', '', 'budget-profile__change');
          const head = make('div', '', 'budget-profile__change-head');
          if (latest.by === 'noah' || latest.by === 'amara') {
            const avatar = make('img', '', 'budget-profile__change-avatar');
            avatar.src = demoPortrait(latest.by === 'noah' ? 1 : 0);
            avatar.alt = '';
            head.append(avatar);
          }
          const author = make('span', '', 'budget-profile__change-author');
          author.append(
            make('strong', changeAuthor(latest.by)),
            make(
              'small',
              `${dateLabel(latest.day)}${latest.detail ? ` • ${latest.detail}` : ''}`,
            ),
          );
          head.append(
            author,
            make(
              'span',
              latest.kind === 'forecast'
                ? '↗ Forecast'
                : latest.kind.charAt(0).toUpperCase() + latest.kind.slice(1),
              'budget-profile__change-kind',
            ),
          );
          notice.append(head, make('p', latest.note));
          panel.append(notice);
        }
        panel.append(renderDecisionChart());
        const form = make('section', '', 'budget-profile__decision');
        form.append(make('strong', 'Decision'));
        const options = make('div', '', 'budget-profile__choices');
        options.setAttribute('role', 'group');
        options.setAttribute('aria-label', 'Decision');
        const preview = make('div', '', 'budget-profile__preview');
        const details = make('div');
        const updateSummary = () => {
          details.replaceChildren();
          if (!choice) {
            details.append(
              make('p', 'No decision needed.', 'budget-profile__muted'),
            );
            return;
          }
          const result = previewDecision(
            row,
            choice,
            state.reserve,
            draftParts(),
          );
          if ('error' in result) {
            details.append(make('p', result.error, 'budget-profile__muted'));
            return;
          }
          const comparison = (label: string, before: string, after: string) => {
            const line = make('div', '', 'budget-decision-total');
            const values = make('span', '', 'budget-decision-values');
            values.append(make('del', before), make('strong', after));
            line.append(make('span', label), values);
            details.append(line);
          };
          if (choice === 'Cover') {
            details.append(
              make(
                'p',
                availability.difference > 0
                  ? `Moves ${money(availability.difference)} from contingency into the plan.`
                  : `Releases ${money(-availability.difference)} from the plan to contingency.`,
              ),
            );
            for (const key of ['hours', 'qty', 'fixed'] as const)
              if (row.plan[key] !== result.plan[key])
                comparison(
                  key === 'hours'
                    ? 'Hours'
                    : key === 'qty'
                      ? row.plan.unit === 'seats'
                        ? 'Seats'
                        : 'Months'
                      : 'Fee',
                  key === 'fixed'
                    ? money(row.plan[key])
                    : String(row.plan[key]),
                  key === 'fixed'
                    ? money(result.plan[key])
                    : String(result.plan[key]),
                );
            comparison(
              'Line budget',
              money(totals.budget),
              money(result.totals.budget),
            );
            comparison(
              'Contingency',
              money(state.reserve),
              money(result.reserve),
            );
          }
          if (choice === 'Hold') {
            details.append(
              make(
                'p',
                'Holds the vendor to the plan: what is left shrinks to fit.',
              ),
            );
            for (const key of ['hours', 'qty', 'fixed'] as const)
              if (row.leftParts[key] !== result.left[key])
                comparison(
                  key === 'hours'
                    ? 'Hours Left'
                    : key === 'qty'
                      ? row.plan.unit === 'seats'
                        ? 'Seats Left'
                        : 'Months Left'
                      : 'Fee Left',
                  key === 'fixed'
                    ? money(row.leftParts[key])
                    : String(row.leftParts[key]),
                  key === 'fixed'
                    ? money(result.left[key])
                    : String(result.left[key]),
                );
            comparison(
              'Forecast',
              money(totals.forecast),
              money(result.totals.forecast),
            );
          }
          if (choice === 'Adjust') {
            for (const [label, value] of [
              ['Forecast', money(result.totals.forecast)],
              ['Over/Under', signed(result.totals.delta)],
            ]) {
              const line = make('div', '', 'budget-decision-total');
              line.append(make('span', label), make('strong', value));
              details.append(line);
            }
          }
        };
        const update = () => {
          preview.replaceChildren();
          note.placeholder =
            choice === 'Hold'
              ? 'What has to fit inside the plan'
              : choice === 'Cover'
                ? 'Why the plan needs to change'
                : 'What changed, if anything';
          if (choice === 'Adjust') {
            preview.append(make('p', 'Changes what is left. The plan stays.'));
            const fields = make('div', '', 'budget-decision-fields');
            for (const key of ['hours', 'qty', 'fixed'] as const) {
              if (
                !row.plan[key] &&
                !row.billedParts[key] &&
                !row.leftParts[key]
              )
                continue;
              const control = quantities[key];
              const label = control.getAttribute('aria-label')!;
              const stepper = createNumberStepperElement({
                input: control,
                decreaseLabel: `Decrease ${label}`,
                increaseLabel: `Increase ${label}`,
                className: 'budget-decision-stepper',
              });
              const group = field(label, stepper.element);
              const helper =
                key === 'hours'
                  ? `At ${money(row.plan.rate)}/h, ${row.billedParts.hours} h billed`
                  : key === 'qty'
                    ? `At ${money(row.plan.price)}/${row.plan.unit === 'seats' ? 'seat' : 'month'}, ${row.billedParts.qty} billed`
                    : `${money(row.billedParts.fixed)} billed`;
              group.append(make('small', helper, 'budget-decision-helper'));
              fields.append(group);
            }
            preview.append(fields);
          }
          preview.append(details);
          updateSummary();
        };
        for (const option of ['Cover', 'Adjust', 'Hold'] as const) {
          const control = button(
            option === 'Cover' && availability.difference < 0
              ? 'Release'
              : option,
            () => {
              choice = option;
              error.hidden = true;
              [...options.children].forEach((child) =>
                child.setAttribute('aria-pressed', String(child === control)),
              );
              update();
              setFooter();
            },
          );
          const icon = document.createElementNS(
            'http://www.w3.org/2000/svg',
            'svg',
          );
          icon.setAttribute('viewBox', '0 0 24 24');
          icon.setAttribute('aria-hidden', 'true');
          icon.setAttribute('fill', 'none');
          icon.setAttribute('stroke', 'currentColor');
          icon.setAttribute('stroke-width', '1.7');
          icon.setAttribute('stroke-linecap', 'round');
          icon.setAttribute('stroke-linejoin', 'round');
          const paths =
            option === 'Cover'
              ? [
                  'M20 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-3',
                  'M3 7h15',
                  'M22 9h-6a3 3 0 0 0 0 6h6z',
                  'M16 12h.01',
                ]
              : option === 'Adjust'
                ? ['M3 17l6-6 4 4 7-8', 'M15 7h5v5']
                : ['M6 4h4v16H6z', 'M14 4h4v16h-4z'];
          for (const d of paths) {
            const path = document.createElementNS(
              'http://www.w3.org/2000/svg',
              'path',
            );
            path.setAttribute('d', d);
            icon.append(path);
          }
          control.prepend(icon);
          control.disabled = !availability[option];
          control.setAttribute('aria-pressed', String(choice === option));
          options.append(control);
        }
        Object.values(quantities).forEach((control) => {
          control.oninput = updateSummary;
        });
        update();
        form.append(
          options,
          preview,
          field(`Note to ${row.vendor}`, note),
          error,
        );
        panel.append(form);
      } else {
        const summary = make('div', '', 'budget-profile__activity-summary');
        const awaiting = billed.filter((entry) => entry.day >= '2026-10-22');
        for (const [label, value, detail] of [
          ['Billed', money(totals.actual), `${billed.length} entries`],
          [
            'Awaiting',
            money(total(awaiting, (entry) => entry.amount)),
            `${awaiting.length} entries`,
          ],
          [
            'To Bill',
            money(row.remaining),
            upcoming[0] ? `Next ${dateLabel(upcoming[0].day)}` : 'None',
          ],
        ]) {
          const card = make('div');
          card.append(
            make('small', label),
            make('strong', value),
            make('small', detail),
          );
          summary.append(card);
        }
        panel.append(summary);
        const entries = section(
          'Spend to Date',
          'Newest first, with where each one stands',
        );
        if (!billed.length)
          entries.append(make('p', 'No spend yet.', 'budget-profile__muted'));
        for (const entry of billed) {
          const item = make('div', '', 'budget-profile__activity-row');
          item.append(
            make('span', entry.title),
            make('small', entry.detail),
            make('span', dateLabel(entry.day)),
            make('strong', money(entry.amount)),
            make('small', entry.day >= '2026-10-22' ? 'Submitted' : 'Approved'),
          );
          entries.append(item);
        }
        const coming = section('Coming Up', `${money(row.remaining)} to bill`);
        if (!upcoming.length || !row.remaining)
          coming.append(
            make('p', 'No upcoming charges.', 'budget-profile__muted'),
          );
        else {
          const entry = upcoming[0];
          const item = make('div', '', 'budget-profile__activity-row');
          item.append(
            make('span', entry.title),
            make('small', entry.detail),
            make('span', dateLabel(entry.day)),
            make('strong', money(row.remaining)),
          );
          coming.append(item);
        }
        const changes = section(
          'Change Log',
          'Every change to the line, newest first',
        );
        if (!row.changes.length)
          changes.append(make('p', 'No changes yet.', 'budget-profile__muted'));
        for (const change of row.changes) {
          const item = make('div', '', 'budget-profile__change');
          item.append(
            make('strong', change.note),
            make(
              'small',
              `${dateLabel(change.day)} • ${changeAuthor(change.by)}${change.detail ? ` • ${change.detail}` : ''}`,
            ),
          );
          changes.append(item);
        }
      }
    }

    renderTab(active);
    form = bench.form(
      row.label,
      [body],
      () => {
        if (active === 'Overview') {
          renderTab('Decision');
          return false;
        }
        if (active === 'Activity') {
          edit(row, true);
          return false;
        }
        if (!choice) return false;
        const draft = draftParts();
        const result = previewDecision(row, choice, state.reserve, draft);
        if ('error' in result) {
          error.hidden = false;
          error.textContent = result.error ?? 'Unable to save the decision.';
          return false;
        }
        if (
          choice === 'Adjust' &&
          (Object.keys(draft) as (keyof BudgetParts)[]).every(
            (key) => draft[key] === row.leftParts[key],
          )
        ) {
          error.hidden = false;
          error.textContent = 'Change what is left first.';
          return false;
        }
        if (choice !== 'Adjust' && !note.value.trim()) {
          error.hidden = false;
          error.textContent = 'Say why, it goes in the change log.';
          note.focus();
          return false;
        }
        const previous = structuredClone(row),
          previousReserve = state.reserve;
        const oldForecast = totals.forecast;
        row.plan = result.plan;
        row.leftParts = result.left;
        Object.assign(row, primaryBasis(result.plan));
        row.actual = result.totals.actual;
        row.remaining = result.totals.remaining;
        row.decision =
          choice === 'Cover' && result.difference < 0 ? 'Release' : choice;
        state.reserve = result.reserve;
        const kind =
          choice === 'Adjust'
            ? 'forecast'
            : choice === 'Hold'
              ? 'held'
              : result.difference < 0
                ? 'release'
                : 'cover';
        row.changes.unshift({
          id: `local-${Date.now()}`,
          day: '2026-10-28',
          by: 'noah',
          kind,
          note: note.value.trim() || `${choice} decision`,
          detail: `${money(oldForecast)} to ${money(result.totals.forecast)}`,
        });
        refresh();
        bench.report(`${row.label} decision saved.`, () => {
          Object.assign(row, previous);
          state.reserve = previousReserve;
          refresh();
        });
        return true;
      },
      undefined,
      active === 'Overview'
        ? 'Decide'
        : active === 'Decision'
          ? 'Save Decision'
          : 'Edit Line',
      () => tabControl.destroy(),
      {
        cancel: { label: 'Close' },
        close: { label: 'Close drawer', className: 'scale-drawer-close' },
      },
    );
    setFooter();
  }

  function editForecast(row: Line) {
    const quantityBased = row.unit !== 'Fixed fee' && row.rate > 0;
    const quantity = input(
      !quantityBased
        ? 'Fee Left'
        : row.unit === 'Hours'
          ? 'Hours Left'
          : row.plan.unit === 'seats'
            ? 'Seats Left'
            : 'Months Left',
      String(
        row.unit === 'Hours'
          ? row.leftParts.hours
          : row.unit === 'Licenses'
            ? row.leftParts.qty
            : row.leftParts.fixed,
      ),
      'number',
    );
    quantity.min = '0';
    quantity.step = 'any';
    quantity.required = true;
    const reason = input('Reason', '');
    reason.placeholder = 'What changed';
    const preview = make('p', '', 'budget-forecast-preview');
    const update = () => {
      const other =
        row.unit === 'Hours'
          ? row.leftParts.qty * row.plan.price + row.leftParts.fixed
          : row.unit === 'Licenses'
            ? row.leftParts.hours * row.plan.rate + row.leftParts.fixed
            : 0;
      const remaining =
        Math.max(0, Number(quantity.value)) * (quantityBased ? row.rate : 1) +
        other;
      const forecast = row.actual + remaining;
      const delta = budgetLineTotals(row).budget - forecast;
      preview.textContent = `Forecast ${money(forecast)} · Over/Under ${delta < 0 ? '−' : delta > 0 ? '+' : ''}${money(Math.abs(delta))}`;
    };
    quantity.addEventListener('input', update);
    update();
    bench.form(
      'Update Forecast',
      [
        make('p', row.label),
        field(quantity.getAttribute('aria-label')!, quantity),
        field('Reason', reason),
        preview,
      ],
      () => {
        const previous = row.remaining,
          previousParts = { ...row.leftParts },
          previousChanges = [...row.changes],
          priorForecast = budgetLineTotals(row).forecast;
        if (row.unit === 'Hours')
          row.leftParts.hours = Math.max(0, Number(quantity.value));
        else if (row.unit === 'Licenses')
          row.leftParts.qty = Math.max(0, Number(quantity.value));
        else row.leftParts.fixed = Math.max(0, Number(quantity.value));
        row.remaining = partsAmount(row.leftParts, row.plan);
        row.changes.unshift({
          id: `local-${Date.now()}`,
          day: '2026-10-28',
          by: 'noah',
          kind: 'forecast',
          note: reason.value.trim() || 'Forecast updated',
          detail: `${money(priorForecast)} to ${money(budgetLineTotals(row).forecast)}`,
        });
        refresh();
        bench.report(
          `${row.label} forecast updated${reason.value.trim() ? `: ${reason.value.trim()}` : ''}`,
          () => {
            row.remaining = previous;
            row.leftParts = previousParts;
            row.changes = previousChanges;
            refresh();
          },
        );
      },
      undefined,
      'Apply',
    );
  }

  function edit(row?: Line, fromView = false) {
    const name = input('Line name', row?.label);
    name.required = true;
    name.maxLength = 40;
    name.placeholder = 'What the money buys';
    const vendor = select('Vendor', vendors, row?.vendor ?? 'Harbor Works');
    const stream = select('Workstream', workstreams, row?.stream ?? 'Build');
    const statusValues = ['Not Started', 'In Progress', 'Done'];
    const status = select(
      'Status',
      statusValues,
      row?.lineStatus === 'done'
        ? 'Done'
        : row?.lineStatus === 'inProgress'
          ? 'In Progress'
          : 'Not Started',
    );
    const isoDate = (offset: number) =>
      dateFromOffset(offset).toISOString().slice(0, 10);
    const start = calendarField('Starts', isoDate(row?.start ?? 88));
    const end = calendarField('Ends', isoDate(row?.plannedEnd ?? 115));
    start.required = true;
    end.required = true;
    const source = row?.plan ?? {
      hours: 0,
      rate: 0,
      qty: 0,
      unit: 'mo',
      price: 0,
      fixed: 0,
    };
    const hours = input(
      'Hours',
      source.hours ? String(source.hours) : '',
      'number',
    );
    const rate = input(
      'Rate',
      source.rate ? String(source.rate) : '',
      'number',
    );
    const licenses = input(
      'Licenses',
      source.qty ? String(source.qty) : '',
      'number',
    );
    const price = input(
      'Price',
      source.price ? String(source.price) : '',
      'number',
    );
    const fee = input(
      'Fixed Fee',
      source.fixed ? String(source.fixed) : '',
      'number',
    );
    const licenseUnit = select(
      'Unit',
      ['Months', 'Seats'],
      source.unit === 'seats' ? 'Seats' : 'Months',
    );
    const numbers = [hours, rate, licenses, price, fee];
    numbers.forEach((control) => {
      control.min = '0';
      control.step = '1';
    });
    const body = make('div', '', 'scale-edit budget-edit');
    body.append(
      make(
        'p',
        row
          ? `${row.label}. Spend to date stays as billed.`
          : 'Budget is built from hours, licenses and a fee.',
        'budget-edit__subtitle',
      ),
    );
    const pair = (first: HTMLElement, second: HTMLElement) => {
      const line = make('div', '', 'scale-edit__pair');
      line.append(first, second);
      return line;
    };
    const stepper = (
      title: string,
      control: HTMLInputElement,
      hint?: string,
    ) => {
      const wrapper = field(title, control);
      const {
        element,
        decrease: decrement,
        increase: increment,
      } = createNumberStepperElement({
        input: control,
        decreaseLabel: `Decrease ${title}`,
        increaseLabel: `Increase ${title}`,
        className: 'budget-edit__stepper',
      });
      wrapper.append(element);
      if (hint) wrapper.append(make('small', hint));
      return { wrapper, decrement, increment };
    };
    const hoursControl = stepper('Hours', hours);
    const rateControl = stepper(
      'Rate',
      rate,
      row?.billedParts.hours ? 'Locked, hours are billed at it' : '',
    );
    const licensesControl = stepper('Licenses', licenses);
    const priceControl = stepper(
      'Price',
      price,
      row?.billedParts.qty ? 'Locked, licenses are billed at it' : '',
    );
    const feeControl = stepper('Fixed Fee', fee);
    const startField = field('Starts', start);
    if (row?.actual)
      startField.append(make('small', 'Spend to date fixes the start'));
    const statusField = field('Status', status),
      statusHint = make('small');
    statusField.append(statusHint);
    const lower = make('div', '', 'budget-edit__four');
    lower.append(
      licensesControl.wrapper,
      field('Unit', licenseUnit),
      priceControl.wrapper,
      feeControl.wrapper,
    );
    const budget = make('div', '', 'budget-edit__total');
    budget.append(make('span', 'Budget'), make('strong', ''));
    const error = make('p', '', 'scale-profile__error');
    error.hidden = true;
    error.setAttribute('role', 'alert');
    body.append(
      pair(field('Name', name), field('Vendor', vendor)),
      pair(field('Workstream', stream), statusField),
      pair(startField, field('Ends', end)),
      pair(hoursControl.wrapper, rateControl.wrapper),
      lower,
      budget,
      error,
    );
    const readPlan = (): BudgetPlan => ({
      hours: Number(hours.value || 0),
      rate: Number(rate.value || 0),
      qty: Number(licenses.value || 0),
      unit: licenseUnit.value === 'Seats' ? 'seats' : 'mo',
      price: Number(price.value || 0),
      fixed: Number(fee.value || 0),
    });
    const update = () => {
      const hasHours = Number(hours.value) > 0 || !!row?.billedParts.hours,
        hasLicenses = Number(licenses.value) > 0 || !!row?.billedParts.qty;
      rate.disabled = !hasHours || !!row?.billedParts.hours;
      price.disabled = !hasLicenses || !!row?.billedParts.qty;
      licenseUnit.disabled = !!row?.billedParts.qty;
      start.disabled = !!row?.actual;
      for (const [control, component] of [
        [rate, rateControl],
        [price, priceControl],
      ] as const)
        component.decrement.disabled = component.increment.disabled =
          control.disabled;
      const amount = planAmount(readPlan());
      budget.querySelector('strong')!.textContent = money(amount);
      statusHint.textContent = row?.actual
        ? 'Spend to date means it has started'
        : status.value === 'Not Started'
          ? 'A line not started forecasts its plan'
          : status.value === 'Done'
            ? 'A completed line has no work left'
            : 'The line is in progress';
    };
    numbers.forEach((control) => control.addEventListener('input', update));
    status.addEventListener('change', update);
    update();
    const back =
      row && fromView
        ? button('Back', () => showLine(row, 'Activity'))
        : undefined;
    bench.form(
      row ? 'Edit Line' : 'Add Line',
      [body],
      () => {
        const fail = (message: string) => {
          error.hidden = false;
          error.textContent = message;
          return false;
        };
        const value = name.value.trim();
        if (!value) return fail('Enter a line name.');
        const normalize = (text: string) =>
          text
            .trim()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
        if (
          rows.some(
            (item) =>
              item !== row && normalize(item.label) === normalize(value),
          )
        )
          return fail('Another line has this name.');
        if (!start.value || !end.value || end.value < start.value)
          return fail('The end date must be on or after the start date.');
        const plan = readPlan();
        if (
          planAmount(plan) <= 0 ||
          (plan.hours > 0 && !plan.rate) ||
          (plan.qty > 0 && !plan.price)
        )
          return fail(
            'Add hours with a rate, licenses with a price, or a fixed fee.',
          );
        if (
          row &&
          (plan.hours < row.billedParts.hours ||
            plan.qty < row.billedParts.qty ||
            plan.fixed < row.billedParts.fixed)
        )
          return fail(
            'The plan cannot be less than the amount already billed.',
          );
        if (row?.actual && status.value === 'Not Started')
          return fail('A line with spend to date has started.');
        const dateOffset = (date: string) =>
          Math.round(
            (new Date(`${date}T00:00:00Z`).getTime() - Date.UTC(2026, 7, 1)) /
              86400000,
          );
        const basis = primaryBasis(plan),
          lineStatus =
            status.value === 'Done'
              ? 'done'
              : status.value === 'In Progress'
                ? 'inProgress'
                : 'notStarted';
        const leftParts: BudgetParts =
          lineStatus === 'done'
            ? { hours: 0, qty: 0, fixed: 0 }
            : row?.actual
              ? { ...row.leftParts }
              : { hours: plan.hours, qty: plan.qty, fixed: plan.fixed };
        const draft = {
          label: value,
          vendor: vendor.value,
          stream: stream.value,
          lineStatus,
          plan,
          leftParts,
          ...basis,
          actual: row?.actual ?? 0,
          remaining: partsAmount(leftParts, plan),
          start: dateOffset(start.value),
          plannedEnd: dateOffset(end.value),
          decision: row?.decision ?? 'Open',
        };
        if (row) {
          const previous = structuredClone(row);
          Object.assign(row, draft);
          row.changes.unshift({
            id: `local-${Date.now()}`,
            day: '2026-10-28',
            by: 'noah',
            kind: 'edit',
            note: 'Line updated',
            detail: `${money(budgetLineTotals(previous).budget)} to ${money(budgetLineTotals(row).budget)}`,
          });
          expanded.add(
            state.groupBy() === 'Vendor' ? draft.vendor : draft.stream,
          );
          refresh();
          bench.report(`${value} updated.`, () => {
            Object.assign(row, previous);
            refresh();
          });
          if (fromView) {
            showLine(row, 'Activity');
            return false;
          }
        } else {
          const created: Line = {
            ...draft,
            id: `L-new-${state.nextLine++}`,
            activity: [],
            changes: [
              {
                id: `local-${Date.now()}`,
                day: '2026-10-28',
                by: 'noah',
                kind: 'added',
                note: 'Line added',
              },
            ],
            billedParts: { hours: 0, qty: 0, fixed: 0 },
          };
          rows.push(created);
          expanded.add(
            state.groupBy() === 'Vendor' ? draft.vendor : draft.stream,
          );
          refresh();
          bench.report(`${value} added.`, () => {
            const index = rows.indexOf(created);
            if (index >= 0) rows.splice(index, 1);
            refresh();
          });
        }
        return true;
      },
      back,
      row ? 'Save Changes' : 'Add Line',
      undefined,
      { close: { label: 'Close drawer', className: 'scale-drawer-close' } },
    );
  }

  return { showLine, editForecast, edit };
}
