import { reportSelect } from './report-select';
import { defineCustomElements } from '@revolist/revogrid/loader';
import type { ColumnRegular, DataType } from '@revolist/revogrid';
import { ReportingPlugin, type ReportingConfig } from '@revolist/reporting';
import '@revolist/revogrid-pro/styles.css';

export const controls = document.querySelector<HTMLElement>('#controls')!;
export const details = document.querySelector<HTMLElement>('#details')!;
export const status = document.querySelector<HTMLElement>('#status')!;

export function setTitle(title: string) {
  document.title = title;
  document.querySelector('h1')!.textContent = title;
}

export async function mountStatement(
  reporting: ReportingConfig,
  columns: ColumnRegular[],
  source: DataType[],
) {
  await defineCustomElements();
  const grid = document.createElement('revo-grid');
  grid.hideAttribution = true;
  grid.theme = 'compact';
  grid.rowSize = 31;
  grid.readonly = true;
  grid.style.height = '20rem';
  grid.plugins = [ReportingPlugin];
  grid.columns = columns;
  grid.source = source;
  grid.reporting = reporting;
  document.querySelector('#statement')!.append(grid);
  const plugin = await grid.getPlugin(ReportingPlugin);
  return { grid, controller: plugin!.controller! };
}

export function addSelect<T extends string>(
  label: string,
  options: [T, string][],
  initial: T,
  onChange: (value: T) => void,
) {
  return reportSelect(controls, { label, options, initial, onChange });
}
