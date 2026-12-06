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
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { RevoGrid } from '@revolist/angular-datagrid';
import {
  ActionBar as UiActionBar,
  UiComponent,
  UiSlotDirective,
} from '@revolist/ui/angular';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import { TooltipController } from '@revolist/ui/core/popover-controller';
import {
  AdvanceFilterPlugin,
  ColumnDialogPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
  compileFilterAst,
  type FilterAst,
  type FilterAstEditorHandle,
} from '@revolist/revogrid-pro';
import type { ColumnRegular } from '@revolist/revogrid';
import { badgeClassName } from '@revolist/ui/native';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import saveIcon from '@fortawesome/fontawesome-free/svgs/solid/floppy-disk.svg?raw';
import deleteIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import exportIcon from '@fortawesome/fontawesome-free/svgs/solid/download.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  createProducts,
  projectProductCandidates,
  projectProductView,
  type Product,
} from '../product-model';
import { createProductColumns } from '../product-columns';
import {
  createProductCalendarType,
  productCalendarDates,
  refreshProductPreviewCells,
  type ProductPreview,
} from '../product-calendar';
import {
  createProductFilter,
  productPlugins,
  productSelection,
  productSelectionColumn,
  productColumnTypes,
  productColumnMenu,
  productColumnDialog,
  productStatusLine,
} from '../product-config';
import {
  createProduct,
  updateProduct,
  type ProductDraft,
} from '../product-editor';
import {
  loadDecisionViews,
  saveDecisionViews,
  type DecisionView,
} from '../product-decision-views';
import { formatProductDecision } from '../product-detail';
import { defaultProductTargets } from '../product-targets';
import { productWeekDetails } from '../product-week';
import { exportProductSelection, needsStockReview } from '../product-selection';
import { productPage } from '../product-paging';
import type { ProductGuardrails } from '../product-guardrails';
import { ProductEditFormAngular } from './product-form.angular';
import { ProductTargetsAngular } from './product-targets.angular';
import { ProductDetailsAngular } from './product-details.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '@revolist/ui/styles/calendar.scss';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
type Dialog = 'details' | 'edit' | 'delete' | 'week' | 'save-view' | null;
@Component({
  selector: 'product-performance-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    FormsModule,
    UiComponent,
    UiSlotDirective,
    UiActionBar,
    RevoGrid,
    ProductEditFormAngular,
    ProductTargetsAngular,
    ProductDetailsAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: `<section
    #root
    class="demo-shell workbench workbench--product-kpis"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row"><h1>Sales Performance</h1></div>
        <p>
          {{ weeks }} weeks to Oct 11 ·
          {{ projection.measured.length }} products with sales
        </p>
      </div>
      <rv-ui
        component="SegmentedSwitch"
        [props]="{
          value: weeks,
          options: periodOptions,
          role: 'group',
          ariaLabel: 'Reporting period',
        }"
        (valueChange)="changePeriod($event)"
      /><button rvControl
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Product"
        data-icon="plus"
        [innerHTML]="plus"
        (click)="edit()"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div *ngIf="!selected.length" class="workbench-toolbar">
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: filterViews,
            value: view,
            config: dropdownConfig('Decision view'),
          }"
          (valueChange)="setView($event)"
        />
        <rv-ui
          component="SearchActionBar"
          [props]="{
            value: query,
            'aria-label': 'Search products',
            placeholder: 'Search products',
            type: 'search',
          }"
          (valueChange)="setQuery($event)"
        >
          <ng-template rvUiSlot="actions">
            <button rvControl
              #filterButton
              class="rv-btn workbench-icon"
              [attr.aria-label]="activeFilter ? 'Filter (active)' : 'Filter'"
              [attr.data-filter-active]="!!activeFilter"
              data-icon="filter"
              (click)="openFilters()"
            >
              Filter</button
            ><button rvControl
              #targetsButton
              class="rv-btn workbench-icon"
              aria-label="Performance targets"
              data-icon="sliders"
              (click)="openTargets()"
            >
              Performance targets</button
            ><button rvControl
              #columnsButton
              class="rv-btn workbench-icon"
              aria-label="Columns"
              data-icon="columns"
              (click)="showColumns()"
            >
              Columns</button
            ><button rvControl
              class="rv-btn workbench-icon product-view-icon"
              aria-label="Save view"
              (click)="viewName = ''; openDialog('save-view')"
              [innerHTML]="saveIcon"
            ></button
            ><button rvControl
              class="rv-btn rv-btn-danger workbench-icon product-view-icon"
              aria-label="Delete view"
              [disabled]="view === 'Current view'"
              (click)="deleteView()"
              [innerHTML]="deleteIcon"
            ></button
            ><button rvControl
              *ngFor="let item of quickFilters; let index = index"
              class="rv-btn workbench-quick-filter"
              [attr.aria-label]="guardrailLabel(index)"
              [attr.aria-pressed]="guardrail === index"
              (click)="toggleGuardrail(index)"
            >
              {{ item.short
              }}<strong [class]="countClass">{{
                projection.guardrailCounts[index].failures
              }}</strong>
            </button>
          </ng-template>
        </rv-ui>
      </div>
      <div *ngIf="selected.length" class="campaign-bulk-host">
        <rv-action-bar
          label="Selected products"
          [count]="selected.length"
          [selectionLabel]="selectionLabel"
          [positioning]="{ mode: 'inline' }"
          [actions]="selectionActions"
          (action)="selectionCallback($event)"
          (openChange)="selectionOpen($event)"
        />
      </div>
      <revo-grid
        *ngIf="gridReady"
        #gridRef
        class="workbench-grid cell-border product-column-lines"
        theme="compact"
        [rowSize]="51"
        [frameSize]="2"
        [columns]="gridColumns"
        [columnTypes]="columnTypes"
        [plugins]="plugins"
        [pagination]="pagination"
        [filter]="filterConfig"
        [keyedRowSelection]="selection"
        [gridStatusLine]="statusLine"
        [columnDialog]="columnDialog"
        [dataGridContextMenu]="columnMenu"
        [tooltip]="tooltipConfig"
        [stretch]="1"
        [resize]="true"
        [ngStyle]="gridStyle"
        [readonly]="true"
        [hideAttribution]="true"
        (pagechange)="pageChanged($event)"
        (keyedrowselectionchange)="selectionChanged($event)"
        (filterastchange)="filterChanged($event)"
      ></revo-grid>
      <div class="product-page-info">{{ pageInfo }}</div>
      <div class="workbench-field product-page-size">
        <span>Rows per page</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: pageSizes,
            value: pageSize.toString(),
            config: dropdownConfig('Rows per page'),
          }"
          (valueChange)="setPageSize($event)"
        />
      </div>
    </div>
    <ng-template #targetsContent
      ><product-targets
        [rows]="rows"
        [weeks]="weeks"
        [targets]="targets"
        [portalTarget]="targetsHost"
        (apply)="applyTargets($event)"
        (cancel)="closePopover(true)"
    /></ng-template>
    <dialog
      #dialogElement
      class="workbench-dialog job-native-dialog"
      [attr.aria-label]="dialogLabel"
      (cancel)="cancelDialog($event)"
      (close)="nativeDialogClosed()"
    >
      <button rvControl
        *ngIf="dialog === 'details' || dialog === 'edit'"
        type="button"
        class="scale-drawer-close"
        style="z-index:2"
        aria-label="Close"
        (click)="closeDialog()"
      >
        ×</button
      ><product-details
        *ngIf="dialog === 'details' && current"
        [product]="$any(detailRow)"
        [weeks]="weeks"
        [targets]="targets"
        (edit)="edit(current, true)"
        (remove)="openDialog('delete')"
        (decision)="decide($event.value, $event.cap)"
      /><product-edit-form
        *ngIf="dialog === 'edit'"
        [product]="current"
        [rows]="rows"
        [fromView]="fromView"
        (save)="save($event)"
        (cancel)="closeDialog()"
        (back)="openDialog('details')"
      /><ng-container *ngIf="dialog === 'week' && weekDetails"
        ><h2>{{ weekDetails.label }}</h2>
        <p class="product-week-name">{{ weekDetails.product }}</p>
        <dl class="product-week-details">
          <ng-container *ngFor="let item of weekDetails.items"
            ><dt>{{ item[0] }}</dt>
            <dd>{{ item[1] }}</dd></ng-container
          >
        </dl>
        <rv-ui
          component="DialogActionFooter"
          [props]="{
            className: 'workbench-actions',
            cancel: closeAction,
            save: false,
          }"
      /></ng-container>
      <form *ngIf="dialog === 'save-view'" (ngSubmit)="saveView()">
        <h2>Save decision view</h2>
        <p>
          Saves the reporting period, selected guardrail and performance
          targets. Search and advanced filters remain separate.
        </p>
        <label class="workbench-field"
          ><span>View name</span
          ><input rvControl
            [(ngModel)]="viewName"
            name="viewName"
            aria-label="View name"
            class="rv-control"
            required /></label
        ><rv-ui
          component="DialogActionFooter"
          [props]="{
            className: 'workbench-actions',
            cancel: cancelAction,
            save: { label: 'Save' },
          }"
        />
      </form>
      <ng-container *ngIf="dialog === 'delete' && current"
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
export class ProductPerformanceAngular implements AfterViewInit, OnDestroy {
  readonly dropdownConfig = dropdownConfig;
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { read: ElementRef })
  gridRef?: ElementRef<HTMLRevoGridElement>;
  @ViewChild('filterButton') filterButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('targetsButton') targetsButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('columnsButton') columnsButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  @ViewChild('targetsContent', { static: true })
  targetsContent!: TemplateRef<unknown>;
  readonly plus = plusIcon;
  readonly saveIcon = this.sanitizer.bypassSecurityTrustHtml(
    saveIcon.replace('<svg', '<svg aria-hidden="true"'),
  );
  readonly deleteIcon = this.sanitizer.bypassSecurityTrustHtml(
    deleteIcon.replace('<svg', '<svg aria-hidden="true"'),
  );
  readonly plugins = productPlugins;
  readonly selection = productSelection;
  readonly columnMenu = productColumnMenu;
  readonly statusLine = productStatusLine;
  readonly tooltipConfig = { showDelayMs: 200, animation: true };
  readonly toaster = createToaster();
  readonly targetsTooltip = new TooltipController();
  rows = createProducts();
  weeks = 13;
  targets: ProductGuardrails = { ...defaultProductTargets };
  query = '';
  guardrail?: number;
  page = 0;
  pageSize = 10;
  selectedIds: string[] = [];
  activeFilter?: FilterAst;
  filterPlugin?: AdvanceFilterPlugin;
  savedViews = loadDecisionViews();
  view = 'Current view';
  viewName = '';
  dialog: Dialog = null;
  activeId?: string;
  detailRow?: Product;
  fromView = false;
  weekDetails?: { label: string; product: string; items: [string, string][] };
  dark = false;
  gridReady = false;
  readonly periodOptions = [4, 13, 26].map((value) => ({
    value,
    label: `${value}W`,
    ariaLabel: `${value}W, last ${value} weeks`,
  }));
  readonly pageSizes = ['10', '25', '50'].map((value) => ({
    value,
    label: value,
  }));
  readonly quickFilters = [
    { label: 'Sales below target', short: 'Low sales' },
    { label: 'Margin below floor', short: 'Low margin' },
    { label: 'Discount above cap', short: 'High discount' },
    { label: 'Cover < 4 wk', short: 'Low cover' },
  ];
  readonly countClass =
    badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
    ' demo-inline-badge';
  private preview?: ProductPreview;
  private filterEditor?: FilterAstEditorHandle;
  private filterVersion = 0;
  private popover?: GridPopoverPlugin;
  private targetsView?: EmbeddedViewRef<unknown>;
  targetsHost?: HTMLElement;
  private stopTheme?: () => void;
  private returnFocus: HTMLElement | null = null;
  private toastHost = document.createElement('div');
  private toastView?: ReturnType<typeof mountToaster>;
  readonly columns = createProductColumns({
    rows: this.rows,
    getWindow: () => this.weeks,
    previewWeek: (row) =>
      this.preview && this.preview.sku === row.sku
        ? (row.product as Product).weeks[
            (row.product as Product).weeks.length - 26 + this.preview.index
          ]
        : undefined,
    showProduct: (product) => this.zone.run(() => this.showProduct(product)),
    editProduct: (product) => this.zone.run(() => this.edit(product)),
  });
  readonly gridColumns = [productSelectionColumn, ...this.columns];
  readonly columnTypes = {
    ...productColumnTypes,
    promotionCalendar: createProductCalendarType({
      getPreview: () => this.preview,
      setPreview: (value) => {
        this.preview = value;
      },
      getWindow: () => this.weeks,
      getWeeklySalesTarget: () => this.targets.weeklySalesTarget,
      refreshCells: (row) => {
        if (this.gridRef)
          void refreshProductPreviewCells(this.gridRef.nativeElement, row);
      },
      openWeek: (product, week, label) =>
        this.zone.run(() => {
          this.weekDetails = {
            label,
            product: product.label,
            items: productWeekDetails(product, week, this.weeks),
          };
          this.openDialog('week');
        }),
    }),
  };
  candidates = this.makeCandidates();
  readonly filterConfig = createProductFilter(this.rows, () => this.candidates);
  projection = this.project();
  gridRows = this.makeRows();
  pagination = this.makePagination();
  gridStyle = this.makeGridStyle();
  columnDialog = { ...productColumnDialog, theme: 'light' };
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.zone.run(() => this.closeDialog()),
  };
  readonly closeAction = {
    label: 'Close',
    onClick: () => this.zone.run(() => this.closeDialog()),
  };
  readonly deleteAction = {
    label: 'Delete',
    variant: 'danger',
    onClick: () => this.zone.run(() => this.remove()),
  };
  readonly selectionCallback = (action: string) =>
    this.zone.run(() => this.selectionAction(action));
  readonly selectionOpen = (open: boolean) => {
    if (!open) this.zone.run(() => void this.clearSelection());
  };
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
    private viewContainer: ViewContainerRef,
    private sanitizer: DomSanitizer,
  ) {}
  get current() {
    return this.rows.find((row) => row.id === this.activeId);
  }
  get selected() {
    return this.rows.filter((row) => this.selectedIds.includes(row.id));
  }
  get filterViews() {
    return ['Current view', ...this.savedViews.map((item) => item.name)].map(
      (value) => ({ value, label: value }),
    );
  }
  get pageInfo() {
    return `${this.gridRows.length ? this.page * this.pageSize + 1 : 0} - ${Math.min((this.page + 1) * this.pageSize, this.gridRows.length)} of ${this.gridRows.length} products`;
  }
  get dialogLabel() {
    return this.dialog === 'details'
      ? this.current?.label
      : this.dialog === 'edit'
        ? this.current
          ? 'Edit Product'
          : 'New Product'
        : this.dialog === 'week'
          ? this.weekDetails?.label
          : this.dialog === 'save-view'
            ? 'Save decision view'
            : 'Delete record?';
  }
  get selectionLabel() {
    return `${this.selected.length} ${this.selected.length === 1 ? 'product' : 'products'} selected`;
  }
  get selectionActions() {
    return [
      {
        id: 'promos',
        label: 'Stop promos',
        disabled: !this.selected.some((row) => row.decision !== 'stopPromos'),
      },
      {
        id: 'stock',
        label: 'Review low stock',
        disabled: !this.selected.some((row) => needsStockReview(row)),
      },
      { id: 'export', label: 'Export', icon: exportIcon },
      { id: 'delete', label: 'Delete', icon: deleteIcon, variant: 'danger' },
      { id: 'clear', label: 'Clear' },
    ];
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
    this.changeDetector.detectChanges();
    if (this.targetsButton)
      this.targetsTooltip.bind(
        this.targetsButton.nativeElement,
        'Performance targets',
        { delay: 200 },
      );
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.dark = dark;
        this.columnDialog = {
          ...productColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.changeDetector.markForCheck();
      }),
    );
  }
  ngOnDestroy() {
    this.filterVersion++;
    this.targetsTooltip.destroy();
    this.closePopover();
    this.filterEditor?.destroy();
    this.stopTheme?.();
    this.toastView?.destroy();
    this.toastHost.remove();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private makeCandidates() {
    return projectProductCandidates({
      rows: this.rows,
      query: this.query,
      weeks: this.weeks,
      weeklySalesTarget: this.targets.weeklySalesTarget,
      minimumMargin: this.targets.marginFloor,
      maxDiscount: this.targets.discountCeiling,
    });
  }
  private project() {
    const compiled =
      this.activeFilter && this.filterPlugin
        ? compileFilterAst(this.activeFilter, {
            columns: this.columns as ColumnRegular[],
            operators: this.filterPlugin.filterFunctionsIndexedByType,
          })
        : undefined;
    return projectProductView(
      this.candidates,
      this.guardrail,
      compiled ? (row) => compiled.matches(row) : undefined,
    );
  }
  private makeRows() {
    return this.projection.displayed.map((row) => ({
      ...row,
      ...row.product,
      product: row.product,
      trend: [...row.trend],
      priorTrend: [...row.priorTrend],
      promo: [...row.promo],
    }));
  }
  private makePagination() {
    return {
      itemsPerPage: this.pageSize,
      initialPage: this.page,
      total: this.gridRows.length,
      buttonCount: 3,
      pageSizes: false,
      info: true,
      totalInfo: true,
      query: false,
      loadData: async (
        skip: number,
        take: number,
        order?: Record<string, 'asc' | 'desc' | undefined>,
      ) => ({
        data: productPage(this.gridRows, skip, take, order),
        count: this.gridRows.length,
      }),
    };
  }
  private makeGridStyle() {
    const months = new Set(
      productCalendarDates.slots
        .slice(-this.weeks)
        .map((slot) => slot.date.slice(0, 7)),
    );
    return Object.fromEntries([
      ['--revo-grid-header-height', '32px'],
      ...productCalendarDates.labelDates.map((date) => {
        const month = date.slice(0, 7);
        return [
          `--rv-time-range-month-${month}`,
          months.has(month)
            ? 'var(--rv-ui-text, var(--demo-palette-hex-171717))'
            : 'var(--rv-ui-text-muted, var(--demo-palette-hex-737373))',
        ];
      }),
    ]);
  }
  private refresh(reset = false) {
    if (reset) this.page = 0;
    this.detailRow = this.current ? { ...this.current } : undefined;
    this.candidates = this.makeCandidates();
    this.projection = this.project();
    this.gridRows = this.makeRows();
    this.pagination = this.makePagination();
    this.gridStyle = this.makeGridStyle();
    this.changeDetector.markForCheck();
  }
  guardrailLabel(index: number) {
    const count = this.projection.guardrailCounts[index];
    return `${this.quickFilters[index].label}: ${count.failures} of ${count.eligible} products ${index === 3 ? 'with estimated cover' : 'with sales'}`;
  }
  changePeriod(value: unknown) {
    if (typeof value !== 'number') return;
    this.weeks = value;
    this.view = 'Current view';
    this.refresh(true);
  }
  setQuery(value: unknown) {
    if (typeof value !== 'string') return;
    this.query = value;
    this.refresh(true);
  }
  setPageSize(value: unknown) {
    this.pageSize = Number(value);
    this.refresh(true);
  }
  toggleGuardrail(index: number) {
    this.guardrail = this.guardrail === index ? undefined : index;
    this.view = 'Current view';
    void this.clearSelection();
    this.refresh(true);
  }
  setView(value: unknown) {
    if (typeof value !== 'string') return;
    this.view = value;
    const saved = this.savedViews.find((item) => item.name === value);
    if (!saved) return;
    this.weeks = saved.weeks;
    this.guardrail = saved.guardrail ?? undefined;
    this.targets = {
      weeklySalesTarget: saved.weeklySalesTarget,
      marginFloor: saved.minimumMargin,
      discountCeiling: saved.maxDiscount,
    };
    void this.clearSelection();
    this.refresh(true);
  }
  saveView() {
    const name = this.viewName.trim();
    if (!name || name === 'Current view') return;
    const saved: DecisionView = {
      name,
      weeks: this.weeks,
      guardrail: this.guardrail ?? null,
      weeklySalesTarget: this.targets.weeklySalesTarget,
      minimumMargin: this.targets.marginFloor,
      maxDiscount: this.targets.discountCeiling,
    };
    this.savedViews = [
      ...this.savedViews.filter((item) => item.name !== name),
      saved,
    ];
    saveDecisionViews(this.savedViews);
    this.view = name;
    this.closeDialog();
  }
  deleteView() {
    this.savedViews = this.savedViews.filter((item) => item.name !== this.view);
    saveDecisionViews(this.savedViews);
    this.view = 'Current view';
  }
  pageChanged(event: CustomEvent<{ skip: number }>) {
    this.page = event.detail.skip;
    this.changeDetector.markForCheck();
  }
  selectionChanged(event: CustomEvent<{ keys: unknown[] }>) {
    this.selectedIds = event.detail.keys.filter(
      (key): key is string => typeof key === 'string',
    );
    this.changeDetector.markForCheck();
  }
  async clearSelection() {
    const plugin = (await this.gridRef?.nativeElement.getPlugins())?.find(
      (item) => item instanceof KeyedRowSelectionPlugin,
    );
    await plugin?.clear();
    this.zone.run(() => {
      this.selectedIds = [];
      this.changeDetector.markForCheck();
    });
  }
  openDialog(value: NonNullable<Dialog>) {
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
  showProduct(row: Product) {
    this.activeId = row.id;
    this.openDialog('details');
  }
  edit(row?: Product, fromView = false) {
    this.activeId = row?.id;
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
  save(draft: ProductDraft) {
    const row = this.current;
    if (row) {
      const previous = updateProduct(row, draft);
      this.refresh();
      this.report('Product saved.', () => Object.assign(row, previous));
      if (this.fromView) this.openDialog('details');
      else this.closeDialog();
    } else {
      const created = createProduct(draft, this.rows);
      this.rows.push(created);
      this.activeId = created.id;
      this.refresh(true);
      this.openDialog('details');
      this.report('Product added.', () => {
        const index = this.rows.indexOf(created);
        if (index >= 0) this.rows.splice(index, 1);
      });
    }
  }
  remove() {
    const index = this.rows.findIndex((row) => row.id === this.activeId);
    if (index < 0) return;
    const [row] = this.rows.splice(index, 1);
    this.closeDialog();
    this.refresh();
    this.report(`${row.label} deleted.`, () =>
      this.rows.splice(Math.min(index, this.rows.length), 0, row),
    );
  }
  decide(value: string | null, cap: number | null) {
    const row = this.current;
    if (!row) return;
    const previous = {
      decision: row.decision,
      cap: row.cap,
      activity: structuredClone(row.activity),
    };
    row.decision = value;
    row.cap = cap;
    row.activity.unshift({
      text: value
        ? `Decision set to ${formatProductDecision(row)}`
        : 'Decision cleared',
      by: 'You',
      when: 'Today',
    });
    this.refresh();
    this.report('Decision updated.', () => Object.assign(row, previous));
  }
  selectionAction(action: string) {
    const selected = this.selected;
    if (action === 'clear') {
      void this.clearSelection();
      return;
    }
    if (action === 'export') {
      exportProductSelection(selected);
      return;
    }
    if (action === 'promos' || action === 'stock') {
      const decision = action === 'stock' ? 'replenish' : 'stopPromos',
        label = action === 'stock' ? 'Review Replenishment' : 'Stop Promos';
      const changed = selected
        .filter((row) =>
          action === 'stock'
            ? needsStockReview(row)
            : row.decision !== decision,
        )
        .map((row) => ({
          row,
          decision: row.decision,
          cap: row.cap,
          activity: structuredClone(row.activity),
        }));
      changed.forEach(({ row }) => {
        row.decision = decision;
        row.cap = null;
        row.activity.unshift({
          text: `Decision set to ${label}`,
          by: 'You',
          when: 'Today',
        });
      });
      void this.clearSelection();
      this.refresh();
      this.report(
        `${changed.length} ${changed.length === 1 ? 'product' : 'products'} updated.`,
        () =>
          changed.forEach(({ row, decision, cap, activity }) =>
            Object.assign(row, { decision, cap, activity }),
          ),
      );
    }
    if (action === 'delete') {
      const removed = this.rows
        .map((row, index) => ({ row, index }))
        .filter(({ row }) => this.selectedIds.includes(row.id));
      for (let i = this.rows.length - 1; i >= 0; i--)
        if (this.selectedIds.includes(this.rows[i].id)) this.rows.splice(i, 1);
      void this.clearSelection();
      this.refresh();
      this.report(
        `${removed.length} ${removed.length === 1 ? 'product' : 'products'} deleted.`,
        () =>
          removed.forEach(({ row, index }) =>
            this.rows.splice(Math.min(index, this.rows.length), 0, row),
          ),
      );
    }
  }
  async openFilters() {
    if (this.popover?.isOpen) {
      this.popover.close();
      return;
    }
    const plugins = await this.gridRef?.nativeElement.getPlugins();
    this.filterPlugin = plugins?.find(
      (item) => item instanceof AdvanceFilterPlugin,
    );
    this.popover = plugins?.find((item) => item instanceof GridPopoverPlugin);
    if (!this.filterPlugin || !this.popover || !this.filterButton) return;
    const host = document.createElement('div');
    if (
      !this.popover.open(this.filterButton.nativeElement, {
        label: 'Product filters',
        content: host,
        className: 'product-ast-filter',
        align: 'start',
        cleanup: () => {
          this.filterEditor?.destroy();
          this.filterEditor = undefined;
        },
      })
    )
      return;
    this.filterEditor = this.filterPlugin.mountFilterAstEditor(host, {
      currentProp: 'status',
      onCancel: () => this.popover?.close(),
    });
  }
  async openTargets() {
    if (this.popover?.isOpen) {
      this.popover.close();
      return;
    }
    const plugin = (await this.gridRef?.nativeElement.getPlugins())?.find(
      (item) => item instanceof GridPopoverPlugin,
    );
    if (!plugin || !this.targetsButton) return;
    this.zone.run(() => {
      const host = document.createElement('div');
      this.targetsHost = host;
      const view = this.viewContainer.createEmbeddedView(this.targetsContent);
      this.targetsView = view;
      view.detectChanges();
      view.rootNodes.forEach((node) => host.append(node));
      this.popover = plugin;
      plugin.open(this.targetsButton!.nativeElement, {
        label: 'Performance targets',
        content: host,
        className: 'product-targets-popover',
        align: 'start',
        cleanup: () =>
          this.zone.run(() => {
            if (this.targetsView === view) {
              this.targetsView = undefined;
              this.targetsHost = undefined;
            }
            view.destroy();
            this.changeDetector.markForCheck();
          }),
      });
    });
  }
  closePopover(restoreFocus = false) {
    this.popover?.close(restoreFocus);
  }
  applyTargets(value: ProductGuardrails) {
    this.targets = { ...value };
    this.view = 'Current view';
    this.closePopover(true);
    this.refresh();
  }
  filterChanged(
    event: CustomEvent<{ filterAst?: FilterAst; origin?: string }>,
  ) {
    this.activeFilter = event.detail.filterAst;
    if (event.detail.origin === 'ui')
      queueMicrotask(() => this.popover?.close());
    this.refresh(true);
    const version = ++this.filterVersion;
    if (!this.filterPlugin)
      void this.gridRef?.nativeElement.getPlugins().then((plugins) =>
        this.zone.run(() => {
          if (version === this.filterVersion) {
            this.filterPlugin = plugins.find(
              (item) => item instanceof AdvanceFilterPlugin,
            );
            this.refresh();
          }
        }),
      );
  }
  async showColumns() {
    const plugin = (await this.gridRef?.nativeElement.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (this.columnsButton) plugin?.toggle(this.columnsButton.nativeElement);
  }
}
