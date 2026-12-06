import { UiControlDirective } from '@revolist/ui/angular-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EmbeddedViewRef,
  NgZone,
  OnDestroy,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
  ViewEncapsulation,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import {
  ActionBar as UiActionBar,
  UiComponent,
  UiSlotDirective,
} from '@revolist/ui/angular';
import { createToaster } from '@revolist/ui/toaster';
import { parseIsoDate } from '@revolist/ui/dates';
import {
  ColumnDialogPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
} from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { initialJobs, crewMembers, type Job } from '../data/job-schedule-data';
import { makeJobScheduleColumns } from '../job-schedule-columns';
import {
  jobSchedulePlugins,
  jobScheduleKeyedSelection,
  jobScheduleTooltip,
  jobScheduleColumnDialog,
  jobScheduleColumnMenu,
  jobSchedulePageSize,
  jobSchedulePagination,
  jobScheduleSelectionColumn,
  jobTypes,
  jobStatuses,
} from '../job-schedule-config';
import {
  crewLoad,
  filterJobs,
  planJobDays,
  scheduleDayText,
  selectedFutureHours,
  canSlideJobs,
  type JobDraft,
  type ScheduleChange,
} from '../job-schedule-model';
import {
  JobScheduleEditFormAngular,
  JobScheduleSlideFormAngular,
} from './job-schedule-forms.angular';
import { JobScheduleDetailsAngular } from './job-schedule-details.angular';
import {
  JobScheduleDayPopoverAngular,
  JobScheduleMenuAngular,
  type JobScheduleMenuAction,
} from './job-schedule-popovers.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../styles/job-schedule-framework.scss';

@Component({
  selector: 'crew-timesheets-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    UiActionBar,
    RevoGrid,
    JobScheduleEditFormAngular,
    JobScheduleSlideFormAngular,
    JobScheduleDetailsAngular,
    JobScheduleDayPopoverAngular,
    JobScheduleMenuAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: `
    <section #root class="demo-shell workbench workbench--job-schedule">
      <header class="demo-shell__heading workbench-heading">
        <div>
          <div class="workbench-header-title-row"><h1>Crew Timesheets</h1></div>
          <p>
            {{ dayText(firstDay) }} to {{ dayText(firstDay + 25) }} ·
            {{ filtered.length }} jobs · {{ crew.length }} crew members
          </p>
        </div>
        <button rvControl
          class="demo-shell__add rv-btn rv-btn-primary"
          aria-label="Add Job"
          (click)="editJob()"
          [innerHTML]="plus"
        ></button>
      </header>
      <div class="demo-shell__body">
        <div *ngIf="!selected.length; else selection" class="workbench-toolbar">
          <div class="job-toolbar-select">
            <rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                source: typeOptions,
                value: type,
                config: typeConfig,
              }"
              (valueChange)="setType($event)"
            />
          </div>
          <div class="job-toolbar-select">
            <rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                source: statusOptions,
                value: status,
                config: statusConfig,
              }"
              (valueChange)="setStatus($event)"
            />
          </div>
          <div class="job-schedule__weeks" role="group" aria-label="Weeks">
            <button rvControl
              class="rv-btn"
              aria-label="Earlier week"
              (click)="changeWeek(-7)"
            >
              ‹</button
            ><button rvControl
              class="rv-btn"
              [disabled]="firstDay === 7"
              (click)="today()"
            >
              Today</button
            ><button rvControl
              class="rv-btn"
              aria-label="Later week"
              (click)="changeWeek(7)"
            >
              ›
            </button>
          </div>
          <div class="workbench-toolbar-spacer"></div>
          <rv-ui
            component="SearchActionBar"
            [props]="{
              value: query,
              'aria-label': 'Event, venue or crew…',
              placeholder: 'Event, venue or crew…',
              type: 'search',
            }"
            (valueChange)="setQuery($event)"
          >
            <ng-template rvUiSlot="actions">
              <button rvControl
                #columnsButton
                class="rv-btn workbench-icon"
                (click)="showColumns()"
                aria-label="Columns"
                data-icon="columns"
              >
                Columns
              </button>
            </ng-template>
          </rv-ui>
        </div>
        <ng-template #selection
          ><rv-action-bar
            label="Selected jobs"
            [count]="selected.length"
            [selectionLabel]="selectionLabel"
            [positioning]="inlinePosition"
            [actions]="selectionActions"
            (action)="selectionAction($event)"
            (openChange)="selectionOpenChange($event)"
        /></ng-template>
        <rv-ui
          component="Toaster"
          [props]="{
            toaster: toaster,
            position: 'top-center',
            visibleCount: 3,
          }"
        />
        <revo-grid
          #gridRef
          class="workbench-grid cell-border"
          theme="compact"
          [rowSize]="50"
          [frameSize]="2"
          [columns]="columns"
          [source]="visible"
          [pinnedTopSource]="pinned"
          [plugins]="plugins"
          [pagination]="pagination"
          [keyedRowSelection]="keyedSelection"
          [tooltip]="tooltip"
          [columnDialog]="columnDialog"
          [dataGridContextMenu]="columnMenu"
          [stretch]="1"
          style="--revo-grid-header-height: 41px"
          [readonly]="true"
          [hideAttribution]="true"
          (pagechange)="pageChanged($event)"
          (keyedrowselectionchange)="selectionChanged($event)"
        ></revo-grid>
      </div>
      <ng-template #popoverContent>
        <job-schedule-day-popover
          *ngIf="popoverKind === 'day' && activeJob"
          [job]="activeJob"
          [day]="activeDay"
          (save)="saveDay($event)"
          (remove)="saveDay(0, true)"
        />
        <job-schedule-menu
          *ngIf="popoverKind === 'menu' && activeJob"
          [job]="activeJob"
          (action)="menuAction($event)"
          (close)="closePopover(true)"
        />
      </ng-template>
      <dialog
        #dialogElement
        class="workbench-dialog job-native-dialog"
        [attr.aria-label]="dialogLabel"
        (cancel)="cancelDialog($event)"
        (close)="closeDialog()"
      >
        <job-schedule-details
          *ngIf="dialog === 'details' || dialog === 'crew'"
          [job]="dialog === 'details' ? activeJob : undefined"
          [jobs]="jobs"
          [firstDay]="firstDay"
          (edit)="editJob($event)"
          (close)="closeDialog()"
        />
        <job-schedule-edit-form
          *ngIf="dialog === 'edit'"
          [job]="activeJob"
          (save)="saveJob($event)"
          (cancel)="closeDialog()"
        />
        <job-schedule-slide-form
          *ngIf="dialog === 'slide'"
          [jobs]="jobs"
          [selected]="slideJobs"
          (apply)="applySlide($event)"
          (cancel)="closeDialog()"
        />
      </dialog>
    </section>
  `,
})
export class JobScheduleAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { static: true, read: ElementRef })
  gridRef!: ElementRef<HTMLRevoGridElement>;
  @ViewChild('columnsButton') columnsButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  @ViewChild('popoverContent', { static: true })
  popoverContent!: TemplateRef<unknown>;
  private stopTheme?: () => void;
  private returnFocus: HTMLElement | null = null;
  private popoverPlugin?: GridPopoverPlugin;
  private popoverView?: EmbeddedViewRef<unknown>;
  private popoverRequest = 0;
  private menuAnchor?: HTMLElement;
  private destroyed = false;
  readonly toaster = createToaster();
  readonly plugins = jobSchedulePlugins;
  readonly keyedSelection = jobScheduleKeyedSelection;
  readonly tooltip = jobScheduleTooltip;
  readonly columnMenu = jobScheduleColumnMenu;
  readonly plus = plusIcon;
  readonly dayText = scheduleDayText;
  readonly crew = crewMembers;
  readonly typeOptions = ['All Types', ...jobTypes].map((value) => ({
    value,
    label: value,
  }));
  readonly statusOptions = ['All Jobs', ...jobStatuses].map((value) => ({
    value,
    label: value,
  }));
  readonly typeConfig = dropdownConfig('Job type');
  readonly statusConfig = dropdownConfig('Show jobs');
  readonly inlinePosition = { mode: 'inline' };
  readonly selectionAction = (id: string) =>
    this.zone.run(() => {
      if (id === 'slide') this.startSlide(this.selected);
      else if (id === 'delete') this.deleteJobs(this.selected);
      else if (id === 'clear') void this.clearSelection();
    });
  readonly selectionOpenChange = (open: boolean) => {
    if (!open) void this.clearSelection();
  };
  jobs = structuredClone(initialJobs);
  firstDay = 7;
  query = '';
  type = 'All Types';
  status = 'All Jobs';
  page = 0;
  selectedIds: number[] = [];
  activeId?: number;
  activeDay = 0;
  slideIds: number[] = [];
  dialog: 'details' | 'crew' | 'edit' | 'slide' | null = null;
  popoverKind: 'day' | 'menu' | null = null;
  filtered: Job[] = [];
  visible: Job[] = [];
  pinned: ReturnType<typeof crewLoad>[] = [];
  columns = this.makeColumns();
  pagination = jobSchedulePagination(0, 0);
  columnDialog = { ...jobScheduleColumnDialog, theme: 'light' };
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
    private viewContainer: ViewContainerRef,
  ) {
    this.refresh();
  }
  get activeJob() {
    return this.jobs.find((job) => job.id === this.activeId);
  }
  get selected() {
    return this.jobs.filter((job) => this.selectedIds.includes(job.id));
  }
  get slideJobs() {
    return this.jobs.filter((job) => this.slideIds.includes(job.id));
  }
  get selectionLabel() {
    const selected = this.selected;
    return `${selected.length} ${selected.length === 1 ? 'job' : 'jobs'} selected  •  ${selectedFutureHours(selected)}h of crew time ahead`;
  }
  get selectionActions() {
    return [
      { id: 'slide', label: 'Slide', disabled: !canSlideJobs(this.selected) },
      { id: 'delete', label: 'Delete', variant: 'danger' },
      { id: 'clear', label: 'Clear' },
    ];
  }
  get dialogLabel() {
    return this.dialog === 'edit'
      ? this.activeJob
        ? 'Edit Job'
        : 'Add Job'
      : this.dialog === 'slide'
        ? 'Slide Schedule'
        : this.dialog === 'crew'
          ? 'Crew Load'
          : this.activeJob?.label;
  }
  ngAfterViewInit() {
    applyDemoChartColors(this.root.nativeElement);
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.columnDialog = {
          ...jobScheduleColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.changeDetector.markForCheck();
      }),
    );
  }
  ngOnDestroy() {
    this.destroyed = true;
    this.stopTheme?.();
    this.closePopover();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private refresh() {
    this.filtered = filterJobs(
      this.jobs,
      this.type,
      this.status,
      this.query.trim().toLowerCase(),
    );
    this.page = Math.min(
      this.page,
      Math.max(0, Math.ceil(this.filtered.length / jobSchedulePageSize) - 1),
    );
    this.visible = this.filtered
      .slice(
        this.page * jobSchedulePageSize,
        (this.page + 1) * jobSchedulePageSize,
      )
      .map((job) => ({ ...job, days: structuredClone(job.days) }));
    this.pinned = [crewLoad(this.jobs, crewMembers.length, this.firstDay)];
    this.pagination = jobSchedulePagination(this.filtered.length, this.page);
    this.changeDetector.markForCheck();
  }
  private makeColumns() {
    return [
      jobScheduleSelectionColumn,
      ...makeJobScheduleColumns(this.firstDay, {
        openDay: (job, day, anchor) =>
          this.zone.run(() => this.openDay(job, day, anchor)),
        openJobMenu: (job, anchor) =>
          this.zone.run(() => this.openMenu(job, anchor)),
        showCrewLoad: () => this.zone.run(() => this.openDialog('crew')),
        showJob: (job) => this.zone.run(() => this.showJob(job)),
      }),
    ];
  }
  changeWeek(amount: number) {
    this.firstDay += amount;
    this.columns = this.makeColumns();
    this.refresh();
  }
  today() {
    this.firstDay = 7;
    this.columns = this.makeColumns();
    this.refresh();
  }
  setQuery(value: unknown) {
    if (typeof value === 'string') {
      this.query = value;
      this.page = 0;
      this.refresh();
    }
  }
  setType(value: unknown) {
    if (typeof value === 'string') {
      this.type = value;
      this.page = 0;
      this.refresh();
    }
  }
  setStatus(value: unknown) {
    if (typeof value === 'string') {
      this.status = value;
      this.page = 0;
      this.refresh();
    }
  }
  pageChanged(event: CustomEvent) {
    this.page = event.detail.skip;
    this.refresh();
  }
  selectionChanged(event: CustomEvent) {
    this.selectedIds = event.detail.keys.filter(
      (key: unknown) => typeof key === 'number',
    );
  }
  private openDialog(dialog: NonNullable<typeof this.dialog>) {
    if (!this.dialog)
      this.returnFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    this.dialog = dialog;
    this.changeDetector.detectChanges();
    if (!this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.showModal();
  }
  closeDialog() {
    if (!this.dialog) return;
    this.dialog = null;
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
    if (this.returnFocus?.isConnected) this.returnFocus.focus();
    this.returnFocus = null;
  }
  cancelDialog(event: Event) {
    event.preventDefault();
    this.closeDialog();
  }
  private async openPopover(
    anchor: HTMLElement,
    kind: 'day' | 'menu',
    label: string,
  ) {
    const request = ++this.popoverRequest;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    const plugin = (await this.gridRef.nativeElement.getPlugins()).find(
      (item) => item instanceof GridPopoverPlugin,
    );
    if (
      this.destroyed ||
      request !== this.popoverRequest ||
      !plugin ||
      !anchor.isConnected
    )
      return;
    this.zone.run(() => {
      plugin.close();
      this.popoverKind = kind;
      const view = this.viewContainer.createEmbeddedView(this.popoverContent);
      this.popoverView = view;
      view.detectChanges();
      const host = document.createElement('div');
      host.append(...view.rootNodes);
      this.popoverPlugin = plugin;
      plugin.open(anchor, {
        label,
        content: host,
        align: kind === 'menu' ? 'end' : 'start',
        className:
          kind === 'menu'
            ? 'job-schedule__menu-shell'
            : 'job-schedule__popover-shell',
        cleanup: () =>
          this.zone.run(() => {
            view.destroy();
            if (this.popoverView === view) {
              this.popoverView = undefined;
              this.popoverKind = null;
            }
          }),
      });
    });
  }
  closePopover(restoreFocus = false) {
    this.popoverRequest++;
    this.popoverPlugin?.close(restoreFocus);
  }
  openDay(job: Job, day: number, anchor: HTMLElement) {
    this.activeId = job.id;
    this.activeDay = day;
    void this.openPopover(anchor, 'day', `Crew day for ${job.label}`);
  }
  openMenu(job: Job, anchor: HTMLElement) {
    this.activeId = job.id;
    this.menuAnchor = anchor;
    void this.openPopover(anchor, 'menu', `Job menu for ${job.label}`);
  }
  showJob(job: Job) {
    this.activeId = job.id;
    this.closePopover();
    this.openDialog('details');
  }
  editJob(job?: Job) {
    this.closePopover();
    this.activeId = job?.id;
    this.openDialog('edit');
  }
  startSlide(items: Job[]) {
    this.closePopover();
    this.slideIds = items.map((item) => item.id);
    this.openDialog('slide');
  }
  async clearSelection() {
    const plugin = (await this.gridRef.nativeElement.getPlugins()).find(
      (item) => item instanceof KeyedRowSelectionPlugin,
    );
    plugin?.clear();
    this.zone.run(() => {
      this.selectedIds = [];
      this.changeDetector.markForCheck();
    });
  }
  notice(title: string, action?: () => void) {
    this.toaster.show({
      title,
      tone: 'success',
      ...(action
        ? { action: { label: 'Undo', onClick: () => this.zone.run(action) } }
        : {}),
    });
  }
  saveJob(values: JobDraft) {
    const active = this.activeJob;
    if (
      !values.event.trim() ||
      !values.street.trim() ||
      (!active && !values.town.trim())
    )
      return;
    const job: Job = active
      ? { ...active, days: { ...active.days } }
      : {
          id: Math.max(-1, ...this.jobs.map((item) => item.id)) + 1,
          label: '',
          type: values.type,
          status: 'Not Started',
          lead: '',
          street: '',
          finish: '',
          due: '',
          days: {},
        };
    Object.assign(job, {
      label: `${values.event.trim()} ${values.type}`,
      type: values.type,
      lead: values.lead,
      street: values.street,
      phone: values.phone.trim(),
      town: values.town.trim(),
    });
    if (values.due) {
      job.dueDate = values.due;
      job.due = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(parseIsoDate(values.due));
    } else if (job.dueDate) {
      job.dueDate = undefined;
      job.due = job.finish;
    }
    if (!active)
      Object.assign(job, planJobDays(job.type, values.start, values.due));
    this.jobs = active
      ? this.jobs.map((item) => (item.id === job.id ? job : item))
      : [...this.jobs, job];
    this.refresh();
    this.closeDialog();
    this.notice(active ? 'Job updated.' : 'Job added.');
  }
  saveDay(hours: number, remove = false) {
    const active = this.activeJob;
    if (
      !active ||
      (!remove && (!Number.isFinite(hours) || hours < 1 || hours > 24))
    )
      return;
    this.jobs = this.jobs.map((job) => {
      if (job.id !== active.id) return job;
      const days = { ...job.days };
      if (remove) delete days[this.activeDay];
      else
        days[this.activeDay] = {
          ...days[this.activeDay],
          kind:
            days[this.activeDay]?.kind ??
            (this.activeDay < 15 ? 'done' : 'planned'),
          hours,
        };
      return { ...job, days };
    });
    this.refresh();
    this.closePopover();
  }
  applySlide(changes: ScheduleChange[]) {
    const previous = changes.map(({ job }) => ({
      id: job.id,
      days: structuredClone(job.days),
      finish: job.finish,
    }));
    this.jobs = this.jobs.map((job) => {
      const change = changes.find((item) => item.job.id === job.id);
      return change
        ? {
            ...job,
            days: Object.fromEntries(change.next),
            finish: change.finish,
          }
        : job;
    });
    this.refresh();
    void this.clearSelection();
    this.closeDialog();
    this.notice(
      `${changes.length} ${changes.length === 1 ? 'job' : 'jobs'} rescheduled.`,
      () => {
        this.jobs = this.jobs.map((job) => {
          const old = previous.find((item) => item.id === job.id);
          return old ? { ...job, days: old.days, finish: old.finish } : job;
        });
        this.refresh();
      },
    );
  }
  deleteJobs(items: Job[]) {
    this.closePopover();
    const ids = new Set(items.map((item) => item.id));
    const removed = this.jobs.flatMap((job, index) =>
      ids.has(job.id) ? [{ job, index }] : [],
    );
    this.jobs = this.jobs.filter((job) => !ids.has(job.id));
    this.refresh();
    void this.clearSelection();
    this.closeDialog();
    this.notice(
      `${removed.length} ${removed.length === 1 ? 'job' : 'jobs'} deleted.`,
      () => {
        const restored = [...this.jobs];
        for (const { job, index } of removed)
          restored.splice(Math.min(index, restored.length), 0, job);
        this.jobs = restored;
        this.refresh();
      },
    );
  }
  toggleStatus(job: Job) {
    this.closePopover();
    const previous = job.status;
    this.jobs = this.jobs.map((item) =>
      item.id === job.id
        ? { ...item, status: previous === 'On Hold' ? 'On Track' : 'On Hold' }
        : item,
    );
    this.refresh();
    this.closeDialog();
    this.notice('Job status updated.', () => {
      this.jobs = this.jobs.map((item) =>
        item.id === job.id ? { ...item, status: previous } : item,
      );
      this.refresh();
    });
  }
  menuAction(action: JobScheduleMenuAction) {
    const job = this.activeJob;
    if (!job) return;
    if (action === 'day' && this.menuAnchor)
      this.openDay(job, this.firstDay + 8, this.menuAnchor);
    else if (action === 'slide') this.startSlide([job]);
    else if (action === 'status') this.toggleStatus(job);
    else if (action === 'view') this.showJob(job);
    else if (action === 'edit') this.editJob(job);
    else if (action === 'delete') this.deleteJobs([job]);
  }
  async showColumns() {
    const plugin = (await this.gridRef.nativeElement.getPlugins()).find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (this.columnsButton) plugin?.toggle(this.columnsButton.nativeElement);
  }
}
