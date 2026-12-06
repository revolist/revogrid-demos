import { UiControlDirective } from '@revolist/ui/angular-control';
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
import { createToaster } from '@revolist/ui/toaster';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  divisions,
  initial,
  type Division,
  type Disposition,
  type QualityRow,
  type Supplier,
  type Tier,
} from '../data/supplier-quality-data';
import { createSupplierColumns } from '../supplier-quality-columns';
import {
  qualityMonths,
  projectSupplierQuality,
  supplierQualitySummary,
  type QualitySortKey,
  type SupplierDraft,
} from '../supplier-quality-model';
import {
  supplierQualityPlugins,
  supplierQualityColumnTypes,
  supplierQualityColumnDialog,
  supplierQualityColumnMenu,
  supplierQualityTooltip,
  supplierQualityGroups,
  supplierQualityPeriods,
  supplierQualityDivisions,
  supplierQualityQueues,
} from '../supplier-quality-config';
import { SupplierQualityEditFormAngular } from './supplier-quality-form.angular';
import { SupplierQualityDetailsAngular } from './supplier-quality-details.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
@Component({
  selector: 'supplier-quality-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    RevoGrid,
    SupplierQualityEditFormAngular,
    SupplierQualityDetailsAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: `<section
    #root
    class="demo-shell workbench workbench--supplier-quality"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row"><h1>Supplier Quality</h1></div>
        <p>
          {{ period }} • {{ projection.current.length }} suppliers • bubbles
          sized by lot value
        </p>
      </div>
      <button rvControl
        class="demo-shell__add rv-btn rv-btn-primary"
        aria-label="Add Supplier"
        (click)="editSupplier()"
        [innerHTML]="plus"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-toolbar supplier-quality-toolbar">
        <div *ngFor="let control of controls" class="supplier-quality-filter">
          <rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: control.source,
              config: control.config,
              value: controlValue(control.label),
            }"
            (valueChange)="setControl(control.label, $event)"
          />
        </div>
        <div class="workbench-toolbar-spacer"></div>
        <rv-ui
          component="SearchActionBar"
          [props]="{
            value: query,
            'aria-label': 'Search suppliers',
            placeholder: 'Search suppliers',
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
      <div class="workbench-stats quality-summary">
        <button rvControl
          *ngFor="let item of summary"
          [class]="'quality-summary__item quality-summary__item--' + item.key"
          [attr.aria-label]="item.label + ' ' + item.value + ', sort by it'"
          [attr.aria-pressed]="sortKey === item.key"
          (click)="setSort(item.key)"
        >
          <span>{{ item.label }}</span
          ><strong>{{ item.value }}</strong
          ><small>{{ item.detail }}</small>
        </button>
      </div>
      <rv-ui
        component="Toaster"
        [props]="{ toaster: toaster, position: 'top-center', visibleCount: 3 }"
      /><revo-grid
        #gridRef
        class="workbench-grid cell-border"
        theme="compact"
        [rowSize]="56"
        [frameSize]="2"
        [columns]="columns"
        [columnTypes]="columnTypes"
        [source]="projection.rows"
        [pinnedBottomSource]="pinned"
        [plugins]="plugins"
        [rowClass]="'qualityRowClass'"
        [cellMerge]="projection.merges"
        [tooltip]="tooltip"
        [columnDialog]="columnDialog"
        [dataGridContextMenu]="columnMenu"
        [stretch]="1"
        style="--revo-grid-header-height: 48px"
        [readonly]="true"
        [hideAttribution]="true"
      ></revo-grid>
    </div>
    <dialog
      #dialogElement
      class="workbench-dialog job-native-dialog"
      [attr.aria-label]="dialogLabel"
      (cancel)="cancelDialog($event)"
      (close)="closeDialog()"
    >
      <supplier-quality-details
        *ngIf="dialog === 'details' && currentSupplier"
        [supplier]="$any(currentSupplier)"
        [period]="period"
        (close)="closeDialog()"
        (edit)="editSupplier($event)"
        (remove)="openDialog('delete')"
      />
      <supplier-quality-edit-form
        *ngIf="dialog === 'edit'"
        [supplier]="currentSupplier"
        [initialDivision]="editDivision"
        [initialTier]="editTier"
        (save)="saveSupplier($event)"
        (cancel)="closeDialog()"
      />
      <ng-container *ngIf="dialog === 'delete' && currentSupplier"
        ><h2>Delete supplier?</h2>
        <p>Delete {{ currentSupplier.name }}?</p>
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
export class SupplierQualityAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { static: true, read: ElementRef })
  gridRef!: ElementRef<HTMLRevoGridElement>;
  @ViewChild('columnsButton') columnsButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  readonly plus = plusIcon;
  readonly plugins = supplierQualityPlugins;
  readonly tooltip = supplierQualityTooltip;
  readonly columnMenu = supplierQualityColumnMenu;
  readonly toaster = createToaster();
  readonly controls = [
    { label: 'Division', values: supplierQualityDivisions },
    { label: 'Quality queue', values: supplierQualityQueues },
    { label: 'Rows', values: supplierQualityGroups },
    { label: 'Period', values: supplierQualityPeriods },
  ].map((control) => ({
    label: control.label,
    source: control.values.map((value) => ({ value, label: value })),
    config: {
      ariaLabel: control.label,
      topLayer: true,
      nativeTabNavigation: true,
    },
  }));
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.zone.run(() => this.closeDialog()),
  };
  readonly deleteAction = {
    label: 'Delete',
    variant: 'danger',
    onClick: () => this.zone.run(() => this.deleteSupplier()),
  };
  suppliers: Supplier[] = structuredClone(initial);
  groupMode = 'Suppliers';
  period = 'Last 12 months';
  divisionFilter = 'All Divisions';
  exceptions = 'All suppliers';
  query = '';
  expandedDivisions = new Set<Division>(divisions);
  closedTiers = new Set<string>();
  highlight?: Disposition;
  sortKey?: QualitySortKey;
  descending = true;
  dialog: 'details' | 'edit' | 'delete' | null = null;
  activeId?: number;
  editDivision: Division = 'Electronics';
  editTier: Tier = 'Trial';
  columnDialog = { ...supplierQualityColumnDialog, theme: 'light' };
  projection = this.project();
  summary = supplierQualitySummary(
    this.projection.current,
    qualityMonths(this.period),
  );
  pinned = [this.projection.totalRow];
  private definitions = this.makeColumns();
  columns = this.definitions.columns;
  columnTypes = {
    ...supplierQualityColumnTypes,
    ...this.definitions.columnTypes,
  };
  private stopTheme?: () => void;
  private returnFocus: HTMLElement | null = null;
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  get currentSupplier() {
    return this.suppliers.find((item) => item.id === this.activeId);
  }
  get dialogLabel() {
    return this.dialog === 'edit'
      ? this.currentSupplier
        ? 'Edit Supplier'
        : 'New Supplier'
      : this.dialog === 'delete'
        ? 'Delete supplier?'
        : this.currentSupplier?.name;
  }
  ngAfterViewInit() {
    applyDemoChartColors(this.root.nativeElement);
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.columnDialog = {
          ...supplierQualityColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.changeDetector.markForCheck();
      }),
    );
  }
  ngOnDestroy() {
    this.stopTheme?.();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private project() {
    return projectSupplierQuality({
      suppliers: this.suppliers,
      period: this.period,
      divisionFilter: this.divisionFilter,
      exceptions: this.exceptions,
      query: this.query.trim().toLowerCase(),
      groupMode: this.groupMode,
      expandedDivisions: this.expandedDivisions,
      closedTiers: this.closedTiers,
      highlight: this.highlight,
      sortKey: this.sortKey,
      descending: this.descending,
    });
  }
  private refresh() {
    this.projection = this.project();
    this.summary = supplierQualitySummary(
      this.projection.current,
      qualityMonths(this.period),
    );
    this.pinned = [this.projection.totalRow];
    this.changeDetector.markForCheck();
  }
  private makeColumns() {
    return createSupplierColumns({
      period: () => this.period,
      groupMode: () => this.groupMode,
      expandedDivisions: () => this.expandedDivisions,
      highlight: () => this.highlight,
      toggleHighlight: (key) =>
        this.zone.run(() => {
          this.highlight = this.highlight === key ? undefined : key;
          this.refresh();
        }),
      toggleDivision: (division) =>
        this.zone.run(() => this.toggleDivision(division)),
      toggleTier: (row) => this.zone.run(() => this.toggleTier(row)),
      showSupplier: (supplier) =>
        this.zone.run(() => this.showSupplier(supplier)),
      editSupplier: (supplier, division, tier) =>
        this.zone.run(() => this.editSupplier(supplier, division, tier)),
    });
  }
  controlValue(label: string) {
    return label === 'Division'
      ? this.divisionFilter
      : label === 'Rows'
        ? this.groupMode
        : label === 'Period'
          ? this.period
          : this.exceptions;
  }
  setControl(label: string, value: unknown) {
    if (typeof value !== 'string') return;
    if (label === 'Division') this.divisionFilter = value;
    else if (label === 'Rows') this.groupMode = value;
    else if (label === 'Period') this.period = value;
    else this.exceptions = value;
    this.refresh();
  }
  setQuery(value: unknown) {
    if (typeof value === 'string') {
      this.query = value;
      this.refresh();
    }
  }
  setSort(key: QualitySortKey) {
    if (this.sortKey === key) this.descending = !this.descending;
    else {
      this.sortKey = key;
      this.descending = true;
    }
    this.refresh();
  }
  toggleDivision(division: Division) {
    const next = new Set(this.expandedDivisions);
    if (this.groupMode === 'Divisions') {
      this.groupMode = 'Tiers';
      next.add(division);
    } else if (next.has(division)) next.delete(division);
    else next.add(division);
    this.expandedDivisions = next;
    this.refresh();
  }
  toggleTier(row: QualityRow) {
    if (!row.tier) return;
    const key = `${row.division}:${row.tier}`;
    const next = new Set(this.closedTiers);
    if (this.groupMode !== 'Suppliers') {
      this.groupMode = 'Suppliers';
      next.delete(key);
    } else if (next.has(key)) next.delete(key);
    else next.add(key);
    this.closedTiers = next;
    this.refresh();
  }
  openDialog(value: NonNullable<typeof this.dialog>) {
    if (!this.dialog)
      this.returnFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    this.dialog = value;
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
  showSupplier(supplier: Supplier) {
    this.activeId = supplier.id;
    this.openDialog('details');
  }
  editSupplier(
    supplier?: Supplier,
    division: Division = 'Electronics',
    tier: Tier = 'Trial',
  ) {
    this.activeId = supplier?.id;
    this.editDivision = division;
    this.editTier = tier;
    this.openDialog('edit');
  }
  saveSupplier(draft: SupplierDraft) {
    if (!draft.name.trim()) return;
    const active = this.currentSupplier;
    const updated: Supplier = active
      ? { ...active, ...draft, name: draft.name.trim() }
      : {
          ...draft,
          name: draft.name.trim(),
          id: Math.max(-1, ...this.suppliers.map((item) => item.id)) + 1,
          lots: [],
        };
    this.suppliers = active
      ? this.suppliers.map((item) => (item.id === active.id ? updated : item))
      : [...this.suppliers, updated];
    this.expandedDivisions = new Set([
      ...this.expandedDivisions,
      draft.division,
    ]);
    this.closedTiers = new Set(this.closedTiers);
    this.closedTiers.delete(`${draft.division}:${draft.tier}`);
    this.refresh();
    this.closeDialog();
    this.toaster.show({
      title: active ? 'Supplier updated.' : 'Supplier added.',
      tone: 'success',
    });
  }
  deleteSupplier() {
    const supplier = this.currentSupplier;
    if (!supplier) return;
    const index = this.suppliers.findIndex((item) => item.id === supplier.id);
    if (index < 0) return;
    this.suppliers = this.suppliers.filter((item) => item.id !== supplier.id);
    this.refresh();
    this.closeDialog();
    this.toaster.show({
      title: `${supplier.name} deleted.`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          this.zone.run(() => {
            const next = [...this.suppliers];
            next.splice(Math.min(index, next.length), 0, supplier);
            this.suppliers = next;
            this.refresh();
          }),
      },
    });
  }
  async showColumns() {
    const plugin = (await this.gridRef.nativeElement.getPlugins()).find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (this.columnsButton) plugin?.toggle(this.columnsButton.nativeElement);
  }
  async exportGrid() {
    try {
      const plugin = (await this.gridRef.nativeElement.getPlugins()).find(
        (item) => item instanceof ExportExcelPlugin,
      );
      await plugin?.export({ workbookName: 'supplier-quality' });
    } catch {
      this.toaster.show({
        title: 'The workbook could not be exported.',
        tone: 'error',
      });
    }
  }
}
