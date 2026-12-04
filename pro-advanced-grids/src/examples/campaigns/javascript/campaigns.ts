import { mountTabs } from '@revolist/ui/native';
import { SegmentedSwitch } from '@revolist/ui/react';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createDetailPanel } from '../../../../../composables/detail-panel';
import { personPortrait } from '../../../../../composables/demo-portraits';
import '../../../styles/campaign-rich-options.scss';
import { demoColors } from '../../../../../composables/demo-colors';
import { mountActionBar } from '@revolist/ui/action-bar';
import { safeRatio } from '../campaign-detail-model';
import { campaignTrendChart } from '../campaign-trend-chart';
import {
  campaignSummaryTiles,
  campaignSummaryTone,
  exportCampaignSelection,
} from '../campaign-presentation';
import {
  campaignDetailPresentation,
  campaignDollars as dollars,
  campaignDate as date,
} from '../campaign-detail-presentation';
import { createCampaigns, type Campaign } from '../data/campaign-fixtures';
import { createCampaignColumns } from '../campaign-columns';
import { createCampaignFilter } from '../campaign-config';
import {
  channels,
  states,
  markets,
  owners,
  audiences,
  marketNames,
  renderCampaignOption,
} from '../campaign-options';
import {
  campaignNameError,
  flags,
  marks,
  projectCampaigns,
  toGridRow,
} from '../campaign-model';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import type { ColumnRegular } from '@revolist/revogrid';
import {
  KeyedRowSelectionPlugin,
  AdvanceFilterPlugin,
  compileFilterAst,
  type FilterAst,
  type FilterAstEditorHandle,
} from '@revolist/revogrid-pro';
import '@fortawesome/fontawesome-free/css/brands.css';
import pauseIcon from '@fortawesome/fontawesome-free/svgs/solid/pause.svg?raw';
import downloadIcon from '@fortawesome/fontawesome-free/svgs/solid/download.svg?raw';
import trashIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import {
  button,
  deleteButton,
  compactMoney,
  dropdown,
  field,
  input,
  make,
  number,
  pct,
  select,
  type Example,
} from '../../../shared/workbench-ui';

const statusBadgeClass = (status: string) =>
  `pill ${status === 'Live' ? 'good' : status === 'Limited' ? 'warn' : status === 'Learning' ? 'info' : ''}`;
const ownerPortrait = personPortrait;
const signedPct = (value: number) => `${value > 0 ? '+' : ''}${pct(value)}`;
const cpaText = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});
export const campaigns: Example = {
  id: 'campaign-performance',
  title: 'Ads Analytics',
  description:
    'Subscription acquisition and paid media efficiency over the last 30 days',
  setup(bench) {
    const rows = createCampaigns().sort((a, b) => b.spend - a.spend);
    bench.grid.filter = createCampaignFilter(rows);

    const toaster = bench.toaster;

    let nextId = 1;
    let activeFilter: FilterAst | undefined;
    let belowTargetOnly = false;
    let filterPlugin: AdvanceFilterPlugin | undefined;
    let filterRefreshVersion = 0;
    const filterPopover = new PopoverController();
    let filterEditor: FilterAstEditorHandle | undefined;
    const filter = button('Filter', openFilters);
    filter.dataset.icon = 'filter';
    const columns = createCampaignColumns(rows, showCampaign);
    bench.grid.resize = true;
    const belowTarget = button('Below target', () => {
      belowTargetOnly = !belowTargetOnly;
      clearSelection();
      bench.resetPage();
      refresh();
    });
    const pacing = select(
      'Budget used',
      ['All budgets', '90% or more', 'Below 90%'],
      'All budgets',
      () => {
        clearSelection();
        bench.resetPage();
        refresh();
      },
    );
    bench.toolbar.append(filter, belowTarget, pacing);
    const actionHost = make('div', '', 'campaign-bulk-host');
    actionHost.hidden = true;
    bench.toolbar.insertAdjacentElement('afterend', actionHost);
    let selectedIds = new Set<string>();
    const selectedRows = () => rows.filter((row) => selectedIds.has(row.id));
    const clearSelection = () => {
      void bench.grid
        .getPlugins()
        .then((plugins) =>
          plugins
            .find((plugin) => plugin instanceof KeyedRowSelectionPlugin)
            ?.clear(),
        );
    };
    const exportSelected = () => exportCampaignSelection(selectedRows());
    const actionIcons = {
      pause: pauseIcon,
      export: downloadIcon,
      delete: trashIcon,
    };
    const actionBar = mountActionBar(actionHost, {
      label: 'Selected campaigns',
      count: 0,
      selectionLabel: '',
      positioning: { mode: 'inline' },
    });
    function renderSelection() {
      const selected = selectedRows();
      const active = selected.length > 0;
      actionHost.hidden = !active;
      bench.toolbar.hidden = active;
      actionBar.update({
        label: 'Selected campaigns',
        count: selected.length,
        selectionLabel: `${selected.length} selected  •  ${compactMoney(selected.reduce((total, row) => total + row.spend, 0))} spend`,
        positioning: { mode: 'inline' },
        actions: [
          {
            id: 'pause',
            label: 'Pause',
            icon: actionIcons.pause,
            disabled: !selected.some(
              (row) => row.status !== 'Paused' && row.status !== 'Ended',
            ),
          },
          { id: 'export', label: 'Export', icon: actionIcons.export },
          {
            id: 'delete',
            label: 'Delete',
            icon: actionIcons.delete,
            variant: 'danger',
          },
          { id: 'clear', label: 'Clear' },
        ],
        onAction: (action) => {
          if (action === 'clear') {
            clearSelection();
            return;
          }
          if (action === 'export') {
            exportSelected();
            return;
          }
          if (action === 'pause') {
            const changed = selected
              .filter(
                (row) => row.status !== 'Paused' && row.status !== 'Ended',
              )
              .map((row) => ({ row, status: row.status }));
            changed.forEach(({ row }) => {
              row.status = 'Paused';
            });
            clearSelection();
            refresh();
            bench.report(`${changed.length} campaigns paused.`, () => {
              changed.forEach(({ row, status }) => {
                row.status = status;
              });
              refresh();
            });
          }
          if (action === 'delete') {
            const removed = rows
              .map((row, index) => ({ row, index }))
              .filter(({ row }) => selectedIds.has(row.id));
            for (let index = rows.length - 1; index >= 0; index--)
              if (selectedIds.has(rows[index].id)) rows.splice(index, 1);
            clearSelection();
            refresh();
            toaster.show({
              title:
                removed.length === 1 ? 'Campaign deleted' : 'Campaigns deleted',
              description:
                removed.length === 1
                  ? removed[0].row.label
                  : `${removed.length} campaigns removed.`,
              tone: 'success',
              action: {
                label: 'Undo',
                onClick: () => {
                  removed.forEach(({ row, index }) =>
                    rows.splice(Math.min(index, rows.length), 0, row),
                  );
                  refresh();
                },
              },
            });
          }
        },
      });
    }
    bench.grid.addEventListener('keyedrowselectionchange', (event) => {
      selectedIds = new Set(
        event.detail.keys.filter(
          (key): key is string => typeof key === 'string',
        ),
      );
      renderSelection();
    });
    bench.onDispose(() => actionBar.destroy());
    bench.heading.append(button('New Campaign', () => edit(), true));
    bench.onSearch(() => {
      bench.resetPage();
      refresh();
    });
    refresh();

    function refresh() {
      const compiled =
        activeFilter && filterPlugin
          ? compileFilterAst(activeFilter, {
              columns: columns as ColumnRegular[],
              operators: filterPlugin.filterFunctionsIndexedByType,
            })
          : undefined;
      const { filtered, belowCount, summary } = projectCampaigns({
        rows,
        query: bench.currentQuery(),
        pacing: pacing.value,
        belowTargetOnly,
        matchesGridFilter: (row) =>
          !compiled || compiled.matches(toGridRow(row)),
      });
      filter.textContent = activeFilter ? 'Filter (active)' : 'Filter';
      filter.dataset.filterActive = String(!!activeFilter);
      filter.setAttribute('aria-label', filter.textContent);
      belowTarget.textContent = `Below target ${belowCount}`;
      belowTarget.setAttribute('aria-pressed', String(belowTargetOnly));
      bench.setSubtitle(
        `${filtered.length} campaigns • ${summary.live} live in view • Sep 6 to Oct 5`,
      );
      bench.stats(campaignSummaryTiles(summary, filtered.length));
      const tone = (index: number) => {
        const detail = bench.summary.children[index]?.querySelector('small');
        const className = campaignSummaryTone(summary, index);
        if (detail && className) detail.classList.add(className);
      };
      tone(3);
      tone(4);
      bench.render(
        window.matchMedia('(max-width: 650px)').matches
          ? [{ ...columns[0], size: 160 }, ...columns.slice(1)]
          : columns,
        filtered.map(toGridRow),
      );
      bench.setGridEmpty(!filtered.length);
    }

    bench.onCompactChange(() => refresh());

    async function openFilters() {
      if (filterPopover.isOpen) {
        filterPopover.close();
        return;
      }
      const plugins = await bench.grid.getPlugins();
      filterPlugin = plugins.find(
        (plugin) => plugin instanceof AdvanceFilterPlugin,
      );
      if (!filterPlugin) return;
      const host = make('div', '', 'campaign-ast-filter');
      host.setAttribute('role', 'dialog');
      host.setAttribute('aria-label', 'Campaign filters');
      document.body.append(host);
      filterPopover.open({
        anchor: filter,
        content: host,
        onClose: () => {
          filterEditor?.destroy();
          filterEditor = undefined;
          host.remove();
        },
      });
      filterEditor = filterPlugin.mountFilterAstEditor(host, {
        currentProp: 'status',
        config: { presentation: { status: { preview: false } } },
        onCancel: () => filterPopover.close(),
      });
    }
    bench.grid.addEventListener('filterastchange', (event) => {
      activeFilter = event.detail.filterAst;
      if (event.detail.origin === 'ui')
        queueMicrotask(() => filterPopover.close());
      bench.resetPage();
      const version = ++filterRefreshVersion;
      if (filterPlugin) {
        refresh();
      } else {
        void bench.grid.getPlugins().then((plugins) => {
          if (version !== filterRefreshVersion) return;
          filterPlugin = plugins.find(
            (plugin) => plugin instanceof AdvanceFilterPlugin,
          );
          refresh();
        });
      }
    });

    type CampaignTab = 'Overview' | 'Performance' | 'Audience';
    function showCampaign(row: Campaign, active: CampaignTab = 'Overview') {
      row = rows.find((item) => item.id === row.id) ?? row;
      const body = make('div', '', 'scale-profile campaign-profile');
      const header = make('div', '', 'campaign-profile__heading');
      header.append(make('span', row.id, 'scale-profile__id'));
      const identity = make('div', '', 'campaign-profile__identity');
      const icon = make(
        'span',
        '',
        `campaign-profile__icon fa-brands ${marks[row.channel] ?? ''}`,
      );
      icon.setAttribute('aria-hidden', 'true');
      const identityText = make('div');
      const title = make('div', '', 'campaign-profile__title');
      title.append(
        make('strong', row.label),
        make('span', row.status, statusBadgeClass(row.status)),
      );
      identityText.append(
        title,
        make(
          'p',
          `${row.channel}  •  ${row.audience}  •  ${flags[row.market] ?? ''} ${row.market}`,
        ),
      );
      identity.append(icon, identityText);
      header.append(identity);
      const actions = make('div', '', 'campaign-profile__header-actions');
      const editButton = button('Edit', () => edit(row, true));
      editButton.dataset.icon = 'edit';
      const pause = button(row.status === 'Paused' ? 'Resume' : 'Pause', () => {
        const previous = row.status;
        row.status = row.status === 'Paused' ? 'Live' : 'Paused';
        refresh();
        showCampaign(row, active);
        bench.report(
          `${row.label} ${row.status === 'Paused' ? 'paused' : 'resumed'}.`,
          () => {
            row.status = previous;
            refresh();
          },
        );
      });
      const remove = deleteButton('Delete campaign', () =>
        bench.form(
          'Delete record?',
          [make('p', row.label)],
          () => {
            const index = rows.indexOf(row);
            if (index < 0) return;
            rows.splice(index, 1);
            refresh();
            toaster.show({
              title: 'Campaign deleted',
              description: row.label,
              tone: 'success',
              action: {
                label: 'Undo',
                onClick: () => {
                  rows.splice(Math.min(index, rows.length), 0, row);
                  refresh();
                },
              },
            });
          },
          undefined,
          'Delete',
          undefined,
          { submit: { variant: 'danger', icon: 'trash' } },
        ),
      );
      actions.append(editButton, pause, remove);
      header.append(actions);
      const tabs = make('div');
      const panel = make('div', '', 'scale-profile__content');
      panel.setAttribute('role', 'tabpanel');
      panel.id = `campaign-panel-${row.id}`;
      const names: CampaignTab[] = ['Overview', 'Performance', 'Audience'];
      const tabOptions = names.map((name) => ({
        value: name,
        label: name,
        id: `campaign-${row.id}-${name}`,
        ariaControls: panel.id,
      }));
      const tabProps = (value: CampaignTab) => ({
        value,
        options: tabOptions,
        onChange: renderTab,
        ariaLabel: 'Campaign details',
        className: 'scale-profile__tabs rv-tabs--underline',
      });
      const tabControl = mountTabs(tabs, tabProps(active));
      const controls = [
        ...tabs.querySelectorAll<HTMLButtonElement>('[role=tab]'),
      ];
      body.append(header, tabs, panel);
      const section = (title: string, subtitle: string) => {
        const { card, body } = createDetailPanel(title, subtitle, {
          card: 'scale-profile__section',
          heading: 'scale-profile__section-heading',
          body: 'scale-profile__section-content',
        });
        panel.append(card);
        return body;
      };
      const definitions = (title: string, items: [string, string][]) => {
        const container = make('section', '', 'campaign-profile__definitions');
        container.setAttribute('aria-label', title);
        container.append(make('small', title));
        const list = make('dl', '', 'scale-profile__details');
        for (const [name, value] of items) {
          const detail = make('dd');
          if (name === 'Owner' && value && value !== 'Unassigned') {
            const avatar = make('img', '', 'campaign-owner-photo');
            avatar.src = ownerPortrait(value);
            avatar.alt = '';
            detail.append(avatar);
          }
          detail.append(document.createTextNode(value));
          list.append(make('dt', name), detail);
        }
        container.append(list);
        panel.append(container);
      };
      const detail = campaignDetailPresentation(row);
      const cpa = detail.cpa;
      let trendSwitch: Root | undefined;
      let trendChart: ReturnType<typeof campaignTrendChart> | undefined;
      function renderTab(tab: CampaignTab) {
        trendSwitch?.unmount();
        trendSwitch = undefined;
        trendChart?.destroy();
        trendChart = undefined;
        active = tab;
        tabControl.update(tabProps(tab));
        panel.replaceChildren();
        panel.setAttribute('aria-labelledby', controls[names.indexOf(tab)].id);
        controls.forEach((control, index) => {
          const selected = names[index] === tab;
          control.setAttribute('aria-selected', String(selected));
          control.tabIndex = selected ? 0 : -1;
        });
        if (tab === 'Overview') {
          const stats = section('Last 30 Days', 'Sep 6 to Oct 5');
          const tiles = make('div', '', 'campaign-profile__stats');
          const values = detail.stats;
          for (const [label, value, detail] of values) {
            const tile = make('div');
            const comparison = make('small', detail);
            if (
              (label === 'Conversions' && detail.startsWith('-')) ||
              (label === 'CPA' && detail.startsWith('+'))
            )
              comparison.className = 'campaign-change-bad';
            else if (
              (label === 'Conversions' && detail.startsWith('+')) ||
              (label === 'CPA' && detail.startsWith('-'))
            )
              comparison.className = 'campaign-change-good';
            tile.append(
              make('small', label),
              make('strong', value),
              comparison,
            );
            tiles.append(tile);
          }
          stats.append(tiles);
          detail.overview.forEach(({ title, items }) =>
            definitions(title, items),
          );
        } else if (tab === 'Performance') {
          const chart = section('Daily Trend', 'Sep 6 to Oct 5');
          const controls = make('div', '', 'campaign-profile__trend-controls');
          const plot = make('div');
          const heading = chart.previousElementSibling as HTMLElement;
          heading.classList.add('campaign-profile__trend-heading');
          heading.append(controls);
          type Metric = 'Conversions' | 'Spend';
          const options = [
            { value: 'Conversions' as Metric, label: 'Conversions' },
            { value: 'Spend' as Metric, label: 'Spend' },
          ];
          const render = (metric: Metric) => {
            trendChart?.destroy();
            trendChart = campaignTrendChart(
              metric === 'Spend' ? row.dailySpend : row.trend,
              `${row.label} daily ${metric.toLowerCase()}`,
              metric === 'Spend' ? dollars : number,
            );
            plot.replaceChildren(trendChart.element);
            trendSwitch?.render(
              createElement(SegmentedSwitch, {
                value: metric,
                options,
                ariaLabel: 'Daily trend metric',
                role: 'group',
                onChange: (value: string | number) => {
                  if (value === 'Spend' || value === 'Conversions')
                    render(value);
                },
              }),
            );
          };
          trendSwitch = createRoot(controls);
          chart.append(plot);
          render('Conversions');
          const content = section(
            'Weekly Breakdown',
            'Weeks sum to the totals',
          );
          const table = make('table', '', 'campaign-profile__table');
          table.setAttribute('aria-label', `${row.label} weekly performance`);
          const thead = make('thead'),
            header = make('tr');
          for (const name of ['Week', 'Spend', 'Conv.', 'CPA'])
            header.append(make('th', name));
          thead.append(header);
          const tbody = make('tbody');
          for (const week of detail.weeks) {
            const tr = make('tr'),
              cost = safeRatio(week.spend, week.conversions);
            tr.append(
              make('td', `${date(week.start)} to ${date(week.end)}`),
              make('td', dollars(week.spend)),
              make('td', number(week.conversions)),
              make('td', cost === null ? '–' : cpaText.format(cost)),
            );
            tbody.append(tr);
          }
          const totalRow = make('tr', '', 'campaign-profile__total');
          totalRow.append(
            make('td', '30 days'),
            make('td', dollars(row.spend)),
            make('td', number(row.conversions)),
            make('td', cpa == null ? '–' : cpaText.format(cpa)),
          );
          tbody.append(totalRow);
          table.append(thead, tbody);
          content.append(table);
        } else {
          const buyers = detail.buyers,
            returning = Math.max(0, row.conversions - buyers);
          const mix = section(
            'Member Mix',
            `${number(row.conversions)} conversions, last 30 days`,
          );
          const bar = make('div', '', 'campaign-profile__buyer-bar');
          const fill = make('i');
          fill.style.width = `${Math.max(0, Math.min(100, row.buyers))}%`;
          bar.append(fill);
          mix.append(bar);
          for (const [label, value, rate] of [
            ['New members', buyers, row.buyers],
            ['Returning members', returning, 100 - row.buyers],
          ] as const) {
            const line = make('div', '', 'campaign-profile__buyer-row');
            line.append(
              make('span', label),
              make('strong', number(value)),
              make('small', row.conversions ? `${Math.round(rate)}%` : '–'),
            );
            mix.append(line);
          }
          detail.audience.forEach(({ title, items }) =>
            definitions(title, items),
          );
        }
      }
      renderTab(active);
      bench.form(
        row.label,
        [body],
        () => false,
        undefined,
        undefined,
        () => {
          trendSwitch?.unmount();
          trendChart?.destroy();
          tabControl.destroy();
        },
        { close: { label: 'Close', className: 'scale-drawer-close' } },
      );
    }

    function edit(row?: Campaign, fromView = false) {
      if (row) row = rows.find((item) => item.id === row!.id) ?? row;
      const name = input('Campaign name', row?.label);
      name.required = true;
      const channel = dropdown(
        'Channel',
        channels,
        row?.channel ?? 'Microsoft Ads',
      );
      const audience = dropdown(
        'Type',
        audiences,
        row?.audience ?? 'Prospecting',
      );
      const market = dropdown(
        'Market',
        markets.map((code) => marketNames[code]),
        marketNames[row?.market ?? 'US'],
      );
      const owner = dropdown('Owner', owners, row?.owner ?? owners[0]);
      const decorate = (
        control: ReturnType<typeof dropdown>,
        kind: 'channel' | 'market' | 'owner' | 'status',
      ) => {
        control.update({
          renderOption: (h, option) => renderCampaignOption(kind, h, option),
          renderValue: (h, option) => renderCampaignOption(kind, h, option),
        });
      };
      decorate(channel, 'channel');
      decorate(market, 'market');
      decorate(owner, 'owner');
      const status = dropdown('Status', states, row?.status ?? 'Learning');
      const budget = input(
        '30-Day Budget',
        row ? String(row.budget) : '',
        'number',
      );
      budget.min = '0';
      budget.step = '1';
      budget.required = true;
      decorate(status, 'status');
      const target = input(
        'Target ROAS',
        row ? String(row.target) : '2.5',
        'number',
      );
      target.min = '0.1';
      target.step = '0.1';
      target.required = true;
      const body = make('div', '', 'scale-edit campaign-edit');
      body.append(
        make(
          'p',
          row?.id ?? 'Starts with no delivery; metrics fill in as it serves.',
          'scale-edit__subtitle',
        ),
      );
      const pair = (a: HTMLElement, b: HTMLElement) => {
        const pair = make('div', '', 'scale-edit__pair');
        pair.append(a, b);
        return pair;
      };
      const statusField = field('Status', status.element);
      statusField.append(
        make(
          'small',
          'Learning campaigns ramp for about five days before they pace.',
        ),
      );
      const decorated = (
        label: string,
        control: HTMLInputElement,
        prefix: string,
        suffix: string,
      ) => {
        const wrapper = field(label, control),
          box = make('div', '', 'scale-edit__money');
        if (prefix) box.append(make('span', prefix));
        box.append(control);
        if (suffix) box.append(make('span', suffix));
        wrapper.append(box);
        return wrapper;
      };
      const error = make('p', '', 'scale-profile__error');
      error.hidden = true;
      error.setAttribute('role', 'alert');
      body.append(
        field('Name', name),
        pair(
          field('Channel', channel.element),
          field('Type', audience.element),
        ),
        pair(field('Market', market.element), field('Owner', owner.element)),
        statusField,
        pair(
          decorated('30-Day Budget', budget, '$', 'USD'),
          decorated('Target ROAS', target, '', 'x'),
        ),
        error,
      );
      const back =
        row && fromView ? button('Back', () => showCampaign(row)) : undefined;
      bench.form(
        row ? 'Edit Campaign' : 'New Campaign',
        [body],
        () => {
          const nameError = campaignNameError(name.value, rows, row);
          if (nameError) {
            error.hidden = false;
            error.textContent = nameError;
            return false;
          }
          const marketCode =
            markets.find((code) => marketNames[code] === market.value) ?? 'US';
          const draft = {
            label: name.value.trim(),
            channel: channel.value,
            audience: audience.value,
            market: marketCode,
            owner: owner.value,
            status: status.value,
            budget: Number(budget.value),
            target: Number(target.value),
          };
          if (row) {
            const previous = structuredClone(row);
            Object.assign(row, draft);
            refresh();
            bench.report('Campaign saved.', () => {
              Object.assign(row, previous);
              refresh();
            });
            if (fromView) {
              showCampaign(row);
              return false;
            }
          } else {
            const created: Campaign = {
              ...draft,
              id: `cmp_new_${nextId++}`,
              spend: 0,
              impressions: 0,
              clicks: 0,
              conversions: 0,
              trialStarts: 0,
              previousSpend: 0,
              previousConversions: 0,
              revenue: 0,
              buyers: 0,
              trend: Array(30).fill(0),
              dailySpend: Array(30).fill(0),
              activeFrom: 30,
              activeTo: 29,
            };
            rows.push(created);
            bench.resetPage();
            refresh();
            bench.report('Campaign created.', () => {
              const index = rows.indexOf(created);
              if (index >= 0) rows.splice(index, 1);
              refresh();
            });
            showCampaign(created);
            return false;
          }
          return true;
        },
        back,
        row ? 'Save Changes' : 'Create Campaign',
        () =>
          [channel, audience, market, owner, status].forEach((control) =>
            control.destroy(),
          ),
        { close: { label: 'Close', className: 'scale-drawer-close' } },
      );
    }
  },
};
