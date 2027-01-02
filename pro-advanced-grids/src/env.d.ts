/// <reference types="vite/client" />

import type {
  ColumnDialogConfig,
  DataGridContextMenuConfig,
  GridStatusLineConfig,
  TooltipPluginConfig,
  GridConfiguratorConfig,
  KeyedRowSelectionChange,
  KeyedRowSelectionConfig,
  MergeData,
  PageChangeEvent,
  PaginationFullConfig,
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
      tooltip?: TooltipPluginConfig;
      dataGridContextMenu?: false | DataGridContextMenuConfig;
      gridStatusLine?: GridStatusLineConfig;
      cellMerge?: MergeData[];
      columnDialog?: ColumnDialogConfig;
      gridConfigurator?: GridConfiguratorConfig;
      keyedRowSelection?: KeyedRowSelectionConfig;
      pagination?: Partial<PaginationFullConfig>;
      onPagechange?: (event: CustomEvent<PageChangeEvent>) => void;
      onKeyedrowselectionchange?: (
        event: CustomEvent<KeyedRowSelectionChange>,
      ) => void;
    }
  }
}
