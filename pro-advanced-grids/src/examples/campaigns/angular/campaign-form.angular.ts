import { UiControlDirective } from '@revolist/ui/angular-control';
import {
  dropdownConfig,
  stringOptions,
} from '../../../../../composables/demo-dropdown';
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
import { FormsModule } from '@angular/forms';
import { UiComponent } from '@revolist/ui/angular';
import type { Campaign } from '../data/campaign-fixtures';
import {
  campaignNameError,
  createCampaignDraft,
  type CampaignDraft,
} from '../campaign-model';
import {
  audiences,
  channels,
  marketNames,
  markets,
  owners,
  renderCampaignOption,
  states,
  type CampaignOptionKind,
} from '../campaign-options';
@Component({
  selector: 'campaign-edit-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: ` <form (ngSubmit)="submit()">
    <h2>{{ row ? 'Edit Campaign' : 'New Campaign' }}</h2>
    <div class="scale-edit campaign-edit">
      <p class="scale-edit__subtitle">
        {{
          row?.id ?? 'Starts with no delivery; metrics fill in as it serves.'
        }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input rvControl
          class="rv-control"
          aria-label="Campaign name"
          required
          name="name"
          [(ngModel)]="draft.label"
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Channel</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: channelOptions,
              config: config('Channel'),
              value: draft.channel,
              renderOption: renderChannel,
              renderValue: renderChannel,
            }"
            (valueChange)="setField('channel', $event)"
          />
        </div>
        <div class="workbench-field">
          <span>Type</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: audienceOptions,
              config: config('Type'),
              value: draft.audience,
            }"
            (valueChange)="setField('audience', $event)"
          />
        </div>
      </div>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Market</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: marketOptions,
              config: config('Market'),
              value: marketNames[draft.market],
              renderOption: renderMarket,
              renderValue: renderMarket,
            }"
            (valueChange)="setMarket($event)"
          />
        </div>
        <div class="workbench-field">
          <span>Owner</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: ownerOptions,
              config: config('Owner'),
              value: draft.owner,
              renderOption: renderOwner,
              renderValue: renderOwner,
            }"
            (valueChange)="setField('owner', $event)"
          />
        </div>
      </div>
      <div class="workbench-field">
        <span>Status</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: statusOptions,
            config: config('Status'),
            value: draft.status,
            renderOption: renderStatus,
            renderValue: renderStatus,
          }"
          (valueChange)="setField('status', $event)"
        /><small
          >Learning campaigns ramp for about five days before they pace.</small
        >
      </div>
      <div class="scale-edit__pair">
        <label class="workbench-field"
          ><span>30-Day Budget</span>
          <div class="scale-edit__money">
            <span>$</span
            ><input rvControl
              aria-label="30-Day Budget"
              class="rv-control"
              type="number"
              min="0"
              step="1"
              required
              name="budget"
              [(ngModel)]="draft.budget"
            /><span>USD</span>
          </div></label
        ><label class="workbench-field"
          ><span>Target ROAS</span>
          <div class="scale-edit__money">
            <input rvControl
              aria-label="Target ROAS"
              class="rv-control"
              type="number"
              min="0.1"
              step="0.1"
              required
              name="target"
              [(ngModel)]="draft.target"
            /><span>x</span>
          </div></label
        >
      </div>
      <p *ngIf="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button rvControl
      *ngIf="row && fromView"
      class="rv-btn"
      type="button"
      (click)="back.emit()"
    >
      Back</button
    ><rv-ui
      component="DialogActionFooter"
      [props]="{
        className: 'workbench-actions',
        cancel: cancelAction,
        save: { label: row ? 'Save Changes' : 'Create Campaign' },
      }"
    />
  </form>`,
})
export class CampaignEditFormAngular implements OnInit {
  @Input() row?: Campaign;
  @Input() rows: Campaign[] = [];
  @Input() fromView = false;
  @Output() save = new EventEmitter<CampaignDraft>();
  @Output() cancel = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();
  draft = createCampaignDraft(undefined, owners[0]);
  error = '';
  readonly marketNames = marketNames;
  channelOptions = stringOptions(channels);
  audienceOptions = stringOptions(audiences);
  marketOptions = stringOptions(markets.map((code) => marketNames[code]));
  ownerOptions = stringOptions(owners);
  statusOptions = stringOptions(states);
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.cancel.emit(),
  };
  private render(kind: CampaignOptionKind) {
    return (h: any, option: { label: string; value: string }) =>
      renderCampaignOption(kind, h, option);
  }
  readonly renderChannel = this.render('channel');
  readonly renderMarket = this.render('market');
  readonly renderOwner = this.render('owner');
  readonly renderStatus = this.render('status');
  readonly config = dropdownConfig;
  setMarket(value: unknown) {
    if (typeof value === 'string')
      this.zone.run(() => {
        this.draft.market =
          markets.find((code) => marketNames[code] === value) ?? 'US';
        this.changeDetector.detectChanges();
      });
  }
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  setField(key: 'channel' | 'audience' | 'owner' | 'status', value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft[key] = value;
      this.changeDetector.detectChanges();
    });
  }
  ngOnInit() {
    this.draft = createCampaignDraft(this.row, owners[0]);
  }
  submit() {
    const message = campaignNameError(this.draft.label, this.rows, this.row);
    if (message) {
      this.error = message;
      return;
    }
    this.save.emit({ ...this.draft, label: this.draft.label.trim() });
  }
}
