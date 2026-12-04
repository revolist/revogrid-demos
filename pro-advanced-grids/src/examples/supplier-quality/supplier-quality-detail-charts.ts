import {
  createDotHistogramElement,
  createSegmentedSummaryElement,
  releaseSummaryChartElement,
} from '@revolist/revogrid-pro';
import { colors, type Reading } from './data/supplier-quality-data';

/** Mount the shared detail charts and return their cleanup callback. */
export function mountSupplierDetailCharts(
  histogramHost: HTMLElement,
  dispositionHost: HTMLElement,
  reading: Reading,
) {
  if (!reading.lots.length) return () => {};
  const histogram = createDotHistogramElement(histogramHost.ownerDocument, {
    values: reading.lots.map((lot) => lot.score),
    label: `Scores for ${reading.lots.length} inspected lots`,
    bins: 11,
    maxPoints: reading.lots.length,
    maxStack: reading.lots.length,
    formatValue: (value) => value.toFixed(1),
    tooltip: (value, index) => ({
      title: reading.lots[index].product,
      subtitle: reading.lots[index].disposition,
      metricLabel: 'Score',
      metricValue: value.toFixed(1),
    }),
  });
  const scores = reading.lots.map((lot) => lot.score);
  const low = Math.min(...scores),
    high = Math.max(...scores);
  const bins = new Map<number, number>();
  for (const value of scores) {
    const bin =
      high === low ? 0 : Math.round(((value - low) / (high - low)) * 10);
    bins.set(bin, (bins.get(bin) ?? 0) + 1);
  }
  histogram.style.setProperty(
    '--rv-dot-histogram-height',
    `${Math.max(36, Math.max(...bins.values()) * 5 + 4)}px`,
  );
  const dispositions = createSegmentedSummaryElement(
    dispositionHost.ownerDocument,
    {
      label: `${reading.accepted} accepted, ${reading.rework} rework, ${reading.rejected} rejected`,
      parts: [
        {
          label: 'Accepted',
          value: reading.accepted,
          color: colors.Accepted.stroke,
        },
        { label: 'Rework', value: reading.rework, color: colors.Rework.stroke },
        {
          label: 'Rejected',
          value: reading.rejected,
          color: colors.Rejected.stroke,
        },
      ],
    },
  );
  histogramHost.replaceChildren(histogram);
  dispositionHost.replaceChildren(dispositions);
  return () => {
    releaseSummaryChartElement(histogram);
    releaseSummaryChartElement(dispositions);
    histogram.remove();
    dispositions.remove();
  };
}
