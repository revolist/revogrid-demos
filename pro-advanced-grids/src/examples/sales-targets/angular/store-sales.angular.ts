import { UiControlDirective } from '@revolist/ui/angular-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import { UiComponent, UiSlotDirective } from '@revolist/ui/angular';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { compactMoney } from '../../../shared/workbench-values';
import {
  months,
  regions,
  createStores,
  storeStanding,
  filterStores,
  projectStoreRows,
  summarizeStores,
  type Region,
  type Store,
} from '../sales-model';
import { createSalesColumns } from '../sales-columns';
import { createSalesLegend } from '../sales-legend';
import {
  installSalesHeader,
  salesPlugins,
  salesColumnTypes,
  salesColumnDialog,
  salesColumnMenu,
} from '../sales-config';
import {
  createStore,
  storeDraftValues,
  type StoreDraft,
} from '../sales-editor';
import { StoreDetailsAngular } from './store-details.angular';
import { StoreEditFormAngular } from './store-form.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
@Component({
  selector: 'store-sales-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    RevoGrid,
    StoreDetailsAngular,
    StoreEditFormAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: `<section
    #root
    class="demo-shell workbench workbench--sales-to-target"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>Store Sales vs. Targets</h1>
        </div>
        <p>{{ subtitle }}</p>
      </div>
      <rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: monthOptions,
          value: monthOptions[month].value,
          config: config('Reporting month'),
        }"
        (valueChange)="setMonth($event)"
      /><button rvControl
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Store"
        data-icon="plus"
        [innerHTML]="plus"
        (click)="edit()"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-toolbar">
        <div #statusContainer class="sales-status-tools">
          <rv-ui
            component="SegmentedSwitch"
            [props]="{
              value: status,
              options: statusOptions,
              role: 'group',
              ariaLabel: 'Store attainment',
            }"
            (valueChange)="statusCallback($event)"
          /><span>{{ shortfall }}</span>
          <div class="sales-legend">
            <span>% to target</span><span>Behind</span>
            <span #legend></span>
            <span>Ahead</span>
          </div>
        </div>
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: sortOptions,
            value: sort,
            config: config('Sort stores'),
          }"
          (valueChange)="setSort($event)"
        /><button rvControl class="rv-btn" (click)="toggleAll()">
          {{
            folded.size === regions.length
              ? 'Expand regions'
              : 'Collapse regions'
          }}</button
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: summary.navigation,
            value: regionValue,
            config: config('Jump to region'),
          }"
          (valueChange)="navigate($event)"
        />
        <div class="workbench-toolbar-spacer"></div>
        <rv-ui
          component="SearchActionBar"
          [props]="{
            value: query,
            'aria-label': 'Search stores',
            placeholder: 'Search stores',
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
      <revo-grid
        *ngIf="gridReady"
        #gridRef
        class="workbench-grid cell-border"
        theme="compact"
        [rowSize]="36"
        [frameSize]="2"
        [columns]="gridColumns"
        [columnTypes]="columnTypes"
        [source]="projection.data"
        [pinnedBottomSource]="filtered.list.length ? [projection.grand] : []"
        [plugins]="plugins"
        [cellMerge]="compact ? [] : projection.ranges"
        [columnDialog]="columnDialog"
        [dataGridContextMenu]="columnMenu"
        style="--revo-grid-header-height:40px"
        [readonly]="true"
        [hideAttribution]="true"
      ></revo-grid>
    </div>
    <dialog
      #dialogElement
      class="workbench-dialog job-native-dialog"
      [attr.aria-label]="dialogLabel"
      (cancel)="cancelDialog($event)"
      (close)="nativeDialogClosed()"
    >
      <button rvControl
        *ngIf="dialog === 'details' || dialog === 'edit'"
        class="scale-drawer-close"
        type="button"
        aria-label="Close"
        (click)="closeDialog()"
      >
        ×</button
      ><store-details
        *ngIf="dialog === 'details' && current"
        [store]="$any(detailRow)"
        [month]="month"
        [index]="peerIndex"
        [count]="peers.length"
        (previous)="showStore(peers[peerIndex - 1])"
        (next)="showStore(peers[peerIndex + 1])"
        (edit)="edit(current, true)"
        (remove)="openDialog('delete')"
      /><store-edit-form
        *ngIf="dialog === 'edit'"
        [store]="current"
        [rows]="rows"
        [fromView]="fromView"
        (save)="save($event)"
        (cancel)="closeDialog()"
        (back)="openDialog('details')"
      /><ng-container *ngIf="dialog === 'delete' && current"
        ><h2>Delete record?</h2>
        <p>{{ current.label }}</p>
        <rv-ui
          component="DialogActionFooter"
          [props]="{
            className: 'workbench-actions',
            cancel: cancelAction,
            save: deleteAction,
          }"
      /></ng-container>
    </dialog>
  </section>`,
})
export class StoreSalesAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('legend', { static: true }) legend!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { read: ElementRef })
  gridRef?: ElementRef<HTMLRevoGridElement>;
  @ViewChild('statusContainer', { static: true })
  statusContainer!: ElementRef<HTMLElement>;
  @ViewChild('columnsButton') columnsButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  readonly plus = plusIcon;
  readonly plugins = salesPlugins;
  readonly columnTypes = salesColumnTypes;
  readonly columnMenu = salesColumnMenu;
  readonly regions = regions;
  readonly toaster = createToaster();
  rows = createStores();
  month = 10;
  query = '';
  status = 'Behind';
  sort = 'Region order';
  regionValue = 'Jump to region';
  folded = new Set<Region>();
  compact = false;
  dark = false;
  gridReady = false;
  dialog: 'details' | 'edit' | 'delete' | null = null;
  activeId?: string;
  detailRow?: Store;
  fromView = false;
  readonly monthOptions = months.map((label, index) => ({
    value: `${label} ${index < 2 ? 2025 : 2026}`,
    label: `${label} ${index < 2 ? 2025 : 2026}`,
  }));
  readonly sortOptions = [
    'Region order',
    'Store name',
    'Monthly sales',
    'Monthly attainment',
  ].map((value) => ({ value, label: value }));
  readonly columnSet = createSalesColumns({
    getMonth: () => this.month,
    folded: this.folded,
    toggleAll: () => this.zone.run(() => this.toggleAll()),
    refresh: () => this.zone.run(() => this.refresh()),
    showStore: (store) => this.zone.run(() => this.showStore(store)),
    edit: (store) => this.zone.run(() => this.edit(store)),
  });
  gridColumns = this.columnSet.columns;
  filtered = filterStores(this.rows, this.query, this.month, this.status);
  summary = summarizeStores(this.filtered.list, this.month);
  projection = projectStoreRows(
    this.filtered.list,
    this.month,
    this.sort,
    this.folded,
  );
  columnDialog = { ...salesColumnDialog, theme: 'light' };
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.zone.run(() => this.closeDialog()),
  };
  readonly deleteAction = {
    label: 'Delete',
    variant: 'danger',
    onClick: () => this.zone.run(() => this.remove()),
  };
  readonly statusCallback = (value: string | number) =>
    this.zone.run(() => {
      if (typeof value === 'string') {
        this.status = value;
        this.refresh();
      }
    });
  private toastHost = document.createElement('div');
  private toastView?: ReturnType<typeof mountToaster>;
  private stopTheme?: () => void;
  private stopHeader?: () => void;
  private returnFocus: HTMLElement | null = null;
  private viewport?: MediaQueryList;
  private resize = () =>
    this.zone.run(() => {
      this.compact = this.viewport?.matches ?? false;
      this.gridColumns = this.compact
        ? this.columnSet.compactColumns
        : this.columnSet.columns;
      this.changeDetector.markForCheck();
    });
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  get current() {
    return this.rows.find((row) => row.id === this.activeId);
  }
  get peers() {
    const peers = [...this.filtered.list];
    if (this.current && !peers.includes(this.current)) peers.push(this.current);
    return peers;
  }
  get peerIndex() {
    return this.peers.findIndex((row) => row.id === this.activeId);
  }
  get dialogLabel() {
    return this.dialog === 'details'
      ? this.current?.label
      : this.dialog === 'edit'
        ? this.current
          ? 'Edit Store'
          : 'New Store'
        : 'Delete record?';
  }
  get statusOptions() {
    return ['Behind', 'Close', 'On target', 'No comparison'].map((value) => ({
      value,
      label: `${value === 'On target' ? 'On Target' : value}  ${this.filtered.matching.filter((row) => storeStanding(row, this.month) === value).length}`,
      buttonAttributes: { 'data-status': value },
    }));
  }
  get subtitle() {
    return `${months[this.month]} ${this.month < 2 ? 2025 : 2026} closed • ${this.filtered.list.length} co-op stores${this.compact ? '' : ` • ${this.summary.regionCount} regions`}`;
  }
  get shortfall() {
    return this.summary.largestShortfall
      ? `Largest gap: ${this.summary.largestShortfall.label} (−${compactMoney(this.summary.largestShortfall.gap)})`
      : 'No sales shortfall in view';
  }
  readonly config = dropdownConfig;
  ngAfterViewInit() {
    applyDemoChartColors(this.root.nativeElement);
    this.legend.nativeElement.append(createSalesLegend(document));
    this.toastHost.className = 'workbench-toast-host';
    document.body.append(this.toastHost);
    this.toastView = mountToaster(this.toastHost, {
      toaster: this.toaster,
      position: 'top-center',
      visibleCount: 3,
    });
    this.statusContainer.nativeElement.addEventListener(
      'click',
      this.toggleSelectedStatus,
      true,
    );
    this.gridReady = true;
    this.changeDetector.detectChanges();
    if (this.gridRef)
      this.stopHeader = installSalesHeader(
        this.gridRef.nativeElement,
        () => this.month,
      );
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.dark = dark;
        this.columnDialog = {
          ...salesColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.changeDetector.markForCheck();
      }),
    );
    this.viewport = window.matchMedia('(max-width: 650px)');
    this.resize();
    this.viewport.addEventListener('change', this.resize);
  }
  ngOnDestroy() {
    this.statusContainer.nativeElement.removeEventListener(
      'click',
      this.toggleSelectedStatus,
      true,
    );
    this.stopHeader?.();
    this.stopTheme?.();
    this.viewport?.removeEventListener('change', this.resize);
    this.toastView?.destroy();
    this.toastHost.remove();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private refresh() {
    this.detailRow = this.current ? { ...this.current } : undefined;
    this.filtered = filterStores(
      this.rows,
      this.query,
      this.month,
      this.status,
    );
    this.summary = summarizeStores(this.filtered.list, this.month);
    this.projection = projectStoreRows(
      this.filtered.list,
      this.month,
      this.sort,
      this.folded,
    );
    this.changeDetector.markForCheck();
  }
  setMonth(value: unknown) {
    if (typeof value !== 'string') return;
    this.month = this.monthOptions.findIndex((item) => item.value === value);
    this.refresh();
  }
  setQuery(value: unknown) {
    if (typeof value !== 'string') return;
    this.query = value;
    this.refresh();
  }
  setSort(value: unknown) {
    if (typeof value !== 'string') return;
    this.sort = value;
    this.refresh();
  }
  private toggleSelectedStatus = (event: MouseEvent) => {
    const button = (event.target as Element).closest<HTMLButtonElement>(
      'button[data-status]',
    );
    if (button?.dataset.status === this.status) {
      event.stopPropagation();
      this.zone.run(() => {
        this.status = 'All stores';
        this.refresh();
      });
    }
  };
  toggleAll() {
    if (this.folded.size === regions.length) this.folded.clear();
    else regions.forEach((region) => this.folded.add(region));
    this.refresh();
  }
  navigate(value: unknown) {
    if (typeof value !== 'string' || !regions.includes(value as Region)) return;
    this.regionValue = value;
    this.folded.delete(value as Region);
    this.refresh();
    requestAnimationFrame(() => {
      const index = this.projection.data.findIndex(
        (row) => row.regionLabel === value,
      );
      if (index >= 0) void this.gridRef?.nativeElement.scrollToRow(index);
    });
  }
  openDialog(value: NonNullable<typeof this.dialog>) {
    if (!this.dialog)
      this.returnFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    this.dialog = value;
    this.detailRow = this.current ? { ...this.current } : undefined;
    this.dialogElement.nativeElement.append(this.toastHost);
    this.changeDetector.detectChanges();
    if (!this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.showModal();
  }
  nativeDialogClosed() {
    if (!this.dialogElement.nativeElement.open) this.closeDialog();
  }
  closeDialog() {
    if (!this.dialog) return;
    this.dialog = null;
    document.body.append(this.toastHost);
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
    if (this.returnFocus?.isConnected) this.returnFocus.focus();
    this.returnFocus = null;
    this.changeDetector.markForCheck();
  }
  cancelDialog(event: Event) {
    event.preventDefault();
    this.closeDialog();
  }
  showStore(store: Store) {
    this.activeId = store.id;
    this.openDialog('details');
  }
  edit(store?: Store, fromView = false) {
    this.activeId = store?.id;
    this.fromView = fromView;
    this.openDialog('edit');
  }
  private report(title: string, undo: () => void) {
    this.toaster.show({
      title,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          this.zone.run(() => {
            undo();
            this.refresh();
            this.changeDetector.detectChanges();
          }),
      },
    });
  }
  save(draft: StoreDraft) {
    const row = this.current;
    if (row) {
      const previous = structuredClone(row);
      Object.assign(row, storeDraftValues(draft, row));
      this.folded.delete(row.region);
      this.refresh();
      this.report('Store saved.', () => Object.assign(row, previous));
      if (this.fromView) this.openDialog('details');
      else this.closeDialog();
    } else {
      const created = createStore(draft, this.rows);
      this.rows.push(created);
      this.folded.delete(created.region);
      this.activeId = created.id;
      this.refresh();
      this.openDialog('details');
      this.report('Store created.', () => {
        const index = this.rows.indexOf(created);
        if (index >= 0) this.rows.splice(index, 1);
      });
    }
  }
  remove() {
    const row = this.current;
    if (!row) return;
    const index = this.rows.indexOf(row);
    this.rows.splice(index, 1);
    this.closeDialog();
    this.refresh();
    this.report(`${row.label} deleted.`, () =>
      this.rows.splice(Math.min(index, this.rows.length), 0, row),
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
    await plugin?.export({ workbookName: 'sales-to-target' });
  }
}
