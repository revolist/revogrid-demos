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
import { ExportExcelPlugin } from '@revolist/revogrid-pro';
import type { DataType } from '@revolist/revogrid';
import { stretchedColumnWidth } from '../../../../../composables/column-stretch';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { number } from '../../../shared/workbench-values';
import {
  cohortPlugins,
  cohortColumnDialog,
  createCohortColumnMenu,
  cohortChoices,
  cohortRiskChoices,
  cohortGroupingChoices,
  cohortDropdown,
} from '../cohort-config';
import { createCohortColumns } from '../cohort-columns';
import { bindCohortTooltip } from '../cohort-tooltip';
import {
  signals,
  cardiology,
  outcomes,
  stageNames,
  projectCohorts,
  summarizeCohorts,
  type CohortGrouping,
} from '../cohort-model';
import type { CohortSortKey } from '../cohort-sort';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../styles/cohort-framework.scss';

@Component({
  selector: 'patient-access-angular',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent, UiSlotDirective, RevoGrid],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: `
    <section #root class="demo-shell workbench workbench--patient-cohorts">
      <header class="demo-shell__heading workbench-heading">
        <div>
          <div class="workbench-header-title-row"><h1>Patient Access</h1></div>
          <p>
            {{
              cohort === 'Preventive Care Access'
                ? 'Referral triage for high-intent heart care'
                : 'Care navigation signals for referral and appointment planning'
            }}
          </p>
        </div>
      </header>
      <div class="demo-shell__body">
        <div class="workbench-summary cohort-tab-bar">
          <rv-ui
            component="Tabs"
            [props]="{
              className: 'cohort-tabs rv-tabs--underline',
              ariaLabel: 'Cohort grouping',
              value: mode,
              options: tabOptions,
            }"
            (valueChange)="setMode($event)"
          />
        </div>
        <div class="cohort-stage-summary">
          <span
            >Answers<b>{{ format(summary.answers) }}</b></span
          ><span
            >Started care<b
              >{{ format(summary.started) }} / {{ format(summary.answers) }}</b
            ></span
          ><span class="cohort-stage-summary__hold"
            >Hold Risk<b>{{ format(summary.hold) }}</b></span
          ><span *ngIf="summary.drop as drop"
            >Largest drop<b>{{ drop.stage }} −{{ format(drop.count) }}</b></span
          >
        </div>
        <div class="workbench-toolbar">
          <div class="cohort-filter">
            <rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                source: cohortOptions.source,
                config: cohortOptions.config,
                value: cohort,
              }"
              (valueChange)="setCohort($event)"
            />
          </div>
          <div class="cohort-filter">
            <rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                source: riskOptions.source,
                config: riskOptions.config,
                value: riskFilter,
              }"
              (valueChange)="setRisk($event)"
            />
          </div>
          <div class="cohort-filter">
            <rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                source: stageOptions.source,
                config: stageOptions.config,
                value: stageFilter,
              }"
              (valueChange)="setStage($event)"
            />
          </div>
          <div class="cohort-notes">
            <rv-ui
              component="Switch"
              [props]="{
                checked: showNotes,
                label: 'Notes',
                ariaLabel: 'Toggle signal notes',
              }"
              (valueChange)="setNotes($event)"
            />
          </div>
          <div class="workbench-toolbar-spacer"></div>
          <div class="cohort-search-tools">
            <rv-ui
              component="SearchActionBar"
              [props]="{
                value: query,
                'aria-label': 'Search signals',
                placeholder: 'Search signals',
                type: 'search',
              }"
              (valueChange)="setQuery($event)"
            >
              <ng-template rvUiSlot="actions"
                ><button rvControl
                  class="rv-btn workbench-icon"
                  [attr.aria-label]="
                    projection.allExpanded
                      ? 'Collapse all groups'
                      : 'Expand all groups'
                  "
                  [title]="
                    projection.allExpanded
                      ? 'Collapse all groups'
                      : 'Expand all groups'
                  "
                  (click)="toggleAll()"
                >
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path
                      [attr.d]="
                        projection.allExpanded
                          ? 'M3 9l5-5 5 5M3 13l5-5 5 5'
                          : 'M3 3l5 5 5-5M3 7l5 5 5-5'
                      "
                    ></path>
                  </svg></button
                ><button rvControl
                  class="rv-btn workbench-icon"
                  aria-label="Export"
                  title="Export"
                  data-icon="download"
                  (click)="exportGrid()"
                >
                  Export
                </button>
              </ng-template>
            </rv-ui>
          </div>
        </div>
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
          [rowSize]="56"
          [frameSize]="2"
          [columns]="columns"
          [source]="rows"
          [pinnedBottomSource]="footer"
          [rowDefinitions]="rowDefinitions"
          [plugins]="plugins"
          [columnDialog]="columnDialog"
          [dataGridContextMenu]="columnMenu"
          [style.height.px]="gridHeight"
          style="--revo-grid-header-height: 32px"
          [readonly]="true"
          [hideAttribution]="true"
        ></revo-grid>
      </div>
      <dialog
        #dialogElement
        class="workbench-dialog"
        aria-labelledby="patient-details-title"
        (cancel)="cancelDialog($event)"
        (close)="closeDetails()"
      >
        <ng-container *ngIf="detailsOpen"
          ><h2 id="patient-details-title">Checkpoint details</h2>
          <div #detailsHost></div>
          <rv-ui
            component="DialogActionFooter"
            [props]="{
              className: 'workbench-actions',
              cancel: closeAction,
              save: false,
            }"
        /></ng-container>
      </dialog>
    </section>
  `,
})
export class PatientAccessAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { static: true, read: ElementRef })
  gridRef!: ElementRef<HTMLRevoGridElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  @ViewChild('detailsHost') detailsHost?: ElementRef<HTMLElement>;
  readonly plugins = cohortPlugins;
  readonly columnDialog = cohortColumnDialog;
  readonly cohortOptions = cohortDropdown('Cohort', cohortChoices);
  readonly riskOptions = cohortDropdown(
    'Filter by hold risk',
    cohortRiskChoices,
  );
  readonly stageOptions = cohortDropdown('Filter by largest stage drop', [
    'All stages',
    ...stageNames,
  ]);
  readonly tabOptions = cohortGroupingChoices.map((value) => ({
    value,
    label: value,
  }));
  readonly format = number;
  readonly toaster = createToaster();
  readonly closeAction = {
    label: 'Close',
    onClick: () => this.zone.run(() => this.closeDetails()),
  };
  mode: CohortGrouping = 'Intake area';
  cohort = 'Community Rehabilitation';
  riskFilter = 'All hold risk';
  stageFilter = 'All stages';
  query = '';
  showNotes = true;
  expanded = new Set(['Clinical Fit', 'Coverage Fit']);
  sort: { key: CohortSortKey; direction: 1 | -1 } | null = null;
  signalWidth = 292;
  compact = false;
  detailsOpen = false;
  projection = projectCohorts({
    signals,
    mode: this.mode,
    riskFilter: this.riskFilter,
    stageFilter: this.stageFilter,
    query: this.query,
    expanded: this.expanded,
    sort: this.sort,
  });
  summary = summarizeCohorts(this.projection.stats);
  rows: DataType[] = [];
  footer: DataType[] = [];
  rowDefinitions: {
    type: 'rgRow' | 'rowPinEnd';
    index: number;
    size: number;
  }[] = [];
  gridHeight = 32;
  columns = this.createColumns();
  readonly columnMenu = createCohortColumnMenu(
    (next) =>
      this.zone.run(() => {
        this.sort = next;
        this.columns = this.createColumns();
        this.refresh();
      }),
    () => this.gridRef?.nativeElement,
  );
  private releaseTooltip?: () => void;
  private observer?: ResizeObserver;
  private media?: MediaQueryList;
  private returnFocus: HTMLElement | null = null;
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {
    this.refresh();
  }
  get cohortSignals() {
    return this.cohort === 'Preventive Care Access' ? cardiology : signals;
  }
  ngAfterViewInit() {
    applyDemoChartColors(this.root.nativeElement);
    const grid = this.gridRef.nativeElement;
    this.releaseTooltip = bindCohortTooltip(grid);
    this.media = window.matchMedia('(max-width: 650px)');
    this.media.addEventListener('change', this.updateWidth);
    this.observer = new ResizeObserver(this.updateWidth);
    this.observer.observe(grid);
    this.updateWidth();
  }
  ngOnDestroy() {
    this.releaseTooltip?.();
    this.observer?.disconnect();
    this.media?.removeEventListener('change', this.updateWidth);
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private readonly updateWidth = () =>
    this.zone.run(() => {
      const grid = this.gridRef.nativeElement;
      this.compact = !!this.media?.matches;
      const minimum = this.compact
        ? Math.max(150, Math.min(260, grid.clientWidth - 143))
        : 292;
      const width = stretchedColumnWidth(
        grid.clientWidth,
        127 + outcomes.length * 145,
        minimum,
      );
      if (width !== this.signalWidth) {
        this.signalWidth = width;
        this.columns = this.createColumns();
      }
      this.updateLayout();
      this.changeDetector.markForCheck();
    });
  private createColumns() {
    const definitions = createCohortColumns({
      sort: () => this.sort,
      showNotes: () => this.showNotes,
      signals: () => this.cohortSignals,
      toggleGroup: (name) =>
        this.zone.run(() => {
          const next = new Set(this.expanded);
          if (next.has(name)) next.delete(name);
          else next.add(name);
          this.expanded = next;
          this.refresh();
        }),
      showDetails: (content) => this.zone.run(() => this.openDetails(content)),
    });
    return [
      { ...definitions[0], size: this.signalWidth },
      ...definitions.slice(1),
    ];
  }
  private updateLayout() {
    const rowSize = this.compact ? 84 : 56;
    this.rowDefinitions = [
      ...this.rows.map((row, index) => ({
        type: 'rgRow' as const,
        index,
        size: row.group ? 44 : rowSize,
      })),
      { type: 'rowPinEnd' as const, index: 0, size: 32 },
    ];
    this.gridHeight =
      32 +
      this.rows.reduce((sum, row) => sum + (row.group ? 44 : rowSize), 0) +
      (this.footer.length ? 32 : 0);
  }
  private refresh() {
    this.projection = projectCohorts({
      signals: this.cohortSignals,
      mode: this.mode,
      riskFilter: this.riskFilter,
      stageFilter: this.stageFilter,
      query: this.query.trim().toLowerCase(),
      expanded: this.expanded,
      sort: this.sort,
    });
    this.summary = summarizeCohorts(this.projection.stats);
    this.rows = this.projection.rows.map((row) => ({ ...row }));
    this.footer = this.projection.filtered.length
      ? [
          {
            ...this.projection.stats,
            label: 'Visible Signals',
            count: this.projection.filtered.length,
            footer: true,
          },
        ]
      : [];
    this.updateLayout();
    this.changeDetector.markForCheck();
  }
  setMode(value: unknown) {
    if (typeof value === 'string') {
      this.mode = value as CohortGrouping;
      this.expanded = new Set();
      this.refresh();
    }
  }
  setCohort(value: unknown) {
    if (typeof value === 'string') {
      this.cohort = value;
      this.expanded = new Set();
      this.refresh();
    }
  }
  setRisk(value: unknown) {
    if (typeof value === 'string') {
      this.riskFilter = value;
      this.refresh();
    }
  }
  setStage(value: unknown) {
    if (typeof value === 'string') {
      this.stageFilter = value;
      this.refresh();
    }
  }
  setQuery(value: unknown) {
    if (typeof value === 'string') {
      this.query = value;
      this.refresh();
    }
  }
  setNotes(value: unknown) {
    if (typeof value === 'boolean') {
      this.showNotes = value;
      this.columns = this.createColumns();
      this.refresh();
    }
  }
  toggleAll() {
    this.expanded = new Set(
      this.projection.allExpanded
        ? []
        : this.projection.groups.map((group) => group.name),
    );
    this.refresh();
  }
  openDetails(content: HTMLElement) {
    this.returnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    this.detailsOpen = true;
    this.changeDetector.detectChanges();
    this.detailsHost?.nativeElement.replaceChildren(content);
    if (!this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.showModal();
  }
  closeDetails() {
    if (!this.detailsOpen) return;
    this.detailsOpen = false;
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
    if (this.returnFocus?.isConnected) this.returnFocus.focus();
    this.returnFocus = null;
  }
  cancelDialog(event: Event) {
    event.preventDefault();
    this.closeDetails();
  }
  async exportGrid() {
    try {
      const plugin = (await this.gridRef.nativeElement.getPlugins()).find(
        (item) => item instanceof ExportExcelPlugin,
      );
      await plugin?.export({ workbookName: 'patient-cohorts' });
    } catch {
      this.toaster.show({
        title: 'The workbook could not be exported.',
        tone: 'error',
      });
    }
  }
}
