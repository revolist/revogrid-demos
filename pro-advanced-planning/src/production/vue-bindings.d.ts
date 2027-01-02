import type { PivotConfig } from '@revolist/pivot';
import type {
  EventSchedulerBeforeEventChangeDetail,
  EventSchedulerConfig,
  EventSchedulerResourceEntity,
} from '@revolist/scheduler';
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
      pivot?: Partial<PivotConfig>;
      eventScheduler?: EventSchedulerConfig;
      eventSchedulerResources?: readonly EventSchedulerResourceEntity[];
      onEventSchedulerBeforeEventChange?: (
        event: CustomEvent<EventSchedulerBeforeEventChangeDetail>,
      ) => void;
    }
  }
}
