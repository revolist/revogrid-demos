import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  createDotHistogramElement,
  createSegmentedSummaryElement,
  releaseSummaryChartElement,
} from '@revolist/revogrid-pro';
import type { DataType } from '@revolist/revogrid';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import {
  applyDemoChartColors,
  demoColors,
} from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { number } from '../../../shared/workbench-values';
import {
  provinces,
  answers,
  euros,
  capital,
  createCompanies,
  type Flag,
  type Company,
} from '../data/scale-up-data';
import { provincePaths, provincePathIndex } from '../scale-up-map';
import { scoreCompany, projectScaleUps } from '../scale-up-projection';
import { createScaleColumns } from '../scale-up-columns';
import {
  scaleUpPlugins,
  scaleUpColumnTypes,
  scaleUpColumnDialog,
  scaleUpColumnMenu,
  scaleUpTooltip,
} from '../scale-up-config';
import { mountScaleSummaryAlignment } from '../scale-up-summary-alignment';
import { scaleSummary } from '../scale-up-summary';
import {
  companyDraftValues,
  createCompany,
  updateCompanyScreen,
  type CompanyDraft,
} from '../scale-up-editor';
import { CompanyEditForm } from './CompanyEditForm';
import { CompanyDetails } from './CompanyDetails';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
const provinceOptions = options(['All provinces', ...provinces]),
  stageOptions = options(['All companies', 'Shortlisted or in talks']),
  rankOptions = options(['Index Score', 'Revenue', 'Growth']),
  answerOptions = options(answers);
type Dialog = 'company' | 'edit' | 'delete' | 'province' | 'screen' | null;
export default function GrowthExplorer({
  headerTitle = 'Growth Explorer',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    summaryHost = useRef<HTMLDivElement>(null),
    dialogElement = useRef<HTMLDialogElement>(null),
    columnsButton = useRef<HTMLButtonElement>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const alignment = useRef<ReturnType<typeof mountScaleSummaryAlignment>>(),
    expanded = useRef(new Set<string>([provinces[0]]));
  const [companies] = useState(createCompanies),
    [revision, setRevision] = useState(0),
    [query, setQuery] = useState(''),
    [province, setProvince] = useState('All provinces'),
    [stage, setStage] = useState('All companies'),
    [rankBy, setRankBy] = useState('Index Score'),
    [compact, setCompact] = useState(false),
    [dark, setDark] = useState(false),
    [dialog, setDialog] = useState<Dialog>(null),
    [activeId, setActiveId] = useState<string>(),
    [fromView, setFromView] = useState(false),
    [provinceModel, setProvinceModel] = useState<DataType>(),
    [screenKey, setScreenKey] = useState<Flag>(),
    [screenValue, setScreenValue] = useState('N/A'),
    [toaster] = useState(createToaster);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const projection = useMemo(
    () =>
      projectScaleUps(
        companies,
        query.trim().toLowerCase(),
        province,
        stage,
        rankBy,
        expanded.current,
        compact,
      ),
    [companies, query, province, stage, rankBy, compact, revision],
  );
  const summary = useMemo(() => scaleSummary(projection), [projection]);
  const current = companies.find((item) => item.id === activeId);
  const peers = current
    ? projection.visible
        .filter((item) => item.province === current.province)
        .sort((a, b) => {
          const measure = (item: Company) =>
            rankBy === 'Revenue'
              ? item.revenue
              : rankBy === 'Growth'
                ? item.growth
                : scoreCompany(item);
          return (
            (measure(b) ?? -Infinity) - (measure(a) ?? -Infinity) ||
            a.label.localeCompare(b.label)
          );
        })
    : [];
  const peerIndex = Math.max(
    0,
    peers.findIndex((item) => item.id === activeId),
  );
  const showCompany = useCallback((company: Company) => {
    setActiveId(company.id);
    setDialog('company');
  }, []);
  const editCompany = useCallback((company?: Company, opened = false) => {
    setActiveId(company?.id);
    setFromView(opened);
    setDialog('edit');
  }, []);
  const toggle = useCallback(
    (name: string) => {
      if (expanded.current.has(name)) expanded.current.delete(name);
      else expanded.current.add(name);
      refresh();
    },
    [refresh],
  );
  const toggleAll = useCallback(() => {
    if (expanded.current.size === provinces.length) expanded.current.clear();
    else provinces.forEach((item) => expanded.current.add(item));
    refresh();
  }, [refresh]);
  const columns = useMemo(
    () =>
      createScaleColumns({
        companies,
        expanded: expanded.current,
        toggleAll,
        toggle,
        showCompany,
        showProvince: (model) => {
          setProvinceModel(model);
          setDialog('province');
        },
        edit: (company) => editCompany(company),
        openScreen: (company, key, value) => {
          setActiveId(company.id);
          setScreenKey(key);
          setScreenValue(value);
          setDialog('screen');
        },
      }),
    [companies, toggleAll, toggle, showCompany, editCompany],
  );
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    const viewport = window.matchMedia('(max-width: 650px)'),
      resize = () => setCompact(viewport.matches);
    resize();
    viewport.addEventListener('change', resize);
    const stopTheme = observeCurrentTheme(setDark);
    let observer: MutationObserver | undefined;
    const connect = () => {
      const element =
        root.current?.querySelector<HTMLRevoGridElement>('revo-grid');
      if (!element || !summaryHost.current) return;
      alignment.current = mountScaleSummaryAlignment(
        element,
        summaryHost.current,
      );
      alignment.current.align();
      observer?.disconnect();
    };
    if (root.current) {
      observer = new MutationObserver(connect);
      observer.observe(root.current, { childList: true, subtree: true });
      connect();
    }
    return () => {
      observer?.disconnect();
      alignment.current?.destroy();
      viewport.removeEventListener('change', resize);
      stopTheme();
      toaster.dismiss();
    };
  }, [toaster]);
  useEffect(() => {
    const host = summaryHost.current;
    if (!host) return;
    const cards = [...host.querySelectorAll<HTMLElement>('.workbench-stat')];
    summary.forEach(([name, , , samples, formatValue, tooltip], index) => {
      if (samples?.length)
        cards[index]?.append(
          createDotHistogramElement(document, {
            values: samples,
            label: `${name} distribution`,
            formatValue,
            tooltip,
            isHighlighted: (_value, _index, level) => level === 3,
          }),
        );
    });
    const yes = projection.screening.filter((value) => value === 'Yes').length,
      no = projection.screening.filter((value) => value === 'No').length,
      missing = projection.screening.filter((value) => value === 'N/A').length;
    cards[1]?.append(
      createSegmentedSummaryElement(document, {
        label: `Screening: Yes ${yes}, No ${no}, N/A ${missing}`,
        parts: [
          { label: 'Yes', value: yes, color: demoColors.teal },
          { label: 'N/A', value: missing, color: 'var(--rv-ui-border)' },
          { label: 'No', value: no, color: demoColors.pink },
        ],
        legendOrder: [0, 2, 1],
      }),
    );
    alignment.current?.align();
    return () => {
      host
        .querySelectorAll('.rv-dot-histogram,.rv-segmented-summary')
        .forEach((chart) => {
          releaseSummaryChartElement(chart);
          chart.remove();
        });
    };
  }, [summary, projection]);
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
  function setScreen(key: Flag | 'Audited', value: string, opened = true) {
    if (!current) return;
    const change = updateCompanyScreen(current, key, value);
    refresh();
    setDialog(opened ? 'company' : null);
    report(change.message, change.undo);
  }
  function setCompanyStage(value: string) {
    if (!current) return;
    const previous = current.stage;
    current.stage = value;
    refresh();
    report(`Moved to ${value}.`, () => {
      current.stage = previous;
    });
  }
  function save(draft: CompanyDraft) {
    if (current) {
      const previous = structuredClone(current);
      Object.assign(current, companyDraftValues(draft, current));
      expanded.current.add(current.province);
      refresh();
      report('Company saved.', () => Object.assign(current, previous));
      setDialog(fromView ? 'company' : null);
    } else {
      const created = createCompany(draft, companies);
      companies.push(created);
      expanded.current.add(created.province);
      setActiveId(created.id);
      setDialog('company');
      refresh();
      report('Company created.', () => {
        const index = companies.indexOf(created);
        if (index >= 0) companies.splice(index, 1);
      });
    }
  }
  function remove() {
    if (!current) return;
    const index = companies.indexOf(current);
    companies.splice(index, 1);
    setDialog(null);
    refresh();
    report(`${current.label} deleted.`, () =>
      companies.splice(Math.min(index, companies.length), 0, current),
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
    await plugin?.export({ workbookName: 'growth-explorer' });
  }
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--scale-up-index"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>Dutch provincial rankings and company screening for FY25</p>
        </div>
        <div className="growth-search-filters">
          <Dropdown
            className="rv-select"
            source={provinceOptions}
            value={province}
            config={config('Province')}
            onChange={(value) => setProvince(String(value))}
          />
          <Dropdown
            className="rv-select"
            source={stageOptions}
            value={stage}
            config={config('Company view')}
            onChange={(value) => setStage(String(value))}
          />
          <UiButtonControl className="rv-btn" onClick={toggleAll}>
            {expanded.current.size === provinces.length
              ? 'Collapse all'
              : 'Expand all'}
          </UiButtonControl>
        </div>
        <SearchActionBar
          className="workbench-search-tools"
          value={query}
          aria-label="Search companies"
          placeholder="Search companies"
          type="search"
          onValueChange={setQuery}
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
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary primary"
          aria-label="Add Company"
          data-icon="plus"
          onClick={() => editCompany()}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="demo-shell__body">
        <div ref={summaryHost} className="workbench-stats">
          {summary.map((item, index) => (
            <div
              key={index}
              className={`workbench-stat ${index === (rankBy === 'Index Score' ? 5 : 2) ? 'is-ranking' : ''}`}
            >
              <span>
                {item[0]}
                {index === (rankBy === 'Index Score' ? 5 : 2) && (
                  <span className="scale-ranking-indicator">
                    {rankBy === 'Growth' ? 'Growth ranking' : 'Ranking'}
                  </span>
                )}
              </span>
              <strong>{item[1]}</strong>
              {item[2] && index !== 1 && <small>{item[2]}</small>}
              {index === 0 && (
                <div className="workbench-field province-rank-filter">
                  <span>Rank provinces by</span>
                  <Dropdown
                    className="rv-select"
                    source={rankOptions}
                    value={rankBy}
                    config={config('Rank provinces by')}
                    onChange={(value) => setRankBy(String(value))}
                  />
                </div>
              )}
            </div>
          ))}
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
          rowSize={44}
          frameSize={2}
          columns={compact ? columns.compactColumns : columns.columns}
          columnTypes={scaleUpColumnTypes}
          source={projection.gridRows}
          pinnedTopSource={
            compact && projection.visible.length ? [projection.countryRow] : []
          }
          plugins={scaleUpPlugins}
          cellMerge={projection.ranges}
          tooltip={scaleUpTooltip}
          columnDialog={{
            ...scaleUpColumnDialog,
            theme: dark ? 'dark' : 'light',
          }}
          dataGridContextMenu={scaleUpColumnMenu}
          stretch={compact ? 0 : 1}
          style={{ '--revo-grid-header-height': '32px' }}
          readonly
          hideAttribution
        />
      </div>
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={
          dialog === 'company'
            ? current?.label
            : dialog === 'edit'
              ? current
                ? 'Edit Company'
                : 'Add Company'
              : dialog === 'province'
                ? `${provinceModel?.province} · province overview`
                : dialog === 'screen'
                  ? `${screenKey} · ${current?.label}`
                  : 'Delete record?'
        }
        onCancel={(event) => {
          event.preventDefault();
          setDialog(null);
        }}
      >
        {(dialog === 'company' || dialog === 'edit') && (
          <UiButtonControl
            className="scale-drawer-close"
            type="button"
            aria-label="Close"
            onClick={() => setDialog(null)}
          >
            ×
          </UiButtonControl>
        )}
        {dialog === 'company' && current && (
          <CompanyDetails
            key={current.id}
            company={current}
            index={peerIndex}
            count={peers.length}
            provinceRank={projection.provinceRanks.get(current.province)}
            onPrevious={() => showCompany(peers[peerIndex - 1])}
            onNext={() => showCompany(peers[peerIndex + 1])}
            onEdit={() => editCompany(current, true)}
            onRemove={() => setDialog('delete')}
            onScreen={setScreen}
            onStage={setCompanyStage}
          />
        )}
        {dialog === 'edit' && (
          <CompanyEditForm
            key={activeId ?? 'new'}
            company={current}
            companies={companies}
            fromView={fromView}
            onSave={save}
            onCancel={() => setDialog(null)}
            onBack={() => setDialog('company')}
          />
        )}
        {dialog === 'delete' && current && (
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
        )}
        {dialog === 'screen' && current && screenKey && (
          <>
            <h2>
              {screenKey} · {current.label}
            </h2>
            <div className="workbench-field">
              <span>{screenKey}</span>
              <Dropdown
                className="rv-select"
                source={answerOptions}
                value={screenValue}
                config={config(screenKey)}
                onChange={(value) => setScreenValue(String(value))}
              />
            </div>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Cancel', onClick: () => setDialog(null) }}
              save={{
                label: 'Save',
                onClick: () => setScreen(screenKey, screenValue, false),
              }}
            />
          </>
        )}
        {dialog === 'province' && provinceModel && (
          <>
            <h2>{provinceModel.province} · province overview</h2>
            <div className="province-details">
              <div className="province-details__summary">
                <svg viewBox="0 0 84 100" aria-hidden="true">
                  {provincePaths.map((path, index) => (
                    <path
                      key={index}
                      d={path}
                      className={
                        index === provincePathIndex[provinceModel.province]
                          ? 'is-active'
                          : ''
                      }
                    />
                  ))}
                </svg>
                <div>
                  <span>Index score</span>
                  <strong>
                    {provinceModel.provinceScore == null
                      ? 'Not scored'
                      : Number(provinceModel.provinceScore).toFixed(1)}
                  </strong>
                  {provinceModel.provinceScoreChange != null && (
                    <small>
                      {provinceModel.provinceScoreChange >= 0 ? '+' : ''}
                      {Number(provinceModel.provinceScoreChange).toFixed(1)} vs
                      prior year
                    </small>
                  )}
                </div>
              </div>
              <dl className="province-details__fields">
                <dt>Capital</dt>
                <dd>{capital[provinceModel.province] ?? '—'}</dd>
                <dt>Companies</dt>
                <dd>{number(provinceModel.provinceCount)}</dd>
                <dt>Revenue</dt>
                <dd>{euros(Number(provinceModel.provinceRevenue))}</dd>
                <dt>Staff</dt>
                <dd>{number(provinceModel.provinceStaff)}</dd>
              </dl>
            </div>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Close', onClick: () => setDialog(null) }}
              save={false}
            />
          </>
        )}
      </dialog>
    </section>
  );
}
