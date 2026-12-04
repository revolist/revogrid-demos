import type { ColumnData } from '@revolist/revogrid';

export function groupedMetrics(columns: ColumnData): ColumnData {
  return columns.map((column) =>
    'children' in column
      ? { ...column, children: groupedMetrics(column.children) }
      : { ...column, sortable: false },
  );
}

import { renderCellAction } from '@revolist/revogrid-pro';
import type { ColumnRegular } from '@revolist/revogrid';

type Template = NonNullable<ColumnRegular['cellTemplate']>;
export function cellAction(
  h: Parameters<Template>[0],
  title: string,
  label: string | ReturnType<Parameters<Template>[0]>,
  callback: () => void,
) {
  return renderCellAction(h, {
    label: title,
    className: 'cell-action',
    ...(typeof label === 'string' ? { text: label } : { content: () => label }),
    onActivate: callback,
  });
}
