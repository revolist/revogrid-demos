import { UiControlDirective } from '@revolist/ui/angular-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiComponent } from '@revolist/ui/angular';
import { createSloDraft, type Slo, type SloDraft } from '../reliability-model';
import { reliabilityTeams } from '../reliability-config';

@Component({
  selector: 'reliability-edit-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: `<form (ngSubmit)="save.emit(draft)">
    <h2>{{ row ? 'Edit SLO' : 'New SLO' }}</h2>
    <label class="workbench-field"
      ><span>Name</span
      ><input rvControl class="rv-control" required name="name" [(ngModel)]="draft.name"
    /></label>
    <label class="workbench-field"
      ><span>Service</span
      ><input rvControl
        class="rv-control"
        required
        name="service"
        [(ngModel)]="draft.service"
    /></label>
    <label class="workbench-field"
      ><span>Objective %</span
      ><input rvControl
        class="rv-control"
        type="number"
        min="90"
        max="99.999"
        step="0.001"
        required
        name="objective"
        [(ngModel)]="draft.objective"
    /></label>
    <div class="workbench-field">
      <span>Window days</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: windows,
          config: config('Window'),
          value: '' + draft.window,
        }"
        (valueChange)="draft.window = +$any($event)"
      />
    </div>
    <label class="workbench-field"
      ><span>Owner</span
      ><input rvControl class="rv-control" name="owner" [(ngModel)]="draft.owner"
    /></label>
    <div class="workbench-field">
      <span>Team</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: teams,
          config: config('Team'),
          value: draft.team,
        }"
        (valueChange)="draft.team = $any($event)"
      />
    </div>
    <rv-ui
      component="DialogActionFooter"
      [props]="{
        className: 'workbench-actions',
        cancel: cancelAction,
        save: { label: row ? 'Save' : 'Create SLO' },
      }"
    />
  </form>`,
})
export class ReliabilityEditFormAngular implements OnInit {
  @Input() row?: Slo;
  @Output() save = new EventEmitter<SloDraft>();
  @Output() cancel = new EventEmitter<void>();
  draft = createSloDraft();
  windows = ['7', '28', '30'].map((value) => ({ value, label: value }));
  teams = reliabilityTeams.map((value) => ({ value, label: value }));
  cancelAction = { label: 'Cancel', onClick: () => this.cancel.emit() };
  readonly config = dropdownConfig;
  ngOnInit() {
    this.draft = createSloDraft(this.row);
  }
}
