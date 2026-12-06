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
import {
  ActionBar as UiActionBar,
  UiComponent,
  UiSlotDirective,
} from '@revolist/ui/angular';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import {
  AdvanceFilterPlugin,
  ExportExcelPlugin,
  KeyedRowSelectionPlugin,
  compileFilterAst,
  type FilterAst,
  type FilterAstEditorHandle,
} from '@revolist/revogrid-pro';
import type { ColumnRegular } from '@revolist/revogrid';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import pauseIcon from '@fortawesome/fontawesome-free/svgs/solid/pause.svg?raw';
import downloadIcon from '@fortawesome/fontawesome-free/svgs/solid/download.svg?raw';
import trashIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { compactMoney } from '../../../shared/workbench-values';
import {
  campaignSummaryTiles,
  campaignSummaryTone,
  exportCampaignSelection,
} from '../campaign-presentation';
import { createCampaigns, type Campaign } from '../data/campaign-fixtures';
import { createCampaignColumns } from '../campaign-columns';
import {
  campaignPlugins,
  campaignSelection,
  campaignSelectionColumn,
  campaignColumnTypes,
  campaignColumnMenu,
  campaignColumnDialog,
  createCampaignFilter,
} from '../campaign-config';
import {
  projectCampaigns,
  toGridRow,
  type CampaignDraft,
} from '../campaign-model';
import { campaignPage } from '../campaign-paging';
import { CampaignDetailsAngular } from './campaign-details.angular';
import { CampaignEditFormAngular } from './campaign-form.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '@fortawesome/fontawesome-free/css/fontawesome.css';
import '@fortawesome/fontawesome-free/css/brands.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
@Component({
  selector: 'campaign-performance-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    UiActionBar,
    RevoGrid,
    CampaignDetailsAngular,
    CampaignEditFormAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: ` <section
    #root
    class="demo-shell workbench workbench--campaign-performance"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row"><h1>Ads Analytics</h1></div>
        <p>
          {{ projection.filtered.length }} campaigns •
          {{ projection.summary.live }} live in view • Sep 6 to Oct 5
        </p>
      </div>
      <button rvControl
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="New Campaign"
        data-icon="plus"
        [innerHTML]="plus"
        (click)="edit()"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-stats">
        <div
          *ngFor="let item of summary; let index = index"
          class="workbench-stat"
        >
          <span>{{ item[0] }}</span
          ><strong>{{ item[1] }}</strong
          ><small [class]="summaryTone(projection.summary, index)">{{
            item[2]
          }}</small>
        </div>
      </div>
      <div *ngIf="!selected.length" class="workbench-toolbar">
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: budgetOptions,
            value: pacing,
            config: dropdownConfig('Budget used'),
          }"
          (valueChange)="setPacing($event)"
        />
        <rv-ui
          component="SearchActionBar"
          [props]="{
            value: query,
            'aria-label': 'Search campaigns',
            placeholder: 'Search campaigns',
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
              {{ activeFilter ? 'Filter (active)' : 'Filter' }}</button
            ><button rvControl
              class="rv-btn"
              [attr.aria-pressed]="below"
              (click)="toggleBelow()"
            >
              Below target {{ projection.belowCount }}</button
            ><button rvControl
              class="rv-btn workbench-icon"
              aria-label="Export"
              data-icon="download"
              (click)="exportGrid()"
            >
              Export
            </button>
          </ng-template>
        </rv-ui>
        <span class="workbench-toolbar-spacer"></span>
      </div>
      <div *ngIf="selected.length" class="campaign-bulk-host">
        <rv-action-bar
          label="Selected campaigns"
          [count]="selected.length"
          [selectionLabel]="selectionLabel"
          [positioning]="{ mode: 'inline' }"
          [actions]="selectionActions"
          (action)="selectionCallback($event)"
          (openChange)="selectionOpen($event)"
        />
      </div>
      <div class="campaign-grid-shell">
        <revo-grid
          *ngIf="configReady"
          #gridRef
          class="workbench-grid cell-border"
          theme="compact"
          [rowSize]="51"
          [frameSize]="2"
          [columns]="gridColumns"
          [columnTypes]="columnTypes"
          [plugins]="plugins"
          [gridConfigurator]="gridConfigurator"
          [pagination]="pagination"
          [filter]="filterConfig"
          [keyedRowSelection]="selection"
          [columnDialog]="columnDialog"
          [dataGridContextMenu]="columnMenu"
          [stretch]="1"
          [resize]="true"
          style="--revo-grid-header-height: 32px"
          [readonly]="true"
          [hideAttribution]="true"
          (pagechange)="pageChanged($event)"
          (keyedrowselectionchange)="selectionChanged($event)"
          (filterastchange)="filterChanged($event)"
        ></revo-grid>
        <aside #configurator class="campaign-configurator-host"></aside>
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
        *ngIf="dialog === 'details' || dialog === 'edit'"
        type="button"
        class="scale-drawer-close"
        style="z-index:2"
        aria-label="Close"
        (click)="closeDialog()"
      >
        ×</button
      ><campaign-details
        *ngIf="dialog === 'details' && current"
        [row]="$any(detailRow)"
        (edit)="edit(current, true)"
        (pause)="pause()"
        (remove)="openDialog('delete')"
      /><campaign-edit-form
        *ngIf="dialog === 'edit'"
        [row]="current"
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
export class CampaignPerformanceAngular implements AfterViewInit, OnDestroy {
  readonly summaryTone = campaignSummaryTone;
  readonly dropdownConfig = dropdownConfig;
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('configurator', { static: true })
  configurator!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { read: ElementRef })
  gridRef?: ElementRef<HTMLRevoGridElement>;
  @ViewChild('filterButton') filterButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  readonly plus = plusIcon;
  readonly plugins = campaignPlugins;
  readonly columnTypes = campaignColumnTypes;
  readonly columnMenu = campaignColumnMenu;
  readonly selection = campaignSelection;
  readonly toaster = createToaster();
  readonly filterPopover = new PopoverController();
  rows = createCampaigns().sort((a, b) => b.spend - a.spend);
  readonly filterConfig = createCampaignFilter(this.rows);
  readonly budgetOptions = ['All budgets', '90% or more', 'Below 90%'].map(
    (value) => ({ value, label: value }),
  );
  query = '';
  pacing = 'All budgets';
  below = false;
  page = 0;
  selectedIds: string[] = [];
  activeFilter?: FilterAst;
  filterPlugin?: AdvanceFilterPlugin;
  dialog: 'details' | 'edit' | 'delete' | null = null;
  activeId?: string;
  detailRow?: Campaign;
  fromView = false;
  dark = false;
  compact = false;
  configReady = false;
  readonly columns = createCampaignColumns(this.rows, (row) =>
    this.zone.run(() => this.showCampaign(row)),
  );
  gridColumns = this.makeColumns();
  projection = this.project();
  gridRows = this.makeRows();
  pagination = this.makePagination();
  summary = this.makeSummary();
  columnDialog = { ...campaignColumnDialog, theme: 'light' };
  gridConfigurator: any;
  readonly cancelAction = {
    label: 'Cancel',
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
  private filterEditor?: FilterAstEditorHandle;
  private filterVersion = 0;
  private nextId = 1;
  private stopTheme?: () => void;
  private returnFocus: HTMLElement | null = null;
  private viewport?: MediaQueryList;
  private toastHost = document.createElement('div');
  private toastView?: ReturnType<typeof mountToaster>;
  private resize = () =>
    this.zone.run(() => {
      this.compact = this.viewport?.matches ?? false;
      this.gridColumns = this.makeColumns();
      this.changeDetector.markForCheck();
    });
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  get current() {
    return this.rows.find((row) => row.id === this.activeId);
  }
  get selected() {
    return this.rows.filter((row) => this.selectedIds.includes(row.id));
  }
  get dialogLabel() {
    return this.dialog === 'details'
      ? this.current?.label
      : this.dialog === 'edit'
        ? this.current
          ? 'Edit Campaign'
          : 'New Campaign'
        : 'Delete record?';
  }
  get selectionLabel() {
    return `${this.selected.length} selected  •  ${compactMoney(this.selected.reduce((sum, row) => sum + row.spend, 0))} spend`;
  }
  get selectionActions() {
    return [
      {
        id: 'pause',
        label: 'Pause',
        icon: pauseIcon,
        disabled: !this.selected.some(
          (row) => row.status !== 'Paused' && row.status !== 'Ended',
        ),
      },
      { id: 'export', label: 'Export', icon: downloadIcon },
      { id: 'delete', label: 'Delete', icon: trashIcon, variant: 'danger' },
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
    this.gridConfigurator = {
      mountTo: this.configurator.nativeElement,
      miniMode: true,
      areas: ['filters'],
      theme: 'light',
    };
    this.configReady = true;
    this.changeDetector.detectChanges();
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.dark = dark;
        this.columnDialog = {
          ...campaignColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.gridConfigurator = {
          ...this.gridConfigurator,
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
    this.filterVersion++;
    this.filterPopover.destroy();
    this.filterEditor?.destroy();
    this.stopTheme?.();
    this.viewport?.removeEventListener('change', this.resize);
    this.toastView?.destroy();
    this.toastHost.remove();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private makeColumns() {
    return [
      campaignSelectionColumn,
      ...(this.compact
        ? [{ ...this.columns[0], size: 160 }, ...this.columns.slice(1)]
        : this.columns),
    ];
  }
  private project() {
    const compiled =
      this.activeFilter && this.filterPlugin
        ? compileFilterAst(this.activeFilter, {
            columns: this.columns as ColumnRegular[],
            operators: this.filterPlugin.filterFunctionsIndexedByType,
          })
        : undefined;
    return projectCampaigns({
      rows: this.rows,
      query: this.query,
      pacing: this.pacing,
      belowTargetOnly: this.below,
      matchesGridFilter: (row) => !compiled || compiled.matches(toGridRow(row)),
    });
  }
  private makeRows() {
    return this.projection.filtered.map((row) =>
      toGridRow({
        ...row,
        trend: [...row.trend],
        dailySpend: [...row.dailySpend],
      }),
    );
  }
  private makePagination() {
    return {
      itemsPerPage: 10,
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
        data: campaignPage(this.gridRows, skip, take, order),
        count: this.gridRows.length,
      }),
    };
  }
  private makeSummary() {
    return campaignSummaryTiles(
      this.projection.summary,
      this.projection.filtered.length,
    );
  }
  private refresh(reset = false) {
    this.detailRow = this.current ? { ...this.current } : undefined;
    if (reset) this.page = 0;
    this.projection = this.project();
    this.gridRows = this.makeRows();
    this.pagination = this.makePagination();
    this.summary = this.makeSummary();
    this.changeDetector.markForCheck();
  }
  setPacing(value: unknown) {
    if (typeof value === 'string') {
      this.pacing = value;
      void this.clearSelection();
      this.refresh(true);
    }
  }
  setQuery(value: unknown) {
    if (typeof value === 'string') {
      this.query = value;
      this.refresh(true);
    }
  }
  toggleBelow() {
    this.below = !this.below;
    void this.clearSelection();
    this.refresh(true);
  }
  pageChanged(event: CustomEvent<{ skip: number }>) {
    this.page = event.detail.skip;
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
  showCampaign(row: Campaign) {
    this.activeId = row.id;
    this.openDialog('details');
  }
  edit(row?: Campaign, fromView = false) {
    this.activeId = row?.id;
    this.fromView = fromView;
    this.openDialog('edit');
  }
  save(draft: CampaignDraft) {
    const row = this.current;
    if (row) {
      const previous = structuredClone(row);
      Object.assign(row, draft);
      this.refresh();
      this.toaster.show({
        title: 'Campaign saved.',
        tone: 'success',
        action: {
          label: 'Undo',
          onClick: () =>
            this.zone.run(() => {
              Object.assign(row, previous);
              this.refresh();
            }),
        },
      });
      if (this.fromView) this.openDialog('details');
      else this.closeDialog();
    } else {
      const created: Campaign = {
        ...draft,
        id: `cmp_new_${this.nextId++}`,
        spend: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
        trialStarts: 0,
        previousSpend: 0,
        previousConversions: 0,
        revenue: 0,
        buyers: 0,
        trend: Array(30).fill(0),
        dailySpend: Array(30).fill(0),
        activeFrom: 30,
        activeTo: 29,
      };
      this.rows.push(created);
      this.activeId = created.id;
      this.refresh(true);
      this.openDialog('details');
      this.toaster.show({
        title: 'Campaign created.',
        tone: 'success',
        action: {
          label: 'Undo',
          onClick: () =>
            this.zone.run(() => {
              const index = this.rows.indexOf(created);
              if (index >= 0) this.rows.splice(index, 1);
              this.refresh();
            }),
        },
      });
    }
  }
  pause() {
    const row = this.current;
    if (!row) return;
    const previous = row.status;
    row.status = previous === 'Paused' ? 'Live' : 'Paused';
    this.refresh();
    this.toaster.show({
      title: `${row.label} ${row.status === 'Paused' ? 'paused' : 'resumed'}.`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          this.zone.run(() => {
            row.status = previous;
            this.refresh();
            this.changeDetector.detectChanges();
          }),
      },
    });
  }
  remove() {
    const index = this.rows.findIndex((row) => row.id === this.activeId);
    if (index < 0) return;
    const [row] = this.rows.splice(index, 1);
    this.closeDialog();
    this.refresh();
    this.toaster.show({
      title: 'Campaign deleted',
      description: row.label,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          this.zone.run(() => {
            this.rows.splice(Math.min(index, this.rows.length), 0, row);
            this.refresh();
          }),
      },
    });
  }
  selectionAction(action: string) {
    const selected = this.selected;
    if (action === 'clear') {
      void this.clearSelection();
      return;
    }
    if (action === 'export') {
      exportCampaignSelection(selected);
      return;
    }
    if (action === 'pause') {
      const changed = selected
        .filter((row) => row.status !== 'Paused' && row.status !== 'Ended')
        .map((row) => ({ row, status: row.status }));
      changed.forEach(({ row }) => (row.status = 'Paused'));
      void this.clearSelection();
      this.refresh();
      this.toaster.show({
        title: `${changed.length} campaigns paused.`,
        tone: 'success',
        action: {
          label: 'Undo',
          onClick: () =>
            this.zone.run(() => {
              changed.forEach(({ row, status }) => (row.status = status));
              this.refresh();
            }),
        },
      });
    }
    if (action === 'delete') {
      const removed = this.rows
        .map((row, index) => ({ row, index }))
        .filter(({ row }) => this.selectedIds.includes(row.id));
      for (let i = this.rows.length - 1; i >= 0; i--)
        if (this.selectedIds.includes(this.rows[i].id)) this.rows.splice(i, 1);
      void this.clearSelection();
      this.refresh();
      this.toaster.show({
        title: removed.length === 1 ? 'Campaign deleted' : 'Campaigns deleted',
        description:
          removed.length === 1
            ? removed[0].row.label
            : `${removed.length} campaigns removed.`,
        tone: 'success',
        action: {
          label: 'Undo',
          onClick: () =>
            this.zone.run(() => {
              removed.forEach(({ row, index }) =>
                this.rows.splice(Math.min(index, this.rows.length), 0, row),
              );
              this.refresh();
            }),
        },
      });
    }
  }
  async openFilters() {
    if (this.filterPopover.isOpen) {
      this.filterPopover.close();
      return;
    }
    const plugins = await this.gridRef?.nativeElement.getPlugins();
    this.filterPlugin = plugins?.find(
      (plugin) => plugin instanceof AdvanceFilterPlugin,
    );
    if (!this.filterPlugin || !this.filterButton) return;
    const host = document.createElement('div');
    host.className = 'campaign-ast-filter';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-label', 'Campaign filters');
    document.body.append(host);
    this.filterPopover.open({
      anchor: this.filterButton.nativeElement,
      content: host,
      onClose: () => {
        this.filterEditor?.destroy();
        this.filterEditor = undefined;
        host.remove();
      },
    });
    this.filterEditor = this.filterPlugin.mountFilterAstEditor(host, {
      currentProp: 'status',
      config: { presentation: { status: { preview: false } } },
      onCancel: () => this.filterPopover.close(),
    });
  }
  filterChanged(
    event: CustomEvent<{ filterAst?: FilterAst; origin?: string }>,
  ) {
    this.activeFilter = event.detail.filterAst;
    if (event.detail.origin === 'ui')
      queueMicrotask(() => this.filterPopover.close());
    this.refresh(true);
    const version = ++this.filterVersion;
    if (!this.filterPlugin)
      void this.gridRef?.nativeElement.getPlugins().then((plugins) =>
        this.zone.run(() => {
          if (version === this.filterVersion) {
            this.filterPlugin = plugins.find(
              (plugin) => plugin instanceof AdvanceFilterPlugin,
            );
            this.refresh();
          }
        }),
      );
  }
  async exportGrid() {
    try {
      const plugin = (await this.gridRef?.nativeElement.getPlugins())?.find(
        (item) => item instanceof ExportExcelPlugin,
      );
      await plugin?.export({ workbookName: 'campaign-performance' });
    } catch {
      this.toaster.show({
        title: 'The workbook could not be exported.',
        tone: 'error',
      });
    }
  }
}
