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
import { createToaster } from '@revolist/ui/toaster';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  RowChartHoverPlugin,
  createCategoryRowHoverLink,
} from '@revolist/revogrid-pro';
import type { createLollipopChart } from '@revolist/charts/lollipop';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  initialSlos,
  projectReliability,
  type Slo,
  type SloDraft,
  type ViewRow,
  type ReliabilitySort,
} from '../reliability-model';
import { createReliabilityColumns } from '../reliability-columns';
import {
  reliabilityPlugins,
  reliabilityColumnTypes,
  reliabilityColumnDialog,
  reliabilityColumnMenu,
  reliabilityTabCountClass,
  reliabilityScopes,
  reliabilityTeams,
  reliabilityWindows,
} from '../reliability-config';
import { ReliabilityChartAngular } from './reliability-chart.angular';
import { ReliabilityDetailsAngular } from './reliability-details.angular';
import { ReliabilityEditFormAngular } from './reliability-form.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
type Chart = Awaited<ReturnType<typeof createLollipopChart>>;
@Component({
  selector: 'reliability-index-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    RevoGrid,
    ReliabilityChartAngular,
    ReliabilityDetailsAngular,
    ReliabilityEditFormAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: ` <section
    #root
    class="demo-shell workbench workbench--reliability-index"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row"><h1>Service Health</h1></div>
        <p>
          {{ projection.all.length }} SLOs • {{ exhausted }} exhausted •
          {{ paging }} paging
        </p>
      </div>
      <button rvControl
        class="demo-shell__add rv-btn rv-btn-primary"
        aria-label="New SLO"
        (click)="edit()"
        [innerHTML]="plus"
      ></button>
    </header>
    <div class="workbench-summary">
      <rv-ui
        component="Tabs"
        [props]="{
          className: 'reliability-tabs rv-tabs--underline',
          countClassName: tabCountClass,
          options: tabs,
          value: tab,
          ariaLabel: 'Reliability status',
        }"
        (valueChange)="setTab($event)"
      />
    </div>
    <div class="demo-shell__body">
      <div class="workbench-toolbar">
        <rv-ui
          component="SearchActionBar"
          [props]="{
            value: query,
            'aria-label': 'Search SLOs',
            placeholder: 'Search SLOs',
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
        <div class="workbench-toolbar-spacer"></div>
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: scopes,
            config: config('Measure at objective'),
            value: scope,
          }"
          (valueChange)="setScope($event)"
        />
        <div class="reliability-windows">
          <rv-ui
            component="SegmentedSwitch"
            [props]="{
              value: windowValue,
              role: 'group',
              ariaLabel: 'Rolling window',
              options: windows,
            }"
            (valueChange)="setWindow($event)"
          />
        </div>
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: teams,
            config: config('Team'),
            value: team,
          }"
          (valueChange)="setTeam($event)"
        />
      </div>
      <rv-ui
        component="Toaster"
        [props]="{ toaster: toaster, position: 'top-center', visibleCount: 3 }"
      />
      <div class="reliability-grid-shell">
        <revo-grid
          #gridRef
          class="workbench-grid cell-border"
          theme="compact"
          [rowSize]="52"
          [frameSize]="2"
          [columns]="columns"
          [columnTypes]="columnTypes"
          [source]="visible"
          [plugins]="plugins"
          [rowChartHover]="rowHover"
          [columnDialog]="columnDialog"
          [dataGridContextMenu]="columnMenu"
          [stretch]="0"
          style="--revo-grid-header-height: 32px"
          [readonly]="true"
          [hideAttribution]="true"
        ></revo-grid>
        <reliability-chart
          [rows]="visible"
          [selectedId]="selectedId"
          [onChartHover]="hoverLink.onChartHover"
          (chartReady)="activeChart = $event"
          (select)="setSelected($event)"
          (details)="showDetails($event)"
        />
      </div>
    </div>
    <dialog
      #dialogElement
      class="workbench-dialog job-native-dialog"
      [attr.aria-label]="dialogLabel"
      (cancel)="cancelDialog($event)"
      (close)="closeDialog()"
    >
      <reliability-details
        *ngIf="dialog === 'details' && activeRow"
        [row]="$any(activeRow)"
        (close)="closeDialog()"
        (edit)="edit($event)"
        (remove)="openDialog('delete')"
      />
      <reliability-edit-form
        *ngIf="dialog === 'edit'"
        [row]="activeRow"
        (save)="save($event)"
        (cancel)="closeDialog()"
      />
      <ng-container *ngIf="dialog === 'delete' && activeRow"
        ><h2>Delete SLO?</h2>
        <p>Delete {{ activeRow.name }}?</p>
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
export class ReliabilityIndexAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { static: true, read: ElementRef })
  gridRef!: ElementRef<HTMLRevoGridElement>;
  @ViewChild('columnsButton') columnsButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  readonly plus = plusIcon;
  readonly plugins = reliabilityPlugins;
  readonly columnTypes = reliabilityColumnTypes;
  readonly columnMenu = reliabilityColumnMenu;
  readonly toaster = createToaster();
  readonly tabCountClass =
    reliabilityTabCountClass;
  readonly scopes = reliabilityScopes.map((value) => ({ value, label: value }));
  readonly teams = ['All teams', ...reliabilityTeams].map((value) => ({
    value,
    label: value,
  }));
  readonly windows = reliabilityWindows.map((value) => ({
    value,
    label: value,
  }));
  data: Slo[] = structuredClone(initialSlos);
  scope = 'Own objective';
  team = 'All teams';
  windowValue = 'Own';
  query = '';
  tab: 'All' | ViewRow['status'] = 'All';
  sort: ReliabilitySort = 'triage';
  ascending = true;
  selectedId = '';
  activeId?: string;
  dialog: 'details' | 'edit' | 'delete' | null = null;
  activeChart?: Chart;
  columnDialog = { ...reliabilityColumnDialog, theme: 'light' };
  projection = this.project();
  visible = this.copyVisible();
  readonly hoverLink = createCategoryRowHoverLink({
    getChart: () => this.activeChart,
    getRowPlugin: async () =>
      (await this.gridRef?.nativeElement.getPlugins())?.find(
        (plugin) => plugin instanceof RowChartHoverPlugin,
      ),
    highlightChartOnChartHover: true,
  });
  readonly rowHover = { key: 'id', onHover: this.hoverLink.onRowHover };
  readonly columns = createReliabilityColumns({
    sortBy: (key) => this.zone.run(() => this.sortBy(key)),
    showDetails: (row) => this.zone.run(() => this.showDetails(row)),
    getMeasurement: () => ({
      scope: this.scope,
      windowValue: this.windowValue,
    }),
  });
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.zone.run(() => this.closeDialog()),
  };
  readonly deleteAction = {
    label: 'Delete',
    variant: 'danger',
    onClick: () => this.zone.run(() => this.remove()),
  };
  private stopTheme?: () => void;
  private returnFocus: HTMLElement | null = null;
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {
    this.selectedId = this.visible[0]?.id ?? '';
  }
  readonly config = dropdownConfig;
  get activeRow() {
    return this.projection.all.find((row) => row.id === this.activeId);
  }
  get exhausted() {
    return this.projection.all.filter((row) => row.status === 'Exhausted')
      .length;
  }
  get paging() {
    return this.projection.all.filter((row) => row.alert === 'Paging').length;
  }
  get tabs() {
    return (['All', 'Exhausted', 'At Risk', 'Healthy'] as const).map(
      (name) => ({
        value: name,
        label: name,
        count:
          name === 'All'
            ? this.projection.all.length
            : this.projection.all.filter((row) => row.status === name).length,
      }),
    );
  }
  get dialogLabel() {
    return this.dialog === 'edit'
      ? this.activeRow
        ? 'Edit SLO'
        : 'New SLO'
      : this.dialog === 'delete'
        ? 'Delete SLO?'
        : this.activeRow?.name;
  }
  ngAfterViewInit() {
    applyDemoChartColors(this.root.nativeElement);
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.columnDialog = {
          ...reliabilityColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.changeDetector.markForCheck();
      }),
    );
  }
  ngOnDestroy() {
    this.stopTheme?.();
    this.hoverLink.destroy();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private project() {
    return projectReliability({
      data: this.data,
      scope: this.scope,
      team: this.team,
      windowValue: this.windowValue,
      query: this.query.trim().toLowerCase(),
      tab: this.tab,
      sort: this.sort,
      ascending: this.ascending,
    });
  }
  private copyVisible() {
    return this.projection.visible.map((row) => ({
      ...row,
      trend: [...row.trend],
    }));
  }
  private refresh() {
    this.projection = this.project();
    this.visible = this.copyVisible();
    this.hoverLink.reset();
    if (!this.visible.some((row) => row.id === this.selectedId))
      this.selectedId = this.visible[0]?.id ?? '';
    this.changeDetector.markForCheck();
  }
  setScope(value: unknown) {
    if (typeof value === 'string') {
      this.scope = value;
      this.refresh();
    }
  }
  setTeam(value: unknown) {
    if (typeof value === 'string') {
      this.team = value;
      this.refresh();
    }
  }
  setWindow(value: unknown) {
    if (typeof value === 'string') {
      this.windowValue = value;
      this.refresh();
    }
  }
  setQuery(value: unknown) {
    if (typeof value === 'string') {
      this.query = value;
      this.refresh();
    }
  }
  setTab(value: unknown) {
    if (
      value === 'All' ||
      value === 'Exhausted' ||
      value === 'At Risk' ||
      value === 'Healthy'
    ) {
      this.tab = value;
      this.refresh();
    }
  }
  setSelected(id: string) {
    this.selectedId = id;
    this.changeDetector.markForCheck();
  }
  sortBy(key: ReliabilitySort) {
    if (this.sort === key) this.ascending = !this.ascending;
    else {
      this.sort = key;
      this.ascending = true;
    }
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
    this.changeDetector.markForCheck();
  }
  cancelDialog(event: Event) {
    event.preventDefault();
    this.closeDialog();
  }
  showDetails(row: ViewRow) {
    this.selectedId = row.id;
    this.activeId = row.id;
    this.openDialog('details');
  }
  edit(row?: Slo) {
    this.activeId = row?.id;
    this.openDialog('edit');
  }
  save(draft: SloDraft) {
    if (
      !draft.name.trim() ||
      !draft.service.trim() ||
      !Number.isFinite(draft.objective) ||
      draft.objective < 90 ||
      draft.objective >= 100
    )
      return;
    const active = this.data.find((item) => item.id === this.activeId),
      values = {
        ...draft,
        name: draft.name.trim(),
        service: draft.service.trim(),
      };
    const row: Slo = active
      ? { ...active, ...values }
      : {
          ...values,
          id: `slo-${Date.now()}`,
          budget: 100,
          days: 0,
          alert: 'Quiet',
          kind: 'Availability',
          trend: Array(30).fill(100),
        };
    this.data = active
      ? this.data.map((item) => (item.id === active.id ? row : item))
      : [...this.data, row];
    this.closeDialog();
    this.refresh();
    this.toaster.show({
      title: active ? 'SLO updated.' : 'SLO created.',
      tone: 'success',
    });
  }
  remove() {
    const index = this.data.findIndex((item) => item.id === this.activeId);
    if (index < 0) return;
    const row = this.data[index];
    this.data = this.data.filter((item) => item.id !== row.id);
    this.closeDialog();
    this.refresh();
    this.toaster.show({
      title: `${row.name} deleted.`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          this.zone.run(() => {
            const next = [...this.data];
            next.splice(Math.min(index, next.length), 0, row);
            this.data = next;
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
      await plugin?.export({ workbookName: 'reliability-index' });
    } catch {
      this.toaster.show({
        title: 'The workbook could not be exported.',
        tone: 'error',
      });
    }
  }
}
