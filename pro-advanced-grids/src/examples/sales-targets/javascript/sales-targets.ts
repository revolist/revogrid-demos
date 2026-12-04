import { createSalesLegend } from '../sales-legend';
import { createProgressElement } from '@revolist/ui/native';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { SegmentedSwitch } from '@revolist/ui/react';
import { createRecordNavigation } from '@revolist/ui/native';
import { mountTabs } from '@revolist/ui/native';
import { createDetailPanel } from '../../../../../composables/detail-panel';
import { attainment } from '../sales-periods';
import type { DataType } from '@revolist/revogrid';
import { createSalesColumns } from '../sales-columns';
import { installSalesHeader } from '../sales-config';
import { createStore, storeDraftValues, storeNameError } from '../sales-editor';
import {
  managers,
  countryOptions,
  dollar,
  signedVariance,
  periodLabel,
  exportStoreCsv,
  storeDetail,
  storeStandingLabel,
} from '../sales-details';
import {
  button,
  compactMoney,
  field,
  input,
  make,
  matches,
  money,
  number,
  pct,
  removeRecord,
  select,
  personSelect,
  total,
  type Example,
} from '../../../shared/workbench-ui';

import {
  months,
  season,
  regions,
  storeMoney,
  createStores,
  readStores,
  storeStanding,
  projectStoreRows,
  summarizeStores,
  filterStores,
  type Store,
  type Region,
} from '../sales-model';

export const salesTargets: Example = {
  id: 'sales-to-target',
  title: 'Store Sales vs. Targets',
  description:
    'Monthly results, rolling quarter, and fiscal year sales by region',
  setup(bench) {
    let month = 10;
    const rows = createStores();
    const folded = new Set<Store['region']>();
    let regionRows: DataType[] = [];
    const regionNavigation = select(
      'Jump to region',
      ['Jump to region', ...regions],
      'Jump to region',
      (value) => {
        if (!regions.includes(value as Region)) return;
        const region = value as Region;
        folded.delete(region);
        bench.grid.addEventListener(
          'aftersourceset',
          () => {
            const index = regionRows.findIndex(
              (row) => row.regionLabel === region,
            );
            if (index >= 0)
              requestAnimationFrame(() => {
                void bench.grid.scrollToRow(index);
              });
          },
          { once: true },
        );
        refresh();
      },
    );
    regionNavigation.dataset.toolbar = 'search';
    const monthLabels = months.map(
      (label, index) => `${label} ${index < 2 ? 2025 : 2026}`,
    );
    const monthPick = select(
      'Reporting month',
      monthLabels,
      monthLabels[month],
      (value) => {
        month = monthLabels.indexOf(value);
        refresh();
      },
    );
    const status = select(
      'Attainment filter',
      ['All stores', 'Behind', 'Close', 'On target', 'No comparison'],
      'Behind',
      refresh,
    );
    const sort = select(
      'Sort stores',
      ['Region order', 'Store name', 'Monthly sales', 'Monthly attainment'],
      'Region order',
      refresh,
    );
    status.dataset.filterDefault = 'All stores';
    const fold = button('Collapse regions', () => {
      if (folded.size === regions.length) folded.clear();
      else regions.forEach((region) => folded.add(region));
      refresh();
    });
    bench.heading.append(
      monthPick,
      button('Add Store', () => edit(), true),
    );
    const statusBar = make('div', '', 'sales-status-tools');
    statusBar.dataset.toolbar = 'main';
    const asOf = make('span');
    const statusGroup = make('div');
    const statusRoot = createRoot(statusGroup);
    bench.onDispose(() => statusRoot.unmount());
    statusGroup.addEventListener(
      'click',
      (event) => {
        const target = (event.target as Element).closest<HTMLButtonElement>(
          'button[data-status]',
        );
        if (target?.dataset.status === status.value) {
          event.stopPropagation();
          status.value = 'All stores';
          status.dispatchEvent(new Event('change', { bubbles: true }));
        }
      },
      true,
    );
    const key = make('div', '', 'sales-legend');
    key.append(make('span', '% to target'), make('span', 'Behind'));
    const scale = createSalesLegend(document);
    key.append(scale);
    key.append(make('span', 'Ahead'));
    statusBar.append(statusGroup, asOf, key);
    bench.toolbar.append(statusBar, status, sort, fold, regionNavigation);
    bench.onSearch(refresh);
    bench.onCompactChange(refresh);
    const { columns, compactColumns } = createSalesColumns({
      getMonth: () => month,
      folded,
      toggleAll: () => fold.click(),
      refresh,
      showStore,
      edit,
    });
    bench.onDispose(installSalesHeader(bench.grid, () => month));
    refresh();

    function read(stores: Store[]) {
      return readStores(stores, month);
    }
    function standing(row: Store) {
      return storeStanding(row, month);
    }

    function refresh() {
      const { matching, list } = filterStores(
        rows,
        bench.currentQuery(),
        month,
        status.value,
      );
      statusRoot.render(
        createElement(SegmentedSwitch, {
          role: 'group',
          ariaLabel: 'Store attainment',
          value: status.value,
          options: ['Behind', 'Close', 'On target', 'No comparison'].map(
            (value) => ({
              value,
              label: `${value === 'On target' ? 'On Target' : value}  ${matching.filter((row) => standing(row) === value).length}`,
              buttonAttributes: { 'data-status': value },
            }),
          ),
          onChange: (value: string | number) => {
            if (typeof value === 'string') {
              status.value = value;
              status.dispatchEvent(new Event('change', { bubbles: true }));
            }
          },
        }),
      );
      const { regionCount, navigation, largestShortfall } = summarizeStores(
        list,
        month,
      );
      regionNavigation.setOptions(navigation);
      asOf.textContent = largestShortfall
        ? `Largest gap: ${largestShortfall.label} (−${compactMoney(largestShortfall.gap)})`
        : 'No sales shortfall in view';
      bench.setSubtitle(
        `${months[month]} ${month < 2 ? 2025 : 2026} closed • ${list.length} co-op stores${window.matchMedia('(max-width: 650px)').matches ? '' : ` • ${regionCount} regions`}`,
      );
      const { data, grand, ranges } = projectStoreRows(
        list,
        month,
        sort.value,
        folded,
      );
      fold.textContent =
        folded.size === regions.length ? 'Expand regions' : 'Collapse regions';
      const compact = window.matchMedia('(max-width: 650px)').matches;
      bench.mergeCells(compact ? [] : ranges);
      regionRows = data;
      bench.render(
        compact ? [...compactColumns] : [...columns],
        data,
        list.length ? [grand] : [],
      );
    }

    type StoreTab = 'Overview' | 'Months' | 'Details';
    function showStore(store: Store, active: StoreTab = 'Overview') {
      const peers = rows.filter(
        (row) =>
          matches(
            bench.currentQuery(),
            row.label,
            row.region,
            row.country ?? '',
          ) &&
          (status.value === 'All stores' || status.value === standing(row)),
      );
      if (!peers.includes(store)) peers.push(store);
      const position = peers.indexOf(store);
      const body = make('div', '', 'scale-profile sales-profile');
      const head = make('div', '', 'scale-profile__heading');
      const meta = make('div', '', 'scale-profile__meta');
      meta.append(make('span', store.id, 'scale-profile__id'));
      const navigation = createRecordNavigation(document, {
        index: position,
        count: peers.length,
        label: `${position + 1} of ${peers.length}`,
        previousLabel: 'Previous store',
        nextLabel: 'Next store',
        className: 'scale-profile__navigation',
        onPrevious: () => showStore(peers[position - 1], active),
        onNext: () => showStore(peers[position + 1], active),
      });
      meta.append(navigation);
      const heading = make('div', '', 'scale-profile__name');
      heading.append(
        make('strong', store.label),
        make(
          'span',
          store.status,
          `scale-profile__stage ${store.status === 'Trading' ? 'active' : ''}`,
        ),
      );
      head.append(
        meta,
        heading,
        make(
          'p',
          `${store.flag ?? ''} ${store.country ?? ''}  •  ${store.format}  •  ${managers[store.managerId] ?? ''}`,
          'scale-profile__location',
        ),
      );
      const tabs = make('div');
      const panel = make('div', '', 'scale-profile__content');
      panel.setAttribute('role', 'tabpanel');
      panel.id = `store-panel-${store.id}`;
      const names: StoreTab[] = ['Overview', 'Months', 'Details'];
      const tabOptions = names.map((name) => ({
        value: name,
        label: name,
        id: `store-${store.id}-${name}`,
        ariaControls: panel.id,
      }));
      const tabProps = (value: StoreTab) => ({
        value,
        options: tabOptions,
        onChange: showTab,
        ariaLabel: 'Store details',
        className: 'scale-profile__tabs rv-tabs--underline',
      });
      const tabControl = mountTabs(tabs, tabProps(active));
      const controls = [
        ...tabs.querySelectorAll<HTMLButtonElement>('[role=tab]'),
      ];
      body.append(head, tabs, panel);
      const section = (title: string, subtitle: string) => {
        const { card, body } = createDetailPanel(title, subtitle, {
          card: 'scale-profile__section',
          heading: 'scale-profile__section-heading',
          body: 'scale-profile__section-content',
        });
        panel.append(card);
        return body;
      };
      function showTab(tab: StoreTab) {
        active = tab;
        tabControl.update(tabProps(tab));
        panel.replaceChildren();
        panel.setAttribute('aria-labelledby', controls[names.indexOf(tab)].id);
        controls.forEach((control, index) => {
          const selected = names[index] === tab;
          control.setAttribute('aria-selected', String(selected));
          control.tabIndex = selected ? 0 : -1;
        });
        const detail = storeDetail(store, month);
        const targets = detail.targets;
        if (tab === 'Overview') {
          const content = section(
            'Against Target',
            `Three periods to ${periodLabel(month)}`,
          );
          const periodsInfo = detail.periods;
          for (const [
            title,
            label,
            actual,
            target,
            variance,
            ratio,
          ] of periodsInfo) {
            const item = make('div', '', 'sales-profile__period');
            const line = make('div', '', 'sales-profile__period-heading');
            const titleText = make('span');
            titleText.append(make('strong', title), make('small', label));
            const state = storeStandingLabel(ratio);
            line.append(
              titleText,
              make(
                'span',
                state,
                `sales-profile__standing ${state.toLowerCase().replace(' ', '-')}`,
              ),
            );
            const track = createProgressElement(document, {
              label: `${title} attainment`,
              value: ratio,
              max: 100,
            });
            const summary = make('div', '', 'sales-profile__period-summary');
            const detail = make('span');
            detail.append(
              make('strong', ratio == null ? '—' : `${Math.round(ratio)}%`),
              make(
                'small',
                ratio == null
                  ? 'No comparable sales and target'
                  : `${storeMoney(actual)} comparable sales / ${storeMoney(target)} target`,
              ),
            );
            summary.append(
              detail,
              make(
                'span',
                ratio == null
                  ? ''
                  : `${variance < 0 ? '▼' : '▲'} ${signedVariance(variance)}`,
                variance < 0 ? 'negative' : 'positive',
              ),
            );
            item.append(line, track, summary);
            content.append(item);
          }
          const chart = section(
            'By Month',
            "FY26 sales, a tick at each month's target",
          );
          const bars = make('div', '', 'sales-profile__chart');
          const max = detail.chartMax;
          months.forEach((name, index) => {
            const col = make('div', '', 'sales-profile__chart-column');
            const plot = make('div', '', 'sales-profile__plot');
            const bar = make(
              'span',
              '',
              `sales-profile__bar ${index === month ? 'current' : ''} ${store.missingSales[index] ? 'empty' : ''}`,
            );
            bar.style.height = `${Math.max(0, ((store.missingSales[index] ? targets[index] : store.sales[index]) / max) * 100)}%`;
            const tick = make('i');
            tick.style.bottom = `${(targets[index] / max) * 100}%`;
            plot.append(bar);
            if (!store.missingSales[index]) plot.append(tick);
            col.append(plot, make('small', name));
            bars.append(col);
          });
          bars.setAttribute(
            'aria-label',
            `${store.label}, FY26 sales against target by month`,
          );
          chart.append(bars);
        } else if (tab === 'Months') {
          const content = section('Every Month', 'FY26, November to October');
          const table = make('table', '', 'sales-profile__table');
          table.setAttribute(
            'aria-label',
            `${store.label}, FY26 sales against target by month`,
          );
          const thead = make('thead');
          const header = make('tr');
          for (const label of ['Month', 'Actual', 'Target', 'Variance', '%'])
            header.append(make('th', label));
          thead.append(header);
          const tbody = make('tbody');
          months.forEach((name, index) => {
            const tr = make('tr');
            const actual = store.sales[index],
              target = targets[index],
              missing = store.missingSales[index],
              ratio = missing ? null : attainment(actual, target);
            const date = make('td', `${name} ${index < 2 ? 2025 : 2026}`);
            if (index > month) date.append(make('small', ' Open'));
            const variance = make(
              'td',
              missing || !target
                ? 'No variance'
                : `${actual < target ? '▼' : '▲'} ${signedVariance(actual - target)}`,
              missing || !target
                ? 'muted'
                : actual < target
                  ? 'negative'
                  : 'positive',
            );
            const rate = make('td');
            rate.append(
              make(
                'span',
                ratio == null ? '—' : `${Math.round(ratio)}%`,
                `sales-profile__rate ${ratio == null ? '' : ratio >= 108 ? 'ahead' : ratio >= 100 ? 'good' : ratio < 95 ? 'bad' : 'warn'}`,
              ),
            );
            tr.append(
              date,
              make('td', missing ? 'None' : storeMoney(actual)),
              make('td', target ? storeMoney(target) : 'None'),
              variance,
              rate,
            );
            tbody.append(tr);
          });
          table.append(thead, tbody);
          content.append(table);
        } else {
          const details = section('Details', 'Where it trades and who runs it');
          const list = make('dl', '', 'scale-profile__details');
          const opened = detail.opened;
          for (const [label, value] of [
            ['Store code', store.id],
            ['Region', store.region],
            ['Country', `${store.flag ?? ''} ${store.country ?? ''}`],
            ['Format', store.format],
            ['Status', store.status],
            ['Manager', managers[store.managerId] ?? ''],
            ['Active memberships', number(store.members)],
            ['Opened', opened],
          ])
            list.append(make('dt', label), make('dd', value));
          details.append(list);
          const targetContent = section('Targets', 'Net sales per fiscal year');
          const targetList = make('dl', '', 'scale-profile__details');
          for (const [label, value] of [
            ['FY26 target', store.target ? dollar(store.target) : 'None'],
            [
              'FY25 target',
              store.priorTarget ? dollar(store.priorTarget) : 'None',
            ],
            [
              'Refit closure',
              store.status === 'Refit' && store.missingSales[10]
                ? 'Sep 2026'
                : 'None',
            ],
          ])
            targetList.append(make('dt', label), make('dd', value));
          targetContent.append(targetList);
        }
      }

      showTab(active);
      const extra = make('div', '', 'scale-profile__footer-extra');
      const remove = button('Delete', () =>
        removeRecord(bench, rows, store, store.label, refresh),
      );
      remove.classList.add('rv-btn-danger', 'scale-profile__delete');
      remove.dataset.icon = 'trash';
      const exportButton = button('Export CSV', () => {
        exportStoreCsv(store);
      });
      exportButton.dataset.icon = 'download';
      extra.append(remove, exportButton);
      bench.form(
        store.label,
        [body],
        () => {
          edit(store, true);
          return false;
        },
        extra,
        'Edit',
        () => tabControl.destroy(),
        {
          cancel: false,
          submit: { icon: 'edit' },
          close: { label: 'Close', className: 'scale-drawer-close' },
        },
      );
    }

    function edit(store?: Store, fromView = false) {
      const name = input('Store name', store?.label);
      name.required = true;
      name.placeholder = 'Lisbon Chiado';
      const country = select(
        'Country',
        countryOptions.map((item) => item.country),
        store?.country ?? 'United States',
      );
      const format = select(
        'Format',
        ['Standard', 'Flagship', 'Outlet'],
        store?.format ?? 'Standard',
      );
      const statusControl = select(
        'Status',
        ['Pre-opening', 'Trading', 'Refit'],
        store?.status ?? 'Pre-opening',
      );
      const manager = personSelect(
        'Manager',
        Object.values(managers),
        managers[store?.managerId ?? 'mgr_ms'],
      );
      const target = input(
        'FY26 Sales Target',
        store?.target ? String(store.target) : '',
        'number',
      );
      target.min = '0';
      target.step = '1';
      target.placeholder = '3200000';
      const members = input(
        'Active memberships',
        String(store?.members ?? 0),
        'number',
      );
      members.min = '0';
      members.step = '1';
      members.required = true;
      const body = make('div', '', 'scale-edit sales-edit');
      body.append(
        make(
          'p',
          store?.id ?? 'No sales until its first closed month.',
          'scale-edit__subtitle',
        ),
      );
      const pair = (first: HTMLElement, second: HTMLElement) => {
        const row = make('div', '', 'scale-edit__pair');
        row.append(first, second);
        return row;
      };
      const countryField = field('Country', country);
      const countryHint = make('small');
      const updateCountryHint = () => {
        const selected = countryOptions.find(
          (item) => item.country === country.value,
        );
        countryHint.textContent = `Sits under ${selected?.region ?? ''}.`;
      };
      country.addEventListener('change', updateCountryHint);
      updateCountryHint();
      countryField.append(countryHint);
      const moneyField = field('FY26 Sales Target', target);
      const box = make('div', '', 'scale-edit__money');
      box.append(make('span', '$'), target);
      moneyField.append(
        box,
        make(
          'small',
          'Net sales for Nov to Oct, phased by the season curve over the months the store trades.',
        ),
      );
      const error = make('p', '', 'scale-profile__error');
      error.setAttribute('role', 'alert');
      error.hidden = true;
      const membershipField = field('Active memberships', members);
      membershipField.append(
        make(
          'small',
          'Totals add memberships across stores; people may belong to more than one store.',
        ),
      );
      body.append(
        field('Name', name),
        pair(countryField, field('Format', format)),
        pair(field('Status', statusControl), field('Manager', manager)),
        membershipField,
        moneyField,
        error,
      );
      const back =
        fromView && store ? button('Back', () => showStore(store)) : undefined;
      bench.form(
        store ? 'Edit Store' : 'New Store',
        [body],
        () => {
          const errorMessage = storeNameError(name.value, rows, store);
          if (errorMessage) {
            error.textContent = errorMessage;
            error.hidden = false;
            return false;
          }
          const form = {
            label: name.value,
            country: country.value,
            format: format.value,
            status: statusControl.value,
            manager: manager.value,
            target: Number(target.value),
            members: Number(members.value),
          };
          const draft = storeDraftValues(form, store);
          if (store) {
            const previous = structuredClone(store);
            Object.assign(store, draft);
            folded.delete(store.region);
            refresh();
            bench.report('Store saved.', () => {
              Object.assign(store, previous);
              refresh();
            });
            if (fromView) {
              showStore(store);
              return false;
            }
          } else {
            const created = createStore(form, rows);
            rows.push(created);
            folded.delete(created.region);
            refresh();
            bench.report('Store created.', () => {
              const index = rows.indexOf(created);
              if (index >= 0) rows.splice(index, 1);
              refresh();
            });
            showStore(created);
            return false;
          }
          return true;
        },
        back,
        store ? 'Save Changes' : 'Create Store',
        undefined,
        { close: { label: 'Close', className: 'scale-drawer-close' } },
      );
    }
  },
};
