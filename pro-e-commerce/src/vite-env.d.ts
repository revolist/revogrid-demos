/// <reference types="vite/client" />

import type { ColumnProp } from '@revolist/revogrid';
import type { ContextMenuConfig } from '@revolist/revogrid-pro';

// These plugin bindings are available on the installed grid at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      hideColumns?: ColumnProp[];
      rowContextMenu?: ContextMenuConfig;
      columnContextMenu?: ContextMenuConfig;
      onRowselected?: (
        event: CustomEvent<HTMLRevoGridElementEventMap['rowselected']>,
      ) => void;
    }
  }
}
