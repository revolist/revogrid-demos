import { UiControlDirective } from '@revolist/ui/angular-control';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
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
import { badgeClassName } from '@revolist/ui/native';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import compactIcon from '@fortawesome/fontawesome-free/svgs/solid/bars.svg?raw';
import comfortableIcon from '@fortawesome/fontawesome-free/svgs/solid/table-list.svg?raw';
import { createWorkbenchFormHost } from '../../../shared/workbench-form-host';
import { createBudgetController } from '../budget-controller';
import type { projectBudgetRows } from '../budget-projection';
import { mountBudgetSummary } from '../budget-summary';
import { mountBudgetBulk } from '../budget-bulk';
import { createBudgetScheduleType } from '../budget-columns';
import {
  budgetPlugins,
  budgetColumnTypes,
  budgetSelection,
  budgetSelectionColumn,
  budgetColumnDialog,
  budgetColumnMenu,
} from '../budget-config';
import type { BudgetSortKey } from '../budget-sort';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
@Component({
  selector: 'project-budget-angular',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent, UiSlotDirective, RevoGrid],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: ` <section
    #root
    class="demo-shell workbench workbench--project-budget"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <h1>Project Budget Tracker</h1>
        <p>Community studio buildout</p>
      </div>
      <button rvControl
        class="demo-shell__add rv-btn rv-btn-primary"
        aria-label="Add Line"
        (click)="controller?.dialogs?.edit()"
        [innerHTML]="plusIcon"
      ></button>
    </header>
    <div #summaryHost class="workbench-stats budget-compact-metrics"></div>
    <div class="demo-shell__body">
      <div #toolbar class="workbench-toolbar">
        <div class="budget-filters">
          <button rvControl
            *ngFor="let item of filters"
            class="rv-btn"
            [attr.data-budget-status]="item.value"
            [attr.aria-pressed]="filter === item.value"
            [attr.aria-label]="
              item.label +
              ', ' +
              (projection?.counts?.[item.value] || 0) +
              ' lines'
            "
            (click)="setFilter(item.value)"
          >
            {{ item.label
            }}<span aria-hidden="true" [class]="badgeClass">{{
              projection?.counts?.[item.value] || 0
            }}</span>
          </button>
        </div>
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: groupOptions,
            value: groupBy,
            config: config('Group lines by'),
          }"
          (valueChange)="setGroup($event)"
        /><span class="workbench-spacer"></span>
        <div #searchHost>
          <rv-ui
            component="SearchActionBar"
            [props]="{
              value: query,
              'aria-label': 'Search',
              placeholder: 'Line, vendor or person…',
              type: 'search',
            }"
            (valueChange)="setQuery($event)"
          >
            <ng-template rvUiSlot="actions">
              <rv-ui
                component="Dropdown"
                [props]="{
                  className: 'rv-select budget-filter-mobile',
                  source: statusOptions,
                  value: filter,
                  config: config('Budget status'),
                }"
                (valueChange)="setFilter($event)"
              /><button rvControl
                class="rv-btn budget-density"
                aria-label="Compact rows"
                [attr.aria-pressed]="rowSize === 41"
                (click)="rowSize = 41"
                [innerHTML]="compactIcon"
              ></button
              ><button rvControl
                class="rv-btn budget-density"
                aria-label="Comfortable rows"
                [attr.aria-pressed]="rowSize === 54"
                (click)="rowSize = 54"
                [innerHTML]="comfortableIcon"
              ></button
              ><button rvControl
                #columnsButton
                class="rv-btn workbench-icon"
                data-icon="columns"
                aria-label="Columns"
                (click)="showColumns()"
              >
                Columns</button
              ><button rvControl
                class="rv-btn workbench-icon"
                data-icon="download"
                aria-label="Export XLSX"
                (click)="exportGrid()"
              >
                Export XLSX
              </button>
            </ng-template>
          </rv-ui>
        </div>
      </div>
      <div #bulkHost class="campaign-bulk-host" hidden></div>
      <revo-grid
        *ngIf="gridReady && projection"
        #gridRef
        class="workbench-grid cell-border"
        theme="compact"
        [rowSize]="rowSize"
        [frameSize]="2"
        [columns]="columns"
        [source]="projection.grouped"
        [pinnedBottomSource]="pinned"
        [plugins]="plugins"
        [tree]="projection.tree"
        [columnTypes]="columnTypes"
        [keyedRowSelection]="selection"
        [columnDialog]="columnDialog"
        [dataGridContextMenu]="menu"
        [readonly]="true"
        [hideAttribution]="true"
        style="--revo-grid-header-height:32px"
      ></revo-grid>
    </div>
    <dialog
      #dialog
      class="workbench-dialog scale-drawer"
      aria-labelledby="workbench-dialog-title"
    ></dialog>
  </section>`,
})
export class ProjectBudgetAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { read: ElementRef })
  grid?: ElementRef<HTMLRevoGridElement>;
  @ViewChild('summaryHost', { static: true })
  summaryHost!: ElementRef<HTMLElement>;
  @ViewChild('toolbar', { static: true }) toolbar!: ElementRef<HTMLElement>;
  @ViewChild('bulkHost', { static: true }) bulkHost!: ElementRef<HTMLElement>;
  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('columnsButton', { static: true })
  columnsButton!: ElementRef<HTMLButtonElement>;
  @ViewChild('searchHost', { static: true })
  searchHost!: ElementRef<HTMLElement>;
  readonly plusIcon = plusIcon;
  readonly compactIcon = compactIcon;
  readonly comfortableIcon = comfortableIcon;
  readonly badgeClass =
    badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
    ' demo-inline-badge';
  readonly filters = [
    { label: 'All', value: 'All lines' },
    { label: 'Over', value: 'Over budget' },
    { label: 'Under', value: 'Within budget' },
    { label: 'Late', value: 'Late' },
  ];
  readonly statusOptions = [
    { value: 'All lines', label: 'All' },
    { value: 'Over budget', label: 'Over' },
    { value: 'Within budget', label: 'Under' },
    { value: 'Late', label: 'Late' },
    { value: 'Decision open', label: 'Decision open' },
  ];
  readonly groupOptions = ['Workstream', 'Vendor'].map((value) => ({
    value,
    label: value,
  }));
  readonly plugins = budgetPlugins;
  readonly columnTypes = {
    ...budgetColumnTypes,
    budgetSchedule: createBudgetScheduleType(),
  };
  readonly selection = budgetSelection;
  readonly columnDialog = budgetColumnDialog;
  readonly toaster = createToaster();
  readonly toastHost = document.createElement('div');
  private toastView?: ReturnType<typeof mountToaster>;
  private form?: ReturnType<typeof createWorkbenchFormHost>;
  private summaryView?: ReturnType<typeof mountBudgetSummary>;
  private bulk?: ReturnType<typeof mountBudgetBulk>;
  private observer?: MutationObserver;
  private viewport?: MediaQueryList;
  controller?: ReturnType<typeof createBudgetController>;
  projection?: ReturnType<typeof projectBudgetRows>;
  columns: any[] = [];
  pinned: any[] = [];
  gridReady = false;
  query = '';
  filter = 'All lines';
  groupBy = 'Workstream';
  rowSize = 41;
  compact = window.matchMedia('(max-width: 650px)').matches;
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
  ) {}
  readonly config = dropdownConfig;
  readonly menu = {
    ...budgetColumnMenu,
    commandHandlers: {
      ...budgetColumnMenu.commandHandlers,
      ...Object.fromEntries(
        (
          [
            ['column.sortAscending', 1],
            ['column.sortDescending', -1],
            ['column.clearSort', null],
          ] as const
        ).map(([id, direction]) => [
          id,
          async (context: any) => {
            const column = context.column;
            if (!column) return;
            if (
              ['budget', 'actual', 'spent', 'forecast', 'delta'].includes(
                String(column.prop),
              )
            )
              this.zone.run(() =>
                this.controller?.setSorting(
                  column.prop as BudgetSortKey,
                  direction,
                ),
              );
            else
              await this.grid?.nativeElement.updateColumnSorting(
                column,
                direction === 1 ? 'asc' : direction === -1 ? 'desc' : undefined,
                false,
              );
          },
        ]),
      ),
    },
  };
  report = (message: string, undo?: () => void) => {
    this.toaster.show({
      title: message,
      tone: 'success',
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
  };
  refresh = () =>
    this.zone.run(() => {
      if (!this.controller) return;
      const projection = this.controller.projection;
      this.projection = projection;
      const items = this.controller.columns;
      this.columns = [
        budgetSelectionColumn,
        ...(this.compact && items.length
          ? [{ ...items[0], size: 210 }, ...items.slice(1)]
          : items),
      ];
      this.pinned = projection.grouped.length
        ? [{ label: 'Total', total: true, ...projection.summary }]
        : [];
      this.summaryView?.update(
        projection.visible,
        projection.summary,
        this.controller.state.reserve,
      );
      this.bulk?.update();
      this.detector.markForCheck();
      queueMicrotask(() => void this.grid?.nativeElement.refresh('all'));
    });
  setFilter(value: unknown) {
    this.filter = String(value);
    this.controller?.setFilter(this.filter);
  }
  setGroup(value: unknown) {
    this.groupBy = String(value);
    this.controller?.setGroupBy(this.groupBy);
  }
  setQuery(value: unknown) {
    this.query = String(value);
    this.controller?.setQuery(this.query);
  }
  async showColumns() {
    const plugin = (await this.grid?.nativeElement.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    plugin?.toggle(this.columnsButton.nativeElement);
  }
  async exportGrid() {
    const plugin = (await this.grid?.nativeElement.getPlugins())?.find(
      (item) => item instanceof ExportExcelPlugin,
    );
    await plugin?.export({ workbookName: 'project-budget' });
  }
  private resize = () =>
    this.zone.run(() => {
      this.compact = this.viewport?.matches ?? false;
      this.refresh();
      this.detector.detectChanges();
    });
  private shortcut = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (
      event.key !== '/' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      target?.isContentEditable ||
      target?.matches('input,textarea,select')
    )
      return;
    event.preventDefault();
    this.searchHost.nativeElement
      .querySelector<HTMLInputElement>('input')
      ?.focus();
  };
  ngAfterViewInit() {
    applyDemoChartColors(this.root.nativeElement);
    this.toastHost.className = 'workbench-toast-host';
    this.root.nativeElement.append(this.toastHost);
    this.toastView = mountToaster(this.toastHost, {
      toaster: this.toaster,
      position: 'top-center',
      visibleCount: 1,
    });
    this.form = createWorkbenchFormHost(this.dialog.nativeElement, (open) =>
      (open ? this.dialog.nativeElement : this.root.nativeElement).append(
        this.toastHost,
      ),
    );
    this.controller = createBudgetController(
      { form: this.form.form, report: this.report },
      this.refresh,
    );
    this.summaryView = mountBudgetSummary(
      this.summaryHost.nativeElement,
      new URLSearchParams(location.search).get('compactMetrics') !== '0',
    );
    this.gridReady = true;
    this.refresh();
    this.detector.detectChanges();
    this.viewport = window.matchMedia('(max-width: 650px)');
    this.resize();
    this.viewport.addEventListener('change', this.resize);
    document.addEventListener('keydown', this.shortcut);
    const connect = () => {
      const instance = this.grid?.nativeElement;
      if (!instance || !this.controller) return;
      this.bulk = mountBudgetBulk({
        grid: instance,
        toolbar: this.toolbar.nativeElement,
        bulkHost: this.bulkHost.nativeElement,
        rows: this.controller.rows,
        getVisible: () => this.controller!.projection.visible,
        refresh: this.refresh,
        report: this.report,
      });
      this.observer?.disconnect();
    };
    this.observer = new MutationObserver(connect);
    this.observer.observe(this.root.nativeElement, {
      childList: true,
      subtree: true,
    });
    connect();
  }
  ngOnDestroy() {
    this.viewport?.removeEventListener('change', this.resize);
    document.removeEventListener('keydown', this.shortcut);
    this.observer?.disconnect();
    this.bulk?.destroy();
    this.summaryView?.destroy();
    this.form?.destroy();
    this.toastView?.destroy();
    this.toastHost.remove();
    this.toaster.dismiss();
  }
}
