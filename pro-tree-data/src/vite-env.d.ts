/// <reference types="vite/client" />

import {
  type RowOrderPluginConfig,
  type RowSelectConfig,
  type DataGridContextMenuConfig,
  type TREE_STATE_CHANGED_EVENT,
} from '@revolist/revogrid-pro';

// These plugin bindings are available on the installed grid at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      dataGridContextMenu?: false | DataGridContextMenuConfig;
      rowSelect?: RowSelectConfig;
      rowOrder?: RowOrderPluginConfig | false;
      onTreeStateChanged?: (
        event: CustomEvent<
          HTMLRevoGridElementEventMap[typeof TREE_STATE_CHANGED_EVENT]
        >,
      ) => void;
    }
  }
}
