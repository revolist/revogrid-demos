import { CommonModule } from '@angular/common';
import {
  Component,
  ChangeDetectorRef,
  ElementRef,
  inject,
  NO_ERRORS_SCHEMA,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import {
  Dropdown,
  Popover,
  SvgIcon,
  UiComponent,
  UiSlotDirective,
} from '@revolist/ui/angular';
import { UiControlDirective } from '@revolist/ui/angular-control';
import { ColumnStretchPlugin } from '@revolist/revogrid-pro';
import {
  initialTasks,
  stages,
  signalOptions,
  signalDropdownConfig,
  displayOptions,
  displayDropdownConfig,
  initialDisplay,
  type Signal,
  type Task,
} from './data';
import { createColumns, createGrouping, groupToggle } from './roadmap';

@Component({
  selector: 'roadmap-queue-demo',
  standalone: true,
  imports: [
    CommonModule,
    RevoGrid,
    Dropdown,
    UiComponent,
    UiSlotDirective,
    Popover,
    SvgIcon,
    UiControlDirective,
  ],
  encapsulation: ViewEncapsulation.None,
  styleUrl: './roadmap.css',
  schemas: [NO_ERRORS_SCHEMA],
  template: ` <section class="roadmap-demo">
    <div class="roadmap-toolbar">
      <div class="roadmap-toolbar-summary">
        <button
          rvControl
          class="rv-btn rv-btn-primary rv-btn-icon"
          type="button"
          aria-label="New work item"
          (click)="open('new', $event)"
        >
          +
        </button>
        <div class="roadmap-stats">
          <span
            >Items <b>{{ source.length }}</b></span
          ><span
            >Delayed <b>{{ countSignal('Delayed') }}</b></span
          ><span
            >Needs review <b>{{ countSignal('Needs review') }}</b></span
          ><span
            >Ready
            <b>{{ countStageAll('Ready') }} / {{ source.length }}</b></span
          >
        </div>
      </div>
      <rv-ui
        component="SearchActionBar"
        [props]="{
          value: query,
          placeholder: 'Search exhibition...',
          'aria-label': 'Search exhibition work',
        }"
        (valueChange)="setQuery($event)"
      >
        <ng-template rvUiSlot="actions">
          <button
            rvControl
            class="rv-btn-icon"
            type="button"
            [attr.aria-label]="groupAction.label"
            [title]="groupAction.label"
            (click)="toggleGroups()"
          >
            <rv-svg-icon [svg]="groupAction.icon" />
          </button>
          <rv-dropdown
            className="rv-multi-select roadmap-display-filter"
            [source]="displayOptions"
            [config]="displayDropdownConfig"
            placeholder="Display"
            [value]="displaySelection"
            (valueChange)="setDisplay($event)"
          />
          <rv-dropdown
            className="rv-multi-select roadmap-signal-filter"
            [source]="signalOptions"
            [config]="signalDropdownConfig"
            placeholder="Readiness"
            [value]="selectedSignals"
            (valueChange)="setSignals($event)"
          />
        </ng-template>
      </rv-ui>
    </div>
    <revo-grid
      #grid
      class="roadmap-grid"
      [source]="filtered"
      [columns]="columns"
      [grouping]="grouping"
      [plugins]="plugins"
      [rowSize]="dense ? 42 : 56"
      stretch="all"
      theme="compact"
      [hideAttribution]="true"
    ></revo-grid>
    <footer class="roadmap-footer">
      <div class="roadmap-stage-mix">
        <span *ngFor="let stage of stages"
          ><i [class]="stageClass(stage)"></i>{{ stage }}:
          {{ countStage(stage) }}</span
        >
      </div>
      <span>{{ filtered.length }} visible of {{ source.length }} items</span>
    </footer>
    <rv-popover
      [open]="popup !== null"
      [anchor]="anchor"
      label="Exhibition options"
      (closeEvent)="popup = null"
      ><div class="roadmap-popover">
        <ng-container *ngIf="popup === 'action'"
          ><strong>Move to</strong
          ><button
            rvControl
            type="button"
            *ngFor="let stage of stages"
            (click)="move(stage)"
          >
            {{ stage }}
          </button></ng-container
        >
        <form *ngIf="popup === 'new'" (submit)="addTask($event)">
          <label
            >Work item
            <input
              rvControl
              required
              [value]="draft"
              (input)="setDraft($event)" /></label
          ><button rvControl class="rv-btn rv-btn-primary" type="submit">
            Add work item
          </button>
        </form>
      </div></rv-popover
    >
  </section>`,
})
export class RoadmapQueueAngularComponent {
  private readonly changeDetector = inject(ChangeDetectorRef);
  @ViewChild('grid', { read: ElementRef })
  gridRef?: ElementRef<HTMLRevoGridElement>;
  source = initialTasks.map((task) => ({ ...task }));
  filtered = [...this.source];
  query = '';
  selectedSignals: Signal[] = [];
  visible = new Set(initialDisplay);
  dense = true;
  context = false;
  expanded = true;
  popup: 'action' | 'new' | null = null;
  anchor: HTMLElement | null = null;
  selectedTask: Task | null = null;
  draft = '';
  stages = stages;
  countStageAll(stage: Task['stage']) {
    return this.source.filter((task) => task.stage === stage).length;
  }
  signalOptions = signalOptions;
  signalDropdownConfig = signalDropdownConfig;
  displayOptions = displayOptions;
  displayDropdownConfig = displayDropdownConfig;
  displaySelection = [...initialDisplay];
  plugins = [ColumnStretchPlugin];
  columns = this.makeColumns();
  grouping = createGrouping(this.filtered, this.expanded);
  get unassigned() {
    return this.source.filter((task) => !task.owners.length).length;
  }
  countSignal(signal: Signal) {
    return this.source.filter((task) => task.signal === signal).length;
  }
  countStage(stage: Task['stage']) {
    return this.filtered.filter((task) => task.stage === stage).length;
  }
  stageClass(stage: Task['stage']) {
    return `roadmap-stage-dot roadmap-stage-dot--${stage.toLowerCase().replaceAll(' ', '-')}`;
  }
  makeColumns() {
    return createColumns(
      (task, anchor) => {
        this.selectedTask = task;
        this.anchor = anchor;
        this.popup = 'action';
        this.changeDetector.markForCheck();
      },
      this.visible,
      this.context,
    );
  }
  refresh() {
    const term = this.query.trim().toLowerCase();
    this.filtered = this.source.filter(
      (task) =>
        (!term ||
          [task.title, task.id, task.label, ...task.owners].some((value) =>
            value.toLowerCase().includes(term),
          )) &&
        (!this.selectedSignals.length ||
          this.selectedSignals.includes(task.signal)),
    );
    this.grouping = createGrouping(this.filtered, this.expanded);
  }
  setQuery(value: string) {
    this.query = value;
    this.refresh();
  }
  setDraft(event: Event) {
    this.draft = (event.target as HTMLInputElement).value;
  }
  open(name: 'new', event: MouseEvent) {
    this.anchor = event.currentTarget as HTMLElement;
    this.popup = this.popup === name ? null : name;
  }
  setSignals(value: unknown) {
    this.selectedSignals = Array.isArray(value) ? (value as Signal[]) : [];
    this.refresh();
  }
  setDisplay(value: unknown) {
    this.displaySelection = Array.isArray(value) ? (value as string[]) : [];
    this.dense = this.displaySelection.includes('compact');
    this.context = this.displaySelection.includes('context');
    this.visible = new Set(this.displaySelection);
    this.columns = this.makeColumns();
  }
  get groupAction() {
    return groupToggle(this.expanded);
  }

  async toggleGroups() {
    const plugins = await this.gridRef?.nativeElement.getPlugins();
    const grouping = plugins?.find(
      (plugin) => 'setAllGroupsExpanded' in plugin,
    ) as { setAllGroupsExpanded(value: boolean): void } | undefined;
    if (!grouping) return;
    this.expanded = !this.expanded;
    grouping.setAllGroupsExpanded(this.expanded);
  }
  move(stage: Task['stage']) {
    this.source = this.source.map((task) =>
      task.id === this.selectedTask?.id
        ? { ...task, stage, signal: stage === 'Ready' ? 'Ready' : task.signal }
        : task,
    );
    this.popup = null;
    this.refresh();
  }
  addTask(event: Event) {
    event.preventDefault();
    const title = this.draft.trim();
    if (!title) return;
    this.source = [
      ...this.source,
      {
        id: `EXH-${Date.now()}`,
        title,
        owners: [],
        label: 'Interpretation',
        due: '—',
        progress: null,
        signal: 'Pending',
        stage: 'Proposed',
      },
    ];
    this.draft = '';
    this.popup = null;
    this.refresh();
  }
}
