/// <reference types="vite/client" />

import type { ColumnProp } from '@revolist/revogrid';
import type {
  RowOrderPluginConfig,
  RowSelectConfig,
  ColumnAddPopupConfig,
  ContextMenuConfig,
} from '@revolist/revogrid-pro';

// These plugin bindings are available on the installed grid at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      hideColumns?: ColumnProp[];
      rowSelect?: RowSelectConfig;
      columnAddPopup?: ColumnAddPopupConfig;
      rowContextMenu?: ContextMenuConfig;
      columnContextMenu?: ContextMenuConfig;
      rowOrder?: RowOrderPluginConfig | false;
      onRowselected?: (
        event: CustomEvent<HTMLRevoGridElementEventMap['rowselected']>,
      ) => void;
    }
  }
}
