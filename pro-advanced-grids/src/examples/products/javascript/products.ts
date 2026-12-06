import { Summary } from '@revolist/ui/react-control';
import bulkDeleteIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import bulkExportIcon from '@fortawesome/fontawesome-free/svgs/solid/download.svg?raw';
import saveViewIcon from '@fortawesome/fontawesome-free/svgs/solid/floppy-disk.svg?raw';
import { mountActionBar } from '@revolist/ui/action-bar';
import { KeyedRowSelectionPlugin } from '@revolist/revogrid-pro';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Legend, Menu, MenuItem, SegmentedSwitch } from '@revolist/ui/react';
import {
  badgeClassName,
  createControl,
  createNumberStepperElement,
  createProgressElement,
  mountTabs,
} from '@revolist/ui/native';
import { createDetailPanel } from '../../../../../composables/detail-panel';
import { createDropdownControl } from '@revolist/ui/dropdown/control';
import infoIcon from '@fortawesome/fontawesome-free/svgs/solid/circle-info.svg?raw';

import { demoColors } from '../../../../../composables/demo-colors';
import '@revolist/ui/styles/calendar.scss';
import {
  AdvanceFilterPlugin,
  GridPopoverPlugin,
  compileFilterAst,
  type FilterAst,
  type FilterAstEditorHandle,
} from '@revolist/revogrid-pro';
import { promotionNames, weeklyContribution } from '../product-promotion-model';
import type { ProductWeek } from '../product-guardrails';
import { createProductColumns } from '../product-columns';
import { createProductFilter } from '../product-config';
import { productWeekDetails } from '../product-week';
import {
  defaultProductTargets,
  productTargetEntries,
  previewProductTargets,
} from '../product-targets';
import {
  productOwners as owners,
  productDepartments as departments,
  productNameError,
  updateProduct,
  createProduct,
} from '../product-editor';
import {
  loadDecisionViews,
  saveDecisionViews,
  type DecisionView,
} from '../product-decision-views';
import {
  createProductCalendarType,
  productCalendarDates,
  refreshProductPreviewCells,
  type ProductPreview,
} from '../product-calendar';
import { productIcon, productMoney } from '../product-renderers';
import {
  formatProductDecision as formatDecision,
  productWeekLabel as weekLabel,
  signedProductMoney as signedMoney,
  productDecisionOptions,
  productDetail,
} from '../product-detail';
import {
  createProducts,
  projectProductCandidates,
  projectProductView,
  type Product,
} from '../product-model';
import { exportProductSelection, needsStockReview } from '../product-selection';
import { RowSelectPlugin } from '@revolist/revogrid-pro';
import {
  button,
  compactMoney,
  field,
  input,
  make,
  money,
  number,
  pct,
  removeRecord,
  select,
  personSelect,
  total,
  type Example,
} from '../../../shared/workbench-ui';
import type { ColumnData, ColumnRegular } from '@revolist/revogrid';

export const productKpis: Example = {
  id: 'product-kpis',
  title: 'Sales Performance',
  description:
    'Revenue, margin, and promotion performance against product targets',
  setup(bench) {
    let window = 13;
    let weeklySalesTarget = 20000;
    let minimumMargin = 25;
    let maxDiscount = 20;
    let preview: ProductPreview | undefined;
    const previewWeek = (row: Record<string, any>) =>
      preview && preview.sku === row.sku
        ? (row.product as Product).weeks[
            (row.product as Product).weeks.length - 26 + preview.index
          ]
        : undefined;

    const rows = createProducts();
    let activeFilter: FilterAst | undefined;
    let activeGuardrail: number | undefined;
    let decisionViews = loadDecisionViews();
    let filterPlugin: AdvanceFilterPlugin | undefined;
    let filterEditor: FilterAstEditorHandle | undefined;
    let filterRefreshVersion = 0;
    let filterRows: Record<string, unknown>[] = [];
    let filterPopover: GridPopoverPlugin | undefined;
    bench.grid.filter = createProductFilter(rows, () => filterRows);
    const periods = make('div');
    const periodProps = () => ({
      value: window,
      ariaLabel: 'Reporting period',
      options: [4, 13, 26].map((weeks) => ({
        value: weeks,
        label: `${weeks}W`,
        ariaLabel: `${weeks}W, last ${weeks} weeks`,
      })),
      onChange: (weeks: string | number) => {
        if (typeof weeks === 'number') {
          window = weeks;
          markViewModified();
          refresh();
        }
      },
    });
    const periodRoot = createRoot(periods);
    const renderPeriods = () =>
      periodRoot.render(
        createElement(SegmentedSwitch, { ...periodProps(), role: 'group' }),
      );
    renderPeriods();
    bench.onDispose(() => periodRoot.unmount());
    bench.heading.append(
      periods,
      button('Add Product', () => editProduct(), true),
    );
    const filter = button('Filter', openFilters);
    filter.dataset.icon = 'filter';
    const targetsButton = button('Performance targets', openPerformanceTargets);
    targetsButton.dataset.icon = 'sliders';
    targetsButton.classList.add('workbench-icon');
    targetsButton.setAttribute('aria-label', 'Performance targets');
    targetsButton.title = 'Performance targets';
    const views = select(
      'Decision view',
      ['Current view', ...decisionViews.map((view) => view.name)],
      'Current view',
      (value) => {
        deleteView.disabled = value === 'Current view';
        const view = decisionViews.find((item) => item.name === value);
        if (!view) return;
        window = view.weeks;
        activeGuardrail = view.guardrail ?? undefined;
        weeklySalesTarget = view.weeklySalesTarget;
        minimumMargin = view.minimumMargin;
        maxDiscount = view.maxDiscount;
        clearSelection();
        bench.resetPage();
        refresh();
      },
    );
    const updateViews = (selected = 'Current view') => {
      views.setOptions(
        ['Current view', ...decisionViews.map((view) => view.name)].map(
          (value) => ({ value, label: value }),
        ),
      );
      views.value = selected;
      deleteView.disabled = selected === 'Current view';
      saveDecisionViews(decisionViews);
    };
    const saveView = button('Save view', () => {
      const name = input('View name', '');
      name.required = true;
      bench.form(
        'Save decision view',
        [
          make(
            'p',
            'Saves the reporting period, selected guardrail and performance targets. Search and advanced filters remain separate.',
          ),
          field('View name', name),
        ],
        () => {
          const label = name.value.trim();
          if (!label || label === 'Current view') return false;
          const view: DecisionView = {
            name: label,
            weeks: window,
            guardrail: activeGuardrail ?? null,
            weeklySalesTarget,
            minimumMargin,
            maxDiscount,
          };
          decisionViews = [
            ...decisionViews.filter((item) => item.name !== label),
            view,
          ];
          updateViews(label);
        },
      );
    });
    const deleteView = button('Delete view', () => {
      decisionViews = decisionViews.filter((view) => view.name !== views.value);
      updateViews();
    });
    for (const [control, label, icon] of [
      [saveView, 'Save view', saveViewIcon],
      [deleteView, 'Delete view', bulkDeleteIcon],
    ] as const) {
      control.classList.add('workbench-icon', 'product-view-icon');
      control.setAttribute('aria-label', label);
      control.title = label;
      control.innerHTML = icon;
      control.querySelector('svg')?.setAttribute('aria-hidden', 'true');
    }
    deleteView.classList.add('rv-btn-danger');
    deleteView.disabled = true;
    const markViewModified = () => {
      views.value = 'Current view';
      deleteView.disabled = true;
    };
    bench.grid.resize = true;
    bench.grid.classList.add('product-column-lines');
    bench.toolbar.append(filter, targetsButton, views, saveView, deleteView);
    const bulkHost = make('div', '', 'campaign-bulk-host');
    bulkHost.hidden = true;
    bench.toolbar.insertAdjacentElement('afterend', bulkHost);
    let selectedIds = new Set<string>();
    const selectedProducts = () =>
      rows.filter((row) => selectedIds.has(row.id));
    const clearSelection = () => {
      void bench.grid
        .getPlugins()
        .then((plugins) =>
          plugins
            .find((plugin) => plugin instanceof KeyedRowSelectionPlugin)
            ?.clear(),
        );
    };
    const guardrailFilters = [
      { label: 'Sales below target', shortLabel: 'Low sales' },
      { label: 'Margin below floor', shortLabel: 'Low margin' },
      { label: 'Discount above cap', shortLabel: 'High discount' },
      { label: 'Cover < 4 wk', shortLabel: 'Low cover' },
    ].map(({ label, shortLabel }, index) => {
      const control = button(shortLabel, () => {
        activeGuardrail = activeGuardrail === index ? undefined : index;
        markViewModified();
        clearSelection();
        bench.resetPage();
        refresh();
      });
      control.classList.add('workbench-quick-filter');
      if (index === 3)
        control.title =
          'Estimated from on-hand inventory and average weekly gross sales at list price over the last four weeks.';
      const count = make('strong');
      count.className =
        badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
        ' demo-inline-badge';
      control.append(count);
      return { control, count, label };
    });
    bench.toolbar.append(...guardrailFilters.map(({ control }) => control));
    const bulkBar = mountActionBar(bulkHost, {
      label: 'Selected products',
      count: 0,
      selectionLabel: '',
      positioning: { mode: 'inline' },
    });
    function renderBulk() {
      const selected = selectedProducts();
      bulkHost.hidden = selected.length === 0;
      bench.toolbar.hidden = selected.length > 0;
      bulkBar.update({
        label: 'Selected products',
        count: selected.length,
        selectionLabel: `${selected.length} ${selected.length === 1 ? 'product' : 'products'} selected`,
        positioning: { mode: 'inline' },
        actions: [
          {
            id: 'promos',
            label: 'Stop promos',
            disabled: !selected.some((row) => row.decision !== 'stopPromos'),
          },
          {
            id: 'stock',
            label: 'Review low stock',
            disabled: !selected.some(needsStockReview),
          },
          { id: 'export', label: 'Export', icon: bulkExportIcon },
          {
            id: 'delete',
            label: 'Delete',
            icon: bulkDeleteIcon,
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
            exportProductSelection(selected);
            return;
          }
          if (action === 'promos' || action === 'stock') {
            const decision = action === 'stock' ? 'replenish' : 'stopPromos';
            const label =
              action === 'stock' ? 'Review Replenishment' : 'Stop Promos';
            const changed = selected
              .filter((row) =>
                action === 'stock'
                  ? needsStockReview(row)
                  : row.decision !== decision,
              )
              .map((row) => ({
                row,
                decision: row.decision,
                cap: row.cap,
                activity: [...row.activity],
              }));
            changed.forEach(({ row }) => {
              row.decision = decision;
              row.cap = null;
              row.activity.unshift({
                text: `Decision set to ${label}`,
                by: 'You',
                when: 'Today',
              });
            });
            clearSelection();
            refresh();
            bench.report(
              `${changed.length} ${changed.length === 1 ? 'product' : 'products'} updated.`,
              () => {
                changed.forEach(({ row, decision, cap, activity }) => {
                  row.decision = decision;
                  row.cap = cap;
                  row.activity = activity;
                });
                refresh();
              },
            );
          }
          if (action === 'delete') {
            const ids = new Set(selected.map((row) => row.id));
            const removed = rows.flatMap((row, index) =>
              ids.has(row.id) ? [{ row, index }] : [],
            );
            for (const { index } of [...removed].reverse())
              rows.splice(index, 1);
            clearSelection();
            refresh();
            bench.report(
              `${removed.length} ${removed.length === 1 ? 'product' : 'products'} deleted.`,
              () => {
                removed.forEach(({ row, index }) =>
                  rows.splice(Math.min(index, rows.length), 0, row),
                );
                refresh();
              },
            );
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
      renderBulk();
    });
    bench.onDispose(() => bulkBar.destroy());
    bench.onSearch(() => {
      bench.resetPage();
      refresh();
    });
    const calendarDates = productCalendarDates;
    bench.grid.columnTypes = {
      ...bench.grid.columnTypes,
      promotionCalendar: createProductCalendarType({
        getPreview: () => preview,
        setPreview: (value) => {
          preview = value;
        },
        getWindow: () => window,
        getWeeklySalesTarget: () => weeklySalesTarget,
        refreshCells: (rowIndex) => {
          void refreshProductPreviewCells(bench.grid, rowIndex);
        },
        openWeek,
      }),
    };
    let columns = createProductColumns({
      rows,
      getWindow: () => window,
      previewWeek,
      showProduct,
      editProduct,
    });
    refresh();

    function refresh() {
      renderPeriods();
      const activeMonths = new Set(
        calendarDates.slots.slice(-window).map((slot) => slot.date.slice(0, 7)),
      );
      for (const date of calendarDates.labelDates) {
        const month = date.slice(0, 7);
        bench.grid.style.setProperty(
          `--rv-time-range-month-${month}`,
          activeMonths.has(month)
            ? 'var(--rv-ui-text, var(--demo-palette-hex-171717))'
            : 'var(--rv-ui-text-muted, var(--demo-palette-hex-737373))',
        );
      }

      const candidates = projectProductCandidates({
        rows,
        query: bench.currentQuery(),
        weeks: window,
        weeklySalesTarget,
        minimumMargin,
        maxDiscount,
      });
      filterRows = candidates;
      const compiled =
        activeFilter && filterPlugin
          ? compileFilterAst(activeFilter, {
              columns: columns as ColumnRegular[],
              operators: filterPlugin.filterFunctionsIndexedByType,
            })
          : undefined;
      const { measured, guardrailCounts, displayed } = projectProductView(
        candidates,
        activeGuardrail,
        compiled ? (row) => compiled.matches(row) : undefined,
      );
      filter.textContent = activeFilter ? 'Filter (active)' : 'Filter';
      filter.dataset.filterActive = String(!!activeFilter);
      filter.setAttribute('aria-label', filter.textContent);
      bench.setSubtitle(
        `${window} weeks to Oct 11 · ${measured.length} products with sales`,
      );
      guardrailFilters.forEach(({ control, count, label }, index) => {
        const { eligible, failures } = guardrailCounts[index];
        count.textContent = String(failures);
        control.setAttribute(
          'aria-label',
          `${label}: ${failures} of ${eligible} products ${index === 3 ? 'with estimated cover' : 'with sales'}`,
        );
        control.setAttribute('aria-pressed', String(activeGuardrail === index));
      });
      bench.render(columns, displayed);
    }

    async function openFilters() {
      if (filterPopover?.isOpen) {
        filterPopover.close();
        return;
      }
      const plugins = await bench.grid.getPlugins();
      filterPlugin = plugins.find(
        (plugin) => plugin instanceof AdvanceFilterPlugin,
      );
      filterPopover = plugins.find(
        (plugin) => plugin instanceof GridPopoverPlugin,
      );
      if (!filterPlugin || !filterPopover) return;
      const host = make('div');
      if (
        !filterPopover.open(filter, {
          label: 'Product filters',
          content: host,
          className: 'product-ast-filter',
          align: 'start',
          cleanup: () => {
            filterEditor?.destroy();
            filterEditor = undefined;
          },
        })
      )
        return;
      filterEditor = filterPlugin.mountFilterAstEditor(host, {
        currentProp: 'status',
        onCancel: () => filterPopover?.close(),
      });
    }
    bench.grid.addEventListener('filterastchange', (event) => {
      activeFilter = event.detail.filterAst;
      if (event.detail.origin === 'ui')
        queueMicrotask(() => filterPopover?.close());
      bench.resetPage();
      const version = ++filterRefreshVersion;
      if (filterPlugin) refresh();
      else
        void bench.grid.getPlugins().then((plugins) => {
          if (version !== filterRefreshVersion) return;
          filterPlugin = plugins.find(
            (plugin) => plugin instanceof AdvanceFilterPlugin,
          );
          refresh();
        });
    });

    function openWeek(product: Product, week: number, label: string) {
      const details = make('dl', '', 'product-week-details');
      const values = productWeekDetails(product, week, window);
      for (const [name, value] of values) {
        details.append(make('dt', name), make('dd', value));
      }
      bench.details(label, [
        make('p', product.label, 'product-week-name'),
        details,
      ]);
    }

    async function openPerformanceTargets() {
      if (targetsButton.getAttribute('aria-expanded') === 'true') {
        filterPopover?.close();
        return;
      }
      const plugins = await bench.grid.getPlugins();
      filterPopover = plugins.find(
        (plugin) => plugin instanceof GridPopoverPlugin,
      );
      if (!filterPopover) return;

      const host = make('div', '', 'product-targets');
      const head = make('div', '', 'product-targets__header');
      head.append(
        make('strong', 'Performance targets'),
        make(
          'p',
          `${window}-week reporting window · All ${rows.length} products`,
        ),
      );
      host.append(head);
      const draft = {
        weeklySalesTarget,
        marginFloor: minimumMargin,
        discountCeiling: maxDiscount,
      };
      const defaults = defaultProductTargets;
      const entries = productTargetEntries;
      const metrics = make('div', '', 'product-targets__metrics');
      const summaries: HTMLElement[] = [];
      const controls = entries.map((entry, index) => {
        const card = make('section', '', 'product-targets__metric');
        const icon = make(
          'span',
          '',
          `product-targets__icon product-targets__icon--${index}`,
        );
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = entry.icon;
        const copy = make('div', '', 'product-targets__copy');
        copy.append(
          make('strong', entry.label),
          make('small', entry.description),
        );
        const header = make('div', '', 'product-targets__metric-heading');
        header.append(icon, copy);
        const control = createDropdownControl<number>(document, {
          source: Array.from(
            { length: (entry.end - entry.start) / entry.step + 1 },
            (_, i) => {
              const value = entry.start + i * entry.step;
              return { value, label: entry.format(value) };
            },
          ),
          value: draft[entry.key],
          config: {
            ariaLabel: entry.label,
            topLayer: true,
            portalTarget: host,
            nativeTabNavigation: true,
            maxHeight: 240,
          },
        });
        control.onChange = (value) => {
          draft[entry.key] = value;
          updatePreview();
        };
        header.append(control.element);
        const summary = make('p', '', 'product-targets__metric-summary');
        summaries.push(summary);
        card.append(header, summary);
        metrics.append(card);
        return { entry, control };
      });
      host.append(metrics);
      const legend = make('div');
      const legendRoot = createRoot(legend);
      host.append(legend);
      const note = make('p', '', 'product-targets__note');
      const noteIcon = make('span');
      noteIcon.setAttribute('aria-hidden', 'true');
      noteIcon.innerHTML = infoIcon;
      note.append(
        noteIcon,
        document.createTextNode(
          'Targets recalculate product status when applied.',
        ),
      );
      host.append(note);
      function updatePreview() {
        const { met, legend: items } = previewProductTargets(
          rows,
          window,
          draft,
        );
        summaries.forEach((summary, index) => {
          summary.textContent = `${met[index]} of ${rows.length} products meet this target`;
        });
        legendRoot.render(
          createElement(Legend, {
            label: 'Product status preview',
            className: 'product-targets__legend',
            items,
          }),
        );
      }
      updatePreview();
      const footer = make('div', '', 'product-targets__footer');
      const reset = button('Restore defaults', () => {
        Object.assign(draft, defaults);
        controls.forEach(({ entry, control }) => {
          control.value = draft[entry.key];
        });
        updatePreview();
      });
      const cancel = button('Cancel', () => filterPopover?.close(true));
      const apply = button(
        'Apply targets',
        () => {
          weeklySalesTarget = draft.weeklySalesTarget;
          minimumMargin = draft.marginFloor;
          maxDiscount = draft.discountCeiling;
          markViewModified();
          filterPopover?.close(true);
          refresh();
        },
        true,
      );
      footer.append(reset, cancel, apply);
      host.append(footer);
      filterPopover.open(targetsButton, {
        label: 'Performance targets',
        content: host,
        className: 'product-targets-popover',
        align: 'start',
        cleanup: () => {
          legendRoot.unmount();
          controls.forEach(({ control }) => control.destroy());
        },
      });
    }

    type ProductTab = 'Overview' | 'Promotions' | 'Activity';
    function showProduct(row: Product, active: ProductTab = 'Overview') {
      row = rows.find((item) => item.id === row.id) ?? row;
      const detail = productDetail(row, window, {
        weeklySalesTarget,
        marginFloor: minimumMargin,
        discountCeiling: maxDiscount,
      });
      const health = detail.health,
        productStatus = detail.status;
      const body = make('div', '', 'scale-profile product-profile');
      const header = make('div', '', 'product-profile__heading');
      {
        const photo = make(
          'span',
          '',
          `product-profile__photo ${row.photo ? 'product-photo' : 'product-fallback'}`,
        );
        if (row.photo) {
          photo.style.backgroundImage = `url(${row.photo})`;
          photo.style.backgroundPosition = row.photoPosition ?? '0% 0%';
        } else photo.innerHTML = productIcon(row.label);
        photo.setAttribute('aria-hidden', 'true');
        header.append(photo);
      }
      const identity = make('div', '', 'product-profile__identity');
      identity.append(make('span', row.sku, 'scale-profile__id'));
      const title = make('div', '', 'product-profile__title');
      title.append(
        make('strong', row.label),
        make(
          'span',
          productStatus,
          `product-profile__status ${productStatus.toLowerCase().replaceAll(' ', '-')}`,
        ),
      );
      identity.append(
        title,
        make(
          'p',
          `${row.region[0]?.toUpperCase() ?? ''}${row.region.slice(1)}  •  ${money(row.listPrice)}  •  ${owners[row.ownerId]?.name ?? 'Unassigned'}`,
        ),
      );
      header.append(identity);
      const productActions = make('details', '', 'product-profile__menu');
      const more = make('summary', '⋯');
      more.setAttribute('aria-label', 'Product actions');
      more.setAttribute('aria-haspopup', 'menu');
      const actionHost = make('div');
      const actionRoot = createRoot(actionHost);
      actionRoot.render(
        createElement(
          Menu,
          {
            label: 'Product actions',
            onClose: () => {
              productActions.open = false;
              more.focus();
            },
          },
          createElement(
            MenuItem,
            {
              onClick: () => {
                productActions.open = false;
                removeRecord(bench, rows, row, row.label, refresh);
              },
            },
            'Delete product',
          ),
        ),
      );
      productActions.append(more, actionHost);
      header.append(productActions);
      const tabs = make('div');
      const panel = make('div', '', 'scale-profile__content');
      panel.setAttribute('role', 'tabpanel');
      panel.id = `product-panel-${row.id}`;
      const names: ProductTab[] = ['Overview', 'Promotions', 'Activity'];
      const tabOptions = names.map((name) => ({
        value: name,
        label: name,
        id: `product-${row.id}-${name}`,
        ariaControls: panel.id,
      }));
      const tabProps = (value: ProductTab) => ({
        value,
        options: tabOptions,
        onChange: renderTab,
        ariaLabel: 'Product details',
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
      function renderTab(tab: ProductTab) {
        active = tab;
        tabControl.update(tabProps(tab));
        panel.replaceChildren();
        panel.setAttribute('aria-labelledby', controls[names.indexOf(tab)].id);
        controls.forEach((control, index) => {
          const selected = names[index] === tab;
          control.setAttribute('aria-selected', String(selected));
          control.tabIndex = selected ? 0 : -1;
        });
        const weeks = row.weeks.slice(-window),
          promo = detail.promo;
        if (tab === 'Overview') {
          const performance = section(
              'Performance',
              `${window} weeks to Oct 11`,
            ),
            stats = make('div', '', 'product-profile__stats');
          const revenueTarget = weeklySalesTarget * window;
          const data = detail.stats;
          for (const [label, value, detail] of data) {
            const tile = make('div');
            tile.append(
              make('small', label),
              make('strong', value),
              make('small', detail),
            );
            stats.append(tile);
          }
          performance.append(stats);
          const kpis = section(
            'KPI Status',
            `${productStatus}${health.revenue ? `, ${health.passes.filter(Boolean).length} of 3 met, score ${health.score}` : ''}`,
          );
          if (!health.revenue)
            kpis.append(
              make('p', 'No sales in the period.', 'product-profile__muted'),
            );
          else {
            const metrics = [
              [
                'Revenue',
                productMoney(health.revenue),
                `target ${compactMoney(revenueTarget)}`,
                health.revenue / Math.max(1, revenueTarget),
              ],
              [
                'Margin',
                `${(health.margin * 100).toFixed(1)}%`,
                `floor ${minimumMargin}%`,
                (health.margin * 100) / Math.max(1, minimumMargin),
              ],
              [
                'Discount',
                `${(health.discount * 100).toFixed(1)}%`,
                `ceiling ${maxDiscount}%`,
                maxDiscount / Math.max(1, health.discount * 100),
              ],
            ] as const;
            metrics.forEach(([label, value, note, fraction], index) => {
              const item = make('div', '', 'product-profile__kpi');
              const line = make('div');
              line.append(
                make('span', label),
                make('span', `${value}, ${note}`),
              );
              const progress = createProgressElement(document, {
                max: 1,
                value: (health.scores[index] ?? fraction * 100) / 100,
                className: health.marks[index] ?? '',
                label: `${label}, ${health.marks[index] === 'met' ? 'met' : health.marks[index] === 'near' ? 'just short' : 'missed'}`,
              });
              item.append(line, progress);
              kpis.append(item);
            });
          }
          const details = make('section', '', 'product-profile__details');
          details.setAttribute('aria-label', 'Details');
          details.append(make('small', 'Details'));
          const list = make('dl', '', 'scale-profile__details');
          for (const [label, value] of detail.details)
            list.append(make('dt', label), make('dd', value));
          details.append(
            list,
            make(
              'small',
              'Estimates use gross sales at list price for the last four weeks.',
            ),
          );
          panel.append(details);
        } else if (tab === 'Promotions') {
          const events = detail.events,
            content = section(
              'Promotions',
              `${events.length} events, ${promo.length} weeks on promo`,
            );
          const table = make('table', '', 'product-profile__table');
          table.setAttribute('aria-label', `${row.label} promotions`);
          const thead = make('thead'),
            headings = make('tr');
          for (const label of ['Event', 'Depth', 'Net', 'Profit', 'Payback'])
            headings.append(make('th', label));
          thead.append(headings);
          const tbody = make('tbody');
          for (const event of events) {
            const tr = make('tr');
            const name = make('td');
            name.append(
              make('span', promotionNames[event.key] ?? event.key),
              make(
                'small',
                `${weekLabel(event.start)}${event.end !== event.start ? ` to ${weekLabel(event.end)}` : ''}, ${event.weeks} ${event.weeks === 1 ? 'week' : 'weeks'}`,
              ),
            );
            tr.append(
              name,
              make(
                'td',
                event.gross
                  ? `${Math.round((event.discount / event.gross) * 100)}%`
                  : '–',
              ),
              make('td', productMoney(event.net)),
              make('td', signedMoney(event.profit)),
              make(
                'td',
                signedMoney(event.payback),
                event.payback < 0 ? 'negative' : '',
              ),
            );
            tbody.append(tr);
          }
          const summaryRow = (
            name: string,
            subset: ProductWeek[],
            payback: number | null,
          ) => {
            const tr = make('tr', '', 'product-profile__summary-row'),
              first = make('td');
            const sales = total(subset, (week) => week[0]),
              gross = total(subset, (week) => week[1]),
              discount = total(subset, (week) => week[2]),
              profit = total(subset, (week) => week[3]);
            first.append(
              make('span', name),
              make(
                'small',
                `${subset.length} weeks${subset.length ? `, ${productMoney(sales / subset.length)} a week` : ''}`,
              ),
            );
            if (name === 'Promo Weeks' && events.length)
              first.append(
                make(
                  'small',
                  `Lift margin ${signedMoney(total(events, (event) => event.lift))}, subsidy ${signedMoney(total(events, (event) => event.subsidy))}`,
                ),
              );
            tr.append(
              first,
              make(
                'td',
                gross ? `${((discount / gross) * 100).toFixed(1)}%` : '–',
              ),
              make('td', productMoney(sales)),
              make('td', signedMoney(profit)),
              make(
                'td',
                payback == null ? '' : signedMoney(payback),
                payback != null && payback < 0 ? 'negative' : '',
              ),
            );
            return tr;
          };
          tbody.append(
            summaryRow(
              'Promo Weeks',
              promo,
              total(events, (event) => event.payback),
            ),
            summaryRow(
              'Other Weeks',
              weeks.filter((week) => !week[5]),
              null,
            ),
          );
          table.append(thead, tbody);
          content.append(table);
        } else {
          const content = section('Activity', 'Every change, newest first');
          for (const item of row.activity) {
            const entry = make('div', '', 'product-profile__activity');
            entry.append(
              make('strong', item.text),
              make(
                'small',
                `${owners[item.by]?.name ?? item.by}  •  ${item.when}`,
              ),
            );
            content.append(entry);
          }
        }
      }
      const selectDecision = (
        value: string | null,
        cap: number | null = null,
      ) => {
        const previous = {
          decision: row.decision,
          cap: row.cap,
          activity: [...row.activity],
        };
        row.decision = value;
        row.cap = cap;
        row.activity.unshift({
          text: value
            ? `Decision set to ${formatDecision(row)}`
            : 'Decision cleared',
          by: 'You',
          when: 'Today',
        });
        refresh();
        showProduct(row, active);
        bench.report('Decision updated.', () => {
          row.decision = previous.decision;
          row.cap = previous.cap;
          row.activity = previous.activity;
          refresh();
        });
      };
      const extra = make('div', '', 'product-profile__footer');
      const edit = button('Edit Product', () => editProduct(row, true));
      edit.dataset.icon = 'edit';
      const decisions = make('details', '', 'product-profile__decision');
      const trigger = make('summary', 'Set Decision');
      trigger.setAttribute('aria-haspopup', 'menu');
      const menuHost = make('div', '', 'product-profile__decision-menu');
      const decisionRoot = createRoot(menuHost);
      const closeDecisions = () => {
        decisions.open = false;
        trigger.focus();
      };
      decisionRoot.render(
        createElement(
          Menu,
          { label: 'Product decision', onClose: closeDecisions },
          ...productDecisionOptions.map(([value, label]) =>
            createElement(
              MenuItem,
              {
                key: value,
                'aria-pressed': row.decision === value,
                onClick: () => selectDecision(value),
              },
              label,
            ),
          ),
          createElement(
            'details',
            { key: 'caps' },
            createElement(
              Summary,
              { 'aria-haspopup': 'menu' },
              'Cap Discount',
            ),
            createElement(
              'div',
              { className: 'product-profile__caps' },
              createElement(
                Menu,
                {
                  label: 'Discount cap',
                  onClose: () => {
                    const caps = menuHost.querySelector('details');
                    if (caps) {
                      caps.open = false;
                      caps.querySelector('summary')?.focus();
                    }
                  },
                },
                ...[10, 15, 20, 25, 30, 35].map((value) =>
                  createElement(
                    MenuItem,
                    {
                      key: value,
                      onClick: () => selectDecision('cap', value / 100),
                    },
                    `${value}%`,
                  ),
                ),
              ),
            ),
          ),
          createElement(
            MenuItem,
            { key: 'clear', onClick: () => selectDecision(null) },
            'Clear Decision',
          ),
        ),
      );
      decisions.append(trigger, menuHost);
      extra.append(edit, decisions);
      renderTab(active);
      bench.form(
        row.label,
        [body],
        () => false,
        extra,
        undefined,
        () => {
          tabControl.destroy();
          actionRoot.unmount();
          decisionRoot.unmount();
        },
        {
          cancel: false,
          submit: false,
          close: { label: 'Close', className: 'scale-drawer-close' },
        },
      );
    }

    function editProduct(row?: Product, fromView = false) {
      if (row) row = rows.find((item) => item.id === row!.id) ?? row;
      const name = input('Product name', row?.label);
      name.required = true;
      name.placeholder = 'Product name';
      const region = select(
        'Department',
        departments,
        row?.region ?? 'footwear',
      );
      const owner = personSelect(
        'Owner',
        Object.values(owners).map((item) => item.name),
        owners[row?.ownerId ?? 'own_ao'].name,
      );
      const price = input(
        'List Price',
        row ? String(row.listPrice) : '',
        'number',
      );
      price.min = '1';
      price.max = '5000';
      price.step = '1';
      price.required = true;
      const landed = input(
        'Landed Cost',
        String(Math.round((row?.landed ?? 0.4) * 100)),
        'number',
      );
      landed.min = '1';
      landed.max = '95';
      landed.step = '1';
      landed.required = true;
      const serve = input(
        'Cost to Serve',
        String(Math.round((row?.serve ?? 0.15) * 100)),
        'number',
      );
      serve.min = '0';
      serve.max = '60';
      serve.step = '1';
      serve.required = true;
      const onHand = input('Units on hand', String(row?.onHand ?? 0), 'number');
      onHand.min = '0';
      onHand.step = '1';
      onHand.required = true;
      const note = createControl(document, 'textarea');
      note.value = row?.note ?? '';
      note.maxLength = 140;
      note.placeholder = 'Anything the team should know';
      note.setAttribute('aria-label', 'Note');
      const body = make('div', '', 'scale-edit product-edit');
      body.append(
        make(
          'p',
          row?.label ?? 'A new product starts with no sales.',
          'product-edit__subtitle',
        ),
      );
      const pair = (a: HTMLElement, b: HTMLElement) => {
        const line = make('div', '', 'scale-edit__pair');
        line.append(a, b);
        return line;
      };
      const priceField = field('List Price', price),
        box = make('div', '', 'scale-edit__money');
      box.append(make('span', '$'), price);
      priceField.append(box, make('small', 'Per unit, before discounts.'));
      const stepper = (
        label: string,
        control: HTMLInputElement,
        hint: string,
      ) => {
        const wrapper = field(label, control);
        const stepper = createNumberStepperElement({
          input: control,
          decreaseLabel: `Decrease ${label}`,
          increaseLabel: `Increase ${label}`,
          className: 'product-edit__stepper',
        });
        wrapper.append(stepper.element, make('small', hint));
        return wrapper;
      };
      const landedField = stepper('Landed Cost', landed, 'Percent of list.');
      const serveField = stepper('Cost to Serve', serve, 'Percent of net.');
      const breakEven = make('small', '', 'product-edit__break-even');
      const update = () => {
        const rate = Number(serve.value) / 100,
          cost = Number(landed.value) / 100;
        breakEven.textContent = `Break-even at ${Math.round(Math.max(0, 1 - cost / Math.max(0.001, 1 - rate)) * 100)}% off list.`;
      };
      landed.oninput = serve.oninput = update;
      update();
      const noteField = field('Note', note);
      noteField.append(make('small', 'Optional, up to 140 characters.'));
      const error = make('p', '', 'scale-profile__error');
      error.setAttribute('role', 'alert');
      error.hidden = true;
      const costs = make('div', '', 'product-edit__costs');
      costs.append(priceField, landedField, serveField);
      const inventoryField = field('Units on hand', onHand);
      inventoryField.append(
        make('small', 'Available inventory, in whole units.'),
      );
      body.append(
        field('Name', name),
        pair(field('Department', region), field('Owner', owner)),
        costs,
        breakEven,
        inventoryField,
        noteField,
        error,
      );
      const back =
        row && fromView ? button('Back', () => showProduct(row)) : undefined;
      bench.form(
        row ? 'Edit Product' : 'New Product',
        [body],
        () => {
          const nameError = productNameError(name.value, rows, row);
          if (nameError) {
            error.hidden = false;
            error.textContent = nameError;
            return false;
          }
          const ownerId =
            Object.keys(owners).find((id) => owners[id].name === owner.value) ??
            'own_ao';
          const draft = {
            label: name.value.trim(),
            region: region.value,
            ownerId,
            listPrice: Number(price.value),
            landed: Number(landed.value) / 100,
            serve: Number(serve.value) / 100,
            onHand: Number(onHand.value),
            note: note.value.trim(),
          };
          if (row) {
            const previous = updateProduct(row, draft);
            refresh();
            bench.report('Product saved.', () => {
              Object.assign(row, previous);
              refresh();
            });
            if (fromView) {
              showProduct(row);
              return false;
            }
          } else {
            const created = createProduct(draft, rows);
            rows.push(created);
            bench.resetPage();
            refresh();
            bench.report('Product added.', () => {
              const index = rows.indexOf(created);
              if (index >= 0) rows.splice(index, 1);
              refresh();
            });
            showProduct(created);
            return false;
          }
          return true;
        },
        back,
        row ? 'Save Changes' : 'Add Product',
        undefined,
        { close: { label: 'Close', className: 'scale-drawer-close' } },
      );
    }
  },
};
