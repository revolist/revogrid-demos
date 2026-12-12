import '@revolist/ui/styles.css';
import { IconButton } from '@revolist/ui/angular/icon-button';
import { SearchActionBar } from '@revolist/ui/angular/search-action-bar';
import { Toolbar } from '@revolist/ui/angular/toolbar';
import { Tooltip } from '@revolist/ui/angular/tooltip';
import { ToolbarGroup } from '@revolist/ui/angular/toolbar-group';
import { ToolbarSeparator } from '@revolist/ui/angular/toolbar-separator';
import { Tabs } from '@revolist/ui/angular/tabs';
import { UiControlDirective } from '@revolist/ui/angular-control';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  NO_ERRORS_SCHEMA,
  NgZone,
  OnDestroy,
  ViewChild,
  ViewEncapsulation,
  inject,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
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
import { applyConstructionTaskChange } from './shared/services/task-change';
import {
  createConstructionGridBindings,
  type ConstructionGridBindings,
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
  LookAheadFilters,
  LookAheadPeriod,
  ProjectDepartmentFilter,
} from './shared/types';

@Component({
  selector: 'construction-operations-grid',
  standalone: true,
  imports: [
    IconButton,
    SearchActionBar,
    Tabs,
    Toolbar,
    ToolbarGroup,
    ToolbarSeparator,
    Tooltip,
    UiControlDirective,
    RevoGrid,
  ],
  schemas: [NO_ERRORS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./assets/styles.scss'],
  template: `
    <section
      #workspace
      class="construction-fabrication construction-fabrication--{{ view }}"
      [class.construction-fabrication--dark]="isDark"
      aria-label="Construction and Fabrication Operations"
    >
      <nav class="construction-fabrication__nav" aria-label="Schedule location">
        @if (view === 'master') {
          <span
            class="construction-fabrication__crumb-current construction-fabrication__button"
            aria-current="location"
          >
            Company Master
          </span>
        } @else {
          <button
            rvControl
            class="rv-choice-chip construction-fabrication__button construction-fabrication__button--quiet"
            type="button"
            (click)="showMaster()"
          >
            Company Master
          </button>
          <span class="construction-fabrication__crumb">›</span>
          @if (view === 'project') {
            <span
              class="construction-fabrication__crumb-current construction-fabrication__button"
              aria-current="location"
            >
              {{ projectName }}
            </span>
          } @else {
            <button
              rvControl
              class="rv-choice-chip construction-fabrication__button construction-fabrication__button--quiet"
              type="button"
              (click)="showSchedule()"
            >
              {{ projectName }}
            </button>
          }
        }
        @if (view === 'lookahead') {
          <span class="construction-fabrication__crumb">›</span>
          <span
            class="construction-fabrication__crumb-current"
            aria-current="location"
          >
            2-week Look-Ahead
          </span>
        }
        @if (view !== 'lookahead' && !resourcesOpen) {
          <button
            rvControl
            class="rv-choice-chip construction-fabrication__button construction-fabrication__button--default construction-fabrication__fit"
            type="button"
            [attr.aria-pressed]="scale === 'fit'"
            title="Show the full schedule"
            (click)="fitTimeline()"
          >
            {{ view === 'master' ? 'Fit portfolio' : 'Fit project' }}
          </button>
        }
      </nav>

      <div class="construction-fabrication__workspace">
        <main class="construction-fabrication__main">
          @if (view !== 'master') {
            <div class="construction-fabrication__command-deck">
              <rv-tabs
                [value]="resourcesOpen ? 'resources' : view"
                [options]="viewTabs"
                ariaLabel="Schedule view"
                className="construction-fabrication__view-tabs"
                [onChange]="showViewTab"
              />

              <div class="construction-fabrication__command-actions">
                @if (view === 'project' && !resourcesOpen) {
                  <div
                    class="construction-fabrication__control-group"
                    role="group"
                    aria-label="Timeline scale"
                  >
                    <div class="construction-fabrication__control-set">
                      <button
                        rvControl
                        class="rv-choice-chip construction-fabrication__button"
                        [attr.aria-pressed]="scale === 'day-week'"
                        type="button"
                        (click)="setScale('day-week')"
                      >
                        Days
                      </button>
                      <button
                        rvControl
                        class="rv-choice-chip construction-fabrication__button"
                        [attr.aria-pressed]="scale === 'week-month'"
                        type="button"
                        (click)="setScale('week-month')"
                      >
                        Weeks
                      </button>
                      <button
                        rvControl
                        class="rv-choice-chip construction-fabrication__button"
                        [attr.aria-pressed]="scale === 'month-quarter'"
                        type="button"
                        (click)="setScale('month-quarter')"
                      >
                        Months
                      </button>
                    </div>
                  </div>
                } @else {
                  <div class="construction-fabrication__period-summary">
                    <span class="construction-fabrication__period-kicker">{{
                      resourcesOpen ? 'Resource timeline' : 'Active window'
                    }}</span>
                    <span class="construction-fabrication__period"
                      >{{ formatDate(period.start) }} –
                      {{ formatDate(period.end) }}</span
                    >
                  </div>
                  <rv-toolbar
                    label="Date navigation"
                    className="construction-fabrication__period-toolbar"
                  >
                    <rv-toolbar-group>
                      @for (
                        action of periodNavigationActions;
                        track action.label
                      ) {
                        <rv-tooltip [text]="action.hint">
                          <rv-icon-button
                            [label]="action.label"
                            [icon]="action.icon"
                            size="compact"
                            (click)="movePeriod(action.direction)"
                          />
                        </rv-tooltip>
                      }
                    </rv-toolbar-group>
                    <rv-toolbar-separator />
                    <rv-tooltip [text]="periodResetAction.hint">
                      <rv-icon-button
                        [label]="periodResetAction.label"
                        [icon]="periodResetAction.icon"
                        size="compact"
                        (click)="resetPeriod()"
                      />
                    </rv-tooltip>
                  </rv-toolbar>
                }

                @if (resourcesOpen) {
                  <div class="construction-fabrication__search">
                    <rv-search-action-bar
                      [aria-label]="resourceSearchText.label"
                      [placeholder]="resourceSearchText.placeholder"
                      [value]="resourceQuery"
                      [onValueChange]="updateResourceQuery"
                    />
                  </div>
                } @else {
                  <button
                    rvControl
                    class="rv-choice-chip construction-fabrication__button construction-fabrication__button--quiet"
                    [attr.aria-pressed]="filtersOpen"
                    type="button"
                    (click)="filtersOpen = !filtersOpen"
                  >
                    Filter
                  </button>
                  @if (filtersOpen) {
                    <div
                      class="construction-fabrication__filter-popover construction-fabrication__filter-popover--bound"
                      role="dialog"
                      aria-label="Schedule filters"
                    >
                      <div class="construction-fabrication__filter-header">
                        <strong class="construction-fabrication__filter-title"
                          >Filters</strong
                        >
                        <button
                          rvControl
                          class="construction-fabrication__button construction-fabrication__button--quiet"
                          type="button"
                          (click)="resetFilters()"
                        >
                          Reset
                        </button>
                      </div>
                      <div class="construction-fabrication__filter-body">
                        <div class="construction-fabrication__control-group">
                          <span class="construction-fabrication__toolbar-label"
                            >Department</span
                          >
                          <div class="construction-fabrication__control-set">
                            @for (department of departments; track department) {
                              <button
                                rvControl
                                class="rv-choice-chip construction-fabrication__button"
                                [attr.aria-pressed]="
                                  activeDepartment === department
                                "
                                type="button"
                                (click)="updateDepartment(department)"
                              >
                                {{ departmentLabel(department) }}
                              </button>
                            }
                          </div>
                        </div>
                        @if (view === 'lookahead') {
                          <label
                            class="construction-fabrication__control-group"
                          >
                            <span
                              class="construction-fabrication__toolbar-label"
                              >Work area</span
                            >
                            <select
                              rvControl
                              class="construction-fabrication__select"
                              [value]="filters.workArea"
                              (change)="updateWorkArea($event)"
                            >
                              <option value="all">All work areas</option>
                              @for (area of workAreas; track area) {
                                <option [value]="area">{{ area }}</option>
                              }
                            </select>
                          </label>
                        }
                      </div>
                    </div>
                  }
                }
              </div>
            </div>
          }

          @if (resourcesOpen) {
            <revo-grid
              #grid
              class="construction-fabrication__grid skip-style cell-border"
              [theme]="gridBindings.theme"
              [hideAttribution]="true"
              [readonly]="false"
              [range]="true"
              [resize]="true"
              [rowSize]="gridBindings.rowSize"
              [autoSizeColumn]="false"
              [filter]="gridBindings.filter"
              [plugins]="gridBindings.plugins"
              [columns]="gridBindings.columns"
              [source]="gridBindings.source"
              [eventScheduler]="gridBindings.eventScheduler"
              [eventSchedulerResources]="gridBindings.eventSchedulerResources"
              [eventSchedulerEvents]="gridBindings.eventSchedulerEvents"
              (event-scheduler-event-changed)="handleSchedulerChange($event)"
            ></revo-grid>
          } @else {
            <revo-grid
              #grid
              class="construction-fabrication__grid skip-style"
              [theme]="gridBindings.theme"
              [hideAttribution]="true"
              [readonly]="false"
              [range]="true"
              [resize]="true"
              [rowSize]="gridBindings.rowSize"
              [autoSizeColumn]="false"
              [filter]="gridBindings.filter"
              [plugins]="gridBindings.plugins"
              [tree]="gridBindings.tree"
              [rowHeaders]="gridBindings.rowHeaders"
              [rowOrder]="gridBindings.rowOrder"
              [columns]="gridBindings.columns"
              [gantt]="gridBindings.gantt"
              [ganttResources]="gridBindings.ganttResources"
              [ganttAssignments]="gridBindings.ganttAssignments"
              [ganttCalendars]="gridBindings.ganttCalendars"
              [ganttDependencies]="gridBindings.ganttDependencies"
              [trimmedRows]="gridBindings.trimmedRows"
              [source]="gridBindings.source"
              (tree-state-changed)="handleTreeState($event)"
              (gantt-before-task-change)="handleTaskChange($event)"
              (aftergridrender)="handleGridRender($event)"
            ></revo-grid>
          }
        </main>
      </div>
    </section>
  `,
})
export class ConstructionFabricationGanttComponent implements OnDestroy {
  @ViewChild('workspace', { read: ElementRef })
  private workspace?: ElementRef<HTMLElement>;
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly zone = inject(NgZone);
  private readonly initial = createConstructionWorkspaceState();
  private activeSource = constructionSource(this.initial);
  private readonly disconnectTheme = observeCurrentTheme((dark) =>
    this.zone.run(() => {
      this.isDark = dark;
      this.changeDetector.markForCheck();
    }),
  );

  readonly departments = DEPARTMENT_FILTERS;
  readonly departmentLabel = departmentFilterLabel;
  readonly formatDate = displayDate;
  readonly periodNavigationActions = periodNavigationActions;
  readonly periodResetAction = periodResetAction;
  readonly resourceSearchText = resourceSearchText;
  view: ConstructionView = this.initial.view;
  selectedProject = this.initial.selectedProject;
  period: LookAheadPeriod = this.initial.period;
  filters: LookAheadFilters = this.initial.filters;
  projectDepartment: ProjectDepartmentFilter = 'all';
  scale: ConstructionScale = this.initial.scale;
  tasks: ConstructionTask[] = this.initial.tasks;
  expandedRowIds = this.initial.expandedRowIds;
  resourcesOpen = false;
  resourceQuery = '';
  filtersOpen = false;
  isDark = currentTheme().isDark();
  gridBindings!: ConstructionGridBindings;

  constructor() {
    this.refreshBindings();
  }

  get projectName() {
    return constructionProjectName(this.selectedProject);
  }
  get activeDepartment() {
    return this.view === 'lookahead'
      ? this.filters.department
      : this.projectDepartment;
  }
  get workAreas() {
    return constructionWorkAreas(this.state);
  }
  private get state() {
    return {
      view: this.view,
      selectedProject: this.selectedProject,
      period: this.period,
      filters: this.filters,
      projectDepartment: this.projectDepartment,
      scale: this.scale,
      tasks: this.tasks,
      expandedRowIds: this.expandedRowIds,
      resourcesOpen: this.resourcesOpen,
    };
  }

  ngOnDestroy() {
    this.disconnectTheme();
  }

  openProject = (projectRef: string) =>
    this.zone.run(() => {
      this.selectedProject = projectRef;
      this.scale = 'fit';
      this.showSchedule();
    });
  private expandedFor(view: ConstructionView) {
    const nextState = { ...this.state, view, resourcesOpen: false };
    return defaultExpandedRows(
      view,
      this.selectedProject,
      constructionSource(nextState),
    );
  }
  showMaster() {
    this.expandedRowIds = new Set();
    this.view = 'master';
    this.scale = 'fit';
    this.resourcesOpen = false;
    this.filtersOpen = false;
    this.commit();
  }
  readonly viewTabs = constructionViewTabs;
  readonly showViewTab = (value: string | number) => {
    this.zone.run(() => {
      if (value === 'lookahead') this.showLookAhead();
      else if (value === 'resources') this.showResources();
      else this.showSchedule();
    });
  };

  showSchedule() {
    this.expandedRowIds = this.expandedFor('project');
    this.view = 'project';
    this.resourcesOpen = false;
    this.filtersOpen = false;
    this.commit();
  }
  showLookAhead() {
    this.expandedRowIds = this.expandedFor('lookahead');
    this.view = 'lookahead';
    this.resourcesOpen = false;
    this.filtersOpen = false;
    this.commit();
  }
  showResources() {
    this.view = 'project';
    this.resourcesOpen = true;
    this.filtersOpen = false;
    this.commit();
  }
  setScale(scale: ConstructionScale) {
    this.scale = scale;
    this.commit(false);
  }
  movePeriod(direction: -1 | 1) {
    this.period = moveLookAheadPeriod(this.period, direction);
    this.commit();
  }
  resetPeriod() {
    this.period = { ...DEFAULT_LOOK_AHEAD };
    this.commit();
  }
  resetFilters() {
    if (this.view === 'lookahead')
      this.filters = { ...DEFAULT_LOOK_AHEAD_FILTERS };
    else this.projectDepartment = 'all';
    this.commit();
  }
  updateDepartment(department: (typeof DEPARTMENT_FILTERS)[number]) {
    if (this.view === 'lookahead')
      this.filters = { ...this.filters, department };
    else this.projectDepartment = department;
    this.commit(this.view === 'lookahead');
  }
  updateWorkArea(event: Event) {
    this.filters = {
      ...this.filters,
      workArea: (event.target as HTMLSelectElement).value,
    };
    this.commit();
  }
  handleTreeState(event: CustomEvent<{ expandedRowIds: Set<string> }>) {
    this.expandedRowIds = new Set(event.detail.expandedRowIds);
    this.refreshBindings();
  }
  handleTaskChange(event: CustomEvent) {
    const result = applyConstructionTaskChange(
      event.detail,
      this.tasks,
      this.view === 'master',
      this.view === 'lookahead' ? this.period : undefined,
    );
    if (!result.accepted) {
      event.preventDefault();
      return;
    }
    this.tasks = result.tasks;
    if (result.refreshProjection) this.commit();
    else this.changeDetector.detectChanges();
  }
  handleSchedulerChange(event: CustomEvent) {
    this.tasks = applySchedulerTaskChanges(this.tasks, event.detail);
    this.commit();
  }
  fitTimeline() {
    if (this.scale !== 'fit') {
      this.setScale('fit');
      return;
    }
    const grid = this.workspace?.nativeElement.querySelector('revo-grid');
    if (grid) void fitConstructionTimeline(grid);
  }
  handleGridRender(event: CustomEvent) {
    void fitInitialConstructionTimeline(
      event.target as HTMLRevoGridElement,
      this.state,
    );
  }

  readonly updateResourceQuery = (value: string) => {
    this.zone.run(() => {
      this.resourceQuery = value;
      this.commit(false);
    });
  };

  private refreshBindings() {
    const options: ConstructionGridOptions = {
      ...this.state,
      resourceQuery: this.resourceQuery,
      projectName: this.projectName,
      sourceForView: () => this.activeSource,
      getGrid: () =>
        this.workspace?.nativeElement.querySelector('revo-grid') ?? undefined,
      openProject: this.openProject,
      setTasks: (tasks) => {
        this.tasks = tasks;
      },
      setExpandedRowIds: (ids) => {
        this.expandedRowIds = ids;
      },
    };
    this.gridBindings = createConstructionGridBindings(options);
  }
  private commit(refreshProjection = true) {
    if (refreshProjection) this.activeSource = constructionSource(this.state);
    this.refreshBindings();
    this.changeDetector.detectChanges();
  }
}
