import type { Product } from './product-model';
import { estimatedWeeksOfCover } from './product-replenishment';

export function needsStockReview(row: Product) {
  const cover = estimatedWeeksOfCover(row.onHand, row.listPrice, row.weeks);
  return cover !== null && cover < 4 && row.decision !== 'replenish';
}

export function exportProductSelection(rows: readonly Product[]) {
  const lines = [
    ['Product', 'SKU', 'Department', 'Decision'],
    ...rows.map((row) => [row.label, row.sku, row.region, row.decision ?? '']),
  ];
  const csv = lines
    .map((line) =>
      line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','),
    )
    .join('\r\n');
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'selected-products.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
