import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  Output,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import {
  Menu as UiMenu,
  UiComponent,
  UiSlotDirective,
} from '@revolist/ui/angular';
import { fixedDate } from '../../../shared/workbench-values';
import {
  services,
  type Kitchen,
  type Service,
  type Visit,
} from '../visit-model';
import { siteDetails, exportSiteHistory } from '../visit-site-details';
import { createVisitPlanColumns } from '../visit-plan-columns';
import { visitDateLabel } from '../visit-display';
import type { VisitActivity } from '../visit-activity';
@Component({
  selector: 'visit-site-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent, UiMenu, UiSlotDirective, RevoGrid],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: ` <div class="visit-book-editor visit-kitchen-view">
    <div class="visit-kitchen-view__description">
      <span>{{ site.address ?? '' }}</span
      ><span
        >{{ site.manager }} •
        {{
          site.volume === 'high' ? 'High activity' : 'Moderate activity'
        }}</span
      >
    </div>
    <rv-ui
      component="Tabs"
      [props]="{
        value: tab,
        options: tabs,
        ariaLabel: 'Site details',
        className: 'visit-kitchen-tabs rv-tabs--underline',
        countClassName: 'visit-kitchen-tabs__count',
      }"
      (valueChange)="setTab($event)"
    />
    <div
      [id]="'kitchen-tab-panel-' + site.id"
      class="visit-kitchen-content"
      role="tabpanel"
      [attr.aria-labelledby]="'kitchen-' + tab + '-tab-' + site.id"
    >
      <section *ngIf="tab === 'plan'" class="visit-kitchen-plan">
        <div class="visit-kitchen-plan__heading">
          <div>
            <strong>Service Cycles</strong><small>{{ detail.note }}</small>
          </div>
          <div
            [class]="
              'visit-kitchen-plan__meter ' +
              (detail.result.priority >= 3
                ? 'bad'
                : detail.result.priority
                  ? 'warn'
                  : 'good')
            "
          >
            <progress
              [attr.aria-label]="
                'Coverage ' +
                detail.result.onTrack +
                ' of ' +
                detail.result.total
              "
              [value]="detail.result.onTrack"
              [max]="detail.result.total"
            ></progress
            ><small
              >{{ detail.result.onTrack }}/{{ detail.result.total }}</small
            >
          </div>
        </div>
        <revo-grid
          class="visit-kitchen-plan-grid"
          theme="compact"
          [rowSize]="55"
          [columns]="columns"
          [source]="detail.plan"
          [style.height.px]="40 + detail.plan.length * 55 + 2"
          style="--revo-grid-header-height:40px"
          [readonly]="true"
          [hideAttribution]="true"
        ></revo-grid>
      </section>
      <section *ngIf="tab === 'history'" class="visit-kitchen-history">
        <div class="visit-kitchen-history__heading">
          <div>
            <strong>History</strong
            ><small>Signed-off visits and today’s changes</small>
          </div>
          <button rvControl class="rv-btn" (click)="exportHistory()">Export CSV</button>
        </div>
        <div class="visit-kitchen-history__list">
          <div
            *ngFor="let item of detail.changes"
            class="visit-kitchen-history__row"
          >
            <span class="visit-kitchen-history__avatar" aria-hidden="true"
              >•</span
            >
            <div class="visit-kitchen-history__copy">
              <strong>{{ item.title }}</strong
              ><small>{{ item.detail }}</small>
            </div>
            <time>Today</time>
          </div>
          <div
            *ngFor="let visit of detail.history"
            class="visit-kitchen-history__row"
          >
            <span class="visit-kitchen-history__avatar" aria-hidden="true">{{
              initials(visit.crew)
            }}</span>
            <div class="visit-kitchen-history__copy">
              <strong>{{ services[visit.service].label }} done</strong
              ><small *ngIf="visit.notes">{{ visit.notes }}</small
              ><small
                >{{ visit.crew
                }}{{ visit.report ? '  •  Report ' + visit.report : '' }}</small
              >
            </div>
            <time>{{ dateLabel.format(fixedDate(visit.day)) }}</time>
          </div>
          <p *ngIf="!detail.history.length && !detail.changes.length">
            No signed-off visits yet.
          </p>
        </div>
      </section>
    </div>
    <div class="workbench-actions">
      <details #menu class="visit-kitchen-view__menu">
        <summary rvControl aria-label="More actions" role="button" aria-haspopup="menu">
          ⋯
        </summary>
        <rv-menu label="Site actions" (closeEvent)="closeMenu()"
          ><ng-template rvUiSlot="default"
            ><button rvControl
              role="menuitem"
              class="rv-menu-item"
              (click)="closeMenu(); edit.emit()"
            >
              Edit Site</button
            ><button rvControl
              role="menuitem"
              class="rv-menu-item"
              (click)="closeMenu(); remove.emit()"
            >
              Remove Site
            </button></ng-template
          ></rv-menu
        >
      </details>
      <button rvControl class="rv-btn" data-icon="edit" (click)="edit.emit()">Edit</button
      ><button rvControl
        class="rv-btn rv-btn-primary primary"
        data-icon="calendar-add"
        (click)="book.emit({ kitchen: site })"
      >
        Book Visit
      </button>
    </div>
  </div>`,
})
export class SiteDetailsAngular {
  @Input({ required: true }) site!: Kitchen;
  @Input() visits: Visit[] = [];
  @Input() activities: VisitActivity[] = [];
  @Input() compact = false;
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @Output() book = new EventEmitter<{
    kitchen: Kitchen;
    day?: number;
    service?: Service;
  }>();
  @Output() showVisit = new EventEmitter<{
    visit: Visit;
    anchor: HTMLElement;
  }>();
  tab = 'plan';
  readonly services = services;
  readonly dateLabel = visitDateLabel;
  readonly fixedDate = fixedDate;
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
    private element: ElementRef<HTMLElement>,
  ) {}
  get detail() {
    return siteDetails(this.site, this.visits, this.activities);
  }
  get tabs() {
    return [
      {
        value: 'plan',
        label: 'Plan',
        id: `kitchen-plan-tab-${this.site.id}`,
        ariaControls: `kitchen-tab-panel-${this.site.id}`,
        count: this.detail.plan.length,
      },
      {
        value: 'history',
        label: 'History',
        id: `kitchen-history-tab-${this.site.id}`,
        ariaControls: `kitchen-tab-panel-${this.site.id}`,
        count: this.detail.history.length + this.detail.changes.length,
      },
    ];
  }
  get columns() {
    return createVisitPlanColumns({
      kitchen: this.site,
      visits: this.visits,
      plan: this.detail.plan,
      compact: this.compact,
      showVisit: (visit, anchor) =>
        this.zone.run(() => this.showVisit.emit({ visit, anchor })),
      bookVisit: (preset) => this.zone.run(() => this.book.emit(preset)),
    });
  }
  readonly closeMenu = () => {
    const node = this.element.nativeElement.querySelector<HTMLDetailsElement>(
      '.visit-kitchen-view__menu',
    );
    if (node) {
      node.open = false;
      node.querySelector<HTMLElement>('summary')?.focus();
    }
  };
  setTab(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.tab = value;
      this.detector.detectChanges();
    });
  }
  initials(name: string) {
    return name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2);
  }
  exportHistory() {
    const detail = this.detail;
    exportSiteHistory(this.site, detail.history, detail.changes);
  }
}
