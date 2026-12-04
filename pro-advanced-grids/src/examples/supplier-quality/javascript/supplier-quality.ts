import { mountSupplierDetailCharts } from '../supplier-quality-detail-charts';
import {
  supplierQualityTooltip,
  supplierQualityGroups,
  supplierQualityPeriods,
  supplierQualityDivisions,
  supplierQualityQueues,
} from '../supplier-quality-config';
import { createSupplierColumns } from '../supplier-quality-columns';
import {
  qualityMonths,
  projectSupplierQuality,
  supplierQualitySummary,
  createSupplierDraft,
  type QualitySortKey,
  type QualityViewOptions,
} from '../supplier-quality-model';
import type { DataType } from '@revolist/revogrid';
import {} from '@revolist/revogrid-pro';
import {
  button,
  deleteButton,
  field,
  input,
  make,
  select,
  personSelect,
  type Example,
} from '../../../shared/workbench-ui';

import {
  buyers,
  divisions,
  tiers,
  initial,
  money,
  read,
  score,
  rate,
  lotDate,
  type Division,
  type Tier,
  type Disposition,
  type Lot,
  type Supplier,
  type QualityRow,
} from '../data/supplier-quality-data';

export const supplierQuality: Example = {
  id: 'supplier-quality',
  title: 'Supplier Quality',
  description: 'Last 12 months • 24 suppliers • bubbles sized by lot value',
  setup(bench) {
    const suppliers = structuredClone(initial);
    bench.grid.rowClass = 'qualityRowClass';
    bench.grid.tooltip = supplierQualityTooltip;
    let expandedDivisions = new Set<Division>(divisions);
    const closedTiers = new Set<string>();
    let highlight: Disposition | undefined;
    let sortKey: QualitySortKey | undefined;
    let descending = true;
    const groupMode = select(
      'Rows',
      supplierQualityGroups,
      'Suppliers',
      refresh,
    );
    const period = select(
      'Period',
      supplierQualityPeriods,
      'Last 12 months',
      refresh,
    );
    const divisionFilter = select(
      'Division',
      supplierQualityDivisions,
      'All Divisions',
      refresh,
    );
    const exceptions = select(
      'Quality queue',
      supplierQualityQueues,
      'All suppliers',
      refresh,
    );
    divisionFilter.dataset.toolbar = 'main';
    const add = button('Add Supplier', () => editSupplier(), true);
    bench.heading.append(add);
    bench.toolbar.append(divisionFilter, groupMode, period, exceptions);
    bench.onSearch(refresh);
    bench.onCompactChange(refresh);
    function months() {
      return qualityMonths(period.value);
    }
    function viewOptions(): QualityViewOptions {
      return {
        suppliers,
        period: period.value,
        divisionFilter: divisionFilter.value,
        exceptions: exceptions.value,
        query: bench.currentQuery(),
        groupMode: groupMode.value,
        expandedDivisions,
        closedTiers,
        highlight,
        sortKey,
        descending,
      };
    }
    function summary(rows: Supplier[]) {
      bench.summary.hidden = false;
      bench.summary.className = 'workbench-stats quality-summary';
      bench.summary.replaceChildren();
      for (const { key, label, value, detail } of supplierQualitySummary(
        rows,
        months(),
      )) {
        const card = button('', () => {
          if (sortKey === key) descending = !descending;
          else {
            sortKey = key;
            descending = true;
          }
          refresh();
        });
        card.className = `quality-summary__item quality-summary__item--${key}`;
        card.setAttribute('aria-label', `${label} ${value}, sort by it`);
        card.setAttribute('aria-pressed', String(sortKey === key));
        card.append(
          make('span', label),
          make('strong', value),
          make('small', detail),
        );
        bench.summary.append(card);
      }
    }
    function refresh() {
      const { current, rows, merges, totalRow } =
        projectSupplierQuality(viewOptions());
      summary(current);
      bench.setSubtitle(
        `${period.value} • ${current.length} suppliers • bubbles sized by lot value`,
      );
      bench.mergeCells(merges);
      bench.render(columns, rows as unknown as DataType[], [], [totalRow]);
    }
    function toggleDivision(division: Division) {
      if (groupMode.value === 'Divisions') {
        groupMode.value = 'Tiers';
        expandedDivisions.add(division);
        refresh();
        return;
      }
      if (expandedDivisions.has(division)) expandedDivisions.delete(division);
      else expandedDivisions.add(division);
      refresh();
    }
    function toggleTier(row: QualityRow) {
      if (!row.tier) return;
      const key = `${row.division}:${row.tier}`;
      if (groupMode.value !== 'Suppliers') {
        groupMode.value = 'Suppliers';
        closedTiers.delete(key);
      } else if (closedTiers.has(key)) closedTiers.delete(key);
      else closedTiers.add(key);
      refresh();
    }
    function showSupplier(supplier: Supplier) {
      const r = read([supplier], months());
      const list = make('div', '', 'quality-detail');
      const meta = make(
        'p',
        `${supplier.division} · ${supplier.tier} · ${supplier.status}`,
        'quality-detail__meta',
      );
      const buyer = make(
        'p',
        `Buyer: ${supplier.buyer}`,
        'quality-detail__buyer',
      );
      const metrics = make('div', '', 'quality-detail__metrics');
      for (const [label, value] of [
        ['Average score', score(r)],
        ['Accepted', rate(r)],
        ['Spend', money(r.spend)],
      ]) {
        const metric = make('div');
        metric.append(make('span', label), make('strong', value));
        metrics.append(metric);
      }
      list.append(meta, buyer, metrics);
      const recent = make('section', '', 'quality-detail__lots');
      const heading = make('div', '', 'quality-detail__lots-heading');
      heading.append(
        make('h3', 'Inspected lots'),
        make(
          'span',
          `${r.lots.length} ${r.lots.length === 1 ? 'lot' : 'lots'}`,
        ),
      );
      recent.append(heading);
      let releaseCharts: (() => void) | undefined;
      if (r.lots.length) {
        const layout = make('div', '', 'quality-detail__lot-layout');
        const distribution = make('aside', '', 'quality-detail__distribution');
        distribution.append(
          make('h4', 'Score distribution'),
          make('p', `${period.value} · ${r.lots.length} inspected`),
        );
        const histogramHost = make('div');
        const dispositionHost = make('div');
        distribution.append(
          histogramHost,
          make('h4', 'Disposition'),
          dispositionHost,
        );
        releaseCharts = mountSupplierDetailCharts(
          histogramHost,
          dispositionHost,
          r,
        );
        const scroll = make('div', '', 'quality-detail__table-scroll');
        scroll.tabIndex = 0;
        scroll.setAttribute('role', 'region');
        scroll.setAttribute('aria-label', 'Inspected lots');
        const table = make('table', '', 'quality-detail__table');
        table.setAttribute('aria-label', 'Inspected lots');
        const head = make('thead');
        const header = make('tr');
        for (const label of ['Lot', 'Score', 'Status', 'Value']) {
          const cell = make('th', label);
          cell.scope = 'col';
          header.append(cell);
        }
        head.append(header);
        const body = make('tbody');
        for (const lot of r.lots) {
          const row = make('tr');
          const status = make('td');
          status.append(
            make(
              'span',
              lot.disposition,
              `quality-detail__status is-${lot.disposition.toLowerCase()}`,
            ),
          );
          row.append(
            make('td', lot.product),
            make('td', lot.score.toFixed(1)),
            status,
            make('td', money(lot.value)),
          );
          body.append(row);
        }
        table.append(head, body);
        scroll.append(table);
        layout.append(scroll, distribution);
        recent.append(layout);
      } else
        recent.append(make('p', 'No lots inspected', 'quality-detail__empty'));
      const actions = make('div', '', 'quality-detail__actions');
      actions.append(
        button('Edit supplier', () => editSupplier(supplier)),
        deleteButton('Delete supplier', () => deleteSupplier(supplier)),
      );
      list.append(recent, actions);
      bench.details(supplier.name, [list], () => releaseCharts?.());
    }
    function deleteSupplier(supplier: Supplier) {
      bench.form(
        'Delete supplier?',
        [make('p', `Delete ${supplier.name}?`)],
        () => {
          const index = suppliers.indexOf(supplier);
          if (index < 0) return;
          suppliers.splice(index, 1);
          refresh();
          bench.report(`${supplier.name} deleted.`, () => {
            suppliers.splice(index, 0, supplier);
            refresh();
          });
        },
        undefined,
        'Delete',
        undefined,
        { submit: { variant: 'danger', icon: 'trash' } },
      );
    }
    function editSupplier(
      supplier?: Supplier,
      initialDivision: Division = 'Electronics',
      initialTier: Tier = 'Trial',
    ) {
      const draft = createSupplierDraft(supplier, initialDivision, initialTier);
      const name = input('Name', draft.name);
      name.required = true;
      const division = select('Division', divisions, draft.division);
      const tier = select('Tier', tiers, draft.tier);
      const status = select(
        'Status',
        ['Active', 'Onboarding', 'Probation'],
        draft.status,
      );
      const buyer = personSelect('Buyer', buyers, draft.buyer);
      bench.form(
        supplier ? 'Edit Supplier' : 'New Supplier',
        [
          make('p', 'No lots until its first inspection.'),
          field('Name', name),
          field('Division', division),
          field('Tier', tier),
          field('Status', status),
          field('Buyer', buyer),
        ],
        () => {
          if (!name.value.trim()) return false;
          if (supplier)
            Object.assign(supplier, {
              name: name.value.trim(),
              division: division.value,
              tier: tier.value,
              status: status.value,
              buyer: buyer.value,
            });
          else
            suppliers.push({
              id: Math.max(-1, ...suppliers.map((s) => s.id)) + 1,
              name: name.value.trim(),
              division: division.value as Division,
              tier: tier.value as Tier,
              status: status.value,
              buyer: buyer.value,
              lots: [],
            });
          expandedDivisions.add(division.value as Division);
          closedTiers.delete(`${division.value}:${tier.value}`);
          refresh();
          bench.report(supplier ? 'Supplier updated.' : 'Supplier added.');
        },
        undefined,
        supplier ? 'Save' : 'Create Supplier',
      );
    }
    const { columns, columnTypes } = createSupplierColumns({
      period: () => period.value,
      groupMode: () => groupMode.value,
      expandedDivisions: () => expandedDivisions,
      highlight: () => highlight,
      toggleHighlight: (key) => {
        highlight = highlight === key ? undefined : key;
        refresh();
      },
      toggleDivision,
      toggleTier,
      showSupplier,
      editSupplier,
    });
    bench.grid.columnTypes = { ...bench.grid.columnTypes, ...columnTypes };
    refresh();
  },
};
