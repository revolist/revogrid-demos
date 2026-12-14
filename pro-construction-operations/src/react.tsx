import '@revolist/ui/styles.css';
import { ButtonControl as UiButton } from '@revolist/ui/react-control';
import {
  Dropdown as UiDropdown,
  IconButton,
  SearchActionBar,
  Tabs,
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
  Tooltip,
} from '@revolist/ui/react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  currentTheme,
  observeCurrentTheme,
} from '../../composables/useRandomData';
import {
  DEFAULT_LOOK_AHEAD,
  DEFAULT_LOOK_AHEAD_FILTERS,
} from './shared/data/projections';
import { moveLookAheadPeriod } from './shared/data/updates';
import { applySchedulerTaskChanges } from './shared/scheduler/updates';
import {
  fitConstructionTimeline,
  fitInitialConstructionTimeline,
} from './shared/gantt/timeline';
import {
  allowsLookAheadGesture,
  applyConstructionTaskChange,
} from './shared/services/task-change';
import {
  createConstructionGridBindings,
  type ConstructionGridOptions,
} from './shared/grid';
import {
  constructionProjectName,
  constructionSource,
  constructionViewTabs,
  constructionWorkAreas,
  createConstructionWorkspaceState,
  DEPARTMENT_FILTERS,
  defaultExpandedRows,
  departmentFilterLabel,
  type ConstructionWorkspaceState,
} from './shared/state';
import {
  periodNavigationActions,
  periodResetAction,
} from './shared/period-actions';
import { resourceSearchText } from './shared/scheduler/search';
import { displayDate } from './shared/ui';
import type {
  ConstructionScale,
  ConstructionTask,
  ConstructionView,
  ProjectDepartmentFilter,
} from './shared/types';
import './assets/styles.scss';

function Button({
  children,
  active = false,
  kind = 'default',
  title,
  onClick,
}: React.PropsWithChildren<{
  active?: boolean;
  kind?: 'default' | 'quiet';
  title?: string;
  onClick: () => void;
}>) {
  return (
    <UiButton
      type="button"
      className={
        'rv-choice-chip ' +
        `construction-fabrication__button construction-fabrication__button--${kind}`
      }
      aria-pressed={active}
      title={title}
      onClick={onClick}
    >
      {children}
    </UiButton>
  );
}

export default function ConstructionFabricationGanttDemo() {
  const workspace = useRef<HTMLElement>(null);
  const initial = useMemo(createConstructionWorkspaceState, []);
  const [view, setView] = useState<ConstructionView>(initial.view);
  const [selectedProject, setSelectedProject] = useState(
    initial.selectedProject,
  );
  const [period, setPeriod] = useState(initial.period);
  const [filters, setFilters] = useState(initial.filters);
  const [projectDepartment, setProjectDepartment] =
    useState<ProjectDepartmentFilter>('all');
  const [scale, setScale] = useState<ConstructionScale>(initial.scale);
  const [tasks, setTasks] = useState<ConstructionTask[]>(initial.tasks);
  const [activeSource, setActiveSource] = useState<ConstructionTask[]>(() =>
    constructionSource(initial),
  );
  const [expandedRowIds, setExpandedRowIds] = useState(initial.expandedRowIds);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [resourceQuery, setResourceQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isDark, setIsDark] = useState(currentTheme().isDark());

  useEffect(() => observeCurrentTheme(setIsDark), []);

  const state = useMemo<ConstructionWorkspaceState>(
    () => ({
      view,
      selectedProject,
      period,
      filters,
      projectDepartment,
      scale,
      tasks,
      expandedRowIds,
      resourcesOpen,
    }),
    [
      view,
      selectedProject,
      period,
      filters,
      projectDepartment,
      scale,
      tasks,
      expandedRowIds,
      resourcesOpen,
    ],
  );
  useEffect(() => {
    setActiveSource(constructionSource(state));
  }, [view, selectedProject, period, filters, resourcesOpen]);
  const expansionFor = useCallback(
    (nextView: ConstructionView, projectRef = selectedProject) => {
      const nextState = {
        ...state,
        view: nextView,
        selectedProject: projectRef,
        resourcesOpen: false,
      };
      return defaultExpandedRows(
        nextView,
        projectRef,
        constructionSource(nextState),
      );
    },
    [state, selectedProject],
  );
  const openProject = useCallback(
    (projectRef: string) => {
      setSelectedProject(projectRef);
      setScale('fit');
      setExpandedRowIds(expansionFor('project', projectRef));
      setView('project');
      setResourcesOpen(false);
      setFiltersOpen(false);
    },
    [expansionFor],
  );
  const projectName = constructionProjectName(selectedProject);
  const gridOptions = useMemo<ConstructionGridOptions>(
    () => ({
      ...state,
      resourceQuery,
      projectName,
      // Keep this reference stable while Gantt applies a task-store patch.
      sourceForView: () => activeSource,
      getGrid: () => workspace.current?.querySelector('revo-grid') ?? undefined,
      openProject,
      setTasks,
      setExpandedRowIds,
    }),
    [
      view,
      selectedProject,
      period,
      filters,
      projectDepartment,
      scale,
      expandedRowIds,
      resourcesOpen,
      resourceQuery,
      activeSource,
      projectName,
      openProject,
    ],
  );
  const bindings = useMemo(
    () => createConstructionGridBindings(gridOptions),
    [gridOptions],
  );
  const gridKey = `${view}:${resourcesOpen}:${selectedProject}`;
  const showSchedule = () => {
    setExpandedRowIds(expansionFor('project'));
    setView('project');
    setResourcesOpen(false);
    setFiltersOpen(false);
  };
  const showLookAhead = () => {
    setExpandedRowIds(expansionFor('lookahead'));
    setView('lookahead');
    setResourcesOpen(false);
    setFiltersOpen(false);
  };
  const showResources = () => {
    setView('project');
    setResourcesOpen(true);
    setFiltersOpen(false);
  };
  const updateDepartment = (
    department: (typeof DEPARTMENT_FILTERS)[number],
  ) => {
    if (view === 'lookahead')
      setFilters((current) => ({ ...current, department }));
    else setProjectDepartment(department);
  };
  const resetFilters = () => {
    if (view === 'lookahead') setFilters({ ...DEFAULT_LOOK_AHEAD_FILTERS });
    else setProjectDepartment('all');
  };
  const fitTimeline = () => {
    if (scale !== 'fit') {
      setScale('fit');
      return;
    }
    const grid = workspace.current?.querySelector('revo-grid');
    if (grid) void fitConstructionTimeline(grid);
  };
  const gridEvents = {
    onAftergridrender: (event: CustomEvent) => {
      void fitInitialConstructionTimeline(
        event.target as HTMLRevoGridElement,
        state,
      );
    },
    'onTree-state-changed': (
      event: CustomEvent<{ expandedRowIds: Set<string> }>,
    ) => setExpandedRowIds(new Set(event.detail.expandedRowIds)),
    'onGantt-before-task-change': (event: CustomEvent) => {
      if (
        !allowsLookAheadGesture(
          event.detail,
          view === 'lookahead' ? period : undefined,
        )
      ) {
        event.preventDefault();
        return;
      }
      setTasks((current) => {
        const result = applyConstructionTaskChange(
          event.detail,
          current,
          view === 'master',
        );
        if (!result.accepted) {
          event.preventDefault();
          return current;
        }
        if (result.refreshProjection) {
          setActiveSource(
            constructionSource({ ...state, tasks: result.tasks }),
          );
        }
        return result.tasks;
      });
    },
    'onEvent-scheduler-event-changed': (event: CustomEvent) =>
      setTasks((current) => {
        const nextTasks = applySchedulerTaskChanges(current, event.detail);
        setActiveSource(constructionSource({ ...state, tasks: nextTasks }));
        return nextTasks;
      }),
  } as any;
  const { source: boundSource, ...gridProperties } = bindings;

  return (
    <section
      ref={workspace}
      className={`construction-fabrication construction-fabrication--${view}${isDark ? ' construction-fabrication--dark' : ''}`}
      aria-label="Construction and Fabrication Operations"
    >
      <nav
        className="construction-fabrication__nav"
        aria-label="Schedule location"
      >
        {view === 'master' ? (
          <span
            className="construction-fabrication__crumb-current construction-fabrication__button"
            aria-current="location"
          >
            Company Master
          </span>
        ) : (
          <>
            <Button
              kind="quiet"
              title="Open the company project portfolio"
              onClick={() => {
                setExpandedRowIds(new Set());
                setView('master');
                setScale('fit');
                setResourcesOpen(false);
              }}
            >
              Company Master
            </Button>
            <span className="construction-fabrication__crumb">›</span>
            {view === 'project' ? (
              <span
                className="construction-fabrication__crumb-current construction-fabrication__button"
                aria-current="location"
              >
                {projectName}
              </span>
            ) : (
              <Button kind="quiet" onClick={showSchedule}>
                {projectName}
              </Button>
            )}
          </>
        )}
        {view === 'lookahead' && (
          <>
            <span className="construction-fabrication__crumb">›</span>
            <span
              className="construction-fabrication__crumb-current"
              aria-current="location"
            >
              2-week Look-Ahead
            </span>
          </>
        )}
        {view !== 'lookahead' && !resourcesOpen && (
          <div className="construction-fabrication__fit">
            <Button
              active={scale === 'fit'}
              title="Show the full schedule"
              onClick={fitTimeline}
            >
              {view === 'master' ? 'Fit portfolio' : 'Fit project'}
            </Button>
          </div>
        )}
      </nav>

      <div className="construction-fabrication__workspace">
        <main className="construction-fabrication__main">
          {view !== 'master' && (
            <div className="construction-fabrication__command-deck">
              <Tabs
                value={resourcesOpen ? 'resources' : view}
                options={constructionViewTabs}
                aria-label="Schedule view"
                className="construction-fabrication__view-tabs"
                onChange={(value) => {
                  if (value === 'lookahead') showLookAhead();
                  else if (value === 'resources') showResources();
                  else showSchedule();
                }}
              />
              <div className="construction-fabrication__command-actions">
                {view === 'project' && !resourcesOpen ? (
                  <div
                    className="construction-fabrication__control-group"
                    role="group"
                    aria-label="Timeline scale"
                  >
                    <div className="construction-fabrication__control-set">
                      {(
                        [
                          ['Days', 'day-week'],
                          ['Weeks', 'week-month'],
                          ['Months', 'month-quarter'],
                        ] as const
                      ).map(([label, value]) => (
                        <Button
                          key={value}
                          active={scale === value}
                          onClick={() => setScale(value)}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="construction-fabrication__period-summary">
                      <span className="construction-fabrication__period-kicker">
                        {resourcesOpen ? 'Resource timeline' : 'Active window'}
                      </span>
                      <span className="construction-fabrication__period">
                        {displayDate(period.start)} – {displayDate(period.end)}
                      </span>
                    </div>
                    <Toolbar
                      label="Date navigation"
                      className="construction-fabrication__period-toolbar"
                    >
                      <ToolbarGroup>
                        {periodNavigationActions.map(
                          ({ direction, label, hint, icon }) => (
                            <Tooltip key={label} text={hint}>
                              <IconButton
                                label={label}
                                icon={icon}
                                size="compact"
                                onClick={() =>
                                  setPeriod((value) =>
                                    moveLookAheadPeriod(value, direction),
                                  )
                                }
                              />
                            </Tooltip>
                          ),
                        )}
                      </ToolbarGroup>
                      <ToolbarSeparator />
                      <Tooltip text={periodResetAction.hint}>
                        <IconButton
                          label={periodResetAction.label}
                          icon={periodResetAction.icon}
                          size="compact"
                          onClick={() => setPeriod({ ...DEFAULT_LOOK_AHEAD })}
                        />
                      </Tooltip>
                    </Toolbar>
                  </>
                )}
                {resourcesOpen ? (
                  <SearchActionBar
                    className="construction-fabrication__search"
                    aria-label={resourceSearchText.label}
                    placeholder={resourceSearchText.placeholder}
                    value={resourceQuery}
                    onValueChange={setResourceQuery}
                  />
                ) : (
                  <>
                    <Button
                      kind="quiet"
                      active={filtersOpen}
                      title="Filter the current schedule"
                      onClick={() => setFiltersOpen((open) => !open)}
                    >
                      Filter
                    </Button>
                    {filtersOpen && (
                      <div
                        className="construction-fabrication__filter-popover construction-fabrication__filter-popover--bound"
                        role="dialog"
                        aria-label="Schedule filters"
                      >
                        <div className="construction-fabrication__filter-header">
                          <strong className="construction-fabrication__filter-title">
                            Filters
                          </strong>
                          <Button kind="quiet" onClick={resetFilters}>
                            Reset
                          </Button>
                        </div>
                        <div className="construction-fabrication__filter-body">
                          <div className="construction-fabrication__control-group">
                            <span className="construction-fabrication__toolbar-label">
                              Department
                            </span>
                            <div className="construction-fabrication__control-set">
                              {DEPARTMENT_FILTERS.map((department) => (
                                <Button
                                  key={department}
                                  active={
                                    (view === 'lookahead'
                                      ? filters.department
                                      : projectDepartment) === department
                                  }
                                  onClick={() => updateDepartment(department)}
                                >
                                  {departmentFilterLabel(department)}
                                </Button>
                              ))}
                            </div>
                          </div>
                          {view === 'lookahead' && (
                            <label className="construction-fabrication__control-group">
                              <span className="construction-fabrication__toolbar-label">
                                Work area
                              </span>
                              <UiDropdown
                                className="construction-fabrication__select"
                                value={filters.workArea}
                                onChange={(nextValue) =>
                                  setFilters((current) => ({
                                    ...current,
                                    workArea: String(nextValue),
                                  }))
                                }
                                source={[
                                  { value: 'all', label: 'All work areas' },
                                  ...constructionWorkAreas(state).map(
                                    (value) => ({ value, label: value }),
                                  ),
                                ]}
                                config={{
                                  nativeTabNavigation: true,
                                  topLayer: true,
                                  ariaLabel: 'Work area',
                                }}
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
          <RevoGrid
            key={gridKey}
            className={`construction-fabrication__grid skip-style${gridProperties.eventScheduler ? ' cell-border' : ''}`}
            {...gridProperties}
            source={boundSource}
            {...gridEvents}
          />
        </main>
      </div>
    </section>
  );
}
