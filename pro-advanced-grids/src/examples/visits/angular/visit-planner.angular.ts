import { renderControl } from '@revolist/ui/control-presentation';
import { UiControlDirective } from '@revolist/ui/angular-control';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import {
  dropdownConfig,
  stringOptions,
} from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  NgZone,
  OnDestroy,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
  ViewEncapsulation,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import { UiComponent, UiSlotDirective } from '@revolist/ui/angular';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import { diffInCalendarDays, type ISODateString } from '@revolist/ui/dates';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
} from '@revolist/revogrid-pro';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { fixedDate } from '../../../shared/workbench-values';
import {
  facilitySites,
  facilityVisits,
  facilityTechnicians,
} from '../data/facility-fixtures';
import {
  services,
  effectiveStatus,
  type Kitchen,
  type Status,
  type Visit,
} from '../visit-model';
import {
  projectVisits,
  serviceLabels,
  visitStatuses,
} from '../visit-projection';
import { createVisitColumns } from '../visit-columns';
import { visitPage } from '../visit-paging';
import {
  visitDate,
  visitDateLabel,
  visitWeekday,
  visitStatusOptions,
} from '../visit-display';
import {
  visitPlugins,
  visitSelectionColumn,
  visitKeyedSelection,
  visitColumnDialog,
  visitColumnMenu,
  visitTooltip,
} from '../visit-config';
import { addVisitActivities, type VisitActivity } from '../visit-activity';
import {
  bookDueVisits,
  confirmScheduledVisits,
  removeVisitSites,
  removeScheduledVisit,
  saveVisitBooking,
  updateScheduledVisit,
  updateVisitSite,
} from '../visit-actions';
import type { VisitPreset } from '../visit-booking-editor';
import { SiteEditFormAngular } from './site-form.angular';
import { SiteDetailsAngular } from './site-details.angular';
import { VisitBookingFormAngular } from './visit-booking-form.angular';
import { VisitPopoverAngular } from './visit-popover.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../styles/visit-framework.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
@Component({
  selector: 'visit-planner-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    RevoGrid,
    SiteEditFormAngular,
    SiteDetailsAngular,
    VisitBookingFormAngular,
    VisitPopoverAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: ` <section
    #root
    class="demo-shell workbench workbench--service-visits"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row"><h1>Visit Planner</h1></div>
        <p>{{ subtitle }}</p>
      </div>
      <div class="visit-navigation">
        <rv-ui
          component="CalendarNavigator"
          [props]="navigatorProps"
          (valueChange)="navigatorChange($event)"
        />
      </div>
      <button rvControl
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Site"
        (click)="editSite()"
        [innerHTML]="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-toolbar">
        <div *ngIf="!selectedIds.length" class="visit-toolbar-controls">
          <button rvControl class="rv-btn" data-icon="calendar-add" (click)="bookVisit()">
            Book Visit
          </button>
          <button rvControl
            class="rv-btn"
            data-icon="calendar-check"
            [disabled]="!due.length"
            [attr.aria-label]="
              due.length
                ? 'Book all ' + due.length + ' unbooked visits'
                : 'Book all due visits'
            "
            (click)="bookDue(due)"
          >
            Book All
          </button>
          <rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: serviceOptions,
              value: compact && service === 'All Services' ? 'All' : service,
              config: config('Service'),
            }"
            (valueChange)="setService($event)"
          />
          <div class="visit-status-controls">
            <rv-ui
              component="MultiSelect"
              [props]="{
                className: 'visit-status-select',
                source: statusOptions,
                renderOption: renderStatusOption,
                value: statuses,
                placeholder: 'Status',
                config: statusConfig,
              }"
              (valueChange)="statusCallback($event)"
            />
          </div>

          <div class="workbench-toolbar-spacer"></div>
          <rv-ui
            component="SearchActionBar"
            [props]="{
              value: query,
              'aria-label': 'Search sites',
              placeholder: 'Site, manager or technician…',
              type: 'search',
            }"
            (valueChange)="setQuery($event)"
          >
            <ng-template rvUiSlot="actions"
              ><button rvControl
                #columnsButton
                class="rv-btn workbench-icon"
                (click)="showColumns()"
                aria-label="Columns"
                data-icon="columns"
              >
                Columns</button
              ><button rvControl
                class="rv-btn workbench-icon"
                (click)="exportGrid()"
                aria-label="Export XLSX"
                data-icon="download"
              >
                Export XLSX
              </button>
            </ng-template>
          </rv-ui>
        </div>
        <div
          *ngIf="selectedIds.length"
          class="visit-selection"
          role="region"
          aria-label="Selected sites"
        >
          <div class="visit-selection__summary">
            <strong
              >{{ selectedIds.length }}
              {{ selectedIds.length === 1 ? 'site' : 'sites' }} selected</strong
            ><span>
              • {{ selectedAwaiting.length }} awaiting •
              {{ selectedDue.length }} unbooked</span
            >
          </div>
          <div class="visit-selection__actions">
            <button rvControl
              class="rv-btn"
              [disabled]="!selectedAwaiting.length"
              (click)="confirmSelected()"
            >
              Confirm All</button
            ><button rvControl
              class="rv-btn"
              [disabled]="!selectedDue.length"
              (click)="bookDue(selectedDue)"
            >
              Book All</button
            ><button rvControl
              class="rv-btn visit-selection__remove"
              (click)="openDialog('remove-sites')"
            >
              Remove</button
            ><button rvControl class="rv-btn" (click)="clearSelected()">Clear</button>
          </div>
        </div>
      </div>
      <revo-grid
        *ngIf="gridReady"
        #gridRef
        class="workbench-grid cell-border"
        theme="compact"
        [rowSize]="51"
        [frameSize]="2"
        [columns]="columns"
        [plugins]="plugins"
        [pagination]="pagination"
        [keyedRowSelection]="keyedSelection"
        [columnDialog]="columnDialog"
        [dataGridContextMenu]="columnMenu"
        [tooltip]="tooltip"
        [stretch]="1"
        style="--revo-grid-header-height:52px"
        [readonly]="true"
        [hideAttribution]="true"
        (pagechange)="pageChanged($event)"
        (keyedrowselectionchange)="selectionChanged($event)"
      ></revo-grid>
      <div class="product-page-info">{{ pageInfo }}</div>
      <div class="workbench-field product-page-size">
        <span>Rows per page</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: pageOptions,
            value: pageSize.toString(),
            config: config('Rows per page'),
          }"
          (valueChange)="setPageSize($event)"
        />
      </div>
    </div>
    <dialog
      #dialogElement
      class="workbench-dialog job-native-dialog"
      [attr.aria-label]="dialogLabel"
      (cancel)="cancelDialog($event)"
      (close)="nativeDialogClosed()"
    >
      <button rvControl
        *ngIf="
          dialog === 'site' || dialog === 'edit-site' || dialog === 'booking'
        "
        type="button"
        class="visit-book-close"
        aria-label="Close"
        (click)="closeDialog()"
      >
        ×
      </button>
      <visit-site-details
        *ngIf="dialog === 'site' && current"
        [site]="$any(current)"
        [visits]="visits"
        [activities]="activities"
        [compact]="compact"
        (edit)="editSite(current, true)"
        (remove)="openDialog('remove-site')"
        (book)="bookVisit($event, undefined, true)"
        (showVisit)="showVisit($event.visit, $event.anchor)"
      />
      <visit-site-form
        *ngIf="dialog === 'edit-site'"
        [site]="current"
        [sites]="sites"
        [nextId]="nextId"
        (save)="saveSite($event)"
        (cancel)="closeDialog()"
        (remove)="openDialog('remove-site')"
      />
      <visit-booking-form
        *ngIf="dialog === 'booking'"
        [sites]="sites"
        [visits]="visits"
        [preset]="preset"
        [editing]="editingVisit"
        [fromView]="fromView"
        (save)="saveBooking($event)"
        (cancel)="closeDialog()"
        (back)="openDialog('site')"
      />
      <ng-container *ngIf="dialog === 'remove-site' && current"
        ><h2>Remove site?</h2>
        <p>
          {{ current.label }} and its {{ currentVisitCount }} visits will leave
          the plan.
        </p>
        <rv-ui
          component="DialogActionFooter"
          [props]="{
            className: 'workbench-actions',
            cancel: cancelAction,
            save: removeSiteAction,
          }"
      /></ng-container>
      <ng-container *ngIf="dialog === 'remove-sites'"
        ><h2>Remove sites?</h2>
        <p>
          {{ selectedIds.length }}
          {{ selectedIds.length === 1 ? 'site' : 'sites' }} and
          {{ selectedVisitCount }} visits will leave the plan.
        </p>
        <rv-ui
          component="DialogActionFooter"
          [props]="{
            className: 'workbench-actions',
            cancel: cancelAction,
            save: removeSitesAction,
          }"
      /></ng-container>
      <ng-container *ngIf="dialog === 'remove-visit' && activeVisit"
        ><h2>
          {{
            effectiveStatus(activeVisit) === 'Completed'
              ? 'Delete record?'
              : 'Cancel visit?'
          }}
        </h2>
        <p>
          {{ services[activeVisit.service].label }} at {{ visitSite?.label }}
        </p>
        <rv-ui
          component="DialogActionFooter"
          [props]="{
            className: 'workbench-actions',
            cancel: cancelAction,
            save: removeVisitAction,
          }"
      /></ng-container>
      <ng-container *ngIf="dialog === 'multiple'"
        ><h2>Visits on this day</h2>
        <button rvControl
          *ngFor="let item of multipleVisits"
          class="rv-btn"
          (click)="openMultiple(item)"
        >
          {{ services[item.service].label }} · {{ item.status }}
        </button></ng-container
      >
    </dialog>
    <ng-template #popoverContent
      ><visit-popover
        *ngIf="activeVisit && visitSite"
        [site]="$any(visitSite)"
        [visit]="$any(activeVisit)"
        [visits]="visits"
        (close)="closePopover()"
        (view)="viewPopoverSite()"
        (edit)="editPopoverVisit()"
        (remove)="removePopoverVisit()"
        (update)="updateVisit($event.change, $event.message)"
        (position)="positionPopover()"
    /></ng-template>
  </section>`,
})
export class VisitPlannerAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { read: ElementRef })
  gridRef?: ElementRef<HTMLRevoGridElement>;
  @ViewChild('columnsButton') columnsButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  @ViewChild('popoverContent', { static: true })
  popoverContent!: TemplateRef<unknown>;
  readonly plusIcon = plusIcon;
  readonly plugins = visitPlugins;
  readonly keyedSelection = visitKeyedSelection;
  readonly columnMenu = visitColumnMenu;
  readonly tooltip = visitTooltip;
  readonly toaster = createToaster();
  readonly services = services;
  readonly effectiveStatus = effectiveStatus;
  readonly pageOptions = stringOptions(['10', '25', '50']);
  readonly statusConfig = {
    ...dropdownConfig('Status'),
    multiSelect: true,
    selectedDisplay: 'count',
  };
  sites = structuredClone(facilitySites);
  visits = structuredClone(facilityVisits);
  activities: VisitActivity[] = [];
  nextId = facilitySites.length;
  firstDay = 0;
  service = 'All Services';
  statuses: Status[] = [];
  query = '';
  page = 0;
  pageSize = 10;
  selectedIds: number[] = [];
  compact = false;
  gridReady = false;
  activeId?: number;
  dialog:
    | 'site'
    | 'edit-site'
    | 'booking'
    | 'remove-site'
    | 'remove-sites'
    | 'remove-visit'
    | 'multiple'
    | null = null;
  fromView = false;
  preset?: VisitPreset;
  editingVisit?: Visit;
  activeVisit?: Visit;
  multipleVisits: Visit[] = [];
  multipleAnchor?: HTMLElement;
  columnDialog = { ...visitColumnDialog, theme: 'light' };
  allRows = this.project(false);
  rows = this.project(true);
  columns = this.makeColumns();
  pagination = this.makePagination();
  private toastHost = document.createElement('div');
  private toastView?: ReturnType<typeof mountToaster>;
  private stopTheme?: () => void;
  private viewport?: MediaQueryList;
  private returnFocus: HTMLElement | null = null;
  private popover?: GridPopoverPlugin;
  private popoverRequest = 0;
  private observer?: ResizeObserver;
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.zone.run(() => this.closeDialog()),
  };
  readonly removeSiteAction = {
    label: 'Remove Site',
    onClick: () =>
      this.zone.run(() => {
        if (this.current) this.removeSites([this.current.id]);
      }),
  };
  readonly removeSitesAction = {
    label: 'Remove Sites',
    onClick: () => this.zone.run(() => this.removeSites(this.selectedIds)),
  };
  get removeVisitAction() {
    return {
      label:
        this.activeVisit && effectiveStatus(this.activeVisit) === 'Completed'
          ? 'Delete Record'
          : 'Cancel Visit',
      onClick: () => this.zone.run(() => this.deleteVisit()),
    };
  }
  readonly navigatorChange = (value: ISODateString) =>
    this.zone.run(() => {
      this.firstDay = diffInCalendarDays(visitDate(0), value);
      this.columns = this.makeColumns();
      void this.clearSelected();
      this.refresh();
      this.detector.detectChanges();
    });
  readonly statusCallback = (value: unknown) =>
    this.zone.run(() => {
      this.statuses = (Array.isArray(value) ? value : [value]).filter(
        (item): item is Status =>
          typeof item === 'string' && visitStatuses.includes(item as Status),
      );
      this.changeFilter();
      this.detector.detectChanges();
    });
  readonly renderStatusOption = (
    h: any,
    option: { label: string; count: number },
    selected: boolean,
  ) =>
    h('div', { class: 'option-content visit-status-multiselect-option' }, [
      renderControl(h, 'input', {
        type: 'checkbox',
        checked: selected,
        readonly: true,
        tabindex: -1,
        'aria-hidden': 'true',
      }),
      h('span', {}, option.label),
      h(
        'span',
        { class: 'visit-status-count rv-badge--neutral rv-badge--pill' },
        String(option.count),
      ),
    ]);
  private resize = () =>
    this.zone.run(() => {
      this.compact = this.viewport?.matches ?? false;
      this.columns = this.makeColumns();
      this.refresh();
    });
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
    private container: ViewContainerRef,
  ) {}
  readonly config = dropdownConfig;
  get navigatorProps() {
    return {
      value: visitDate(this.firstDay),
      today: visitDate(0),
      stepDays: 7,
      labels: {
        previous: 'Previous week',
        next: 'Next week',
        today: 'Today',
        calendar: 'Start date',
        dialog: 'Choose start date',
        title: (value: ISODateString) => `Start date: ${value}`,
      },
      calendar: {
        referenceDate: visitDate(this.firstDay),
        weekStartsOn: 0,
        showOutsideDays: true,
        fixedWeeks: false,
        enableYearView: false,
        formatWeekday: (value: ISODateString) =>
          visitWeekday.format(new Date(`${value}T00:00:00Z`)).slice(0, 2),
        popup: { className: 'visit-navigator-popup' },
      },
    };
  }
  get serviceOptions() {
    return stringOptions([
      this.compact ? 'All' : 'All Services',
      ...serviceLabels,
    ]);
  }
  get statusOptions() {
    return visitStatusOptions.map((option) => ({
      ...option,
      count: this.allRows
        .flatMap((row) => row.visits)
        .filter((visit) => visit.status === option.value).length,
    }));
  }
  get current() {
    return this.sites.find((site) => site.id === this.activeId);
  }
  get visitSite() {
    return this.sites.find((site) => site.id === this.activeVisit?.kitchen);
  }
  get selectedRows() {
    return this.rows.filter((row) => this.selectedIds.includes(row.id));
  }
  get selectedVisits() {
    return this.selectedRows.flatMap((row) => row.visits);
  }
  get selectedDue() {
    return this.selectedVisits.filter((visit) => visit.status === 'Due');
  }
  get selectedAwaiting() {
    return this.selectedVisits.filter((visit) => visit.status === 'Awaiting');
  }
  get due() {
    return this.rows
      .flatMap((row) => row.visits)
      .filter((visit) => visit.status === 'Due');
  }
  get currentVisitCount() {
    return this.visits.filter((item) => item.kitchen === this.current?.id)
      .length;
  }
  get selectedVisitCount() {
    return this.visits.filter((item) => this.selectedIds.includes(item.kitchen))
      .length;
  }
  get subtitle() {
    return `${visitDateLabel.format(fixedDate(this.firstDay))} to ${visitDateLabel.format(fixedDate(this.firstDay + 20))} • ${this.rows.length} sites`;
  }
  get pageInfo() {
    return `${this.rows.length ? this.page * this.pageSize + 1 : 0} - ${Math.min((this.page + 1) * this.pageSize, this.rows.length)} of ${this.rows.length} sites`;
  }
  get dialogLabel() {
    return this.dialog === 'site'
      ? this.current?.label
      : this.dialog === 'edit-site'
        ? this.current
          ? 'Edit Site'
          : 'Add Site'
        : this.dialog === 'booking'
          ? this.editingVisit
            ? 'Edit Visit'
            : 'Book Visit'
          : this.dialog === 'remove-site'
            ? 'Remove site?'
            : this.dialog === 'remove-sites'
              ? 'Remove sites?'
              : this.dialog === 'remove-visit'
                ? this.activeVisit &&
                  effectiveStatus(this.activeVisit) === 'Completed'
                  ? 'Delete record?'
                  : 'Cancel visit?'
                : 'Visits on this day';
  }
  ngAfterViewInit() {
    applyDemoChartColors(this.root.nativeElement);
    this.toastHost.className = 'workbench-toast-host';
    document.body.append(this.toastHost);
    this.toastView = mountToaster(this.toastHost, {
      toaster: this.toaster,
      position: 'top-center',
      visibleCount: 3,
    });
    this.gridReady = true;
    this.detector.detectChanges();
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.columnDialog = {
          ...visitColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.detector.markForCheck();
      }),
    );
    this.viewport = window.matchMedia('(max-width: 650px)');
    this.resize();
    this.viewport.addEventListener('change', this.resize);
  }
  ngOnDestroy() {
    this.popoverRequest++;
    this.observer?.disconnect();
    this.popover?.close();
    this.stopTheme?.();
    this.viewport?.removeEventListener('change', this.resize);
    this.toastView?.destroy();
    this.toastHost.remove();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private project(applyStatus: boolean) {
    return projectVisits(
      this.sites,
      this.visits,
      this.firstDay,
      this.query.trim().toLowerCase(),
      this.service,
      new Set(this.statuses),
      applyStatus,
    );
  }
  private makeColumns() {
    return [
      visitSelectionColumn,
      ...createVisitColumns({
        firstDay: this.firstDay,
        compact: this.compact,
        bookVisit: (value) => this.zone.run(() => this.bookVisit(value)),
        showVisit: (visit, anchor) =>
          this.zone.run(() => this.showVisit(visit, anchor)),
        showKitchen: (site) => this.zone.run(() => this.showSite(site)),
        editKitchen: (site) => this.zone.run(() => this.editSite(site)),
        showMultiple: (items, anchor) =>
          this.zone.run(() => {
            this.multipleVisits = items;
            this.multipleAnchor = anchor;
            this.openDialog('multiple');
          }),
      }),
    ];
  }
  private makePagination() {
    return {
      itemsPerPage: this.pageSize,
      initialPage: this.page,
      total: this.rows.length,
      buttonCount: 3,
      pageSizes: false,
      info: true,
      totalInfo: true,
      locales: { items: 'sites' },
      query: false,
      loadData: async (
        skip: number,
        take: number,
        order?: Record<string, 'asc' | 'desc' | undefined>,
      ) => ({
        data: visitPage(this.rows, skip, take, order),
        count: this.rows.length,
      }),
    };
  }
  private refresh() {
    this.allRows = this.project(false);
    this.rows = this.statuses.length
      ? this.allRows.filter((row) =>
          row.visits.some((visit) => this.statuses.includes(visit.status)),
        )
      : this.allRows;
    this.pagination = this.makePagination();
    this.detector.markForCheck();
  }
  async clearSelected() {
    this.selectedIds = [];
    const plugin = (await this.gridRef?.nativeElement.getPlugins())?.find(
      (item) => item instanceof KeyedRowSelectionPlugin,
    );
    plugin?.clear();
    this.detector.markForCheck();
  }
  changeFilter() {
    this.page = 0;
    void this.clearSelected();
    this.refresh();
  }
  setService(value: unknown) {
    if (typeof value !== 'string') return;
    this.service = value === 'All' ? 'All Services' : value;
    this.changeFilter();
  }
  setQuery(value: unknown) {
    if (typeof value !== 'string') return;
    this.query = value;
    this.changeFilter();
  }
  setPageSize(value: unknown) {
    this.pageSize = Number(value);
    this.page = 0;
    this.refresh();
  }
  pageChanged(event: CustomEvent<{ skip: number }>) {
    this.page = event.detail.skip;
    this.pagination = this.makePagination();
    this.detector.markForCheck();
  }
  selectionChanged(event: CustomEvent<{ keys: unknown[] }>) {
    this.selectedIds = event.detail.keys.filter(
      (key): key is number => typeof key === 'number',
    );
    this.detector.markForCheck();
  }
  openDialog(value: NonNullable<typeof this.dialog>) {
    if (!this.dialog)
      this.returnFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    this.dialog = value;
    this.dialogElement.nativeElement.append(this.toastHost);
    this.detector.detectChanges();
    if (!this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.showModal();
  }
  closeDialog() {
    if (!this.dialog) return;
    this.dialog = null;
    document.body.append(this.toastHost);
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
    if (this.returnFocus?.isConnected) this.returnFocus.focus();
    this.returnFocus = null;
    this.detector.markForCheck();
  }
  nativeDialogClosed() {
    if (!this.dialogElement.nativeElement.open) this.closeDialog();
  }
  cancelDialog(event: Event) {
    event.preventDefault();
    this.closeDialog();
  }
  showSite(site: Kitchen) {
    this.activeId = site.id;
    this.openDialog('site');
  }
  editSite(site?: Kitchen, opened = false) {
    this.activeId = site?.id;
    this.fromView = opened;
    this.openDialog('edit-site');
  }
  bookVisit(value?: VisitPreset, editing?: Visit, opened = false) {
    this.preset = value;
    this.editingVisit = editing;
    this.fromView = opened;
    if (value) this.activeId = value.kitchen.id;
    this.openDialog('booking');
  }
  private report(message: string, undo?: () => void) {
    this.toaster.show({
      title: message,
      tone: message.includes('could not') ? 'error' : 'success',
      ...(undo
        ? {
            action: {
              label: 'Undo',
              onClick: () =>
                this.zone.run(() => {
                  undo();
                  this.refresh();
                }),
            },
          }
        : {}),
    });
  }
  saveSite(draft: Kitchen) {
    if (this.current) {
      const change = updateVisitSite(
        this.current,
        draft,
        this.visits,
        this.activities,
      );
      this.refresh();
      this.report(change.message, change.undo);
      if (this.fromView) this.openDialog('site');
      else this.closeDialog();
    } else {
      this.nextId++;
      this.sites.push(draft);
      const undoActivity = addVisitActivities(this.activities, [
        { kitchen: draft.id, title: 'Site added', detail: '' },
      ]);
      this.page = 0;
      this.activeId = draft.id;
      this.refresh();
      this.openDialog('site');
      this.report(`Site added. ${draft.label}`, () => {
        const index = this.sites.indexOf(draft);
        if (index >= 0) this.sites.splice(index, 1);
        undoActivity();
      });
    }
  }
  removeSites(ids: number[]) {
    const result = removeVisitSites(new Set(ids), this.sites, this.visits);
    this.closeDialog();
    void this.clearSelected();
    this.refresh();
    this.report(
      ids.length === 1
        ? `Site removed. ${result.removedKitchens[0]?.kitchen.label} left the plan with ${result.removedVisits.length} visits.`
        : `${result.removedKitchens.length} ${result.removedKitchens.length === 1 ? 'site' : 'sites'} removed.`,
      result.undo,
    );
  }
  saveBooking(draft: Visit) {
    const change = saveVisitBooking(
      draft,
      this.sites,
      this.visits,
      this.activities,
      this.editingVisit,
    );
    this.refresh();
    this.report(change.message, change.undo);
    if (this.fromView) this.openDialog('site');
    else this.closeDialog();
  }
  bookDue(dueVisits: Visit[]) {
    if (!dueVisits.length) return;
    const change = bookDueVisits(
      dueVisits,
      this.sites,
      this.visits,
      facilityTechnicians,
      this.activities,
    );
    this.refresh();
    this.report(change.message, change.undo);
  }
  confirmSelected() {
    const pending = this.selectedAwaiting.map(
      (visit) => (visit as Visit & { original?: Visit }).original ?? visit,
    );
    if (!pending.length) return;
    const undo = confirmScheduledVisits(pending, this.activities);
    this.refresh();
    this.report(
      `${pending.length} ${pending.length === 1 ? 'visit' : 'visits'} confirmed.`,
      undo,
    );
  }
  async showVisit(visit: Visit, anchor: HTMLElement) {
    const request = ++this.popoverRequest;
    this.activeVisit =
      this.visits.find(
        (item) =>
          item.kitchen === visit.kitchen &&
          item.day === visit.day &&
          item.service === visit.service,
      ) ?? visit;
    const plugin = (await this.gridRef?.nativeElement.getPlugins())?.find(
      (item) => item instanceof GridPopoverPlugin,
    );
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (request !== this.popoverRequest || !plugin || !anchor.isConnected)
      return;
    this.zone.run(() => {
      plugin.close();
      const view = this.container.createEmbeddedView(this.popoverContent);
      view.detectChanges();
      const host = document.createElement('div');
      host.append(...view.rootNodes);
      this.popover = plugin;
      let frame = 0;
      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => plugin.position());
      });
      this.observer = observer;
      observer.observe(host);
      plugin.open(anchor, {
        label: services[visit.service].label,
        content: host,
        positionAnchor: anchor.closest<HTMLElement>('.rgCell') ?? anchor,
        className: 'visit-popover',
        cleanup: () =>
          this.zone.run(() => {
            observer.disconnect();
            cancelAnimationFrame(frame);
            view.destroy();
          }),
      });
      requestAnimationFrame(() => plugin.position());
    });
  }
  closePopover() {
    this.popoverRequest++;
    this.popover?.close();
  }
  positionPopover() {
    this.popover?.position();
  }
  viewPopoverSite() {
    const site = this.visitSite;
    this.closePopover();
    if (site) this.showSite(site);
  }
  editPopoverVisit() {
    const visit = this.activeVisit;
    this.closePopover();
    if (visit) this.bookVisit(undefined, visit);
  }
  removePopoverVisit() {
    this.closePopover();
    this.openDialog('remove-visit');
  }
  updateVisit(change: Partial<Visit>, message: string) {
    if (!this.activeVisit) return;
    const undo = updateScheduledVisit(
      this.activeVisit,
      change,
      this.activities,
    );
    this.closePopover();
    this.refresh();
    this.report(message, undo);
  }
  deleteVisit() {
    if (!this.activeVisit) return;
    const completed = effectiveStatus(this.activeVisit) === 'Completed',
      undo = removeScheduledVisit(
        this.activeVisit,
        this.visits,
        this.activities,
      );
    this.closeDialog();
    this.refresh();
    this.report(completed ? 'Record deleted.' : 'Visit cancelled.', undo);
  }
  openMultiple(item: Visit) {
    const anchor = this.multipleAnchor;
    this.closeDialog();
    if (anchor)
      void this.showVisit(
        (item as Visit & { original?: Visit }).original ?? item,
        anchor,
      );
  }
  async showColumns() {
    const plugin = (await this.gridRef?.nativeElement.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (this.columnsButton) plugin?.toggle(this.columnsButton.nativeElement);
  }
  async exportGrid() {
    const plugin = (await this.gridRef?.nativeElement.getPlugins())?.find(
      (item) => item instanceof ExportExcelPlugin,
    );
    await plugin?.export({ workbookName: 'service-visits' });
  }
}
