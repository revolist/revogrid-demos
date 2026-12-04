import {
  createTimeRangeColumnType,
  createTimeRangeDates,
} from '@revolist/revogrid-pro';
import type { Product } from './product-model';
export const productCalendarRange = {
  start: '2026-04-19',
  end: '2026-10-11',
  unit: 'week' as const,
  locale: 'en-US',
};
export const productCalendarDates = createTimeRangeDates(productCalendarRange);
export type ProductPreview = { sku: string; index: number };
export function createProductCalendarType(options: {
  getPreview: () => ProductPreview | undefined;
  setPreview: (preview: ProductPreview | undefined) => void;
  getWindow: () => number;
  getWeeklySalesTarget: () => number;
  refreshCells: (rowIndex: number) => void;
  openWeek: (product: Product, week: number, label: string) => void;
}) {
  return createTimeRangeColumnType({
    ...productCalendarRange,
    label: (row) => `Promotion calendar for ${row.label}`,
    monthDividers: true,
    onPreview: (row, slot, { rowIndex }) => {
      const preview = options.getPreview();
      if (preview && preview.sku === row.sku && preview.index === slot?.index)
        return;
      if (!slot && preview?.sku !== row.sku) return;
      options.setPreview(
        slot ? { sku: row.sku, index: slot.index } : undefined,
      );
      options.refreshCells(rowIndex);
    },
    item: (row, slot) => {
      const product = row.product as Product,
        index = slot.index,
        week = product.promo.length - 26 + index,
        value = product.promo[week] ?? 0,
        sales = product.data[week] ?? 0,
        target = options.getWeeklySalesTarget(),
        label = `Week ending ${slot.label}`;
      const state = !sales
        ? 'No sales'
        : value < 0
          ? 'Promotion at a loss'
          : value
            ? 'Promotion'
            : sales >= target
              ? 'Full price at target'
              : 'Full price';
      return {
        label: `${product.label} · ${label} · ${state}`,
        className: `${!sales ? 'no-data' : value < 0 ? 'loss' : value ? 'promo' : sales >= target ? 'regular' : 'under-target'} ${index < 26 - options.getWindow() ? 'outside-period' : ''}`,
      };
    },
    onActivate: (row, slot) => {
      const product = row.product as Product;
      options.openWeek(
        product,
        product.promo.length - 26 + slot.index,
        `Week ending ${slot.label}`,
      );
    },
  });
}
/** Redraw only the two cells affected by hovering a promotion week. */
export async function refreshProductPreviewCells(
  grid: HTMLRevoGridElement,
  rowIndex: number,
) {
  const providers = await grid.getProviders();
  if (!providers) return;
  for (const prop of ['revenue', 'profit'])
    for (const colType of ['rgCol', 'colPinStart', 'colPinEnd'] as const) {
      const col = providers.column.getColumnIndexByProp(prop, colType);
      if (col >= 0)
        void grid.setDataAt({
          row: rowIndex,
          col,
          colType,
          rowType: 'rgRow',
          skipDataUpdate: true,
        });
    }
}
