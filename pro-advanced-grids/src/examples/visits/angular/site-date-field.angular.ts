import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { calendarField } from '../../../shared/ui-calendar-field';
@Component({
  selector: 'site-date-field',
  standalone: true,
  template: '<span #host></span>',
})
export class SiteDateFieldAngular
  implements AfterViewInit, OnChanges, OnDestroy
{
  @Input({ required: true }) label = '';
  @Input() value = '';
  @Input() max = '';
  @Input() disabled = false;
  @Output() valueChange = new EventEmitter<string>();
  @ViewChild('host', { static: true }) host!: ElementRef<HTMLElement>;
  private field?: ReturnType<typeof calendarField>;
  private change = () => {
    if (this.field) this.valueChange.emit(this.field.value);
  };
  ngAfterViewInit() {
    this.field = calendarField(this.label, this.value);
    this.sync();
    this.field.addEventListener('change', this.change);
    this.host.nativeElement.append(this.field);
  }
  ngOnChanges() {
    this.sync();
  }
  private sync() {
    if (!this.field) return;
    this.field.value = this.value;
    this.field.max = this.max;
    this.field.disabled = this.disabled;
  }
  ngOnDestroy() {
    this.field?.removeEventListener('change', this.change);
    this.field?.remove();
  }
}
