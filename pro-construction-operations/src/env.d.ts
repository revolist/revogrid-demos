/// <reference types="vite/client" />

import type {
  RowOrderPluginConfig,
  TREE_STATE_CHANGED_EVENT,
} from '@revolist/revogrid-pro';
import type { GanttBeforeTaskChangeDetail } from '@revolist/gantt';
import type {
  EventSchedulerEventChangedDetail,
  EventSchedulerConfig,
  EventSchedulerEventEntity,
  EventSchedulerResourceEntity,
} from '@revolist/scheduler';

// The installed Trial packages expose these bindings at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      eventSchedulerEvents?: readonly EventSchedulerEventEntity[];
      eventScheduler?: EventSchedulerConfig;
      eventSchedulerResources?: readonly EventSchedulerResourceEntity[];
      rowOrder?: RowOrderPluginConfig | false;
      onTreeStateChanged?: (
        event: CustomEvent<
          HTMLRevoGridElementEventMap[typeof TREE_STATE_CHANGED_EVENT]
        >,
      ) => void;
      onGanttBeforeTaskChange?: (
        event: CustomEvent<GanttBeforeTaskChangeDetail>,
      ) => void;
      onEventSchedulerEventChanged?: (
        event: CustomEvent<EventSchedulerEventChangedDetail>,
      ) => void;
    }
  }
}
