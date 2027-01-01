import { renderControl } from '@revolist/ui/control-presentation';
import { AdvanceFilterPlugin } from '@revolist/revogrid-pro';
import type {
  ColumnRegular,
  DataType,
  HyperFunc,
  VNode,
} from '@revolist/revogrid';
import {
  firstWorksheetCellReference,
  isFormula,
  numberKind,
  type Sheet,
} from './model';

export const sheetColors: Record<string, string> = {
  Budget: '#1a7f52',
  Revenue: '#2563eb',
  Expenses: '#c2410c',
  Forecast: '#7c3aed',
};

export function worksheetTabColor(sheet: Sheet) {
  return (
    sheet.tabColor ??
    (sheet.northstar ? sheetColors[sheet.id] : undefined) ??
    '#198754'
  );
}

const sheetDescriptions: Record<string, string> = {
  Budget: 'Monthly plan with revenue from Revenue and vendor costs from Expenses',
  Revenue: 'Revenue by segment. Totals feed Budget rows 3 and 4',
  Expenses: 'Recurring vendors. Totals include all vendors when filters are applied.',
  Forecast: 'FY2028 projection using Budget totals and assumptions in rows 3 to 6',
};

export function worksheetDescription(sheet: Sheet) {
  const description = sheet.northstar ? sheetDescriptions[sheet.id] : undefined;
  return description ? `${sheet.name} · ${description}` : sheet.name;
}

const tones = {
  green: ['#dcf3e5', '#11633c'],
  blue: ['#ddeafe', '#1e4fa8'],
  pink: ['#fbe1ec', '#9b1f55'],
  amber: ['#fcefc9', '#8a5300'],
  purple: ['#eae4fd', '#5b33b6'],
  teal: ['#d6f2ee', '#0f5f57'],
  sky: ['#ddf1fc', '#075985'],
  gray: ['#ecedf0', '#374151'],
} as const;
const vendorTones: Record<string, keyof typeof tones> = {
  Payroll: 'purple',
  Infrastructure: 'teal',
  Marketing: 'pink',
  Software: 'blue',
  Facilities: 'gray',
  Travel: 'sky',
  'Professional services': 'amber',
  Active: 'green',
  Renewing: 'blue',
  Review: 'amber',
};
const linkTones: Record<string, keyof typeof tones> = {
  Budget: 'green',
  Revenue: 'blue',
  Expenses: 'amber',
  Forecast: 'purple',
};
const monogramColors = [
  ['#eef2ff', '#3730a3'],
  ['#ecfdf3', '#067647'],
  ['#fff7ed', '#b54708'],
  ['#fdf2f8', '#9d174d'],
  ['#f0f9ff', '#075985'],
  ['#f5f3ff', '#5b21b6'],
] as const;
const currency = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const percent = new Intl.NumberFormat('en-IE', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const followLinkEvent = 'northstarfollowlink';

export function sourceLink(
  sheet: Sheet,
  row: DataType,
  sheets: readonly Sheet[],
) {
  const match = [row.B, row.C]
    .map((value) =>
      isFormula(value) ? firstWorksheetCellReference(value) : undefined,
    )
    .find(Boolean);
  if (!match) return;
  const name = match.worksheet.toLowerCase();
  const worksheet = sheets.find(
    (entry) => entry.northstar && entry.name.toLowerCase() === name,
  );
  if (worksheet && worksheet !== sheet) {
    return {
      worksheet: worksheet.name,
      id: worksheet.id,
      address: match.address,
      hidden: worksheet.hidden === true || worksheet.veryHidden === true,
    };
  }
}

function toneStyle([backgroundColor, color]: readonly [string, string]) {
  return {
    backgroundColor: `light-dark(${backgroundColor}, color-mix(in srgb, ${color} 30%, var(--rv-ui-surface)))`,
    color: `light-dark(${color}, ${backgroundColor})`,
  };
}

export function expenseChoicePill(
  h: HyperFunc<VNode>,
  { label }: { label: string },
) {
  return h(
    'span',
    {
      class: 'northstar-pill',
      style: toneStyle(tones[vendorTones[label] ?? 'gray']),
    },
    label,
  );
}

export function isChangeCell(sheet: Sheet, index: number, row: number) {
  return (
    sheet.northstar &&
    ((sheet.id === 'Forecast' &&
      index === 7 &&
      [7, 8, 9, 10, 11, 12, 13].includes(row)) ||
      (sheet.id === 'Revenue' && row === 14 && index > 1 && index < 13))
  );
}

export function northstarTemplate(
  sheet: Sheet,
  index: number,
  sheets: readonly Sheet[],
): ColumnRegular['cellTemplate'] {
  if (!sheet.northstar) return;
  const expenses = sheet.id === 'Expenses';
  const changes = ['Revenue', 'Forecast'].includes(sheet.id);
  if (index !== 0 && !expenses && !changes) return;
  return (h, { model, prop }) => {
    const row: number = model.rowId;
    const value = model[prop];
    if (value == null || value === '') return '';
    const label = String(value);
    if (expenses && row === 0) {
      return h('span', { class: 'northstar-expense-header' }, [
        h('span', null, label),
        renderControl(h, 'button', {
          unstyled: true,
          type: 'button',
          class: 'northstar-filter',
          'data-icon': 'filter',
          'aria-label': `Filter ${label}`,
          onMouseDown: (event: MouseEvent) => event.stopPropagation(),
          onTouchStart: (event: TouchEvent) => event.stopPropagation(),
          onClick: async (event: MouseEvent) => {
            event.stopPropagation();
            const anchor = event.currentTarget as HTMLElement;
            const grid = anchor.closest(
              'revo-grid',
            ) as HTMLRevoGridElement | null;
            const filter = await grid?.getPlugin(AdvanceFilterPlugin);
            if (anchor.isConnected)
              await filter?.openColumnFilter(prop, anchor);
          },
        }),
      ]);
    }
    if (expenses && (index === 1 || index === 6)) {
      return h('span', { class: 'northstar-cell-label' }, [
        expenseChoicePill(h, { label }),
      ]);
    }
    if (expenses && row > 0 && row < 13) {
      if (index === 0 || index === 5) {
        const initials =
          index === 0
            ? label.replace(/[^A-Za-z0-9]/g, '').slice(0, 1)
            : label
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join('');
        const hash = [...label].reduce(
          (total, char) => total + char.charCodeAt(0),
          0,
        );
        return h('span', { class: 'northstar-cell-label' }, [
          h(
            'span',
            {
              'aria-hidden': 'true',
              class:
                index === 0
                  ? 'northstar-monogram'
                  : 'northstar-monogram is-round',
              style: toneStyle(monogramColors[hash % monogramColors.length]),
            },
            initials,
          ),
          h('span', null, label),
        ]);
      }
    }
    const link = index === 0 ? sourceLink(sheet, model, sheets) : undefined;
    if (link) {
      const badge = 'northstar-pill northstar-link-pill';
      if (link.hidden) {
        const hiddenStatus = `${link.worksheet} hidden`;
        return h(
          'span',
          { class: 'northstar-cell-label northstar-hidden-source' },
          [
            h('span', { title: label }, label),
            h(
              'span',
              { class: badge, style: toneStyle(tones.gray), title: hiddenStatus },
              hiddenStatus,
            ),
          ],
        );
      }
      return h('span', { class: 'northstar-cell-label' }, [
        h('span', null, label),
        renderControl(
          h, 'button',
          {
            unstyled: true,
            type: 'button',
            class: badge,
            style: toneStyle(tones[linkTones[link.id]]),
            'data-icon': 'linked',
            'aria-label': `Open source on ${link.worksheet} for ${label}`,
            onClick: (event: MouseEvent) => {
              event.stopPropagation();
              (event.currentTarget as HTMLElement).dispatchEvent(
                new CustomEvent(followLinkEvent, {
                  bubbles: true,
                  detail: link,
                }),
              );
            },
          },
          link.worksheet,
        ),
      ]);
    }
    if (typeof value === 'number' && isChangeCell(sheet, index, row)) {
      const format =
        numberKind(sheet, row, index) === 'percent' ? percent : currency;
      const isCost = sheet.id === 'Forecast' && [8, 10, 11].includes(row);
      const tone =
        value === 0
          ? tones.gray
          : (isCost ? value < 0 : value > 0)
            ? (['#ecfdf3', '#067647'] as const)
            : (['#fff1ea', '#b93815'] as const);
      const arrow = value === 0 ? '' : value > 0 ? '▲ ' : '▼ ';
      return h('span', { class: 'northstar-cell-label' }, [
        h(
          'span',
          { class: 'northstar-pill northstar-change', style: toneStyle(tone) },
          arrow + format.format(Math.abs(value)),
        ),
      ]);
    }
    return label;
  };
}

export function cellPresentation(
  sheet: Sheet,
  index: number,
  monthly: boolean,
): ColumnRegular['cellProperties'] {
  return ({ model, prop }) => {
    const row = model.rowId;
    const kind = sheet.kinds[row];
    const value = model[prop];
    const input = typeof sheet.rows[row]?.[prop] === 'number';
    const number = typeof value === 'number';
    const expense = sheet.id === 'Expenses' && sheet.northstar;
    const forecast = sheet.id === 'Forecast' && sheet.northstar;
    const margin =
      index > 0 &&
      !(forecast && index === 7) &&
      model.A === 'Operating margin' &&
      number;
    const tint = margin
      ? value >= 0
        ? `rgba(26, 127, 82, ${Math.min(value / 0.2, 1) * 0.16})`
        : `rgba(194, 65, 12, ${Math.min(-value / 0.15, 1) * 0.14})`
      : '';
    return {
      class: {
        [`northstar-row-${kind}`]: Boolean(kind),
        'northstar-indent':
          index === 0 &&
          ['input', 'formula', 'percent', 'assumption'].includes(kind),
        'northstar-quarter-end': monthly && [3, 6, 9, 12].includes(index),
        'northstar-year-total':
          (monthly && index === 13) || (forecast && [1, 6].includes(index)),
        'northstar-number': number,
        'northstar-right':
          number ||
          (kind === 'header' &&
            index > 0 &&
            (!expense || [3, 4].includes(index))),
        'northstar-input': index > 0 && input && number,
        'northstar-negative': number && value < 0,
        'northstar-error':
          typeof value === 'string' &&
          /^#(?:REF!|DIV\/0!|VALUE!|NAME\?|N\/A|NUM!|CYCLE!)/.test(value),
      },
      ...(tint
        ? { style: { backgroundImage: `linear-gradient(${tint}, ${tint})` } }
        : {}),
    };
  };
}
