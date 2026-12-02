import '@revolist/ui/styles.css';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  inject,
  NO_ERRORS_SCHEMA,
  type OnDestroy,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import {
  ExportExcelPlugin,
  TREE_COLLAPSE_ALL_EVENT,
  TREE_EXPAND_ALL_EVENT,
} from '@revolist/revogrid-pro';
import {
  currentTheme,
  observeCurrentTheme,
} from '../../composables/useRandomData';
import {
  createTreeColumns,
  createTreeConfig,
  createTreeFilterConfig,
  createTreeRows,
  TREE_COLUMN_TYPES,
  TREE_DATA_GRID_CONTEXT_MENU,
  TREE_DATA_GRID_FORMATTING,
  TREE_EXPORT_CONFIG,
  TREE_PLUGINS,
  TREE_ROW_ORDER_CONFIG,
  TREE_ROW_SELECT_CONFIG,
  TREE_STICKY_CELLS_CONFIG,
} from './tree.shared';
import { ButtonGroup, IconButton, Switch } from '@revolist/ui/angular';
import expandIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-down.svg?raw';
import collapseIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-up.svg?raw';
import excelIcon from '@fortawesome/fontawesome-free/svgs/solid/file-excel.svg?raw';

@Component({
  selector: 'tree-data-grid',
  standalone: true,
  imports: [RevoGrid, ButtonGroup, IconButton, Switch],
  schemas: [NO_ERRORS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./tree.scss'],
  template: `
    <section class="tree-showcase" aria-label="Tree Data organization explorer">
      <div class="tree-toolbar">
        <rv-button-group label="Tree actions" className="tree-toolbar__actions">
          <rv-icon-button label="Expand all" [icon]="expandIcon" (click)="expandAll()" />
          <rv-icon-button label="Collapse all" [icon]="collapseIcon" (click)="collapseAll()" />
          <rv-icon-button
            [label]="exporting ? 'Exporting…' : 'Export to Excel'"
            [icon]="excelIcon"
            [disabled]="exporting"
            (click)="exportToExcel()"
          />
        </rv-button-group>
        <rv-switch
          label="Sticky parents"
          [checked]="stickyParents"
          (checkedChange)="setStickyParents($event)"
        />
      </div>
      <revo-grid
        #grid
        class="tree-grid"
        [theme]="theme"
        [plugins]="plugins"
        [columns]="columns"
        [source]="rows"
        [columnTypes]="columnTypes"
        [rowOrder]="rowOrder"
        [rowSelect]="rowSelect"
        [tree]="treeConfig"
        [stickyCells]="stickyCells"
        [range]="true"
        [readonly]="true"
        [resize]="true"
        [filter]="filterConfig"
        [dataGridFormatting]="dataGridFormatting"
        [dataGridContextMenu]="dataGridContextMenu"
        (tree-state-changed)="handleTreeState($event)"
        [stretch]="true"
        [hideAttribution]="true"
      ></revo-grid>
    </section>
  `,
})
export class TreeDataGridComponent implements OnDestroy {
  @ViewChild('grid', { read: ElementRef })
  gridElement?: ElementRef<HTMLRevoGridElement>;

  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly expandIcon = expandIcon;
  readonly collapseIcon = collapseIcon;
  readonly excelIcon = excelIcon;
  exporting = false;

  theme: HTMLRevoGridElement['theme'] = currentTheme().isDark()
    ? 'darkMaterial'
    : 'material';
  private readonly disconnectTheme = observeCurrentTheme((isDark) => {
    this.theme = isDark ? 'darkMaterial' : 'material';
  });
  readonly rows = createTreeRows();
  readonly filterConfig = createTreeFilterConfig(this.rows);
  readonly dataGridFormatting = TREE_DATA_GRID_FORMATTING;
  readonly dataGridContextMenu = TREE_DATA_GRID_CONTEXT_MENU;
  columns = createTreeColumns(this.rows);
  readonly plugins = TREE_PLUGINS;
  readonly columnTypes = TREE_COLUMN_TYPES;
  readonly rowOrder = TREE_ROW_ORDER_CONFIG;
  readonly rowSelect = TREE_ROW_SELECT_CONFIG;
  readonly stickyCells = TREE_STICKY_CELLS_CONFIG;
  stickyParents = true;
  expandedRowIds: Set<string> | undefined;
  treeConfig = createTreeConfig(this.rows);

  ngOnDestroy() {
    this.disconnectTheme();
  }

  expandAll() {
    this.gridElement?.nativeElement.dispatchEvent(
      new CustomEvent(TREE_EXPAND_ALL_EVENT),
    );
  }

  collapseAll() {
    this.gridElement?.nativeElement.dispatchEvent(
      new CustomEvent(TREE_COLLAPSE_ALL_EVENT),
    );
  }

  setStickyParents(checked: boolean) {
    this.stickyParents = checked;
    this.treeConfig = createTreeConfig(this.rows, {
      expandedRowIds: this.expandedRowIds,
      stickyParents: this.stickyParents,
    });
    this.columns = createTreeColumns(this.rows, this.stickyParents);
    this.changeDetector.markForCheck();
  }

  handleTreeState(event: CustomEvent<{ expandedRowIds: Set<string> }>) {
    this.expandedRowIds = new Set(event.detail.expandedRowIds);
    this.treeConfig = createTreeConfig(this.rows, {
      expandedRowIds: this.expandedRowIds,
      stickyParents: this.stickyParents,
    });
  }

  async exportToExcel() {
    const grid = this.gridElement?.nativeElement;
    if (!grid || this.exporting) return;

    this.exporting = true;
    try {
      const gridPlugins = await grid.getPlugins();
      const exportPlugin = gridPlugins.find(
        (plugin) => plugin instanceof ExportExcelPlugin,
      );
      await exportPlugin?.export(TREE_EXPORT_CONFIG);
    } finally {
      this.exporting = false;
      this.changeDetector.markForCheck();
    }
  }
}
