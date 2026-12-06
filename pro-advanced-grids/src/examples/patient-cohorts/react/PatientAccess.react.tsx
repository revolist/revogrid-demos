import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  Switch,
  Tabs,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import { ExportExcelPlugin } from '@revolist/revogrid-pro';
import expandIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-down.svg?raw';
import collapseIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-up.svg?raw';
import { stretchedColumnWidth } from '../../../../../composables/column-stretch';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { number } from '../../../shared/workbench-values';
import {
  cohortPlugins,
  cohortColumnDialog,
  createCohortColumnMenu,
  cohortChoices,
  cohortRiskChoices,
  cohortGroupingChoices,
  cohortDropdown,
} from '../cohort-config';
import { createCohortColumns } from '../cohort-columns';
import { bindCohortTooltip } from '../cohort-tooltip';
import {
  signals,
  cardiology,
  outcomes,
  stageNames,
  projectCohorts,
  summarizeCohorts,
  type CohortGrouping,
} from '../cohort-model';
import type { CohortSortKey } from '../cohort-sort';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../styles/cohort-framework.scss';

const Grid = RevoGrid as any;
const cohortOptions = cohortDropdown('Cohort', cohortChoices);
const riskOptions = cohortDropdown('Filter by hold risk', cohortRiskChoices);
const stageOptions = cohortDropdown('Filter by largest stage drop', [
  'All stages',
  ...stageNames,
]);
const tabOptions = cohortGroupingChoices.map((value) => ({
  value,
  label: value,
}));

export default function PatientAccess({
  headerTitle = 'Patient Access',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const grid = useRef<HTMLRevoGridElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const detailHost = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [toaster] = useState(() => createToaster());
  const [mode, setMode] = useState<CohortGrouping>('Intake area');
  const [cohort, setCohort] = useState('Community Rehabilitation');
  const [riskFilter, setRiskFilter] = useState('All hold risk');
  const [stageFilter, setStageFilter] = useState('All stages');
  const [query, setQuery] = useState('');
  const [showNotes, setShowNotes] = useState(true);
  const [expanded, setExpanded] = useState(
    () => new Set(['Clinical Fit', 'Coverage Fit']),
  );
  const [sort, setSort] = useState<{
    key: CohortSortKey;
    direction: 1 | -1;
  } | null>(null);
  const [signalWidth, setSignalWidth] = useState(292);
  const [compact, setCompact] = useState(false);
  const [details, setDetails] = useState<HTMLElement | null>(null);
  const cohortSignals =
    cohort === 'Preventive Care Access' ? cardiology : signals;
  const projection = useMemo(
    () =>
      projectCohorts({
        signals: cohortSignals,
        mode,
        riskFilter,
        stageFilter,
        query: query.trim().toLowerCase(),
        expanded,
        sort,
      }),
    [cohortSignals, mode, riskFilter, stageFilter, query, expanded, sort],
  );
  const rows = useMemo(
    () => projection.rows.map((row) => ({ ...row })),
    [projection.rows],
  );
  const footer = useMemo(
    () =>
      projection.filtered.length
        ? [
            {
              ...projection.stats,
              label: 'Visible Signals',
              count: projection.filtered.length,
              footer: true,
            },
          ]
        : [],
    [projection],
  );
  const rowSize = compact ? 84 : 56;
  const rowDefinitions = useMemo(
    () => [
      ...rows.map((row, index) => ({
        type: 'rgRow' as const,
        index,
        size: row.group ? 44 : rowSize,
      })),
      { type: 'rowPinEnd' as const, index: 0, size: 32 },
    ],
    [rows, rowSize],
  );
  const gridHeight =
    32 +
    rows.reduce((sum, row) => sum + (row.group ? 44 : rowSize), 0) +
    (footer.length ? 32 : 0);
  const summary = summarizeCohorts(projection.stats);
  const openDetails = useCallback((content: HTMLElement) => {
    returnFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setDetails(content);
  }, []);
  const closeDetails = useCallback(() => {
    setDetails(null);
    if (dialog.current?.open) dialog.current.close();
    if (returnFocus.current?.isConnected) returnFocus.current.focus();
    returnFocus.current = null;
  }, []);
  const columns = useMemo(() => {
    const definitions = createCohortColumns({
      sort: () => sort,
      showNotes: () => showNotes,
      signals: () => cohortSignals,
      toggleGroup: (name) =>
        setExpanded((current) => {
          const next = new Set(current);
          if (next.has(name)) next.delete(name);
          else next.add(name);
          return next;
        }),
      showDetails: openDetails,
    });
    return [{ ...definitions[0], size: signalWidth }, ...definitions.slice(1)];
  }, [sort, showNotes, cohortSignals, signalWidth, openDetails]);
  const columnMenu = useMemo(
    () => createCohortColumnMenu(setSort, () => grid.current ?? undefined),
    [],
  );
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    const instance = grid.current;
    if (!instance) return;
    const releaseTooltip = bindCohortTooltip(instance);
    const media = window.matchMedia('(max-width: 650px)');
    const updateWidth = () => {
      const isCompact = media.matches;
      setCompact(isCompact);
      const minimum = isCompact
        ? Math.max(150, Math.min(260, instance.clientWidth - 143))
        : 292;
      setSignalWidth(
        stretchedColumnWidth(
          instance.clientWidth,
          127 + outcomes.length * 145,
          minimum,
        ),
      );
    };
    media.addEventListener('change', updateWidth);
    const observer = new ResizeObserver(updateWidth);
    observer.observe(instance);
    updateWidth();
    return () => {
      releaseTooltip();
      observer.disconnect();
      media.removeEventListener('change', updateWidth);
      toaster.dismiss();
      if (dialog.current?.open) dialog.current.close();
    };
  }, [toaster]);
  useEffect(() => {
    if (!details) return;
    detailHost.current?.replaceChildren(details);
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [details]);
  async function exportGrid() {
    try {
      const plugin = (await grid.current?.getPlugins())?.find(
        (item) => item instanceof ExportExcelPlugin,
      );
      await plugin?.export({ workbookName: 'patient-cohorts' });
    } catch {
      toaster.show({
        title: 'The workbook could not be exported.',
        tone: 'error',
      });
    }
  }
  function toggleAll() {
    setExpanded(
      new Set(
        projection.allExpanded
          ? []
          : projection.groups.map((group) => group.name),
      ),
    );
  }
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--patient-cohorts"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>
            {cohort === 'Preventive Care Access'
              ? 'Referral triage for high-intent heart care'
              : 'Care navigation signals for referral and appointment planning'}
          </p>
        </div>
      </header>
      <div className="demo-shell__body">
        <div className="workbench-summary cohort-tab-bar">
          <Tabs
            className="cohort-tabs rv-tabs--underline"
            ariaLabel="Cohort grouping"
            value={mode}
            options={tabOptions}
            onChange={(value) => {
              setMode(value as CohortGrouping);
              setExpanded(new Set());
            }}
          />
        </div>
        <div className="cohort-stage-summary">
          <span>
            Answers<b>{number(summary.answers)}</b>
          </span>
          <span>
            Started care
            <b>
              {number(summary.started)} / {number(summary.answers)}
            </b>
          </span>
          <span className="cohort-stage-summary__hold">
            Hold Risk<b>{number(summary.hold)}</b>
          </span>
          {summary.drop && (
            <span>
              Largest drop
              <b>
                {summary.drop.stage} −{number(summary.drop.count)}
              </b>
            </span>
          )}
        </div>
        <div className="workbench-toolbar">
          <div className="cohort-filter">
            <Dropdown
              className="rv-select"
              {...cohortOptions}
              value={cohort}
              onChange={(value) => {
                if (typeof value === 'string') {
                  setCohort(value);
                  setExpanded(new Set());
                }
              }}
            />
          </div>
          <div className="cohort-filter">
            <Dropdown
              className="rv-select"
              {...riskOptions}
              value={riskFilter}
              onChange={(value) => {
                if (typeof value === 'string') setRiskFilter(value);
              }}
            />
          </div>
          <div className="cohort-filter">
            <Dropdown
              className="rv-select"
              {...stageOptions}
              value={stageFilter}
              onChange={(value) => {
                if (typeof value === 'string') setStageFilter(value);
              }}
            />
          </div>
          <div className="cohort-notes">
            <Switch
              checked={showNotes}
              label="Notes"
              ariaLabel="Toggle signal notes"
              onChange={setShowNotes}
            />
          </div>
          <div className="workbench-toolbar-spacer" />
          <div className="cohort-search-tools">
            <SearchActionBar
              value={query}
              aria-label="Search signals"
              placeholder="Search signals"
              type="search"
              onValueChange={setQuery}
              actions={
                <>
                  <UiButtonControl
                    className="rv-btn workbench-icon"
                    aria-label={
                      projection.allExpanded
                        ? 'Collapse all groups'
                        : 'Expand all groups'
                    }
                    title={
                      projection.allExpanded
                        ? 'Collapse all groups'
                        : 'Expand all groups'
                    }
                    onClick={toggleAll}
                    dangerouslySetInnerHTML={{
                      __html: projection.allExpanded
                        ? collapseIcon
                        : expandIcon,
                    }}
                  />
                  <UiButtonControl
                    className="rv-btn workbench-icon"
                    aria-label="Export"
                    title="Export"
                    data-icon="download"
                    onClick={() => void exportGrid()}
                  >
                    Export
                  </UiButtonControl>{' '}
                </>
              }
            />
          </div>
        </div>
        <Toaster toaster={toaster} position="top-center" visibleCount={3} />
        <Grid
          ref={grid}
          className="workbench-grid cell-border"
          theme="compact"
          rowSize={56}
          frameSize={2}
          columns={columns}
          source={rows}
          pinnedBottomSource={footer}
          rowDefinitions={rowDefinitions}
          plugins={cohortPlugins}
          columnDialog={cohortColumnDialog}
          dataGridContextMenu={columnMenu}
          style={{
            height: `${gridHeight}px`,
            '--revo-grid-header-height': '32px',
          }}
          readonly
          hideAttribution
        />
      </div>
      <dialog
        ref={dialog}
        className="workbench-dialog"
        aria-labelledby="patient-details-title"
        onCancel={(event) => {
          event.preventDefault();
          closeDetails();
        }}
        onClose={closeDetails}
      >
        {details && (
          <>
            <h2 id="patient-details-title">Checkpoint details</h2>
            <div ref={detailHost} />
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Close', onClick: closeDetails }}
              save={false}
            />
          </>
        )}
      </dialog>
    </section>
  );
}
