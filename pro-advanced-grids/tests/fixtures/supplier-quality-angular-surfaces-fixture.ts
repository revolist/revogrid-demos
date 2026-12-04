import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { bootstrapApplication } from '@angular/platform-browser';
import { SupplierQualityEditFormAngular } from '../../src/examples/supplier-quality/angular/supplier-quality-form.angular';
import { SupplierQualityDetailsAngular } from '../../src/examples/supplier-quality/angular/supplier-quality-details.angular';
import { initial } from '../../src/examples/supplier-quality/data/supplier-quality-data';
import '@revolist/ui/styles.scss';
import '../../src/styles/workbench.scss';
import '../../src/examples/job-schedule/styles/job-schedule-framework.scss';
@Component({
  selector: 'test-supplier-surfaces',
  standalone: true,
  imports: [
    CommonModule,
    SupplierQualityEditFormAngular,
    SupplierQualityDetailsAngular,
  ],
  template: `<section class="workbench workbench--supplier-quality">
    <output aria-label="Result">{{ result }}</output
    ><button (click)="view = 'details'">details</button
    ><button (click)="view = 'form'">form</button>
    <div class="workbench-dialog" open>
      <supplier-quality-edit-form
        *ngIf="view === 'form'"
        initialDivision="Packaging"
        initialTier="Core"
        (save)="result = stringify($event)"
        (cancel)="result = 'cancel'"
      /><supplier-quality-details
        *ngIf="view === 'details'"
        [supplier]="supplier"
        period="Last 3 months"
        (edit)="result = $event.name"
        (remove)="result = 'remove'"
        (close)="result = 'close'"
      />
    </div>
  </section>`,
})
class Fixture {
  view = 'form';
  result = '';
  supplier = initial[0];
  stringify = JSON.stringify;
}
void bootstrapApplication(Fixture);
