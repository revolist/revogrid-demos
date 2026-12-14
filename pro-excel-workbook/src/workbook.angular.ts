import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  inject,
  NO_ERRORS_SCHEMA,
  OnDestroy,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import { observeCurrentTheme } from '../../composables/useRandomData';
import { createDemo, selectedFile } from './demo';
import { columnTypes, rowHeaders } from './grid';
import { workbookLinks } from './toolbar';

@Component({
  selector: 'northstar-workbook',
  standalone: true,
  imports: [RevoGrid],
  schemas: [NO_ERRORS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./workbook.scss'],
  template: `
    <section class="northstar" [attr.data-theme]="dark ? 'dark' : 'light'">
      <header class="northstar-heading">
        <div>
          <h1>{{ state.title }}</h1>
          @if (state.description) {
            <p>{{ state.description }}</p>
          }
        </div>
        <div class="northstar-links">
          @for (link of workbookLinks; track link.icon) {
            <a
              [attr.data-icon]="link.icon"
              [attr.aria-label]="link.label"
              [title]="link.label"
              [href]="link.href"
              target="_blank"
              rel="noopener"
            >
              {{
                link.icon === 'source' || link.icon === 'github'
                  ? ''
                  : link.label
              }}
            </a>
          }
        </div>
      </header>
      <div class="northstar-workbook" [attr.aria-busy]="state.busy">
        <div #tabs class="northstar-sheet-tabs"></div>
        <div class="northstar-toolbar" role="group" aria-label="Workbook tools">
          <div #history [attr.inert]="controlsDisabled ? '' : null"></div>
          <div
            class="northstar-formatting"
            [attr.inert]="controlsDisabled ? '' : null"
          ></div>
          <div class="northstar-toolgroup northstar-file-tools">
            <input
              #file
              type="file"
              accept=".xlsx"
              hidden
              (change)="importFile($event)"
            />
            <button
              #findButton
              type="button"
              class="northstar-action"
              data-icon="find"
              aria-label="Find"
              title="Find"
              [disabled]="controlsDisabled"
              (click)="demo.find(findButton)"
            ></button>
            <button
              #noteButton
              type="button"
              class="northstar-action"
              data-icon="notes"
              aria-label="Notes"
              title="Notes"
              [disabled]="controlsDisabled"
              (click)="demo.note(noteButton)"
            ></button>
            <button
              type="button"
              class="northstar-action"
              data-icon="import"
              aria-label="Import XLSX"
              title="Import XLSX"
              [disabled]="controlsDisabled"
              (click)="file.click()"
            ></button>
            <button
              type="button"
              class="northstar-action"
              data-icon="export"
              aria-label="Export XLSX"
              title="Export XLSX"
              [disabled]="controlsDisabled"
              (click)="demo.export()"
            ></button>
          </div>
        </div>
        <div class="northstar-formula">
          <input
            #address
            name="address"
            aria-label="Cell address"
            [value]="state.addressDraft ?? state.address"
            [attr.aria-invalid]="!!state.addressError"
            [disabled]="controlsDisabled"
            spellcheck="false"
            (focus)="demo.beginAddress(address.value)"
            (input)="demo.setAddressDraft(address.value)"
            (keydown)="$event.stopPropagation()"
            (keydown.enter)="demo.navigate(address.value)"
            (keydown.escape)="demo.cancelAddress()"
          />
          <div
            #formula
            class="northstar-formula-host"
            [attr.inert]="controlsDisabled || state.navigating ? '' : null"
          ></div>
          @if (state.kind) {
            <span class="northstar-badge" [attr.data-kind]="state.kind">{{
              state.kind
            }}</span>
          }
        </div>
        @for (view of [state.view]; track view.revision) {
          <revo-grid
            class="northstar-grid cell-border"
            [theme]="dark ? 'darkCompact' : 'compact'"
            [rowSize]="24"
            [colSize]="view.grid.colSize"
            [stretch]="view.grid.stretch"
            [rowHeaders]="rowHeaders"
            [columnTypes]="columnTypes"
            [columns]="view.grid.columns"
            [source]="view.grid.source"
            [plugins]="view.grid.plugins"
            [filter]="view.grid.filter"
            [attr.inert]="state.busy ? '' : null"
            [history]="view.grid.history"
            [sorting]="view.grid.sorting"
            [formulaWorkbook]="view.grid.formulaWorkbook"
            [formulaNames]="view.grid.formulaNames"
            [dataGridContextMenu]="view.grid.dataGridContextMenu"
            [dataGridFormatting]="view.grid.dataGridFormatting"
            [gridFind]="view.grid.gridFind"
            [gridNotes]="view.grid.gridNotes"
            [resize]="true"
            [range]="true"
            [hideAttribution]="true"
            (aftergridrender)="connect($event, view.revision, formula, history)"
          >
          </revo-grid>
        }
        <footer
          class="northstar-status"
          role="status"
          [attr.data-error]="state.error || !!state.addressError"
        >
          <span>{{ state.addressError || state.status }}</span>
          <div class="northstar-legend">
            <span><b>123</b> Input</span><span><i>ƒx</i> Formula</span>
          </div>
          <a href="https://rv-grid.com/" target="_blank" rel="noopener"
            >Built with RevoGrid</a
          >
        </footer>
      </div>
    </section>
  `,
})
export class WorkbookComponent implements AfterViewInit, OnDestroy {
  private readonly change = inject(ChangeDetectorRef);
  readonly demo = createDemo(() => this.change.markForCheck());
  readonly state = this.demo.state;
  readonly rowHeaders = rowHeaders;
  readonly columnTypes = columnTypes;
  @ViewChild('tabs', { static: true }) private tabs!: ElementRef<HTMLElement>;
  readonly workbookLinks = workbookLinks;
  dark = false;
  get controlsDisabled() {
    return this.state.busy || !this.state.gridReady;
  }

  private readonly stopTheme = observeCurrentTheme((dark) => {
    this.dark = dark;
    this.change.markForCheck();
  });

  connect(
    event: Event,
    revision: number,
    formula: HTMLElement,
    history: HTMLElement,
  ) {
    this.demo.connect(
      event.currentTarget as HTMLRevoGridElement,
      revision,
      formula,
      history,
    );
  }

  importFile(event: Event) {
    const file = selectedFile(event.currentTarget as HTMLInputElement);
    if (file) void this.demo.import(file);
  }

  ngAfterViewInit() {
    this.demo.mountTabs(this.tabs.nativeElement);
  }

  ngOnDestroy() {
    this.stopTheme();
    this.demo.destroy();
  }
}
