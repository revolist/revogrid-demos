import {
  reliabilityTabCountClass,
  reliabilityScopes,
  reliabilityTeams,
  reliabilityWindows,
} from '../reliability-config';
import {
  createReliabilityComparison,
  createReliabilityHistory,
  createReliabilityDetailChart,
} from '../reliability-chart';
import { createReliabilityColumns } from '../reliability-columns';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Legend, SegmentedSwitch } from '@revolist/ui/react';
import { mountTabs } from '@revolist/ui/native';
import { demoColors } from '../../../../../composables/demo-colors';
import type { DataType } from '@revolist/revogrid';
import {
  RowChartHoverPlugin,
  createCategoryRowHoverLink,
} from '@revolist/revogrid-pro';
import { createChartHost } from '@revolist/charts/core';
import { createLollipopChart } from '@revolist/charts/lollipop';
import {
  button,
  deleteButton,
  field,
  input,
  make,
  select,
  type Example,
} from '../../../shared/workbench-ui';

import {
  initialSlos,
  createSloDraft,
  signed,
  projectReliability,
  type Slo,
  type ViewRow,
  type ReliabilitySort,
} from '../reliability-model';

export const reliabilityIndex: Example = {
  id: 'reliability-index',
  title: 'Service Health',
  description: '18 SLOs • 5 exhausted • 2 paging',
  setup(bench) {
    const data = structuredClone(initialSlos);
    let tab: 'All' | ViewRow['status'] = 'All';
    let sort: ReliabilitySort = 'triage';
    let ascending = true;
    let selectedId = '';
    let chartView: 'History' | 'Compare' = 'Compare';
    let disposed = false;
    let activeChart:
      Awaited<ReturnType<typeof createLollipopChart>> | undefined;
    let chartGeneration = 0;
    const scope = select(
      'Measure at objective',
      reliabilityScopes,
      'Own objective',
      refresh,
    );
    const team = select(
      'Team',
      ['All teams', ...reliabilityTeams],
      'All teams',
      refresh,
    );
    let windowValue = 'Own';
    const shell = bench.grid.parentElement!;
    const chartPanel = make('section', '', 'reliability-chart');
    chartPanel.setAttribute('aria-label', 'Budget index');
    shell.append(chartPanel);
    const tabBar = make('div');
    let statusTabs:
      ReturnType<typeof mountTabs<'All' | ViewRow['status']>> | undefined;
    bench.heading.insertAdjacentElement('afterend', tabBar);
    const windows = make('div', '', 'reliability-windows');
    const windowsRoot = createRoot(windows);
    const updateWindows = () =>
      windowsRoot.render(
        createElement(SegmentedSwitch, {
          value: windowValue,
          role: 'group',
          ariaLabel: 'Rolling window',
          options: reliabilityWindows.map((value) => ({
            value,
            label: value,
          })),
          onChange: (value: string | number) => {
            if (typeof value === 'string') {
              windowValue = value;
              refresh();
            }
          },
        }),
      );
    bench.onDispose(() => windowsRoot.unmount());
    const add = button('New SLO', () => edit(), true);
    bench.heading.append(add);
    bench.toolbar.append(scope, windows, team);
    bench.onSearch(refresh);
    const pluginReady = customElements
      .whenDefined('revo-grid')
      .then(() => bench.grid.componentOnReady())
      .then(() => bench.grid.getPlugins())
      .then((plugins) =>
        plugins.find((plugin) => plugin instanceof RowChartHoverPlugin),
      );
    const hoverLink = createCategoryRowHoverLink({
      getChart: () => activeChart,
      getRowPlugin: () => pluginReady,
      highlightChartOnChartHover: true,
    });
    bench.grid.rowChartHover = { key: 'id', onHover: hoverLink.onRowHover };
    function projection() {
      return projectReliability({
        data,
        scope: scope.value,
        windowValue,
        tab,
        team: team.value,
        query: bench.currentQuery(),
        sort,
        ascending,
      });
    }
    function allRows() {
      return projection().all;
    }
    function visible() {
      return projection().visible;
    }
    function drawTabs(all: ViewRow[]) {
      const names = ['All', 'Exhausted', 'At Risk', 'Healthy'] as const;
      const options = names.map((name) => ({
        value: name,
        label: name,
        count:
          name === 'All'
            ? all.length
            : all.filter((row) => row.status === name).length,
      }));
      const props = {
        value: tab,
        options,
        ariaLabel: 'Reliability status',
        className: 'reliability-tabs rv-tabs--underline',
        countClassName:
          reliabilityTabCountClass,
        onChange: (next: typeof tab) => {
          tab = next;
          refresh();
        },
      };
      if (statusTabs) statusTabs.update(props);
      else statusTabs = mountTabs(tabBar, props);
    }
    function refresh() {
      const all = allRows();
      const visibleRows = visible();
      drawTabs(all);
      updateWindows();
      bench.setSubtitle(
        `${all.length} SLOs • ${all.filter((row) => row.status === 'Exhausted').length} exhausted • ${all.filter((row) => row.alert === 'Paging').length} paging`,
      );
      bench.render(columns, visibleRows as unknown as DataType[]);
      if (!visibleRows.some((row) => row.id === selectedId))
        selectedId = visibleRows[0]?.id ?? '';
      renderChart(visibleRows);
    }
    function sortBy(key: typeof sort) {
      if (sort === key) ascending = !ascending;
      else {
        sort = key;
        ascending = true;
      }
      refresh();
    }
    let legendRoot: ReturnType<typeof createRoot> | undefined;
    let chartSwitchRoot: ReturnType<typeof createRoot> | undefined;
    function renderChart(visibleRows: ViewRow[]) {
      legendRoot?.unmount();
      legendRoot = undefined;
      chartSwitchRoot?.unmount();
      chartSwitchRoot = undefined;
      const generation = ++chartGeneration;
      hoverLink.reset();
      activeChart = undefined;
      chartPanel.replaceChildren();
      const chosen = visibleRows.find((row) => row.id === selectedId);
      const header = make('div', '', 'reliability-chart__head');
      const text = make('div');
      text.append(
        make('strong', 'Selected service'),
        make(
          'small',
          chosen
            ? `${chosen.name} • ${chosen.status} • ${chosen.alert} • ${signed(chosen.measured)} remaining`
            : 'No SLOs match',
        ),
      );
      const details = button('Details', () => {
        const item = visible().find((row) => row.id === selectedId);
        if (item) showDetails(item);
      });
      details.disabled = !chosen;
      header.append(text, details);
      chartPanel.append(header);
      if (!visibleRows.length) {
        chartPanel.append(
          make('p', 'No matching SLOs', 'reliability-chart__empty'),
        );
        return;
      }
      const switchHost = make('div', '', 'reliability-chart__switch');
      chartSwitchRoot = createRoot(switchHost);
      chartSwitchRoot.render(
        createElement(SegmentedSwitch, {
          value: chartView,
          role: 'group',
          ariaLabel: 'Chart view',
          options: [
            { value: 'History', label: 'History' },
            { value: 'Compare', label: 'Compare' },
          ],
          onChange: (value: string | number) => {
            if (value === 'History' || value === 'Compare') {
              chartView = value;
              queueMicrotask(() => {
                if (!disposed) renderChart(visible());
              });
            }
          },
        }),
      );
      chartPanel.append(switchHost);
      if (chartView === 'History' && chosen) {
        const history = createChartHost(document, {
          mount: (container, signal) =>
            createReliabilityHistory(container, signal, chosen),
          onError: (_error, container) => {
            container.textContent = 'Chart unavailable';
          },
        });
        history.className =
          'reliability-chart__plot reliability-chart__plot--history';
        history.setAttribute('role', 'group');
        history.setAttribute(
          'aria-label',
          `${chosen.name} sample budget history over 30 days`,
        );
        const caption = make(
          'p',
          'Illustrative 30-day history · own objective',
          'reliability-chart__caption',
        );
        const dates = make('div', '', 'reliability-chart__dates');
        dates.append(make('span', '30 days ago'), make('span', 'Today'));
        chartPanel.append(caption, history, dates);
        return;
      }
      const host = createChartHost(document, {
        mount: async (container, signal) => {
          const chart = await createReliabilityComparison(
            container,
            signal,
            visibleRows,
            {
              onHoverChange: (hover) => {
                if (generation === chartGeneration)
                  hoverLink.onChartHover(hover);
              },
              onNodeClick: (detail) => {
                const id = detail.category?.path[0];
                if (typeof id === 'string') {
                  selectedId = id;
                  const item = visibleRows.find((row) => row.id === id);
                  if (item)
                    text.querySelector('small')!.textContent =
                      `${item.name}  •  ${signed(item.measured)}  •  ${item.objective}% over ${item.window}d`;
                }
              },
            },
          );
          if (signal.aborted) {
            chart.destroy();
            return { destroy() {} };
          }
          activeChart = chart;
          return {
            destroy() {
              if (activeChart === chart) activeChart = undefined;
              chart.destroy();
            },
          };
        },
        onError: (_error, container) => {
          container.textContent = 'Chart unavailable';
        },
      });
      host.className = 'reliability-chart__plot';
      host.setAttribute('role', 'group');
      host.setAttribute(
        'aria-label',
        `Budget left for ${visibleRows.length} SLOs`,
      );
      chartPanel.append(host);
      const legend = make('div');
      legendRoot = createRoot(legend);
      legendRoot.render(
        createElement(Legend, {
          label: 'Reliability status',
          className: 'reliability-chart__legend',
          items: (
            [
              ['Healthy', demoColors.teal],
              ['At Risk', demoColors.orange],
              ['Exhausted', demoColors.pink],
            ] as const
          ).map(([name, color]) => ({
            id: name,
            label: `${name} ${visibleRows.filter((row) => row.status === name).length}`,
            color,
          })),
        }),
      );
      chartPanel.append(legend);
    }
    function showDetails(row: ViewRow) {
      selectedId = row.id;
      renderChart(visible());
      const content = make('div', '', 'reliability-detail');
      const tabs = make('div');
      const detailSwitch = createRoot(tabs);
      const panel = make('div', '', 'reliability-detail__panel');
      const options = ['Overview', 'Burn Rate', 'Events', 'Settings'].map(
        (name) => ({ value: name, label: name }),
      );
      const renderSwitch = (value: string) =>
        detailSwitch.render(
          createElement(SegmentedSwitch, {
            value,
            options,
            role: 'group',
            ariaLabel: 'Reliability details',
            className: 'reliability-detail__switch',
            onChange: (next: string | number) => {
              if (typeof next === 'string') show(next);
            },
          }),
        );
      function detailChart(kind: 'budget' | 'burn') {
        const host = createChartHost(document, {
          mount: (container, signal) =>
            createReliabilityDetailChart(container, signal, row, kind),
          onError: (_error, container) => {
            container.textContent = 'Chart unavailable';
          },
        });
        host.className = 'reliability-detail__chart';
        host.setAttribute('role', 'group');
        host.setAttribute(
          'aria-label',
          `${row.name} ${kind === 'budget' ? 'budget left' : 'burn rate'} over 30 days`,
        );
        return host;
      }
      function show(name: string) {
        renderSwitch(name);
        panel.replaceChildren();
        if (name === 'Overview') {
          panel.append(
            make('h3', 'Burn-Down'),
            make(
              'p',
              `${Math.abs(row.measured).toFixed(1)}% ${row.measured < 0 ? 'over budget' : 'budget left'}`,
            ),
            make(
              'p',
              `${row.kind} · ${row.objective}% over ${row.window} days · ${row.service}`,
            ),
            detailChart('budget'),
            make('h3', 'Budget'),
            make('p', `Attainment ${row.objective}% · Owner ${row.owner}`),
          );
        } else if (name === 'Burn Rate') {
          panel.append(
            make('h3', 'Burn Rate'),
            make(
              'p',
              `Budget left ${signed(row.measured)} · ${row.days ? `${row.days} days remaining` : 'Spent'}`,
            ),
            detailChart('burn'),
          );
        } else if (name === 'Events') {
          panel.append(
            make('h3', 'Events'),
            make(
              'p',
              row.alert === 'Paging'
                ? 'Paging alert active'
                : 'No active incidents',
            ),
          );
        } else {
          const actions = make('div', '', 'reliability-detail__actions');
          actions.append(
            button('Edit SLO', () => edit(row)),
            deleteButton('Delete SLO', () => remove(row)),
          );
          panel.append(
            make('h3', 'Settings'),
            make(
              'p',
              `Objective ${row.objective}% · Window ${row.window} days · ${row.team}`,
            ),
            actions,
          );
        }
      }
      content.append(
        make(
          'p',
          `${row.status} · ${row.service}`,
          'reliability-detail__subtitle',
        ),
        tabs,
        panel,
      );
      show('Overview');
      bench.details(row.name, [content], () => detailSwitch.unmount());
    }
    function edit(row?: Slo) {
      const draft = createSloDraft(row);
      const name = input('Name', draft.name);
      name.required = true;
      const service = input('Service', draft.service);
      service.required = true;
      const objective = input('Objective', String(draft.objective), 'number');
      objective.min = '90';
      objective.max = '99.999';
      objective.step = '0.001';
      const length = select('Window', ['7', '28', '30'], String(draft.window));
      const owner = input('Owner', draft.owner);
      const group = select('Team', reliabilityTeams, draft.team);
      bench.form(
        row ? 'Edit SLO' : 'New SLO',
        [
          field('Name', name),
          field('Service', service),
          field('Objective %', objective),
          field('Window days', length),
          field('Owner', owner),
          field('Team', group),
        ],
        () => {
          const goal = Number(objective.value);
          if (
            !name.value.trim() ||
            !service.value.trim() ||
            !Number.isFinite(goal) ||
            goal < 90 ||
            goal >= 100
          )
            return false;
          if (row)
            Object.assign(
              data.find((item) => item.id === row.id)!,
              {
                name: name.value.trim(),
                service: service.value.trim(),
                objective: goal,
                window: Number(length.value),
                owner: owner.value,
                team: group.value,
              },
            );
          else
            data.push({
              id: `slo-${Date.now()}`,
              name: name.value.trim(),
              service: service.value.trim(),
              team: group.value,
              objective: goal,
              window: Number(length.value),
              budget: 100,
              days: 0,
              alert: 'Quiet',
              kind: 'Availability',
              owner: owner.value,
              trend: Array(30).fill(100),
            });
          refresh();
          bench.report(row ? 'SLO updated.' : 'SLO created.');
        },
        undefined,
        row ? 'Save' : 'Create SLO',
      );
    }
    function remove(row: Slo) {
      bench.form(
        'Delete SLO?',
        [make('p', `Delete ${row.name}?`)],
        () => {
          const index = data.findIndex((item) => item.id === row.id);
          if (index < 0) return;
          const removed = data.splice(index, 1)[0];
          refresh();
          bench.report(`${row.name} deleted.`, () => {
            data.splice(index, 0, removed);
            refresh();
          });
        },
        undefined,
        'Delete',
        undefined,
        { submit: { variant: 'danger', icon: 'trash' } },
      );
    }
    const columns = createReliabilityColumns({
      sortBy,
      showDetails,
      getMeasurement: () => ({ scope: scope.value, windowValue }),
    });
    bench.onDispose(() => {
      disposed = true;
      legendRoot?.unmount();
      statusTabs?.destroy();
      chartGeneration++;
      chartSwitchRoot?.unmount();
      hoverLink.destroy();
      activeChart = undefined;
    });
    refresh();
  },
};
