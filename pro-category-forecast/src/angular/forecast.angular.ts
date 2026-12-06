import { UiControlDirective } from '@revolist/ui/angular-control';
import { editNewForecastLine } from '../forecast-new-line-editor';
import { dropdownConfig } from '../../../composables/demo-dropdown';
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
  PopoverController,
  TooltipController,
} from '@revolist/ui/core/popover-controller';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../composables/demo-colors';
import {
  departments,
  initialLines,
  months,
  newLine,
  type Department,
  type Line,
} from '../forecast-data';
import { createColumns, forecastText, signed } from '../forecast-columns';
import {
  forecastPlugins,
  forecastColumnTypes,
  forecastTooltip,
  forecastColumnDialog,
  forecastColumnMenu,
} from '../forecast-config';
import { projectForecast } from '../forecast-projection';
import { mountForecastAlignment } from '../forecast-alignment';
import { renderSummary, releaseSummary } from '../forecast-summary';
import { orderedForecastLines } from '../forecast-detail';
import {
  saveForecastLine,
  removeForecastLine,
  type ForecastDraft,
} from '../forecast-editor';
import { ForecastLineFormAngular } from './forecast-line-form.angular';
import { ForecastLineDetailsAngular } from './forecast-line-details.angular';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../composables/demo-palette.scss';
import '../../../composables/clickup-theme.scss';
import '../../../pro-advanced-grids/src/styles/campaign-rich-options.scss';
import '../forecast.scss';

type Dialog = 'profile' | 'edit' | 'delete' | 'growth' | null;
@Component({
  selector: 'forecast-angular',
  standalone: true,
  imports: [
    UiControlDirective,
    CommonModule,
    UiComponent,
    UiSlotDirective,
    RevoGrid,
    ForecastLineFormAngular,
    ForecastLineDetailsAngular,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: ` <section
    #root
    class="demo-shell forecast"
    [attr.aria-label]="text.title"
  >
    <header class="demo-shell__heading forecast-heading">
      <div>
        <h1>{{ text.title }}</h1>
        <p class="forecast-muted">
          {{ text.actualTo(months[closeMonth]) }} •
          {{ text.lineCount(projection.matching.length) }} •
          {{ projection.visibleDepartments.length }} departments
        </p>
      </div>
      <div class="forecast-toolbar">
        <div #searchHost>
          <rv-ui
            component="SearchActionBar"
            [props]="{
              value: query,
              'aria-label': text.find,
              placeholder: text.find,
              type: 'search',
            }"
            (valueChange)="setQuery($event)"
          >
            <ng-template rvUiSlot="actions">
              <div class="forecast-filter">
                <button rvControl
                  #filterButton
                  type="button"
                  class="rv-btn forecast-filter__trigger forecast-icon"
                  data-icon="filter"
                  [attr.aria-label]="text.filter"
                  [title]="text.filter"
                  aria-haspopup="dialog"
                  [attr.aria-expanded]="filterOpen"
                  [attr.data-filter-active]="!!department || !!status"
                  (click)="toggleFilter()"
                ></button>
              </div>
              <button rvControl
                #columnsButton
                class="rv-btn forecast-button forecast-icon"
                data-icon="columns"
                [attr.aria-label]="text.columns"
                (click)="showColumns()"
              >
                {{ text.columns }}</button
              ><button rvControl
                class="rv-btn forecast-button forecast-icon"
                data-icon="download"
                [attr.aria-label]="text.export"
                (click)="exportGrid()"
              >
                {{ text.export }}
              </button>
            </ng-template>
          </rv-ui>
        </div>
      </div>
      <div data-forecast-dropdown>
        <rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: periodOptions,
            value: '' + closeMonth,
            config: config(text.actualPeriod),
          }"
          (valueChange)="setPeriod($event)"
        />
      </div>
      <button rvControl
        #addButton
        class="demo-shell__add forecast-button primary rv-btn rv-btn-primary"
        [attr.aria-label]="text.add"
        (click)="addGridLine($any(department || departments[0].name))"
        [innerHTML]="plusIcon"
      ></button>
    </header>
    <div
      #filterPanel
      class="forecast-filter-panel"
      hidden
      role="dialog"
      [attr.aria-label]="text.filter"
    >
      <div class="forecast-field">
        <span>{{ text.department }}</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: departmentOptions,
            value: department,
            config: config(text.department),
          }"
          (valueChange)="setDepartment($event)"
        />
      </div>
      <div class="forecast-field">
        <span>{{ text.status }}</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: statusOptions,
            value: status,
            config: config(text.status),
          }"
          (valueChange)="setStatus($event)"
        />
      </div>
      <button rvControl
        class="forecast-button rv-btn"
        [disabled]="!projection.visibleDepartments.length"
        (click)="toggleAll()"
      >
        {{ projection.allFolded ? text.expandAll : text.collapseAll }}
      </button>
    </div>
    <div class="demo-shell__body">
      <div
        class="forecast-scenario"
        role="group"
        [attr.aria-label]="text.scenarioImpact"
      >
        <span class="forecast-scenario__item"
          ><span>{{ text.scenarioBaseline }}</span
          ><strong>{{ money.format(projection.savedOutlook) }}</strong></span
        ><span class="forecast-scenario__item"
          ><span>{{ text.scenarioRevised }}</span
          ><strong>{{ money.format(projection.totals.outlook) }}</strong></span
        ><span class="forecast-scenario__item"
          ><span>{{ text.scenarioChange }}</span
          ><strong
            >{{ delta < 0 ? '−' : '+' }}{{ money.format(abs(delta)) }}</strong
          ></span
        ><span class="forecast-scenario__count">{{
          text.scenarioLines(projection.affected)
        }}</span>
      </div>
      <div #summary class="forecast-summary">
        <div class="forecast-legend">
          <div class="forecast-field">
            <span>Heat by</span
            ><rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                source: heatOptions,
                value: heat,
                config: config(text.heat),
              }"
              (valueChange)="setHeat($event)"
            />
          </div>
          <p class="forecast-muted">{{ text.heatHint }}</p>
        </div>
        <div class="forecast-summary-scroll">
          <div #track class="forecast-summary-track"></div>
        </div>
      </div>
      <revo-grid
        *ngIf="gridReady"
        #gridRef
        class="forecast-grid cell-border"
        theme="compact"
        [rowSize]="36"
        [frameSize]="2"
        [columns]="columns"
        [columnTypes]="columnTypes"
        [source]="projection.source"
        [pinnedBottomSource]="projection.pinnedBottom"
        [plugins]="plugins"
        [cellMerge]="projection.merges"
        [tooltip]="tooltip"
        [columnDialog]="columnDialog"
        [dataGridContextMenu]="columnMenu"
        [stretch]="compact ? 0 : 1"
        [canFocus]="false"
        [disableVirtualX]="true"
        [readonly]="true"
        [hideAttribution]="true"
        [hidden]="!projection.matching.length"
        style="--revo-grid-header-height:32px"
      ></revo-grid>
      <p *ngIf="!projection.matching.length" class="forecast-empty">
        {{ text.noResults }}
      </p>
      <dialog
        #dialogElement
        class="forecast-dialog rv-dialog"
        [class.is-profile]="
          dialog === 'profile' || (dialog === 'edit' && fromProfile)
        "
        aria-labelledby="forecast-dialog-title"
        (cancel)="cancelDialog($event)"
        (close)="nativeDialogClosed()"
      >
        <forecast-line-details
          *ngIf="dialog === 'profile' && current"
          [line]="current!"
          [index]="currentIndex"
          [count]="ordered.length"
          [closeMonth]="closeMonth"
          [growth]="growth.get(current!.department) || 0"
          [text]="text"
          (previous)="openProfile(ordered[currentIndex - 1])"
          (next)="openProfile(ordered[currentIndex + 1])"
          (edit)="openLine(current, undefined, true)"
          (remove)="dialog = 'delete'"
          (close)="closeDialog()"
        /><forecast-line-form
          *ngIf="dialog === 'edit'"
          [line]="current"
          [group]="group"
          [fromProfile]="fromProfile"
          [text]="text"
          (save)="saveLine($event)"
          (cancel)="closeDialog()"
          (back)="dialog = 'profile'"
          (remove)="dialog = 'delete'"
        />
        <form
          *ngIf="dialog === 'delete' && current"
          class="rv-dialog__surface"
          (submit)="deleteLine($event)"
        >
          <h2 id="forecast-dialog-title">{{ text.deletePrompt }}</h2>
          <p>{{ current.name }}</p>
          <rv-ui
            component="DialogActionFooter"
            [props]="{
              cancel: { label: text.cancel, onClick: closeCallback },
              save: { label: 'Delete' },
            }"
          />
        </form>
        <form
          *ngIf="dialog === 'growth' && growthDialog"
          class="rv-dialog__surface"
          (submit)="saveGrowth($event)"
        >
          <h2 id="forecast-dialog-title">
            {{ growthDialog }} · {{ text.growth }}
          </h2>
          <label class="forecast-field"
            ><span>{{ text.growth }}</span
            ><input rvControl
              type="range"
              class="rv-native-slider"
              min="-20"
              max="20"
              [value]="growth.get(growthDialog)"
              (input)="setGrowth(+$any($event.target).value)" /></label
          ><output class="forecast-growth-value">{{
            signed.format((growth.get(growthDialog) || 0) / 100)
          }}</output
          ><rv-ui
            component="DialogActionFooter"
            [props]="{
              cancel: { label: text.cancel, onClick: closeCallback },
              save: { label: text.save },
            }"
          />
        </form>
      </dialog>
    </div>
  </section>`,
})
export class ForecastAngular implements AfterViewInit, OnDestroy {
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('gridRef', { read: ElementRef })
  grid?: ElementRef<HTMLRevoGridElement>;
  @ViewChild('summary', { static: true }) summary!: ElementRef<HTMLElement>;
  @ViewChild('track', { static: true }) track!: ElementRef<HTMLElement>;
  @ViewChild('filterButton', { static: true })
  filterButton!: ElementRef<HTMLButtonElement>;
  @ViewChild('filterPanel', { static: true })
  filterPanel!: ElementRef<HTMLElement>;
  @ViewChild('columnsButton', { static: true })
  columnsButton!: ElementRef<HTMLButtonElement>;
  @ViewChild('addButton', { static: true })
  addButton!: ElementRef<HTMLButtonElement>;
  @ViewChild('searchHost', { static: true })
  searchHost!: ElementRef<HTMLElement>;
  @ViewChild('dialogElement', { static: true })
  dialogElement!: ElementRef<HTMLDialogElement>;
  readonly text = forecastText;
  readonly months = months;
  readonly departments = departments;
  readonly plusIcon = plusIcon;
  readonly signed = signed;
  readonly abs = Math.abs;
  readonly money = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
  readonly plugins = forecastPlugins;
  readonly columnTypes = forecastColumnTypes;
  readonly tooltip = forecastTooltip;
  readonly columnDialog = forecastColumnDialog(this.text.columns);
  readonly columnMenu = forecastColumnMenu;
  readonly periodOptions = months.map((month, index) => ({
    value: String(index),
    label: `${month} ${index < 2 ? 2025 : 2026}`,
  }));
  readonly departmentOptions = [
    { value: '', label: this.text.allDepartments },
    ...departments.map(({ name }) => ({ value: name, label: name })),
  ];
  readonly statusOptions = [
    { value: '', label: this.text.allStatuses },
    { value: 'Active', label: this.text.active },
    { value: 'New', label: this.text.new },
    { value: 'Exit', label: this.text.exit },
  ];
  readonly heatOptions = [
    { value: 'all', label: this.text.globalHeat },
    { value: 'department', label: this.text.departmentHeat },
  ];
  lines = initialLines.slice();
  closeMonth = 7;
  query = '';
  department = '';
  status = '';
  heat = 'all';
  compact = window.matchMedia('(max-width: 650px)').matches;
  gridReady = false;
  filterOpen = false;
  editingId?: string;
  activeId?: string;
  dialog: Dialog = null;
  fromProfile = false;
  group?: Department;
  growthDialog?: Department;
  growthOriginal = 0;
  growthSaved = false;
  collapsed = new Set<Department>();
  growth = new Map(departments.map((item) => [item.name, Number(item.growth)]));
  savedGrowth = new Map(this.growth);
  bands = new Map<Department | 'all', number>();
  projection = this.project();
  columns = this.makeColumns();
  readonly toaster = createToaster();
  readonly filterPopover = new PopoverController();
  readonly addTooltip = new TooltipController();
  private toastHost = document.createElement('div');
  private toastView?: ReturnType<typeof mountToaster>;
  private viewport?: MediaQueryList;
  private disposeAlignment?: () => void;
  private observer?: MutationObserver;
  private nextId = 0;
  private focusReturn: HTMLElement | null = null;
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
  ) {}
  readonly config = dropdownConfig;
  get delta() {
    return this.projection.totals.outlook - this.projection.savedOutlook;
  }
  get ordered() {
    return orderedForecastLines(
      this.lines,
      this.query,
      this.department,
      this.status,
    );
  }
  get current() {
    return this.lines.find((item) => item.id === this.activeId);
  }
  get currentIndex() {
    return this.ordered.findIndex((item) => item.id === this.activeId);
  }
  project() {
    return projectForecast({
      lines: this.lines,
      closeMonth: this.closeMonth,
      growth: this.growth,
      savedGrowth: this.savedGrowth,
      collapsed: this.collapsed,
      compact: this.compact,
      query: this.query,
      department: this.department,
      status: this.status,
      totalLabel: this.text.total,
    });
  }
  makeColumns() {
    return createColumns({
      text: this.text,
      closeMonth: this.closeMonth,
      bands: this.bands,
      heatByDepartment: this.heat === 'department',
      compact: this.compact,
      lineWidth: this.compact ? 183 : 156,
      toggleAll: () => this.zone.run(() => this.toggleAll()),
      allCollapsed: () => this.projection.allFolded,
      toggleDepartment: (name) =>
        this.zone.run(() => {
          if (this.collapsed.has(name)) this.collapsed.delete(name);
          else this.collapsed.add(name);
          this.refresh();
        }),
      adjust: (name) => this.zone.run(() => this.openGrowth(name)),
      setGrowth: (name, value) =>
        this.zone.run(() => {
          if (this.growth.get(name) !== value) {
            this.growth.set(name, value);
            this.refresh();
          }
        }),
      hasGrowthDraft: (name) =>
        this.growth.get(name) !== this.savedGrowth.get(name),
      saveGrowth: (name) =>
        this.zone.run(() => {
          this.savedGrowth.set(name, this.growth.get(name)!);
          this.refresh();
        }),
      revertGrowth: (name) =>
        this.zone.run(() => {
          this.growth.set(name, this.savedGrowth.get(name)!);
          this.refresh();
        }),
      edit: (line) => this.zone.run(() => this.openLine(line)),
      open: (line) => this.zone.run(() => this.openProfile(line)),
      addLine: (name) => this.zone.run(() => this.addGridLine(name)),
    });
  }
  refresh() {
    this.projection = this.project();
    for (const [key, value] of this.projection.bands)
      this.bands.set(key, value);
    this.columns = this.makeColumns();
    if (this.track)
      renderSummary(
        this.track.nativeElement,
        this.projection.totals,
        this.closeMonth,
        this.projection.planned,
        this.text,
      );
    this.detector.markForCheck();
    queueMicrotask(() => void this.grid?.nativeElement.refresh('all'));
  }
  setQuery(value: unknown) {
    this.query = String(value);
    this.refresh();
  }
  setDepartment(value: unknown) {
    this.department = String(value);
    this.refresh();
  }
  setStatus(value: unknown) {
    this.status = String(value);
    this.refresh();
  }
  setHeat(value: unknown) {
    this.heat = String(value);
    this.refresh();
  }
  setPeriod(value: unknown) {
    this.closeMonth = Number(value);
    this.refresh();
  }
  toggleAll() {
    const all = this.projection.allFolded;
    this.collapsed.clear();
    if (!all) departments.forEach((item) => this.collapsed.add(item.name));
    this.refresh();
  }
  report(title: string, undo: () => void) {
    this.toaster.show({
      title,
      tone: 'success',
      action: {
        label: this.text.undo,
        onClick: () =>
          this.zone.run(() => {
            undo();
            this.refresh();
          }),
      },
    });
  }
  addGridLine(name: Department) {
    if (this.editingId) return;
    const info = departments.find((item) => item.name === name)!;
    const line = newLine(`added-${++this.nextId}`, {
      name: this.text.newLine,
      department: name,
      planner: info.planner,
      status: 'New',
      plan: 0,
    });
    let index = this.lines.length;
    for (let i = this.lines.length - 1; i >= 0; i--)
      if (this.lines[i].department === name) {
        index = i + 1;
        break;
      }
    this.lines.splice(index, 0, line);
    this.collapsed.delete(name);
    this.query = '';
    if (this.department && this.department !== name) this.department = '';
    if (this.status && this.status !== 'New') this.status = '';
    this.editingId = line.id;
    this.refresh();
    this.detector.detectChanges();
    requestAnimationFrame(() => {
      const row = this.projection.source.findIndex(
        (item) => item.line?.id === line.id,
      );
      if (row >= 0 && this.grid)
        void editNewForecastLine(this.grid.nativeElement, row, (value, cancel) =>
          this.zone.run(() => this.finishNewLine(line.id, value, cancel)),
        );
    });
  }
  finishNewLine(id: string, value: string, cancel: boolean) {
    if (this.editingId !== id) return;
    this.editingId = undefined;
    if (cancel) this.lines = this.lines.filter((item) => item.id !== id);
    else {
      const name = value.trim() || this.text.newLine;
      this.lines = this.lines.map((item) =>
        item.id === id ? { ...item, name } : item,
      );
      this.report(this.text.created(name), () => {
        this.lines = this.lines.filter((item) => item.id !== id);
      });
    }
    this.refresh();
  }
  openProfile(line: Line) {
    this.activeId = line.id;
    this.openDialog('profile');
  }
  openLine(line?: Line, group?: Department, fromProfile = false) {
    this.activeId = line?.id;
    this.group = group;
    this.fromProfile = fromProfile;
    this.openDialog('edit');
  }
  openGrowth(name: Department) {
    this.growthDialog = name;
    this.growthOriginal = this.growth.get(name) ?? 0;
    this.growthSaved = false;
    this.openDialog('growth');
  }
  openDialog(value: Dialog) {
    const node = this.dialogElement.nativeElement;
    if (!node.open)
      this.focusReturn =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    this.dialog = value;
    this.detector.detectChanges();
    if (value && !node.open) node.showModal();
    this.moveToast();
  }
  closeDialog() {
    if (this.dialog === 'growth' && this.growthDialog && !this.growthSaved) {
      this.growth.set(this.growthDialog, this.growthOriginal);
      this.refresh();
    }
    this.dialog = null;
    const node = this.dialogElement.nativeElement;
    if (node.open) node.close();
    this.moveToast();
    if (this.focusReturn?.isConnected) this.focusReturn.focus();
    this.focusReturn = null;
  }
  readonly closeCallback = () => this.zone.run(() => this.closeDialog());
  cancelDialog(event: Event) {
    event.preventDefault();
    this.closeDialog();
  }
  nativeDialogClosed() {
    if (!this.dialogElement.nativeElement.open) this.dialog = null;
  }
  saveLine(draft: ForecastDraft) {
    const line = this.current,
      change = saveForecastLine(
        this.lines,
        draft,
        line?.id ?? `added-${++this.nextId}`,
        line,
      );
    this.lines = change.lines;
    this.collapsed.delete(draft.department);
    this.report(
      line ? this.text.updated(draft.name) : this.text.created(draft.name),
      () => {
        this.lines = change.undo(this.lines);
      },
    );
    this.refresh();
    if (this.fromProfile && line) this.openDialog('profile');
    else this.closeDialog();
  }
  deleteLine(event: Event) {
    event.preventDefault();
    const line = this.current;
    if (!line) return;
    const change = removeForecastLine(this.lines, line);
    if (!change) return;
    this.lines = change.lines;
    this.closeDialog();
    this.report(this.text.deleted(line.name), () => {
      this.lines = change.undo(this.lines);
    });
    this.refresh();
  }
  setGrowth(value: number) {
    if (this.growthDialog) {
      this.growth.set(this.growthDialog, value);
      this.refresh();
    }
  }
  saveGrowth(event: Event) {
    event.preventDefault();
    if (this.growthDialog) {
      this.savedGrowth.set(
        this.growthDialog,
        this.growth.get(this.growthDialog)!,
      );
      this.growthSaved = true;
      this.refresh();
    }
    this.closeDialog();
  }
  toggleFilter() {
    if (this.filterPopover.isOpen) this.filterPopover.close(false);
    else {
      this.filterOpen = true;
      this.filterPopover.open({
        anchor: this.filterButton.nativeElement,
        content: this.filterPanel.nativeElement,
        appendTo: this.root.nativeElement,
        display: 'grid',
        onClose: () =>
          this.zone.run(() => {
            this.filterOpen = false;
            this.detector.markForCheck();
          }),
      });
    }
  }
  async showColumns() {
    const plugin = (await this.grid?.nativeElement.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    plugin?.toggle(this.columnsButton.nativeElement);
  }
  async exportGrid() {
    try {
      const plugin = (await this.grid?.nativeElement.getPlugins())?.find(
        (item) => item instanceof ExportExcelPlugin,
      );
      await plugin?.export({ workbookName: 'category-forecast' });
    } catch {
      this.toaster.show({ title: this.text.reportError, tone: 'error' });
    }
  }
  private moveToast() {
    (this.dialog && this.dialogElement.nativeElement.open
      ? this.dialogElement.nativeElement
      : this.root.nativeElement
    ).append(this.toastHost);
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
    this.toastHost.className = 'forecast-toast-host';
    this.root.nativeElement.append(this.toastHost);
    this.toastView = mountToaster(this.toastHost, {
      toaster: this.toaster,
      position: 'top-center',
    });
    this.gridReady = true;
    this.detector.detectChanges();
    this.viewport = window.matchMedia('(max-width: 650px)');
    this.resize();
    this.viewport.addEventListener('change', this.resize);
    document.addEventListener('keydown', this.shortcut);
    this.addTooltip.bind(this.addButton.nativeElement, this.text.add, {
      delay: 200,
    });
    const connect = () => {
      const instance = this.grid?.nativeElement;
      if (!instance) return;
      this.disposeAlignment = mountForecastAlignment(
        instance,
        this.root.nativeElement,
        this.summary.nativeElement,
        this.track.nativeElement,
      );
      this.observer?.disconnect();
    };
    this.observer = new MutationObserver(connect);
    this.observer.observe(this.root.nativeElement, {
      childList: true,
      subtree: true,
    });
    connect();
    this.refresh();
  }
  ngOnDestroy() {
    this.viewport?.removeEventListener('change', this.resize);
    document.removeEventListener('keydown', this.shortcut);
    this.observer?.disconnect();
    this.disposeAlignment?.();
    this.filterPopover.destroy();
    this.addTooltip.destroy();
    releaseSummary(this.track.nativeElement);
    this.toastView?.destroy();
    this.toastHost.remove();
    this.toaster.dismiss();
    if (this.dialogElement.nativeElement.open)
      this.dialogElement.nativeElement.close();
  }
}
