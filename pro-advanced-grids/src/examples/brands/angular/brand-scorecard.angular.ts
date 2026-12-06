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
import { DomSanitizer } from '@angular/platform-browser';
import { RevoGrid } from '@revolist/angular-datagrid';
import { UiComponent, UiSlotDirective } from '@revolist/ui/angular';
import { badgeClassName } from '@revolist/ui/native';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import sortIcon from '@fortawesome/fontawesome-free/svgs/solid/arrow-down-wide-short.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { total } from '../../../shared/workbench-values';
import {
  decisions,
  metrics,
  createBrands,
  projectBrands,
  type Brand,
  type Metric,
} from '../brand-model';
import { projectBrandGrid } from '../brand-projection';
import { createBrandColumns } from '../brand-columns';
import {
  brandPlugins,
  brandColumnTypes,
  brandColumnDialog,
  brandColumnMenu,
  brandTooltip,
  brandRowDefinitions,
} from '../brand-config';
import {
  brandDraftValues,
  createBrand,
  type BrandDraft,
} from '../brand-editor';
import { BrandEditFormAngular } from './brand-form.angular';
import { BrandDetailsAngular } from './brand-details.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
@Component({
  selector: 'brand-scorecard-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    RevoGrid,
    BrandEditFormAngular,
    BrandDetailsAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: `<section
    #root
    class="demo-shell workbench workbench--brand-scorecard"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row"><h1>Brand Scorecard</h1></div>
        <p>{{ subtitle }}</p>
      </div>
      <button rvControl
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Brand"
        data-icon="plus"
        [innerHTML]="plus"
        (click)="edit()"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-toolbar">
        <div class="workbench-stats brand-chart-controls">
          <rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: metricOptions,
              value: metric,
              config: config('Charted metric'),
            }"
            (valueChange)="setMetric($event)"
          /><button rvControl
            class="rv-btn"
            [attr.aria-label]="'Rank brands by ' + selected.label"
            [attr.aria-pressed]="reverse"
            [title]="
              reverse
                ? 'Showing brands ranked by ' + selected.label
                : 'Rank brands by ' + selected.label
            "
            (click)="toggleReverse()"
            [innerHTML]="sortSvg"
          ></button>
        </div>
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: decisionOptions,
            value: decision,
            config: config('Season decision'),
          }"
          (valueChange)="setDecision($event)"
        /><button rvControl
          class="rv-btn"
          [attr.aria-label]="reviewLabel"
          [attr.aria-pressed]="reviewOnly"
          (click)="toggleReview()"
        >
          Review trim &amp; exit
          <span [class]="countClass">{{ filtered.reviewCount }}</span>
        </button>
        <div class="workbench-toolbar-spacer"></div>
        <div #searchHost>
          <rv-ui
            component="SearchActionBar"
            [props]="{
              value: query,
              'aria-label': 'Search brands',
              placeholder: 'Search brands',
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
        <rv-ui
          component="SegmentedSwitch"
          [props]="{
            value: view,
            options: modes,
            role: 'group',
            ariaLabel: 'Scorecard view',
          }"
          (valueChange)="modeCallback($event)"
        />
      </div>

      <revo-grid
        *ngIf="gridReady"
        #gridRef
        class="workbench-grid cell-border"
        theme="compact"
        [rowSize]="28"
        [frameSize]="2"
        [columns]="columns"
        [columnTypes]="columnTypes"
        [source]="gridRows"
        [pinnedTopSource]="filtered.visible.length ? pinnedTop : []"
        [pinnedBottomSource]="
          filtered.visible.length && !compact ? pinnedBottom : []
        "
        [plugins]="plugins"
        [rowDefinitions]="rowDefinitions"
        [cellMerge]="projection.ranges"
        [tooltip]="tooltip"
        [columnDialog]="columnDialog"
        [dataGridContextMenu]="columnMenu"
        style="--revo-grid-header-height:56px"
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
      ><brand-details
        *ngIf="dialog === 'details' && current"
        [brand]="$any(current)"
        [brands]="brands"
        [visible]="peers"
        [index]="peerIndex"
        [count]="peers.length"
        (previous)="showBrand(peers[peerIndex - 1])"
        (next)="showBrand(peers[peerIndex + 1])"
        (edit)="edit(current, true)"
        (remove)="openDialog('delete')"
        (decision)="setCall($event)"
      /><brand-edit-form
        *ngIf="dialog === 'edit'"
        [brand]="current"
        [brands]="brands"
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
export class BrandScorecardAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { read: ElementRef })
  gridRef?: ElementRef<HTMLRevoGridElement>;
  @ViewChild('columnsButton') columnsButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('searchHost', { static: true })
  searchHost!: ElementRef<HTMLElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  readonly plus = plusIcon;
  readonly sortSvg = this.sanitizer.bypassSecurityTrustHtml(
    sortIcon.replace('<svg', '<svg aria-hidden="true"'),
  );
  readonly plugins = brandPlugins;
  readonly columnTypes = brandColumnTypes;
  readonly columnMenu = brandColumnMenu;
  readonly tooltip = brandTooltip;
  readonly rowDefinitions = brandRowDefinitions;
  readonly toaster = createToaster();
  readonly countClass =
    badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
    ' demo-inline-badge';
  brands = createBrands();
  query = '';
  decision = 'All decisions';
  reviewOnly = false;
  reverse = false;
  metric = 'Net Sales';
  view = 'Months';
  compact = false;
  dark = false;
  gridReady = false;
  dialog: 'details' | 'edit' | 'delete' | null = null;
  activeId?: string;
  fromView = false;
  collapsed = new Set<string>();
  readonly modes = ['Months', 'Styles'].map((value) => ({
    value,
    label: value,
    buttonAttributes: {
      'data-icon': value === 'Months' ? 'bar-chart' : 'cube',
    },
  }));
  readonly metricOptions = metrics.map((item) => ({
    value: item.label,
    label: item.label,
  }));
  readonly decisionOptions = ['All decisions', ...decisions].map((value) => ({
    value,
    label: value,
  }));
  readonly pinnedTop = [{ band: true }, { call: true }];
  readonly pinnedBottom = [{ overall: true }];
  selected: Metric = metrics[0];
  filtered = projectBrands(
    this.brands,
    this.query,
    this.decision,
    this.reviewOnly,
    this.reverse,
    this.selected,
  );
  projection = projectBrandGrid(
    this.filtered.visible,
    this.filtered.active,
    this.selected,
    this.reverse,
    this.collapsed,
    this.compact,
  );
  columns = this.makeColumns();
  gridRows = this.makeRows();
  columnDialog = { ...brandColumnDialog, theme: 'light' };
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.zone.run(() => this.closeDialog()),
  };
  readonly deleteAction = {
    label: 'Delete',
    variant: 'danger',
    onClick: () => this.zone.run(() => this.remove()),
  };
  readonly modeCallback = (value: string | number) =>
    this.zone.run(() => {
      if (value === 'Months' || value === 'Styles') {
        this.view = value;
        this.metric = value === 'Styles' ? 'Profit per Style' : 'Net Sales';
        this.refresh();
      }
    });
  private toastHost = document.createElement('div');
  private toastView?: ReturnType<typeof mountToaster>;
  private stopTheme?: () => void;
  private returnFocus: HTMLElement | null = null;
  private viewport?: MediaQueryList;
  private resize = () =>
    this.zone.run(() => {
      this.compact = this.viewport?.matches ?? false;
      this.refresh();
    });
  private shortcut = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (
      event.key !== '/' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      target?.isContentEditable ||
      target?.matches('input, textarea, select')
    )
      return;
    event.preventDefault();
    this.searchHost.nativeElement
      .querySelector<HTMLInputElement>('input')
      ?.focus();
  };
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
    private sanitizer: DomSanitizer,
  ) {}
  get current() {
    return this.brands.find((brand) => brand.id === this.activeId);
  }
  get peers() {
    const peers = projectBrands(
      this.brands,
      this.query,
      this.decision,
      this.reviewOnly,
      this.reverse,
      this.selected,
    ).visible;
    if (this.current && !peers.includes(this.current)) peers.push(this.current);
    return peers;
  }
  get peerIndex() {
    return this.peers.findIndex((brand) => brand.id === this.activeId);
  }
  get dialogLabel() {
    return this.dialog === 'details'
      ? this.current?.label
      : this.dialog === 'edit'
        ? this.current
          ? 'Edit Brand'
          : 'New Brand'
        : 'Delete record?';
  }
  get reviewLabel() {
    return `Review trim and exit calls, ${this.filtered.reviewCount} ${this.filtered.reviewCount === 1 ? 'brand' : 'brands'}`;
  }
  get subtitle() {
    return `Oct 2025 to Sep 2026 • ${this.filtered.visible.length} ${this.filtered.visible.length === 1 ? 'brand' : 'brands'} • ${total(this.filtered.visible, (brand) => brand.styles)} styles`;
  }
  readonly config = dropdownConfig;
  ngAfterViewInit() {
    applyDemoChartColors(this.root.nativeElement);
    this.toastHost.className = 'workbench-toast-host';
    document.body.append(this.toastHost);
    this.toastView = mountToaster(this.toastHost, {
      toaster: this.toaster,
      position: 'top-center',
      visibleCount: 3,
    });
    this.viewport = window.matchMedia('(max-width: 650px)');
    this.resize();
    this.gridReady = true;
    this.changeDetector.detectChanges();
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.dark = dark;
        this.columnDialog = {
          ...brandColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.changeDetector.markForCheck();
      }),
    );
    this.viewport.addEventListener('change', this.resize);
    document.addEventListener('keydown', this.shortcut);
  }
  ngOnDestroy() {
    this.stopTheme?.();
    this.viewport?.removeEventListener('change', this.resize);
    document.removeEventListener('keydown', this.shortcut);
    this.toastView?.destroy();
    this.toastHost.remove();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private makeColumns() {
    return createBrandColumns({
      brands: this.brands,
      visible: this.filtered.visible,
      active: this.filtered.active,
      selected: this.selected,
      compact: this.compact,
      view: this.view,
      projection: this.projection,
      toggle: (section) => this.zone.run(() => this.toggle(section)),
      showBrand: (brand) => this.zone.run(() => this.showBrand(brand)),
      edit: (brand) => this.zone.run(() => this.edit(brand)),
    });
  }
  private makeRows() {
    return this.filtered.visible.length
      ? this.compact
        ? [...this.projection.rows, { overall: true }]
        : this.projection.rows
      : [];
  }
  private refresh() {
    this.selected =
      metrics.find((item) => item.label === this.metric) ?? metrics[0];
    this.filtered = projectBrands(
      this.brands,
      this.query,
      this.decision,
      this.reviewOnly,
      this.reverse,
      this.selected,
    );
    this.projection = projectBrandGrid(
      this.filtered.visible,
      this.filtered.active,
      this.selected,
      this.reverse,
      this.collapsed,
      this.compact,
    );
    this.columns = this.makeColumns();
    this.gridRows = this.makeRows();
    this.changeDetector.markForCheck();
  }
  setDecision(value: unknown) {
    if (typeof value !== 'string') return;
    this.decision = value;
    this.refresh();
  }
  setQuery(value: unknown) {
    if (typeof value !== 'string') return;
    this.query = value;
    this.refresh();
  }
  setMetric(value: unknown) {
    if (typeof value !== 'string') return;
    this.metric = value;
    this.view = value === 'Profit per Style' ? 'Styles' : 'Months';
    this.refresh();
  }
  toggleReview() {
    this.reviewOnly = !this.reviewOnly;
    this.refresh();
  }
  toggleReverse() {
    this.reverse = !this.reverse;
    this.refresh();
  }
  toggle(section: string) {
    if (this.collapsed.has(section)) this.collapsed.delete(section);
    else this.collapsed.add(section);
    this.refresh();
  }
  openDialog(value: NonNullable<typeof this.dialog>) {
    if (!this.dialog)
      this.returnFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    this.dialog = value;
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
  showBrand(brand: Brand) {
    this.activeId = brand.id;
    this.openDialog('details');
  }
  edit(brand?: Brand, fromView = false) {
    this.activeId = brand?.id;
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
  setCall(value: string) {
    const brand = this.current;
    if (!brand || brand.decision === value) return;
    const previous = brand.decision;
    brand.decision = value;
    this.refresh();
    this.changeDetector.detectChanges();
    this.report(`Buy call set to ${value}.`, () => {
      brand.decision = previous;
    });
  }
  save(draft: BrandDraft) {
    const brand = this.current;
    if (brand) {
      const previous = structuredClone(brand);
      Object.assign(brand, brandDraftValues(draft));
      this.refresh();
      this.report('Brand saved.', () => Object.assign(brand, previous));
      if (this.fromView) this.openDialog('details');
      else this.closeDialog();
    } else {
      const created = createBrand(draft, this.brands);
      this.brands.push(created);
      this.activeId = created.id;
      this.refresh();
      this.openDialog('details');
      this.report('Brand created.', () => {
        const index = this.brands.indexOf(created);
        if (index >= 0) this.brands.splice(index, 1);
      });
    }
  }
  remove() {
    const brand = this.current;
    if (!brand) return;
    const index = this.brands.indexOf(brand);
    this.brands.splice(index, 1);
    this.closeDialog();
    this.refresh();
    this.report(`${brand.label} deleted.`, () =>
      this.brands.splice(Math.min(index, this.brands.length), 0, brand),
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
    await plugin?.export({ workbookName: 'brand-scorecard' });
  }
}
