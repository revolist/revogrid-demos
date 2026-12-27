import type { StatementLine } from '@revolist/reporting';

export const commissionLine: StatementLine = {
  id: 'commission',
  name: 'Commission',
  calculation: {
    dependencies: ['sales'],
    evaluate: (getValue) => {
      const sales = getValue('sales');
      const firstTier = Math.min(sales, 10_000);
      const aboveThreshold = Math.max(sales - 10_000, 0);
      return firstTier * 0.05 + aboveThreshold * 0.08;
    },
  },
};
