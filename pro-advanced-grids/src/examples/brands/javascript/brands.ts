import { brandTooltip } from '../brand-config';
import { brandNameError, brandDraftValues, createBrand } from '../brand-editor';
import {
  buyers,
  hueColors,
  callNotes,
  metricSteps,
  metricValue,
  exportBrandCsv,
  brandDetail,
  type BrandTab,
} from '../brand-details';
import { createBrandColumns } from '../brand-columns';
import { projectBrandGrid } from '../brand-projection';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { SegmentedSwitch } from '@revolist/ui/react';
import { badgeClassName, createRecordNavigation } from '@revolist/ui/native';
import sortIcon from '@fortawesome/fontawesome-free/svgs/solid/arrow-down-wide-short.svg?raw';
import { mountTabs } from '@revolist/ui/native';
import { createDetailPanel } from '../../../../../composables/detail-panel';
import '@revolist/revogrid-pro/styles.css';
import { calendarField } from '../../../shared/ui-calendar-field';
import { styleProfit } from '../brand-style-model';
import { monthlyMetric } from '../brand-month-model';
import {
  button,
  field,
  input,
  make,
  money,
  number,
  removeRecord,
  select,
  personSelect,
  total,
  type Example,
} from '../../../shared/workbench-ui';

import {
  decisions,
  colors,
  brandMarks,
  brandPct,
  brandCurrency,
  monthLabels,
  metrics,
  createBrands,
  readBrand,
  aggregateBrands,
  brandMatches,
  isBrandInReviewQueue,
  projectBrands,
  type Brand,
  type Metric,
} from '../brand-model';

export const brandScorecard: Example = {
  id: 'brand-scorecard',
  title: 'Brand Scorecard',
  description:
    'Compare brand performance, monthly ranges, and next-season decisions',
  setup(bench) {
    bench.grid.tooltip = brandTooltip;
    let reverse = false;
    const brands = createBrands();
    const collapsed = new Set<string>();
    let view = 'Months';
    const chart = select(
      'Charted metric',
      metrics.map((metric) => metric.label),
      'Net Sales',
      (value) => {
        view = value === 'Profit per Style' ? 'Styles' : 'Months';
        refresh();
      },
    );
    const decision = select(
      'Season decision',
      ['All decisions', ...decisions],
      'All decisions',
      refresh,
    );
    let reviewOnly = false;
    const reviewQueue = button('Review trim & exit', () => {
      reviewOnly = !reviewOnly;
      refresh();
    });
    reviewQueue.dataset.toolbar = 'search';
    const modes = make('div');
    modes.className = 'brand-view-switch';
    const modesRoot = createRoot(modes);
    const renderModes = () =>
      modesRoot.render(
        createElement(SegmentedSwitch, {
          value: view,
          role: 'group',
          ariaLabel: 'Scorecard view',
          options: ['Months', 'Styles'].map((mode) => ({
            value: mode,
            label: mode,
            buttonAttributes: {
              'data-icon': mode === 'Months' ? 'bar-chart' : 'cube',
            },
          })),
          onChange: (mode: string | number) => {
            if (mode !== 'Months' && mode !== 'Styles') return;
            view = mode;
            chart.value = mode === 'Styles' ? 'Profit per Style' : 'Net Sales';
            refresh();
          },
        }),
      );
    bench.onDispose(() => modesRoot.unmount());
    bench.heading.append(
      modes,
      button('Add Brand', () => edit(), true),
    );
    decision.dataset.filterDefault = 'All decisions';
    bench.toolbar.append(decision, reviewQueue);
    bench.grid.rowDefinitions = [{ type: 'rowPinStart', index: 0, size: 140 }];
    bench.onSearch(refresh);
    bench.onCompactChange(refresh);
    refresh();

    function read(brand: Brand, key: Metric['key']) {
      return readBrand(brand, key);
    }
    function aggregate(items: Brand[], metric: Metric) {
      return aggregateBrands(items, metric);
    }

    function matchesDecision(brand: Brand) {
      return brandMatches(brand, bench.currentQuery(), decision.value);
    }
    function inReviewQueue(brand: Brand) {
      return isBrandInReviewQueue(brand);
    }

    function refresh() {
      const selected =
        metrics.find((metric) => metric.label === chart.value) ?? metrics[0];
      renderModes();
      const { visible, reviewCount, active } = projectBrands(
        brands,
        bench.currentQuery(),
        decision.value,
        reviewOnly,
        reverse,
        selected,
      );
      const count = make('span', String(reviewCount));
      count.className =
        badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
        ' demo-inline-badge';
      reviewQueue.replaceChildren(
        document.createTextNode('Review trim & exit '),
        count,
      );
      reviewQueue.setAttribute(
        'aria-label',
        `Review trim and exit calls, ${reviewCount} ${reviewCount === 1 ? 'brand' : 'brands'}`,
      );
      reviewQueue.setAttribute('aria-pressed', String(reviewOnly));
      const compact = window.matchMedia('(max-width: 650px)').matches;
      const projection = projectBrandGrid(
        visible,
        active,
        selected,
        reverse,
        collapsed,
        compact,
      );
      const { rows, ranges } = projection;
      const toggle = (section: string) => {
        if (collapsed.has(section)) collapsed.delete(section);
        else collapsed.add(section);
        refresh();
      };
      const columns = createBrandColumns({
        brands,
        visible,
        active,
        selected,
        compact,
        view,
        projection,
        toggle,
        showBrand,
        edit,
      });
      bench.setSubtitle(
        `Oct 2025 to Sep 2026 • ${visible.length} ${visible.length === 1 ? 'brand' : 'brands'} • ${total(visible, (brand) => brand.styles)} styles`,
      );
      bench.stats([]);
      bench.summary.hidden = false;
      bench.summary.classList.add('brand-chart-controls');
      const sort = button('Rank brands', () => {
        reverse = !reverse;
        refresh();
      });
      sort.innerHTML = sortIcon;
      sort.querySelector('svg')?.setAttribute('aria-hidden', 'true');
      sort.setAttribute('aria-label', 'Rank brands by ' + selected.label);
      sort.setAttribute('aria-pressed', String(reverse));
      sort.title = reverse
        ? `Showing brands ranked by ${selected.label}`
        : `Rank brands by ${selected.label}`;
      bench.summary.append(chart, sort);
      bench.mergeCells(ranges);
      bench.render(
        columns,
        visible.length ? (compact ? [...rows, { overall: true }] : rows) : [],
        visible.length ? [{ band: true }, { call: true }] : [],
        visible.length && !compact ? [{ overall: true }] : [],
      );
    }

    function showBrand(brand: Brand, active: BrandTab = 'Overview') {
      const visible = brands.filter(
        (item) => matchesDecision(item) && (!reviewOnly || inReviewQueue(item)),
      );
      if (reverse)
        visible.sort(
          (a, b) =>
            read(
              b,
              (
                metrics.find((metric) => metric.label === chart.value) ??
                metrics[0]
              ).key,
            ) -
            read(
              a,
              (
                metrics.find((metric) => metric.label === chart.value) ??
                metrics[0]
              ).key,
            ),
        );
      if (!visible.includes(brand)) visible.push(brand);
      const position = visible.indexOf(brand);
      const body = make('div', '', 'scale-profile brand-profile');
      const head = make('div', '', 'scale-profile__heading');
      const meta = make('div', '', 'scale-profile__meta');
      meta.append(make('span', brand.referenceId, 'scale-profile__id'));
      const navigation = createRecordNavigation(document, {
        index: position,
        count: visible.length,
        label: `${position + 1} of ${visible.length}`,
        previousLabel: 'Previous brand',
        nextLabel: 'Next brand',
        className: 'scale-profile__navigation',
        previousText: '‹',
        nextText: '›',
        onPrevious: () => showBrand(visible[position - 1], active),
        onNext: () => showBrand(visible[position + 1], active),
      });
      meta.append(navigation);
      const heading = make('div', '', 'scale-profile__name');
      const mark =
        brandMarks[Math.max(0, brands.indexOf(brand)) % brandMarks.length];
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', mark.viewBox);
      svg.setAttribute('aria-hidden', 'true');
      svg.classList.add('brand-profile__mark');
      svg.style.color = brand.color;
      const path = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'path',
      );
      path.setAttribute('d', mark.path);
      svg.append(path);
      heading.append(
        svg,
        make('strong', brand.label),
        make('span', brand.status, 'scale-profile__stage'),
        make(
          'span',
          brand.decision,
          `scale-profile__stage ${brand.decision === 'Grow' ? 'active' : ''}`,
        ),
      );
      head.append(
        meta,
        heading,
        make(
          'p',
          `${brand.tier}  •  ${buyers[brand.buyerId] ?? ''}  •  Since ${brand.since}`,
          'scale-profile__location',
        ),
      );
      const tabs = make('div');
      const panel = make('div', '', 'scale-profile__content');
      panel.setAttribute('role', 'tabpanel');
      panel.id = `brand-panel-${brand.id}`;
      const names: BrandTab[] = ['Overview', 'Styles', 'Months', 'Details'];
      const tabOptions = names.map((name) => ({
        value: name,
        label: name,
        id: `brand-${brand.id}-${name}`,
        ariaControls: panel.id,
      }));
      const tabProps = (value: BrandTab) => ({
        value,
        options: tabOptions,
        onChange: showTab,
        ariaLabel: 'Brand details',
        className: 'scale-profile__tabs rv-tabs--underline',
      });
      const tabControl = mountTabs(tabs, tabProps(active));
      const controls = [
        ...tabs.querySelectorAll<HTMLButtonElement>('[role=tab]'),
      ];
      body.append(head, tabs, panel);
      let callRoot: ReturnType<typeof createRoot> | undefined;
      const disposeCall = () => {
        callRoot?.unmount();
        callRoot = undefined;
      };
      const section = (title: string, subtitle: string) => {
        const { card, body } = createDetailPanel(title, subtitle, {
          card: 'scale-profile__section',
          heading: 'scale-profile__section-heading',
          body: 'scale-profile__section-content',
        });
        panel.append(card);
        return body;
      };
      const table = (label: string, headings: string[]) => {
        const result = make('table', '', 'brand-profile__table');
        result.setAttribute('aria-label', label);
        const thead = make('thead'),
          tr = make('tr');
        headings.forEach((name) => tr.append(make('th', name)));
        thead.append(tr);
        result.append(thead);
        return result;
      };
      function showTab(tab: BrandTab) {
        active = tab;
        tabControl.update(tabProps(tab));
        disposeCall();
        panel.replaceChildren();
        panel.setAttribute('aria-labelledby', controls[names.indexOf(tab)].id);
        controls.forEach((control, index) => {
          const selected = names[index] === tab;
          control.setAttribute('aria-selected', String(selected));
          control.tabIndex = selected ? 0 : -1;
        });
        const profile = brandDetail(brand, visible);
        if (tab === 'Overview') {
          const call = section('Buy Call', "Next season's buy");
          const group = make('div');
          callRoot = createRoot(group);
          callRoot.render(
            createElement(SegmentedSwitch, {
              role: 'group',
              ariaLabel: 'Next season call',
              className: 'brand-profile__calls',
              value: brand.decision,
              options: decisions.map((value) => ({ value, label: value })),
              onChange: (choice: string | number) => {
                if (typeof choice !== 'string' || brand.decision === choice)
                  return;
                const previous = brand.decision;
                brand.decision = choice;
                refresh();
                showBrand(brand, 'Overview');
                bench.report(`Buy call set to ${choice}.`, () => {
                  brand.decision = previous;
                  refresh();
                });
              },
            }),
          );
          call.append(
            group,
            make(
              'small',
              callNotes[brand.decision],
              'brand-profile__call-note',
            ),
          );
          const content = section(
            'Against the Portfolio',
            'Oct 2025 to Sep 2026, brands in view',
          );
          const grid = table(
            `${brand.label} against the portfolio on every line`,
            ['Line', 'Brand', 'Portfolio', 'Standing'],
          );
          const tbody = make('tbody');
          for (const group of profile.groups) {
            const groupRow = make('tr', '', 'brand-profile__group-row');
            const title = make('td', group.group);
            title.colSpan = 4;
            groupRow.append(title);
            tbody.append(groupRow);
            for (const item of group.metrics) {
              const row = make('tr');
              row.append(
                make('td', item.metric.label),
                make('td', item.value),
                make('td', item.portfolio),
                make('td', item.standing, item.tone),
              );
              tbody.append(row);
            }
          }
          grid.append(tbody);
          content.append(grid);
        } else if (tab === 'Styles') {
          const records = brand.styleRecords;
          const losses = profile.losses;
          const chart = section(
            'Profit by Style',
            `${records.length} styles, ${losses} at a loss, sized by orders`,
          );
          if (!records.length)
            chart.append(make('p', 'No styles yet.', 'brand-profile__empty'));
          else {
            for (const category of profile.chart) {
              const row = make('div', '', 'brand-profile__category');
              const track = make('div', '', 'brand-profile__category-track');
              track.style.setProperty('--zero', `${category.zero}%`);
              for (const item of category.points) {
                const point = make(
                  'i',
                  '',
                  item.profit < 0 ? 'loss' : 'profit',
                );
                point.style.left = `${item.left}%`;
                point.style.width = point.style.height = `${item.size}px`;
                point.title = item.title;
                track.append(point);
              }
              row.append(
                make('span', category.category),
                make('small', category.minimum),
                track,
                make('strong', category.maximum),
              );
              chart.append(row);
            }
            chart.append(
              make(
                'div',
                'Loses money                         Makes money',
                'brand-profile__legend',
              ),
            );
          }
          const content = section('Every Style', 'Contribution, best first');
          const grid = table(`${brand.label} styles`, [
            'Style',
            'Net Sales',
            'Orders',
            'Profit',
          ]);
          const tbody = make('tbody');
          for (const style of profile.sortedStyles) {
            const tr = make('tr');
            const cell = make('td');
            cell.append(
              make('span', style.name),
              make('small', style.category),
            );
            const profit = styleProfit(style);
            tr.append(
              cell,
              make('td', brandCurrency(style.net)),
              make('td', number(Math.round(style.orders))),
              make(
                'td',
                `${profit < 0 ? '−' : ''}${brandCurrency(Math.abs(profit))}`,
                profit < 0 ? 'behind' : '',
              ),
            );
            tbody.append(tr);
          }
          grid.append(tbody);
          content.append(grid);
        } else if (tab === 'Months') {
          const content = section('Every Month', 'Oct 2025 to Sep 2026');
          if (!brand.monthData.length || !read(brand, 'sales'))
            content.append(make('p', 'No sales yet.', 'brand-profile__empty'));
          else {
            const grid = table(`${brand.label} by month`, [
              'Month',
              'Net Sales',
              'Growth on LY',
              'Gross Margin',
              'Markdown',
            ]);
            const tbody = make('tbody');
            brand.monthData.forEach((data, index) => {
              const row = make('tr');
              row.append(
                make('td', `${monthLabels[index]} ${index < 3 ? 2025 : 2026}`),
              );
              for (const key of [
                'sales',
                'change',
                'margin',
                'markdown',
              ] as const) {
                const value = monthlyMetric([data], key, brand.styles);
                const metric = metrics.find((item) => item.key === key)!;
                row.append(
                  make('td', value == null ? '–' : metricValue(metric, value)),
                );
              }
              tbody.append(row);
            });
            grid.append(tbody);
            content.append(grid);
          }
        } else {
          const content = section('Details', 'Who buys it and what it sells');
          const list = make('dl', '', 'scale-profile__details');
          const categories = profile.categories;
          for (const [label, value] of [
            ['Brand code', brand.referenceId],
            ['Tier', brand.tier],
            ['Status', brand.status],
            ['Buy call', brand.decision],
            ['Buyer', buyers[brand.buyerId] ?? ''],
            ['Stocked since', String(brand.since)],
            ['Styles', `${brand.styleRecords.length} styles`],
            ['Categories', categories.join(', ') || 'None'],
            [
              'Last year',
              brand.isNew
                ? 'New'
                : `${brand.change > 0 ? '+' : ''}${brandPct(brand.change)} on net sales`,
            ],
          ])
            list.append(make('dt', label), make('dd', value));
          content.append(list);
        }
      }
      showTab(active);
      const extra = make('div', '', 'scale-profile__footer-extra');
      const remove = button('Remove', () =>
        removeRecord(bench, brands, brand, brand.label, refresh),
      );
      remove.classList.add('rv-btn-danger', 'scale-profile__delete');
      remove.dataset.icon = 'trash';
      const exportButton = button('Export CSV', () => {
        exportBrandCsv(brand, visible);
      });
      exportButton.dataset.icon = 'download';
      extra.append(remove, exportButton);
      bench.form(
        brand.label,
        [body],
        () => {
          edit(brand, true);
          return false;
        },
        extra,
        'Edit',
        () => {
          disposeCall();
          tabControl.destroy();
        },
        {
          cancel: false,
          submit: { icon: 'edit' },
          close: { label: 'Close', className: 'scale-drawer-close' },
        },
      );
    }

    function edit(brand?: Brand, fromView = false) {
      const name = input('Brand name', brand?.label);
      name.required = true;
      const tier = select(
        'Tier',
        ['Own Label', 'Partner', 'Exclusive'],
        brand?.tier ?? 'Partner',
      );
      const buyer = personSelect(
        'Buyer',
        Object.values(buyers),
        buyers[brand?.buyerId ?? 'lucas'],
      );
      const status = select(
        'Status',
        ['Onboarding', 'Active', 'Exiting'],
        brand?.status ?? 'Onboarding',
      );
      const call = select(
        'Next Season Call',
        decisions,
        brand?.decision ?? 'Hold',
      );
      const hues = Object.keys(hueColors);
      const color = select(
        'Mark Color',
        hues.map((value) => value[0].toUpperCase() + value.slice(1)),
        (brand?.hue ?? 'teal').replace(/^./, (char) => char.toUpperCase()),
      );
      const firstDrop = calendarField('First Delivery', brand?.firstDrop ?? '');
      const body = make('div', '', 'scale-edit brand-edit');
      body.append(
        make(
          'p',
          brand?.referenceId ??
            'Onboards with no sales until its first delivery sells.',
          'scale-edit__subtitle',
        ),
      );
      const pair = (first: HTMLElement, second: HTMLElement) => {
        const row = make('div', '', 'scale-edit__pair');
        row.append(first, second);
        return row;
      };
      const statusField = field('Status', status);
      const statusHint = make('small');
      const statusHints: Record<string, string> = {
        Onboarding: 'Active once its first delivery sells.',
        Active: 'Active brands can be bought and sold.',
        Exiting: 'Exiting sells through with no new buy.',
      };
      const refreshStatus = () => {
        statusHint.textContent = statusHints[status.value] ?? '';
      };
      status.addEventListener('change', refreshStatus);
      refreshStatus();
      statusField.append(statusHint);
      const callField = field('Next Season Call', call),
        callHint = make('small');
      const refreshCall = () => {
        callHint.textContent = callNotes[call.value];
      };
      call.addEventListener('change', refreshCall);
      refreshCall();
      callField.append(callHint);
      const colorField = field('Mark Color', color);
      colorField.append(make('small', 'Colors its mark, bars and dots.'));
      const error = make('p', '', 'scale-profile__error');
      error.hidden = true;
      error.setAttribute('role', 'alert');
      body.append(
        field('Name', name),
        pair(field('Tier', tier), field('Buyer', buyer)),
        pair(statusField, callField),
        colorField,
      );
      if (!brand || brand.status === 'Onboarding')
        body.append(field('First Delivery', firstDrop));
      body.append(error);
      const back =
        brand && fromView ? button('Back', () => showBrand(brand)) : undefined;
      bench.form(
        brand ? 'Edit Brand' : 'New Brand',
        [body],
        () => {
          const message = brandNameError(name.value, brands, brand);
          if (message) {
            error.hidden = false;
            error.textContent = message;
            return false;
          }
          const form = {
            label: name.value,
            tier: tier.value,
            buyer: buyer.value,
            status: status.value,
            decision: call.value,
            hue: color.value,
            firstDrop: firstDrop.value || null,
          };
          const draft = brandDraftValues(form);
          if (brand) {
            const previous = structuredClone(brand);
            Object.assign(brand, draft);
            refresh();
            bench.report('Brand saved.', () => {
              Object.assign(brand, previous);
              refresh();
            });
            if (fromView) {
              showBrand(brand);
              return false;
            }
          } else {
            const created = createBrand(form, brands);
            brands.push(created);
            refresh();
            bench.report('Brand created.', () => {
              const index = brands.indexOf(created);
              if (index >= 0) brands.splice(index, 1);
              refresh();
            });
            showBrand(created);
            return false;
          }
          return true;
        },
        back,
        brand ? 'Save Changes' : 'Create Brand',
        undefined,
        { close: { label: 'Close', className: 'scale-drawer-close' } },
      );
    }
  },
};
