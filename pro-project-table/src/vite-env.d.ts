/// <reference types="vite/client" />

import type { DefineComponent } from 'vue';
import type { ProjectTrackerToolbarActionEvent } from './project-tracker/toolbar';

declare module 'vue' {
  interface GlobalComponents {
    'project-tracker-toolbar': DefineComponent<{
      onProjectTrackerToolbarAction?: (
        event: ProjectTrackerToolbarActionEvent,
      ) => void;
    }>;
  }
}
