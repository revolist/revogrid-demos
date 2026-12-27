import type { ReportCell, ReportDrill } from '@revolist/reporting';
import { signedDollars } from './august-review';
import { details, status } from './lesson-grid';

const percent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 2,
});

function accountEffects(contributions: ReportCell['contributions']) {
  const accounts = new Map<string, number>();
  for (const { record, weight } of contributions) {
    const account = String(record.account);
    const effect = (accounts.get(account) ?? 0) + record.amount * weight;
    accounts.set(account, effect);
  }
  return [...accounts].map(
    ([account, effect]) => `${account} ${signedDollars.format(effect)}`,
  );
}

function describeDrill({ line, cell }: ReportDrill) {
  const records = new Set(cell.contributions.map(({ record }) => record.id));
  const count = `${records.size} source records`;
  const comparison = cell.comparison;
  if (!comparison) {
    return `${line} • ${count}`;
  }
  const { fromValue, againstValue, mode } = comparison;
  if (fromValue === null || againstValue === null) {
    return `${line} • ${count} • a comparison operand is unavailable`;
  }
  if (mode === 'percentagePoints') {
    return `${line} • ${percent.format(fromValue)} actual vs ${percent.format(againstValue)} plan • ${count}`;
  }
  if (mode === 'difference') {
    const changes = accountEffects(cell.contributions).join(' · ');
    return `${line} • ${count} • ${signedDollars.format(fromValue - againstValue)} total • ${changes}`;
  }
  return `${line} • ${count} • actual and plan operands`;
}

export function bindDrill(grid: HTMLRevoGridElement) {
  const postings = document.createElement('revo-grid');
  postings.hideAttribution = true;
  postings.theme = 'compact';
  postings.rowSize = 31;
  postings.readonly = true;
  postings.style.height = '15rem';
  postings.columns = [
    { prop: 'id', name: 'Source record', size: 220 },
    { prop: 'scenario', name: 'Scenario', size: 80 },
    { prop: 'amount', name: 'Amount', size: 90 },
    { prop: 'side', name: 'Side', size: 85 },
    { prop: 'weight', name: 'Weight', size: 80 },
    { prop: 'role', name: 'Ratio operand', size: 115 },
    { prop: 'effect', name: 'Signed amount', size: 115 },
  ];
  grid.addEventListener('reportdrill', ({ detail }) => {
    postings.source = detail.cell.contributions.map(
      ({ record, side, weight, role }) => ({
        ...record,
        side,
        weight,
        role,
        // Ratio operands are visible separately and never added up as a change.
        effect: role ? '' : record.amount * weight,
      }),
    );
    status.textContent = describeDrill(detail);
    if (!postings.isConnected) {
      details.append(postings);
    }
  });
  return () => {
    postings.remove();
    postings.source = [];
  };
}
