import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  NgZone,
  OnInit,
  Output,
} from '@angular/core';
import { UiComponent } from '@revolist/ui/angular';
import infoIcon from '@fortawesome/fontawesome-free/svgs/solid/circle-info.svg?raw';
import {
  defaultProductTargets,
  productTargetEntries,
  previewProductTargets,
} from '../product-targets';
import type { ProductGuardrails } from '../product-guardrails';
import type { Product } from '../product-model';
@Component({
  selector: 'product-targets',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: `<div class="product-targets">
    <div class="product-targets__header">
      <strong>Performance targets</strong>
      <p>{{ weeks }}-week reporting window · All {{ rows.length }} products</p>
    </div>
    <div class="product-targets__metrics">
      <section
        *ngFor="let entry of entries; let index = index"
        class="product-targets__metric"
      >
        <div class="product-targets__metric-heading">
          <span
            [class]="'product-targets__icon product-targets__icon--' + index"
            aria-hidden="true"
            [innerHTML]="entry.icon"
          ></span>
          <div class="product-targets__copy">
            <strong>{{ entry.label }}</strong
            ><small>{{ entry.description }}</small>
          </div>
          <rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: options(entry),
              value: draft[entry.key],
              config: {
                ariaLabel: entry.label,
                topLayer: true,
                portalTarget: portalTarget,
                nativeTabNavigation: true,
                maxHeight: 240,
              },
            }"
            (valueChange)="setTarget(entry.key, $event)"
          />
        </div>
        <p class="product-targets__metric-summary">
          {{ preview.met[index] }} of {{ rows.length }} products meet this
          target
        </p>
      </section>
    </div>
    <rv-ui
      component="Legend"
      [props]="{
        label: 'Product status preview',
        className: 'product-targets__legend',
        items: preview.legend,
      }"
    />
    <p class="product-targets__note">
      <span aria-hidden="true" [innerHTML]="infoIcon"></span>Targets recalculate
      product status when applied.
    </p>
    <div class="product-targets__footer">
      <button rvControl class="rv-btn" (click)="restore()">Restore defaults</button
      ><button rvControl class="rv-btn" (click)="cancel.emit()">Cancel</button
      ><button rvControl
        class="rv-btn rv-btn-primary primary"
        (click)="apply.emit(draft)"
      >
        Apply targets
      </button>
    </div>
  </div>`,
})
export class ProductTargetsAngular implements OnInit {
  @Input() rows: Product[] = [];
  @Input() weeks = 13;
  @Input() targets: ProductGuardrails = { ...defaultProductTargets };
  @Input() portalTarget?: HTMLElement;
  @Output() apply = new EventEmitter<ProductGuardrails>();
  @Output() cancel = new EventEmitter<void>();
  draft = { ...defaultProductTargets };
  readonly entries = productTargetEntries;
  readonly infoIcon = infoIcon;
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  ngOnInit() {
    this.draft = { ...this.targets };
  }
  get preview() {
    return previewProductTargets(this.rows, this.weeks, this.draft);
  }
  options(entry: (typeof productTargetEntries)[number]) {
    return Array.from(
      { length: (entry.end - entry.start) / entry.step + 1 },
      (_, i) => {
        const value = entry.start + i * entry.step;
        return { value, label: entry.format(value) };
      },
    );
  }
  setTarget(key: keyof ProductGuardrails, value: unknown) {
    if (typeof value !== 'number') return;
    this.zone.run(() => {
      this.draft = { ...this.draft, [key]: value };
      this.changeDetector.detectChanges();
    });
  }
  restore() {
    this.draft = { ...defaultProductTargets };
    this.changeDetector.detectChanges();
  }
}
