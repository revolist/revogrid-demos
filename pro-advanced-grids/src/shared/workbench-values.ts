/** Small formatting and DOM helpers shared by independent demo views. */
export const make = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = '',
  className = '',
) => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
};
export const number = (value: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value);
export const total = <T>(rows: readonly T[], get: (row: T) => number) =>
  rows.reduce((sum, row) => sum + get(row), 0);
export const matches = (query: string, ...values: string[]) =>
  values.some((value) => value.toLowerCase().includes(query));
export const fixedDate = (offset: number) =>
  new Date(Date.UTC(2026, 9, 12 + offset));

export const pct = (value: number) => `${number(value)}%`;
export const compactMoney = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);

export const money = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
