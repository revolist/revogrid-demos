/// <reference types="vite/client" />

import 'vue';

declare module 'vue' {
  interface HTMLAttributes {
    [attribute: `data-${string}`]: string | number | boolean | null | undefined;
  }
}

import type {
  GridNotesConfig,
  HistoryConfig,
  FormulaGridWorkbookConfig,
  FormulaNameDefinition,
  FormulaNamesConfig,
  GridFindConfig,
  DataGridContextMenuConfig,
} from '@revolist/revogrid-pro';

// The installed Trial packages expose these bindings at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      formulaNames?: FormulaNamesConfig | FormulaNameDefinition[];
      dataGridContextMenu?: false | DataGridContextMenuConfig;
      history?: HistoryConfig;
      gridNotes?: GridNotesConfig;
      formulaWorkbook?: FormulaGridWorkbookConfig | null;
      gridFind?: GridFindConfig;
    }
  }
}
