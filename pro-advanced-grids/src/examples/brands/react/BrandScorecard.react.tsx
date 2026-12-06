import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { dropdownConfig as config } from '../../../../../composables/demo-dropdown';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  SegmentedSwitch,
  Toaster,
} from '@revolist/ui/react';
import { badgeClassName } from '@revolist/ui/native';
import { createToaster } from '@revolist/ui/toaster';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import sortIcon from '@fortawesome/fontawesome-free/svgs/solid/arrow-down-wide-short.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { total } from '../../../shared/workbench-values';
import {
  decisions,
  metrics,
  createBrands,
  projectBrands,
  type Brand,
} from '../brand-model';
import { projectBrandGrid } from '../brand-projection';
import { createBrandColumns } from '../brand-columns';
import {
  brandPlugins,
  brandColumnTypes,
  brandColumnDialog,
  brandColumnMenu,
  brandTooltip,
  brandRowDefinitions,
} from '../brand-config';
import {
  brandDraftValues,
  createBrand,
  type BrandDraft,
} from '../brand-editor';
import { BrandEditForm } from './BrandEditForm';
import { BrandDetails } from './BrandDetails';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
const modes = ['Months', 'Styles'].map((value) => ({
  value,
  label: value,
  buttonAttributes: { 'data-icon': value === 'Months' ? 'bar-chart' : 'cube' },
}));
const metricOptions = metrics.map((item) => ({
  value: item.label,
  label: item.label,
}));
const decisionOptions = ['All decisions', ...decisions].map((value) => ({
  value,
  label: value,
}));
const countClass =
  badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
  ' demo-inline-badge';
export default function BrandScorecard({
  headerTitle = 'Brand Scorecard',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    dialogElement = useRef<HTMLDialogElement>(null),
    columnsButton = useRef<HTMLButtonElement>(null),
    searchHost = useRef<HTMLDivElement>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const [brands] = useState(createBrands),
    [query, setQuery] = useState(''),
    [decision, setDecision] = useState('All decisions'),
    [reviewOnly, setReviewOnly] = useState(false),
    [reverse, setReverse] = useState(false),
    [metric, setMetric] = useState('Net Sales'),
    [view, setView] = useState('Months'),
    [compact, setCompact] = useState(false),
    [dark, setDark] = useState(false),
    [revision, setRevision] = useState(0),
    [dialog, setDialog] = useState<'details' | 'edit' | 'delete' | null>(null),
    [activeId, setActiveId] = useState<string>(),
    [fromView, setFromView] = useState(false),
    [toaster] = useState(createToaster);
  const collapsed = useRef(new Set<string>()),
    refresh = useCallback(() => setRevision((value) => value + 1), []);
  const selected = metrics.find((item) => item.label === metric) ?? metrics[0];
  const filtered = useMemo(
    () => projectBrands(brands, query, decision, reviewOnly, reverse, selected),
    [brands, query, decision, reviewOnly, reverse, selected, revision],
  );
  const projection = useMemo(
    () =>
      projectBrandGrid(
        filtered.visible,
        filtered.active,
        selected,
        reverse,
        collapsed.current,
        compact,
      ),
    [filtered, selected, reverse, compact, revision],
  );
  const current = brands.find((brand) => brand.id === activeId),
    peers = projectBrands(
      brands,
      query,
      decision,
      reviewOnly,
      reverse,
      selected,
    ).visible;
  if (current && !peers.includes(current)) peers.push(current);
  const peerIndex = peers.findIndex((brand) => brand.id === activeId);
  const showBrand = useCallback((brand: Brand) => {
    setActiveId(brand.id);
    setDialog('details');
  }, []);
  const editBrand = useCallback((brand?: Brand, opened = false) => {
    setActiveId(brand?.id);
    setFromView(opened);
    setDialog('edit');
  }, []);
  const toggle = useCallback(
    (section: string) => {
      if (collapsed.current.has(section)) collapsed.current.delete(section);
      else collapsed.current.add(section);
      refresh();
    },
    [refresh],
  );
  const columns = useMemo(
    () =>
      createBrandColumns({
        brands,
        visible: filtered.visible,
        active: filtered.active,
        selected,
        compact,
        view,
        projection,
        toggle,
        showBrand,
        edit: (brand) => editBrand(brand),
      }),
    [
      brands,
      filtered,
      selected,
      compact,
      view,
      projection,
      toggle,
      showBrand,
      editBrand,
    ],
  );
  const subtitle = `Oct 2025 to Sep 2026 • ${filtered.visible.length} ${filtered.visible.length === 1 ? 'brand' : 'brands'} • ${total(filtered.visible, (brand) => brand.styles)} styles`;
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    const viewport = window.matchMedia('(max-width: 650px)'),
      resize = () => setCompact(viewport.matches);
    resize();
    viewport.addEventListener('change', resize);
    const stopTheme = observeCurrentTheme(setDark);
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.key !== '/' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target?.isContentEditable ||
        target?.matches('input, textarea, select')
      )
        return;
      event.preventDefault();
      searchHost.current?.querySelector<HTMLInputElement>('input')?.focus();
    };
    document.addEventListener('keydown', shortcut);
    return () => {
      stopTheme();
      viewport.removeEventListener('change', resize);
      document.removeEventListener('keydown', shortcut);
      toaster.dismiss();
    };
  }, [toaster]);
  useEffect(() => {
    const element = dialogElement.current;
    if (!element) return;
    if (dialog && !element.open) {
      returnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      element.showModal();
    } else if (!dialog && element.open) {
      element.close();
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [dialog]);
  function report(title: string, undo: () => void) {
    toaster.show({
      title,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          undo();
          refresh();
        },
      },
    });
  }
  function setCall(value: string) {
    if (!current || current.decision === value) return;
    const previous = current.decision;
    current.decision = value;
    refresh();
    report(`Buy call set to ${value}.`, () => {
      current.decision = previous;
    });
  }
  function save(draft: BrandDraft) {
    if (current) {
      const previous = structuredClone(current);
      Object.assign(current, brandDraftValues(draft));
      refresh();
      report('Brand saved.', () => Object.assign(current, previous));
      setDialog(fromView ? 'details' : null);
    } else {
      const created = createBrand(draft, brands);
      brands.push(created);
      setActiveId(created.id);
      setDialog('details');
      refresh();
      report('Brand created.', () => {
        const index = brands.indexOf(created);
        if (index >= 0) brands.splice(index, 1);
      });
    }
  }
  function remove() {
    if (!current) return;
    const index = brands.indexOf(current);
    brands.splice(index, 1);
    setDialog(null);
    refresh();
    report(`${current.label} deleted.`, () =>
      brands.splice(Math.min(index, brands.length), 0, current),
    );
  }
  async function showColumns() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (columnsButton.current) plugin?.toggle(columnsButton.current);
  }
  async function exportGrid() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof ExportExcelPlugin,
    );
    await plugin?.export({ workbookName: 'brand-scorecard' });
  }
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--brand-scorecard"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>{subtitle}</p>
        </div>

        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary primary"
          aria-label="Add Brand"
          data-icon="plus"
          onClick={() => editBrand()}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="demo-shell__body">
        <div className="workbench-toolbar">
          <div className="workbench-stats brand-chart-controls">
            <Dropdown
              className="rv-select"
              source={metricOptions}
              value={metric}
              config={config('Charted metric')}
              onChange={(value) => {
                if (typeof value === 'string') {
                  setMetric(value);
                  setView(value === 'Profit per Style' ? 'Styles' : 'Months');
                }
              }}
            />
            <UiButtonControl
              className="rv-btn"
              aria-label={`Rank brands by ${selected.label}`}
              aria-pressed={reverse}
              title={
                reverse
                  ? `Showing brands ranked by ${selected.label}`
                  : `Rank brands by ${selected.label}`
              }
              onClick={() => setReverse(!reverse)}
              dangerouslySetInnerHTML={{
                __html: sortIcon.replace('<svg', '<svg aria-hidden="true"'),
              }}
            />
          </div>
          <Dropdown
            className="rv-select"
            source={decisionOptions}
            value={decision}
            config={config('Season decision')}
            onChange={(value) => {
              if (typeof value === 'string') setDecision(value);
            }}
          />
          <UiButtonControl
            className="rv-btn"
            aria-label={`Review trim and exit calls, ${filtered.reviewCount} ${filtered.reviewCount === 1 ? 'brand' : 'brands'}`}
            aria-pressed={reviewOnly}
            onClick={() => setReviewOnly(!reviewOnly)}
          >
            Review trim &amp; exit{' '}
            <span className={countClass}>{filtered.reviewCount}</span>
          </UiButtonControl>
          <div className="workbench-toolbar-spacer" />
          <div ref={searchHost}>
            <SearchActionBar
              value={query}
              aria-label="Search brands"
              placeholder="Search brands"
              type="search"
              onValueChange={(value: string) => setQuery(value)}
              actions={
                <>
                  <UiButtonControl
                    ref={columnsButton}
                    className="rv-btn workbench-icon"
                    onClick={showColumns}
                    aria-label="Columns"
                    data-icon="columns"
                  >
                    Columns
                  </UiButtonControl>
                  <UiButtonControl
                    className="rv-btn workbench-icon"
                    onClick={exportGrid}
                    aria-label="Export XLSX"
                    data-icon="download"
                  >
                    Export XLSX
                  </UiButtonControl>{' '}
                </>
              }
            />
          </div>
          <SegmentedSwitch
            value={view}
            options={modes}
            role="group"
            ariaLabel="Scorecard view"
            onChange={(value) => {
              if (value === 'Months' || value === 'Styles') {
                setView(value);
                setMetric(
                  value === 'Styles' ? 'Profit per Style' : 'Net Sales',
                );
              }
            }}
          />
        </div>

        {createPortal(
          <div className="workbench-toast-host">
            <Toaster toaster={toaster} position="top-center" visibleCount={3} />
          </div>,
          dialog && dialogElement.current
            ? dialogElement.current
            : document.body,
        )}
        <Grid
          ref={grid}
          className="workbench-grid cell-border"
          theme="compact"
          rowSize={28}
          frameSize={2}
          columns={columns}
          columnTypes={brandColumnTypes}
          source={
            filtered.visible.length
              ? compact
                ? [...projection.rows, { overall: true }]
                : projection.rows
              : []
          }
          pinnedTopSource={
            filtered.visible.length ? [{ band: true }, { call: true }] : []
          }
          pinnedBottomSource={
            filtered.visible.length && !compact ? [{ overall: true }] : []
          }
          plugins={brandPlugins}
          rowDefinitions={brandRowDefinitions}
          cellMerge={projection.ranges}
          tooltip={brandTooltip}
          columnDialog={{
            ...brandColumnDialog,
            theme: dark ? 'dark' : 'light',
          }}
          dataGridContextMenu={brandColumnMenu}
          style={{ '--revo-grid-header-height': '56px' }}
          readonly
          hideAttribution
        />
      </div>
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={
          dialog === 'details'
            ? current?.label
            : dialog === 'edit'
              ? current
                ? 'Edit Brand'
                : 'New Brand'
              : 'Delete record?'
        }
        onCancel={(event) => {
          event.preventDefault();
          setDialog(null);
        }}
        onClose={() => {
          if (!dialogElement.current?.open) setDialog(null);
        }}
      >
        <UiButtonControl
          type="button"
          className="scale-drawer-close"
          aria-label="Close"
          hidden={dialog !== 'details' && dialog !== 'edit'}
          onClick={() => setDialog(null)}
        >
          ×
        </UiButtonControl>
        {dialog === 'details' && current ? (
          <BrandDetails
            key={current.id}
            brand={current}
            brands={brands}
            visible={peers}
            index={peerIndex}
            count={peers.length}
            onPrevious={() => showBrand(peers[peerIndex - 1])}
            onNext={() => showBrand(peers[peerIndex + 1])}
            onEdit={() => editBrand(current, true)}
            onRemove={() => setDialog('delete')}
            onDecision={setCall}
          />
        ) : dialog === 'edit' ? (
          <BrandEditForm
            key={activeId ?? 'new'}
            brand={current}
            brands={brands}
            fromView={fromView}
            onSave={save}
            onCancel={() => setDialog(null)}
            onBack={() => setDialog('details')}
          />
        ) : dialog === 'delete' && current ? (
          <>
            <h2>Delete record?</h2>
            <p>{current.label}</p>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Cancel', onClick: () => setDialog(null) }}
              save={{
                label: 'Delete',
                className: 'rv-btn-danger',
                onClick: remove,
              }}
            />
          </>
        ) : null}
      </dialog>
    </section>
  );
}
