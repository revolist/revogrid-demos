import { controlAttributes, createControl } from '@revolist/ui';
import { createSearchActionBar, mountTabs } from '@revolist/ui/native';
import {
  IconButton,
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
  Tooltip,
} from '@revolist/ui/preact';
import { renderPreactInto } from '@revolist/ui/preact-mount';
import { h } from 'preact';
import '@revolist/ui/styles.css';
import '@revolist/revogrid-pro/styles.css';
import './assets/styles.scss';
import buildingIcon from '@fortawesome/fontawesome-free/svgs/regular/building.svg?raw';
import filterIcon from '../../composables/filter-icon.svg?raw';
import folderOpenIcon from '@fortawesome/fontawesome-free/svgs/regular/folder-open.svg?raw';
import { defineCustomElements } from '@revolist/revogrid/loader';
import {
  currentTheme,
  observeCurrentTheme,
} from '../../composables/useRandomData';
import { CONSTRUCTION_MODEL } from './shared/data/model';
import {
  companyMasterSource,
  DEFAULT_LOOK_AHEAD,
  DEFAULT_LOOK_AHEAD_FILTERS,
  lookAheadSource,
  projectSource,
} from './shared/data/projections';
import { moveLookAheadPeriod } from './shared/data/updates';
import {
  createConstructionSearch,
  mountConstructionFilterEditor,
  updateConstructionFilterButton,
  type ConstructionFilterState,
} from './shared/filters';
import {
  mountConstructionGrid,
  type ConstructionGridMount,
} from './shared/grid';
import {
  periodNavigationActions,
  periodResetAction,
} from './shared/period-actions';
import {
  resourceIdsForSearch,
  resourceSearchText,
} from './shared/scheduler/search';
import { constructionViewTabs, defaultExpandedRows } from './shared/state';
import { fitConstructionTimeline } from './shared/gantt/timeline';
import type {
  ConstructionScale,
  ConstructionTask,
  ConstructionView,
  LookAheadFilters,
  LookAheadPeriod,
  ProjectDepartmentFilter,
} from './shared/types';
import {
  createButton,
  createControlGroup,
  createControlSet,
  createIcon,
  createText,
  displayDate,
} from './shared/ui';

defineCustomElements();
const featuredProject = '2801';
const timelineOptions = [
  { value: 'day-week', label: 'Days' },
  { value: 'week-month', label: 'Weeks' },
  { value: 'month-quarter', label: 'Months' },
] satisfies { value: ConstructionScale; label: string }[];
let workspaceSequence = 0;

export function mountConstructionFabricationWorkspace(
  host: HTMLElement,
  mountGrid: ConstructionGridMount = mountConstructionGrid,
): () => void {
  const filterPopoverId = `construction-fabrication-filters-${++workspaceSequence}`;
  let view: ConstructionView = 'master';
  let selectedProject = featuredProject;
  let period: LookAheadPeriod = { ...DEFAULT_LOOK_AHEAD };
  let filters: LookAheadFilters = { ...DEFAULT_LOOK_AHEAD_FILTERS };
  let projectDepartment: ProjectDepartmentFilter = 'all';
  let scale: ConstructionScale = 'fit';
  let tasks: ConstructionTask[] = [...CONSTRUCTION_MODEL.tasks];
  let expandedRowIds = new Set<string>();
  let filtersOpen = false;
  let resourcesOpen = false;
  let resourceQuery = '';
  let disposeGrid = () => {};
  let disconnectTheme = () => {};
  let search: ReturnType<typeof createConstructionSearch> | undefined;
  let resourceSearch: ReturnType<typeof createSearchActionBar> | undefined;
  let periodToolbarHost: HTMLElement | undefined;
  let viewTabs: ReturnType<typeof mountTabs<string>> | undefined;
  let timelineTabs: ReturnType<typeof mountTabs<ConstructionScale>> | undefined;
  let disposeFilterEditor: (() => void) | undefined;
  const filterStates = new Map<string, ConstructionFilterState>();

  const filterState = (): ConstructionFilterState => {
    const key = view === 'master' ? view : `${view}:${selectedProject}`;
    const existing = filterStates.get(key);
    if (existing) return existing;
    const state = { query: '' };
    filterStates.set(key, state);
    return state;
  };

  const dismissFilters = (restoreFocus = false) => {
    const trigger = host.querySelector<HTMLButtonElement>(
      '.construction-fabrication__filter-trigger',
    );
    const popover = host.querySelector<HTMLElement>(`#${filterPopoverId}`);
    filtersOpen = false;
    disposeFilterEditor?.();
    disposeFilterEditor = undefined;
    if (popover?.matches(':popover-open')) popover.hidePopover?.();
    if (trigger) updateConstructionFilterButton(trigger, filterState(), false);
    if (restoreFocus) trigger?.focus();
  };
  const onDocumentPointerDown = (event: PointerEvent) => {
    if (!filtersOpen) return;
    const trigger = host.querySelector<HTMLElement>(
      '.construction-fabrication__filter-trigger',
    );
    const popover = host.querySelector<HTMLElement>(`#${filterPopoverId}`);
    const path = event.composedPath();
    if (
      (trigger && path.includes(trigger)) ||
      (popover && path.includes(popover))
    )
      return;
    dismissFilters();
  };
  const onDocumentKeyDown = (event: KeyboardEvent) => {
    if (filtersOpen && event.key === 'Escape') {
      event.preventDefault();
      dismissFilters(true);
    }
  };
  const positionOpenFilter = () => {
    const popover = host.querySelector<HTMLElement>(`#${filterPopoverId}`);
    const trigger = host.querySelector<HTMLElement>(
      '.construction-fabrication__filter-trigger',
    );
    if (!trigger || !popover?.matches(':popover-open')) return;

    const bounds = trigger.getBoundingClientRect();
    popover.style.left = `${Math.max(8, Math.min(window.innerWidth - popover.offsetWidth - 8, bounds.right - popover.offsetWidth))}px`;
    popover.style.top = `${Math.max(8, Math.min(window.innerHeight - popover.offsetHeight - 8, bounds.bottom + 6))}px`;
  };

  const projectName = () =>
    CONSTRUCTION_MODEL.projects.find(
      (project) => project.projectRef === selectedProject,
    )?.name || 'Project Schedule';
  const sourceForView = () =>
    view === 'master'
      ? companyMasterSource(CONSTRUCTION_MODEL, tasks)
      : view === 'lookahead'
        ? lookAheadSource(
            CONSTRUCTION_MODEL,
            selectedProject,
            period,
            filters,
            tasks,
          )
        : projectSource(CONSTRUCTION_MODEL, selectedProject, tasks);
  const expandedFor = (nextView: ConstructionView) => {
    const previousView = view;
    view = nextView;
    const source = sourceForView();
    view = previousView;
    return defaultExpandedRows(nextView, selectedProject, source);
  };
  const openProject = (projectRef: string) => {
    selectedProject = projectRef;
    scale = 'fit';
    expandedRowIds = expandedFor('project');
    view = 'project';
    resourcesOpen = false;
    filtersOpen = false;
    render();
  };

  const buildBreadcrumb = () => {
    const nav = document.createElement('nav');
    nav.className = 'construction-fabrication__nav';
    nav.setAttribute('aria-label', 'Schedule location');

    const currentBreadcrumb = (label: string, icon?: string) => {
      const current = createText(
        'span',
        'construction-fabrication__crumb-current',
        label,
      );
      current.setAttribute('aria-current', 'location');
      if (icon) {
        current.classList.add('construction-fabrication__button');
        current.prepend(createIcon(icon));
      }
      return current;
    };

    if (view === 'master') {
      nav.append(currentBreadcrumb('Company Master', buildingIcon));
      return nav;
    }

    nav.append(
      createButton(
        'Company Master',
        () => {
          view = 'master';
          scale = 'fit';
          expandedRowIds = new Set();
          resourcesOpen = false;
          filtersOpen = false;
          render();
        },
        {
          icon: buildingIcon,
          kind: 'breadcrumb',
          title: 'Open the company project portfolio',
        },
      ),
      createText('span', 'construction-fabrication__crumb', '›'),
    );

    if (view === 'project') {
      nav.append(currentBreadcrumb(projectName(), folderOpenIcon));
    } else {
      nav.append(
        createButton(
          projectName(),
          () => {
            expandedRowIds = expandedFor('project');
            view = 'project';
            resourcesOpen = false;
            filtersOpen = false;
            render();
          },
          {
            icon: folderOpenIcon,
            kind: 'breadcrumb',
            title: `Open ${projectName()} schedule`,
          },
        ),
        createText('span', 'construction-fabrication__crumb', '›'),
        currentBreadcrumb('2-week Look-Ahead'),
      );
    }
    return nav;
  };
  const buildFilterPopover = (trigger: HTMLButtonElement) => {
    const popover = document.createElement('div');
    popover.id = filterPopoverId;
    popover.className = 'construction-fabrication__filter-popover';
    popover.setAttribute('popover', 'auto');
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-label', 'Schedule filters');

    const header = document.createElement('div');
    header.className = 'construction-fabrication__filter-header';
    header.append(
      createText(
        'strong',
        'construction-fabrication__filter-title',
        'Schedule shortcuts',
      ),
    );
    if (view !== 'master')
      header.append(
        createButton(
          'Reset shortcuts',
          () => {
            if (view === 'lookahead')
              filters = { ...DEFAULT_LOOK_AHEAD_FILTERS };
            else projectDepartment = 'all';
            filtersOpen = true;
            render();
          },
          { kind: 'quiet' },
        ),
      );

    const body = document.createElement('div');
    body.className = 'construction-fabrication__filter-body';
    if (view === 'project') {
      const departmentButtons = (
        ['all', 'fabrication', 'installation'] as const
      ).map((department) =>
        createButton(
          department === 'all'
            ? 'All work'
            : department[0].toUpperCase() + department.slice(1),
          () => {
            projectDepartment = department;
            filtersOpen = true;
            render();
          },
          { active: projectDepartment === department },
        ),
      );
      body.append(createControlGroup('Department', departmentButtons));
    } else if (view === 'lookahead') {
      const areaSelect = createControl(document, 'select');
      areaSelect.className = controlAttributes('select', {
        class: 'construction-fabrication__select',
      }).class;
      areaSelect.setAttribute('aria-label', 'Work area');
      const unfilteredLookAhead = lookAheadSource(
        CONSTRUCTION_MODEL,
        selectedProject,
        period,
        { department: 'all', workArea: 'all' },
        tasks,
      );
      const areas = [
        ...new Set(
          unfilteredLookAhead.map((task) => task.workArea).filter(Boolean),
        ),
      ] as string[];
      areaSelect.append(
        new Option('All work areas', 'all'),
        ...areas.map((area) => new Option(area, area)),
      );
      areaSelect.value = filters.workArea;
      areaSelect.addEventListener('change', () => {
        filters = { ...filters, workArea: areaSelect.value };
        filtersOpen = true;
        render();
      });
      const departmentButtons = (
        ['all', 'fabrication', 'installation'] as const
      ).map((department) =>
        createButton(
          department === 'all'
            ? 'All'
            : department[0].toUpperCase() + department.slice(1),
          () => {
            filters = { ...filters, department };
            filtersOpen = true;
            render();
          },
          { active: filters.department === department },
        ),
      );
      body.append(
        createControlGroup('Department', departmentButtons),
        createControlGroup('Work area', [areaSelect]),
      );
    }
    const editorHost = document.createElement('div');
    if (view !== 'master') popover.append(header, body);
    popover.append(editorHost);
    popover.addEventListener('toggle', () => {
      if (!popover.isConnected) return;
      filtersOpen = popover.matches(':popover-open');
      updateConstructionFilterButton(trigger, filterState(), filtersOpen);
      if (filtersOpen) {
        const grid = host.querySelector('revo-grid');
        if (grid)
          void mountConstructionFilterEditor(grid, editorHost, () =>
            dismissFilters(true),
          ).then((editor) => {
            if (!editor) return;
            if (!popover.matches(':popover-open')) editor.destroy();
            else disposeFilterEditor = () => editor.destroy();
          });
        requestAnimationFrame(positionOpenFilter);
      } else {
        disposeFilterEditor?.();
        disposeFilterEditor = undefined;
      }
    });
    return popover;
  };
  const buildSearch = () => {
    const filterTrigger = createButton('Filter', () => {}, {
      icon: filterIcon,
      iconOnly: true,
      kind: 'quiet',
      title: 'Filter the current schedule',
    });
    filterTrigger.classList.add(
      'construction-fabrication__filter-trigger',
      'rv-choice-chip',
    );
    filterTrigger.setAttribute('aria-haspopup', 'dialog');
    filterTrigger.setAttribute('aria-controls', filterPopoverId);
    filterTrigger.setAttribute('popovertarget', filterPopoverId);
    const state = filterState();
    updateConstructionFilterButton(filterTrigger, state, filtersOpen);
    search = createConstructionSearch(host.ownerDocument, filterTrigger, state);
    return [search.element, buildFilterPopover(filterTrigger)];
  };
  const appendPeriodControls = (
    actions: HTMLElement,
    resourceTimeline = false,
  ) => {
    const periodSummary = document.createElement('div');
    periodSummary.className = 'construction-fabrication__period-summary';
    periodSummary.append(
      createText(
        'span',
        'construction-fabrication__period-kicker',
        resourceTimeline ? 'Resource timeline' : 'Active window',
      ),
      createText(
        'span',
        'construction-fabrication__period',
        `${displayDate(period.start)} – ${displayDate(period.end)}`,
      ),
    );
    const toolbarHost = document.createElement('div');
    periodToolbarHost = toolbarHost;
    const selectPeriod = (direction: -1 | 0 | 1, label: string) => {
      period = direction
        ? moveLookAheadPeriod(period, direction)
        : { ...DEFAULT_LOOK_AHEAD };
      filtersOpen = false;
      render();
      periodToolbarHost
        ?.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)
        ?.focus();
    };
    const renderPeriodAction = ({
      direction,
      label,
      hint,
      icon,
    }: (typeof periodNavigationActions)[number] | typeof periodResetAction) =>
      h(
        Tooltip,
        { key: label, text: hint },
        h(IconButton, {
          label,
          icon,
          size: 'compact',
          onClick: () => selectPeriod(direction, label),
        }),
      );
    renderPreactInto(
      toolbarHost,
      h(
        Toolbar,
        {
          label: 'Date navigation',
          className: 'construction-fabrication__period-toolbar',
        },
        h(ToolbarGroup, null, periodNavigationActions.map(renderPeriodAction)),
        h(ToolbarSeparator, {}),
        renderPeriodAction(periodResetAction),
      ),
    );
    actions.append(periodSummary, toolbarHost);
  };
  const buildCommandDeck = () => {
    const deck = document.createElement('div');
    deck.className = 'construction-fabrication__command-deck';
    const tabs = document.createElement('div');
    viewTabs = mountTabs(tabs, {
      value: resourcesOpen ? 'resources' : view,
      options: constructionViewTabs,
      ariaLabel: 'Schedule view',
      className: 'construction-fabrication__view-tabs',
      onChange: (selection) => {
        const nextView = selection === 'lookahead' ? 'lookahead' : 'project';
        if (selection !== 'resources') expandedRowIds = expandedFor(nextView);
        view = nextView;
        resourcesOpen = selection === 'resources';
        filtersOpen = false;
        render();
        host
          .querySelector<HTMLElement>(
            '.construction-fabrication__view-tabs [aria-selected="true"]',
          )
          ?.focus();
      },
    });
    const actions = document.createElement('div');
    actions.className = 'construction-fabrication__command-actions';
    if (view === 'project' && !resourcesOpen) {
      const timeline = document.createElement('div');
      timelineTabs = mountTabs(timeline, {
        value: scale,
        options: timelineOptions,
        ariaLabel: 'Timeline scale',
        onChange: (value, _option, event) => {
          scale = value;
          filtersOpen = false;
          render();
          if (event?.type === 'keydown')
            host
              .querySelector<HTMLElement>(
                '[aria-label="Timeline scale"] [aria-selected="true"]',
              )
              ?.focus();
        },
      });
      actions.append(timeline);
    } else {
      appendPeriodControls(actions, resourcesOpen);
    }
    if (resourcesOpen) {
      resourceSearch = createSearchActionBar(host.ownerDocument, {
        ...resourceSearchText,
        className: 'construction-fabrication__search',
      });
      resourceSearch.setActions([]);
      resourceSearch.input.value = resourceQuery;
      actions.append(resourceSearch.element);
    } else {
      actions.append(...buildSearch());
    }
    deck.append(tabs, actions);
    return deck;
  };
  const disposeControls = () => {
    disposeFilterEditor?.();
    if (periodToolbarHost) renderPreactInto(periodToolbarHost, null);
    periodToolbarHost = undefined;
    viewTabs?.destroy();
    timelineTabs?.destroy();
    search?.destroy();
    resourceSearch?.destroy();
    disposeFilterEditor = undefined;
    viewTabs = undefined;
    timelineTabs = undefined;
    search = undefined;
    resourceSearch = undefined;
  };
  const render = () => {
    disposeControls();
    disposeGrid();
    disposeGrid = () => {};
    host.replaceChildren();
    const shell = document.createElement('section');
    shell.className = `construction-fabrication construction-fabrication--${view} ${currentTheme().isDark() ? 'construction-fabrication--dark' : ''}`;
    shell.setAttribute('aria-label', 'Construction and Fabrication Operations');
    const breadcrumb = buildBreadcrumb();
    if (view !== 'lookahead' && !resourcesOpen) {
      const fitButton = createButton(
        view === 'master' ? 'Fit portfolio' : 'Fit project',
        () => {
          if (scale === 'fit') {
            const grid = host.querySelector('revo-grid');
            if (grid) void fitConstructionTimeline(grid);
            return;
          }
          scale = 'fit';
          render();
          host
            .querySelector<HTMLButtonElement>('.construction-fabrication__fit')
            ?.focus();
        },
        { active: scale === 'fit', title: 'Show the full schedule' },
      );
      fitButton.classList.add('construction-fabrication__fit');
      breadcrumb.append(fitButton);
    }
    if (view === 'master') breadcrumb.append(...buildSearch());
    shell.append(breadcrumb);
    const workspace = document.createElement('div');
    workspace.className = 'construction-fabrication__workspace';
    const main = document.createElement('main');
    main.className = 'construction-fabrication__main';
    if (view !== 'master') {
      main.append(buildCommandDeck());
    }
    disposeGrid =
      mountGrid(main, {
        view,
        resourcesOpen,
        resourceQuery,
        selectedProject,
        projectName: projectName(),
        period,
        scale,
        projectDepartment,
        filterAst: filterState().filterAst,
        tasks,
        expandedRowIds,
        sourceForView,
        openProject,
        setTasks: (nextTasks) => {
          tasks = nextTasks;
        },
        setExpandedRowIds: (ids) => {
          expandedRowIds = ids;
        },
        refreshProjection: render,
      }) || (() => {});
    workspace.append(main);
    shell.append(workspace);
    host.appendChild(shell);
    const grid = main.querySelector('revo-grid');
    if (grid) search?.connect(grid);
    const resourceInput = resourceSearch?.input;
    if (grid && resourceInput) {
      resourceInput.addEventListener('input', () => {
        resourceQuery = resourceInput.value;
        const config = grid.eventScheduler;
        if (!config) return;
        grid.eventScheduler = {
          ...config,
          filters: {
            ...config.filters,
            resourceIds: resourceIdsForSearch(
              grid.eventSchedulerResources ?? [],
              resourceQuery,
            ),
          },
        };
      });
    }
    if (filtersOpen)
      queueMicrotask(() => {
        const popover = host.querySelector<HTMLElement>(`#${filterPopoverId}`);
        if (popover?.isConnected && !popover.matches(':popover-open'))
          popover.showPopover?.();
      });
  };

  document.addEventListener('pointerdown', onDocumentPointerDown, true);
  document.addEventListener('keydown', onDocumentKeyDown, true);
  window.addEventListener('resize', positionOpenFilter);
  render();
  disconnectTheme = observeCurrentTheme(() => render());
  return () => {
    document.removeEventListener('pointerdown', onDocumentPointerDown, true);
    document.removeEventListener('keydown', onDocumentKeyDown, true);
    window.removeEventListener('resize', positionOpenFilter);
    disposeControls();
    disposeGrid();
    disconnectTheme();
    host.replaceChildren();
  };
}
