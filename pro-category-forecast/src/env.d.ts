/// <reference types="vite/client" />

import type {
  MergeData,
  TooltipPluginConfig,
  ColumnDialogConfig,
  DataGridContextMenuConfig,
} from '@revolist/revogrid-pro';
import 'vue';

declare module 'vue' {
  interface HTMLAttributes {
    [attribute: `data-${string}`]: string | number | boolean | null | undefined;
  }
}

// These plugin bindings are available on the installed grid at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      dataGridContextMenu?: false | DataGridContextMenuConfig;
      tooltip?: TooltipPluginConfig;
      columnDialog?: ColumnDialogConfig;
      cellMerge?: MergeData[];
    }
  }
}
