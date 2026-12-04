import { demoTargetHeat } from '../../../../composables/demo-colors';
import { createSegmentedBarElement } from '../../shared/segmented-bar';

export function createSalesLegend(document: Document) {
  const scale = createSegmentedBarElement(document, {
    label: 'Target attainment from behind to ahead',
    total: 5,
    parts: [
      `var(--sales-heat-far-behind, ${demoTargetHeat.farBehind})`,
      `var(--sales-heat-behind, ${demoTargetHeat.behind})`,
      `var(--sales-heat-close, ${demoTargetHeat.close})`,
      `var(--sales-heat-on-target, ${demoTargetHeat.onTarget})`,
      `var(--sales-heat-ahead, ${demoTargetHeat.ahead})`,
    ].map((color) => ({ value: 1, color })),
  });
  scale.classList.add('sales-legend__scale');
  return scale;
}
