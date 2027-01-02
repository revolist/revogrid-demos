/// <reference types="vite/client" />

import type {
  HistoryConfig,
  RowHeaderFocusEvent,
  MultiRangeSelectionChangeEvent,
  CellFlashConfig,
  CollaborativePresenceConfig,
  FormulaBarConfig,
  FormulaDependencyHighlightConfig,
  FormulaNameDefinition,
  FormulaNamesConfig,
  RowOrderPluginConfig,
  RowSelectConfig,
  DataGridContextMenuConfig,
  DataGridFormattingPresetState,
  ExcelConfig,
} from '@revolist/revogrid-pro';
import 'vue';

declare module 'vue' {
  interface HTMLAttributes {
    [attribute: `data-${string}`]: string | number | boolean | null | undefined;
  }
}

// The installed Trial packages expose these bindings at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      dataGridContextMenu?: false | DataGridContextMenuConfig;
      dataGridFormatting?: DataGridFormattingPresetState;
      exportExcel?: ExcelConfig;
      formulaNames?: FormulaNamesConfig | FormulaNameDefinition[];
      formulaDependencyHighlight?:
        | FormulaDependencyHighlightConfig
        | boolean
        | null;
      cellFlash?: CellFlashConfig;
      collaborativePresence?: CollaborativePresenceConfig;
      formulaBar?: FormulaBarConfig | null;
      rowOrder?: RowOrderPluginConfig | false;
      rowSelect?: RowSelectConfig;
      history?: HistoryConfig;
      onMultirangeselectionchange?: (
        event: CustomEvent<MultiRangeSelectionChangeEvent>,
      ) => void;
      onBeforecopyapply?: (
        event: CustomEvent<
          HTMLRevogrClipboardElementEventMap['beforecopyapply']
        >,
      ) => void;
      onBeforepasteapply?: (
        event: CustomEvent<
          HTMLRevogrClipboardElementEventMap['beforepasteapply']
        >,
      ) => void;
      onRowfocus?: (event: CustomEvent<RowHeaderFocusEvent>) => void;
    }
  }
}
