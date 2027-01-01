/// <reference types="vite/client" />

import type { PivotChartsConfig } from '@revolist/pivot';
import type { FormulaNameDefinition, FormulaNamesConfig } from '@revolist/revogrid-pro';

// The installed Trial packages expose these bindings at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      pivotCharts?: PivotChartsConfig;
      formulaNames?: FormulaNamesConfig | FormulaNameDefinition[];
    }
  }
}
