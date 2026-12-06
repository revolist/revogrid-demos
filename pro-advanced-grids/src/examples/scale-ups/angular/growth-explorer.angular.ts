import { UiControlDirective } from '@revolist/ui/angular-control';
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
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import { UiComponent, UiSlotDirective } from '@revolist/ui/angular';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  createDotHistogramElement,
  createSegmentedSummaryElement,
  releaseSummaryChartElement,
} from '@revolist/revogrid-pro';
import type { DataType } from '@revolist/revogrid';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import {
  applyDemoChartColors,
  demoColors,
} from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { number } from '../../../shared/workbench-values';
import {
  provinces,
  answers,
  euros,
  capital,
  createCompanies,
  type Flag,
  type Company,
} from '../data/scale-up-data';
import { provincePaths, provincePathIndex } from '../scale-up-map';
import { scoreCompany, projectScaleUps } from '../scale-up-projection';
import { createScaleColumns } from '../scale-up-columns';
import {
  scaleUpPlugins,
  scaleUpColumnTypes,
  scaleUpColumnDialog,
  scaleUpColumnMenu,
  scaleUpTooltip,
} from '../scale-up-config';
import { mountScaleSummaryAlignment } from '../scale-up-summary-alignment';
import { scaleSummary } from '../scale-up-summary';
import {
  companyDraftValues,
  createCompany,
  updateCompanyScreen,
  type CompanyDraft,
} from '../scale-up-editor';
import { CompanyEditFormAngular } from './company-form.angular';
import { CompanyDetailsAngular } from './company-details.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
@Component({
  selector: 'growth-explorer-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    RevoGrid,
    CompanyEditFormAngular,
    CompanyDetailsAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: ` <section
    #root
    class="demo-shell workbench workbench--scale-up-index"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row"><h1>Growth Explorer</h1></div>
        <p>Dutch provincial rankings and company screening for FY25</p>
      </div>
      <div class="growth-search-filters">
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: provinceOptions,
            value: province,
            config: config('Province'),
          }"
          (valueChange)="setProvince($event)"
        /><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: stageOptions,
            value: stage,
            config: config('Company view'),
          }"
          (valueChange)="setFilterStage($event)"
        />
        <button rvControl class="rv-btn" (click)="toggleAll()">
          {{
            expanded.size === provinces.length ? 'Collapse all' : 'Expand all'
          }}
        </button>
      </div>
      <rv-ui
        component="SearchActionBar"
        [props]="{
          className: 'workbench-search-tools',
          value: query,
          'aria-label': 'Search companies',
          placeholder: 'Search companies',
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
      <button rvControl
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Company"
        data-icon="plus"
        [innerHTML]="plus"
        (click)="edit()"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div #summaryHost class="workbench-stats">
        <div
          *ngFor="let item of summary; let index = index"
          [class]="
            'workbench-stat ' +
            (index === (rankBy === 'Index Score' ? 5 : 2) ? 'is-ranking' : '')
          "
        >
          <span
            >{{ item[0]
            }}<span
              *ngIf="index === (rankBy === 'Index Score' ? 5 : 2)"
              class="scale-ranking-indicator"
              >{{ rankBy === 'Growth' ? 'Growth ranking' : 'Ranking' }}</span
            ></span
          ><strong>{{ item[1] }}</strong
          ><small *ngIf="item[2] && index !== 1">{{ item[2] }}</small>
          <div *ngIf="index === 0" class="workbench-field province-rank-filter">
            <span>Rank provinces by</span
            ><rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                source: rankOptions,
                value: rankBy,
                config: config('Rank provinces by'),
              }"
              (valueChange)="setRank($event)"
            />
          </div>
        </div>
      </div>
      <revo-grid
        *ngIf="gridReady"
        #gridRef
        class="workbench-grid cell-border"
        theme="compact"
        [rowSize]="44"
        [frameSize]="2"
        [columns]="compact ? columns.compactColumns : columns.columns"
        [columnTypes]="columnTypes"
        [source]="projection.gridRows"
        [pinnedTopSource]="
          compact && projection.visible.length ? [projection.countryRow] : []
        "
        [plugins]="plugins"
        [cellMerge]="projection.ranges"
        [tooltip]="tooltip"
        [columnDialog]="columnDialog"
        [dataGridContextMenu]="columnMenu"
        [stretch]="compact ? 0 : 1"
        style="--revo-grid-header-height:32px"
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
        *ngIf="dialog === 'company' || dialog === 'edit'"
        class="scale-drawer-close"
        type="button"
        aria-label="Close"
        (click)="closeDialog()"
      >
        ×
      </button>
      <company-details
        *ngIf="dialog === 'company' && current"
        [company]="$any(current)"
        [index]="peerIndex"
        [count]="peers.length"
        [provinceRank]="projection.provinceRanks.get($any(current).province)"
        (previous)="showCompany(peers[peerIndex - 1])"
        (next)="showCompany(peers[peerIndex + 1])"
        (edit)="edit(current, true)"
        (remove)="openDialog('delete')"
        (screen)="setScreen($event.key, $event.value)"
        (stage)="setCompanyStage($event)"
      />
      <company-edit-form
        *ngIf="dialog === 'edit'"
        [company]="current"
        [companies]="companies"
        [fromView]="fromView"
        (save)="save($event)"
        (cancel)="closeDialog()"
        (back)="openDialog('company')"
      />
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
      <ng-container *ngIf="dialog === 'screen' && current && screenKey"
        ><h2>{{ screenKey }} · {{ current.label }}</h2>
        <div class="workbench-field">
          <span>{{ screenKey }}</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: answerOptions,
              value: screenValue,
              config: config(screenKey),
            }"
            (valueChange)="setScreenValue($event)"
          />
        </div>
        <rv-ui
          component="DialogActionFooter"
          [props]="{
            className: 'workbench-actions',
            cancel: cancelAction,
            save: screenAction,
          }"
      /></ng-container>
      <ng-container *ngIf="dialog === 'province' && provinceModel"
        ><h2>{{ provinceModel.province }} · province overview</h2>
        <div class="province-details">
          <div class="province-details__summary">
            <svg viewBox="0 0 84 100" aria-hidden="true">
              <path
                *ngFor="let path of provincePaths; let index = index"
                [attr.d]="path"
                [attr.class]="
                  index === provincePathIndex[provinceModel.province]
                    ? 'is-active'
                    : ''
                "
              />
            </svg>
            <div>
              <span>Index score</span
              ><strong>{{
                provinceModel.provinceScore == null
                  ? 'Not scored'
                  : formatScore(provinceModel.provinceScore)
              }}</strong
              ><small *ngIf="provinceModel.provinceScoreChange != null"
                >{{ provinceModel.provinceScoreChange >= 0 ? '+' : ''
                }}{{ formatScore(provinceModel.provinceScoreChange) }} vs prior
                year</small
              >
            </div>
          </div>
          <dl class="province-details__fields">
            <dt>Capital</dt>
            <dd>{{ capital[provinceModel.province] ?? '—' }}</dd>
            <dt>Companies</dt>
            <dd>{{ number(provinceModel.provinceCount) }}</dd>
            <dt>Revenue</dt>
            <dd>{{ euros(provinceModel.provinceRevenue) }}</dd>
            <dt>Staff</dt>
            <dd>{{ number(provinceModel.provinceStaff) }}</dd>
          </dl>
        </div>
        <rv-ui
          component="DialogActionFooter"
          [props]="{
            className: 'workbench-actions',
            cancel: closeAction,
            save: false,
          }"
      /></ng-container>
    </dialog>
  </section>`,
})
export class GrowthExplorerAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('summaryHost', { static: true })
  summaryHost!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { read: ElementRef })
  gridRef?: ElementRef<HTMLRevoGridElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  @ViewChild('columnsButton') columnsButton?: ElementRef<HTMLButtonElement>;
  readonly plus = plusIcon;
  readonly plugins = scaleUpPlugins;
  readonly columnTypes = scaleUpColumnTypes;
  readonly columnMenu = scaleUpColumnMenu;
  readonly tooltip = scaleUpTooltip;
  readonly toaster = createToaster();
  readonly provinces = provinces;
  readonly provincePaths = provincePaths;
  readonly provincePathIndex = provincePathIndex;
  readonly capital = capital;
  readonly number = number;
  readonly euros = euros;
  readonly provinceOptions = stringOptions(['All provinces', ...provinces]);
  readonly stageOptions = stringOptions([
    'All companies',
    'Shortlisted or in talks',
  ]);
  readonly rankOptions = stringOptions(['Index Score', 'Revenue', 'Growth']);
  readonly answerOptions = stringOptions(answers);
  companies = createCompanies();
  expanded = new Set<string>([provinces[0]]);
  query = '';
  province = 'All provinces';
  stage = 'All companies';
  rankBy = 'Index Score';
  compact = false;
  gridReady = false;
  dialog: 'company' | 'edit' | 'delete' | 'province' | 'screen' | null = null;
  activeId?: string;
  fromView = false;
  provinceModel?: DataType;
  screenKey?: Flag;
  screenValue = 'N/A';
  columnDialog = { ...scaleUpColumnDialog, theme: 'light' };
  projection = this.project();
  summary = scaleSummary(this.projection);
  columns = this.makeColumns();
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
  readonly screenAction = {
    label: 'Save',
    onClick: () =>
      this.zone.run(() => {
        if (this.screenKey)
          this.setScreen(this.screenKey, this.screenValue, false);
      }),
  };
  private toastHost = document.createElement('div');
  private toastView?: ReturnType<typeof mountToaster>;
  private stopTheme?: () => void;
  private viewport?: MediaQueryList;
  private alignment?: ReturnType<typeof mountScaleSummaryAlignment>;
  private returnFocus: HTMLElement | null = null;
  private chartFrame = 0;
  private resize = () =>
    this.zone.run(() => {
      this.compact = this.viewport?.matches ?? false;
      this.refresh();
    });
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
  ) {}
  readonly config = dropdownConfig;
  formatScore(value: number) {
    return Number(value).toFixed(1);
  }
  get current() {
    return this.companies.find((company) => company.id === this.activeId);
  }
  get peers() {
    const current = this.current;
    if (!current) return [];
    return this.projection.visible
      .filter((item) => item.province === current.province)
      .sort((a, b) => {
        const measure = (item: Company) =>
          this.rankBy === 'Revenue'
            ? item.revenue
            : this.rankBy === 'Growth'
              ? item.growth
              : scoreCompany(item);
        return (
          (measure(b) ?? -Infinity) - (measure(a) ?? -Infinity) ||
          a.label.localeCompare(b.label)
        );
      });
  }
  get peerIndex() {
    return Math.max(
      0,
      this.peers.findIndex((item) => item.id === this.activeId),
    );
  }
  get dialogLabel() {
    return this.dialog === 'company'
      ? this.current?.label
      : this.dialog === 'edit'
        ? this.current
          ? 'Edit Company'
          : 'Add Company'
        : this.dialog === 'province'
          ? `${this.provinceModel?.province} · province overview`
          : this.dialog === 'screen'
            ? `${this.screenKey} · ${this.current?.label}`
            : 'Delete record?';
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
    this.viewport = window.matchMedia('(max-width: 650px)');
    this.resize();
    this.gridReady = true;
    this.detector.detectChanges();
    const grid = this.gridRef?.nativeElement;
    if (grid) {
      this.alignment = mountScaleSummaryAlignment(
        grid,
        this.summaryHost.nativeElement,
      );
      this.alignment.align();
    }
    this.stopTheme = observeCurrentTheme((dark) =>
      this.zone.run(() => {
        this.columnDialog = {
          ...scaleUpColumnDialog,
          theme: dark ? 'dark' : 'light',
        };
        this.detector.markForCheck();
      }),
    );
    this.viewport.addEventListener('change', this.resize);
  }
  ngOnDestroy() {
    cancelAnimationFrame(this.chartFrame);
    this.clearCharts();
    this.alignment?.destroy();
    this.stopTheme?.();
    this.viewport?.removeEventListener('change', this.resize);
    this.toastView?.destroy();
    this.toastHost.remove();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
  private project() {
    return projectScaleUps(
      this.companies,
      this.query.trim().toLowerCase(),
      this.province,
      this.stage,
      this.rankBy,
      this.expanded,
      this.compact,
    );
  }
  private makeColumns() {
    return createScaleColumns({
      companies: this.companies,
      expanded: this.expanded,
      toggleAll: () => this.zone.run(() => this.toggleAll()),
      toggle: (province) => this.zone.run(() => this.toggle(province)),
      showCompany: (company) => this.zone.run(() => this.showCompany(company)),
      showProvince: (model) =>
        this.zone.run(() => {
          this.provinceModel = model;
          this.openDialog('province');
        }),
      edit: (company) => this.zone.run(() => this.edit(company)),
      openScreen: (company, key, value) =>
        this.zone.run(() => {
          this.activeId = company.id;
          this.screenKey = key;
          this.screenValue = value;
          this.openDialog('screen');
        }),
    });
  }
  private refresh() {
    this.projection = this.project();
    this.summary = scaleSummary(this.projection);
    this.detector.markForCheck();
    cancelAnimationFrame(this.chartFrame);
    this.chartFrame = requestAnimationFrame(() => this.renderCharts());
  }
  private clearCharts() {
    this.summaryHost.nativeElement
      .querySelectorAll('.rv-dot-histogram,.rv-segmented-summary')
      .forEach((chart) => {
        releaseSummaryChartElement(chart);
        chart.remove();
      });
  }
  private renderCharts() {
    this.clearCharts();
    const cards = [
      ...this.summaryHost.nativeElement.querySelectorAll<HTMLElement>(
        '.workbench-stat',
      ),
    ];
    this.summary.forEach(([name, , , samples, formatValue, tooltip], index) => {
      if (samples?.length)
        cards[index]?.append(
          createDotHistogramElement(document, {
            values: samples,
            label: `${name} distribution`,
            formatValue,
            tooltip,
            isHighlighted: (_value, _index, level) => level === 3,
          }),
        );
    });
    const yes = this.projection.screening.filter(
        (value) => value === 'Yes',
      ).length,
      no = this.projection.screening.filter((value) => value === 'No').length,
      missing = this.projection.screening.filter(
        (value) => value === 'N/A',
      ).length;
    cards[1]?.append(
      createSegmentedSummaryElement(document, {
        label: `Screening: Yes ${yes}, No ${no}, N/A ${missing}`,
        parts: [
          { label: 'Yes', value: yes, color: demoColors.teal },
          { label: 'N/A', value: missing, color: 'var(--rv-ui-border)' },
          { label: 'No', value: no, color: demoColors.pink },
        ],
        legendOrder: [0, 2, 1],
      }),
    );
    this.alignment?.align();
  }
  setQuery(value: unknown) {
    if (typeof value === 'string') {
      this.query = value;
      this.refresh();
    }
  }
  setProvince(value: unknown) {
    if (typeof value === 'string') {
      this.province = value;
      this.refresh();
    }
  }
  setFilterStage(value: unknown) {
    if (typeof value === 'string') {
      this.stage = value;
      this.refresh();
    }
  }
  setRank(value: unknown) {
    if (typeof value === 'string') {
      this.rankBy = value;
      this.refresh();
    }
  }
  setScreenValue(value: unknown) {
    if (typeof value === 'string') this.screenValue = value;
  }
  toggle(name: string) {
    if (this.expanded.has(name)) this.expanded.delete(name);
    else this.expanded.add(name);
    this.refresh();
  }
  toggleAll() {
    if (this.expanded.size === provinces.length) this.expanded.clear();
    else provinces.forEach((item) => this.expanded.add(item));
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
  showCompany(company: Company) {
    this.activeId = company.id;
    this.openDialog('company');
  }
  edit(company?: Company, opened = false) {
    this.activeId = company?.id;
    this.fromView = opened;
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
          }),
      },
    });
  }
  setScreen(key: Flag | 'Audited', value: string, opened = true) {
    const company = this.current;
    if (!company) return;
    const change = updateCompanyScreen(company, key, value);
    this.refresh();
    this.detector.detectChanges();
    if (!opened) this.closeDialog();
    this.report(change.message, change.undo);
  }
  setCompanyStage(value: string) {
    const company = this.current;
    if (!company) return;
    const previous = company.stage;
    company.stage = value;
    this.refresh();
    this.report(`Moved to ${value}.`, () => {
      company.stage = previous;
    });
  }
  save(draft: CompanyDraft) {
    const company = this.current;
    if (company) {
      const previous = structuredClone(company);
      Object.assign(company, companyDraftValues(draft, company));
      this.expanded.add(company.province);
      this.refresh();
      this.report('Company saved.', () => Object.assign(company, previous));
      if (this.fromView) this.openDialog('company');
      else this.closeDialog();
    } else {
      const created = createCompany(draft, this.companies);
      this.companies.push(created);
      this.expanded.add(created.province);
      this.activeId = created.id;
      this.refresh();
      this.openDialog('company');
      this.report('Company created.', () => {
        const index = this.companies.indexOf(created);
        if (index >= 0) this.companies.splice(index, 1);
      });
    }
  }
  remove() {
    const company = this.current;
    if (!company) return;
    const index = this.companies.indexOf(company);
    this.companies.splice(index, 1);
    this.closeDialog();
    this.refresh();
    this.report(`${company.label} deleted.`, () =>
      this.companies.splice(Math.min(index, this.companies.length), 0, company),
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
    await plugin?.export({ workbookName: 'growth-explorer' });
  }
}
