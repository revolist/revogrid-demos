// The pinned trial already exports the renderer. Use the Pro source styles
// in the monorepo until the trial stylesheet includes these variants.
import.meta.glob(
  '../../../../packages/pro/plugins/charts/cell-visuals/badge-compact.css',
  { eager: true },
);
