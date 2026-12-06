import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  divisions,
  initial,
  type Division,
  type Disposition,
  type QualityRow,
  type Supplier,
  type Tier,
} from '../data/supplier-quality-data';
import { createSupplierColumns } from '../supplier-quality-columns';
import {
  qualityMonths,
  projectSupplierQuality,
  supplierQualitySummary,
  type QualitySortKey,
  type SupplierDraft,
} from '../supplier-quality-model';
import {
  supplierQualityPlugins,
  supplierQualityColumnTypes,
  supplierQualityColumnDialog,
  supplierQualityColumnMenu,
  supplierQualityTooltip,
  supplierQualityGroups,
  supplierQualityPeriods,
  supplierQualityDivisions,
  supplierQualityQueues,
} from '../supplier-quality-config';
import { SupplierQualityEditForm } from './SupplierQualityEditForm';
import { SupplierQualityDetails } from './SupplierQualityDetails';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
type Dialog = 'details' | 'edit' | 'delete' | null;
export default function SupplierQuality({
  headerTitle = 'Supplier Quality',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const grid = useRef<HTMLRevoGridElement>(null);
  const columnsButton = useRef<HTMLButtonElement>(null);
  const dialogElement = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [toaster] = useState(() => createToaster());
  const [suppliers, setSuppliers] = useState<Supplier[]>(() =>
    structuredClone(initial),
  );
  const [groupMode, setGroupMode] = useState('Suppliers');
  const [period, setPeriod] = useState('Last 12 months');
  const [divisionFilter, setDivisionFilter] = useState('All Divisions');
  const [exceptions, setExceptions] = useState('All suppliers');
  const [query, setQuery] = useState('');
  const [expandedDivisions, setExpandedDivisions] = useState(
    () => new Set<Division>(divisions),
  );
  const [closedTiers, setClosedTiers] = useState(() => new Set<string>());
  const [highlight, setHighlight] = useState<Disposition>();
  const [sortKey, setSortKey] = useState<QualitySortKey>();
  const [descending, setDescending] = useState(true);
  const [dark, setDark] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [activeId, setActiveId] = useState<number>();
  const [editDivision, setEditDivision] = useState<Division>('Electronics');
  const [editTier, setEditTier] = useState<Tier>('Trial');
  const currentSupplier = suppliers.find((item) => item.id === activeId);
  const projection = useMemo(
    () =>
      projectSupplierQuality({
        suppliers,
        period,
        divisionFilter,
        exceptions,
        query: query.trim().toLowerCase(),
        groupMode,
        expandedDivisions,
        closedTiers,
        highlight,
        sortKey,
        descending,
      }),
    [
      suppliers,
      period,
      divisionFilter,
      exceptions,
      query,
      groupMode,
      expandedDivisions,
      closedTiers,
      highlight,
      sortKey,
      descending,
    ],
  );
  const summary = useMemo(
    () => supplierQualitySummary(projection.current, qualityMonths(period)),
    [projection.current, period],
  );
  const showSupplier = useCallback((supplier: Supplier) => {
    setActiveId(supplier.id);
    setDialog('details');
  }, []);
  const editSupplier = useCallback(
    (
      supplier?: Supplier,
      division: Division = 'Electronics',
      tier: Tier = 'Trial',
    ) => {
      setActiveId(supplier?.id);
      setEditDivision(division);
      setEditTier(tier);
      setDialog('edit');
    },
    [],
  );
  const toggleDivision = useCallback(
    (division: Division) => {
      setExpandedDivisions((current) => {
        const next = new Set(current);
        if (groupMode === 'Divisions') {
          setGroupMode('Tiers');
          next.add(division);
        } else if (next.has(division)) next.delete(division);
        else next.add(division);
        return next;
      });
    },
    [groupMode],
  );
  const toggleTier = useCallback(
    (row: QualityRow) => {
      if (!row.tier) return;
      const key = `${row.division}:${row.tier}`;
      setClosedTiers((current) => {
        const next = new Set(current);
        if (groupMode !== 'Suppliers') {
          setGroupMode('Suppliers');
          next.delete(key);
        } else if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
    },
    [groupMode],
  );
  const { columns, columnTypes: plotTypes } = useMemo(
    () =>
      createSupplierColumns({
        period: () => period,
        groupMode: () => groupMode,
        expandedDivisions: () => expandedDivisions,
        highlight: () => highlight,
        toggleHighlight: (key) =>
          setHighlight((current) => (current === key ? undefined : key)),
        toggleDivision,
        toggleTier,
        showSupplier,
        editSupplier,
      }),
    [
      period,
      groupMode,
      expandedDivisions,
      highlight,
      toggleDivision,
      toggleTier,
      showSupplier,
      editSupplier,
    ],
  );
  const columnTypes = useMemo(
    () => ({ ...supplierQualityColumnTypes, ...plotTypes }),
    [plotTypes],
  );
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    return observeCurrentTheme(setDark);
  }, []);
  useEffect(() => {
    const el = dialogElement.current;
    if (!el) return;
    if (dialog && !el.open) {
      returnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      el.showModal();
    } else if (!dialog && el.open) {
      el.close();
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [dialog]);
  useEffect(
    () => () => {
      toaster.dismiss();
      if (dialogElement.current?.open) dialogElement.current.close();
    },
    [toaster],
  );
  function setSort(key: QualitySortKey) {
    if (sortKey === key) setDescending(!descending);
    else {
      setSortKey(key);
      setDescending(true);
    }
  }
  function saveSupplier(draft: SupplierDraft) {
    if (!draft.name.trim()) return;
    const active = currentSupplier;
    const updated: Supplier = active
      ? { ...active, ...draft, name: draft.name.trim() }
      : {
          ...draft,
          name: draft.name.trim(),
          id: Math.max(-1, ...suppliers.map((item) => item.id)) + 1,
          lots: [],
        };
    setSuppliers((current) =>
      active
        ? current.map((item) => (item.id === active.id ? updated : item))
        : [...current, updated],
    );
    setExpandedDivisions((current) => new Set([...current, draft.division]));
    setClosedTiers((current) => {
      const next = new Set(current);
      next.delete(`${draft.division}:${draft.tier}`);
      return next;
    });
    setDialog(null);
    toaster.show({
      title: active ? 'Supplier updated.' : 'Supplier added.',
      tone: 'success',
    });
  }
  function deleteSupplier() {
    const supplier = currentSupplier;
    if (!supplier) return;
    const index = suppliers.findIndex((item) => item.id === supplier.id);
    if (index < 0) return;
    setSuppliers((current) =>
      current.filter((item) => item.id !== supplier.id),
    );
    setDialog(null);
    toaster.show({
      title: `${supplier.name} deleted.`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          setSuppliers((current) => {
            const next = [...current];
            next.splice(Math.min(index, next.length), 0, supplier);
            return next;
          }),
      },
    });
  }
  async function showColumns() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (columnsButton.current) plugin?.toggle(columnsButton.current);
  }
  async function exportGrid() {
    try {
      const plugin = (await grid.current?.getPlugins())?.find(
        (item) => item instanceof ExportExcelPlugin,
      );
      await plugin?.export({ workbookName: 'supplier-quality' });
    } catch {
      toaster.show({
        title: 'The workbook could not be exported.',
        tone: 'error',
      });
    }
  }
  const controls = [
    {
      label: 'Division',
      values: supplierQualityDivisions,
      selected: divisionFilter,
      set: setDivisionFilter,
    },
    {
      label: 'Quality queue',
      values: supplierQualityQueues,
      selected: exceptions,
      set: setExceptions,
    },
    {
      label: 'Rows',
      values: supplierQualityGroups,
      selected: groupMode,
      set: setGroupMode,
    },
    {
      label: 'Period',
      values: supplierQualityPeriods,
      selected: period,
      set: setPeriod,
    },
  ];
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--supplier-quality"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>
            {period} • {projection.current.length} suppliers • bubbles sized by
            lot value
          </p>
        </div>
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary"
          aria-label="Add Supplier"
          onClick={() => editSupplier()}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="demo-shell__body">
        <div className="workbench-toolbar supplier-quality-toolbar">
          {controls.map((control) => (
            <div key={control.label} className="supplier-quality-filter">
              <Dropdown
                className="rv-select"
                source={options(control.values)}
                config={config(control.label)}
                value={control.selected}
                onChange={(value) => {
                  if (typeof value === 'string') control.set(value);
                }}
              />
            </div>
          ))}
          <div className="workbench-toolbar-spacer" />
          <SearchActionBar
            value={query}
            aria-label="Search suppliers"
            placeholder="Search suppliers"
            type="search"
            onValueChange={setQuery}
            actions={
              <>
                <UiButtonControl
                  ref={columnsButton}
                  className="rv-btn workbench-icon"
                  aria-label="Columns"
                  data-icon="columns"
                  onClick={() => void showColumns()}
                >
                  Columns
                </UiButtonControl>
                <UiButtonControl
                  className="rv-btn workbench-icon"
                  aria-label="Export XLSX"
                  data-icon="download"
                  onClick={() => void exportGrid()}
                >
                  Export XLSX
                </UiButtonControl>{' '}
              </>
            }
          />
        </div>
        <div className="workbench-stats quality-summary">
          {summary.map((item) => (
            <UiButtonControl
              key={item.key}
              className={`quality-summary__item quality-summary__item--${item.key}`}
              aria-label={`${item.label} ${item.value}, sort by it`}
              aria-pressed={sortKey === item.key}
              onClick={() => setSort(item.key)}
            >
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.detail}</small>
            </UiButtonControl>
          ))}
        </div>
        <Toaster toaster={toaster} position="top-center" visibleCount={3} />
        <Grid
          ref={grid}
          className="workbench-grid cell-border"
          theme="compact"
          rowSize={56}
          frameSize={2}
          columns={columns}
          columnTypes={columnTypes}
          source={projection.rows}
          pinnedBottomSource={[projection.totalRow]}
          plugins={supplierQualityPlugins}
          rowClass="qualityRowClass"
          cellMerge={projection.merges}
          tooltip={supplierQualityTooltip}
          columnDialog={{
            ...supplierQualityColumnDialog,
            theme: dark ? 'dark' : 'light',
          }}
          dataGridContextMenu={supplierQualityColumnMenu}
          stretch={1}
          style={{ '--revo-grid-header-height': '48px' }}
          readonly
          hideAttribution
        />
      </div>
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={
          dialog === 'edit'
            ? currentSupplier
              ? 'Edit Supplier'
              : 'New Supplier'
            : dialog === 'delete'
              ? 'Delete supplier?'
              : currentSupplier?.name
        }
        onCancel={(event) => {
          event.preventDefault();
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
      >
        {dialog === 'details' && currentSupplier && (
          <SupplierQualityDetails
            supplier={currentSupplier}
            period={period}
            onClose={() => setDialog(null)}
            onEdit={editSupplier}
            onRemove={() => setDialog('delete')}
          />
        )}
        {dialog === 'edit' && (
          <SupplierQualityEditForm
            supplier={currentSupplier}
            initialDivision={editDivision}
            initialTier={editTier}
            onSave={saveSupplier}
            onCancel={() => setDialog(null)}
          />
        )}
        {dialog === 'delete' && currentSupplier && (
          <>
            <h2>Delete supplier?</h2>
            <p>Delete {currentSupplier.name}?</p>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Cancel', onClick: () => setDialog(null) }}
              save={{
                label: 'Delete',
                className: 'rv-btn-danger',
                onClick: deleteSupplier,
              }}
            />
          </>
        )}
      </dialog>
    </section>
  );
}
