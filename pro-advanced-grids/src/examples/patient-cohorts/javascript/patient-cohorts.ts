import {
  cohortChoices,
  cohortRiskChoices,
  cohortGroupingChoices,
  createCohortColumnMenu,
} from '../cohort-config';
import { bindCohortTooltip } from '../cohort-tooltip';
import { createCohortColumns } from '../cohort-columns';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Switch } from '@revolist/ui/react';
import expandIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-down.svg?raw';
import collapseIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-up.svg?raw';
import { stretchedColumnWidth } from '../../../../../composables/column-stretch';
import { mountTabs } from '@revolist/ui/native';
import type { DataType } from '@revolist/revogrid';
import { type CohortSortKey } from '../cohort-sort';
import {
  button,
  make,
  number,
  select,
  total,
  type Example,
} from '../../../shared/workbench-ui';

import {
  signals,
  cardiology,
  outcomes,
  rate,
  stageNames,
  cohortGroupNames,
  projectCohorts,
  summarizeCohorts,
  type CohortGrouping,
} from '../cohort-model';

export const patientCohorts: Example = {
  id: 'patient-cohorts',
  title: 'Patient Access',
  description: 'Care navigation signals for referral and appointment planning',
  setup(bench) {
    bench.onDispose(bindCohortTooltip(bench.grid));
    let mode: CohortGrouping = 'Intake area';
    let showNotes = true;
    let expanded = new Set(['Clinical Fit', 'Coverage Fit']);
    let sort: { key: CohortSortKey; direction: 1 | -1 } | null = null;
    const tabs = make('div');
    const tabOptions = cohortGroupingChoices.map((name) => ({
      value: name,
      label: name,
    }));
    const tabProps = (value: string) => ({
      value,
      options: tabOptions,
      ariaLabel: 'Cohort grouping',
      className: 'cohort-tabs rv-tabs--underline',
      onChange: (next: string) => {
        mode = next as CohortGrouping;
        expanded = new Set();
        refresh();
      },
    });
    const tabControl = mountTabs(tabs, tabProps(mode));
    bench.onDispose(() => tabControl.destroy());
    bench.summary.hidden = false;
    bench.summary.classList.add('cohort-tab-bar');
    const summary = make('div', '', 'cohort-stage-summary');
    bench.summary.append(tabs);
    bench.toolbar.before(summary);
    const cohort = select(
      'Cohort',
      cohortChoices,
      'Community Rehabilitation',
      () => {
        expanded = new Set();
        refresh();
      },
    );
    const cohortSignals = () =>
      cohort.value === 'Preventive Care Access' ? cardiology : signals;
    const riskFilter = select(
      'Filter by hold risk',
      cohortRiskChoices,
      'All hold risk',
      refresh,
    );
    const stageFilter = select(
      'Filter by largest stage drop',
      ['All stages', ...stageNames],
      'All stages',
      refresh,
    );
    const notesLabel = make('div', '', 'cohort-notes');
    const notesRoot = createRoot(notesLabel);
    const renderNotes = () =>
      notesRoot.render(
        createElement(Switch, {
          checked: showNotes,
          label: 'Notes',
          ariaLabel: 'Toggle signal notes',
          onChange: (checked: boolean) => {
            showNotes = checked;
            renderNotes();
            refresh();
          },
        }),
      );
    renderNotes();
    bench.onDispose(() => notesRoot.unmount());
    const expand = button('Expand', () => {
      const names = groupNames();
      const all = names.every((name) => expanded.has(name));
      expanded = new Set(all ? [] : names);
      refresh();
    });
    bench.toolbar.append(cohort, riskFilter, stageFilter, notesLabel, expand);
    bench.onSearch(refresh);
    bench.onCompactChange(refresh);
    function groupNames() {
      return cohortGroupNames(mode);
    }
    bench.grid.dataGridContextMenu = createCohortColumnMenu(
      (next) => {
        sort = next;
        refresh();
      },
      () => bench.grid,
    );
    let signalWidth = 292;
    const columns = createCohortColumns({
      sort: () => sort,
      showNotes: () => showNotes,
      signals: cohortSignals,
      toggleGroup: (name) => {
        if (expanded.has(name)) expanded.delete(name);
        else expanded.add(name);
        refresh();
      },
      showDetails: (content) => bench.details('Checkpoint details', [content]),
    });
    function refresh() {
      bench.setSubtitle(
        cohort.value === 'Preventive Care Access'
          ? 'Referral triage for high-intent heart care'
          : 'Care navigation signals for referral and appointment planning',
      );
      const { filtered, rows, stats, allExpanded } = projectCohorts({
        signals: cohortSignals(),
        mode,
        riskFilter: riskFilter.value,
        stageFilter: stageFilter.value,
        query: bench.currentQuery(),
        expanded,
        sort,
      });
      tabControl.update(tabProps(mode));
      const totals = summarizeCohorts(stats);
      summary.replaceChildren();
      const answers = make('span', 'Answers');
      answers.append(make('b', number(totals.answers)));
      const hold = make('span', 'Hold Risk', 'cohort-stage-summary__hold');
      hold.append(make('b', number(totals.hold)));
      const started = make('span', 'Started care');
      started.append(
        make('b', `${number(totals.started)} / ${number(totals.answers)}`),
      );
      summary.append(answers, started, hold);
      if (totals.drop) {
        const drop = make('span', 'Largest drop');
        drop.append(
          make('b', `${totals.drop.stage} −${number(totals.drop.count)}`),
        );
        summary.append(drop);
      }
      const expandLabel = allExpanded
        ? 'Collapse all groups'
        : 'Expand all groups';
      expand.innerHTML = allExpanded ? collapseIcon : expandIcon;
      expand.querySelector('svg')?.setAttribute('aria-hidden', 'true');
      expand.setAttribute('aria-label', expandLabel);
      expand.title = expandLabel;
      const signalRowSize = window.matchMedia('(max-width: 650px)').matches
        ? 84
        : 56;
      bench.grid.rowDefinitions = [
        ...rows.map((row, index) => ({
          type: 'rgRow' as const,
          index,
          size: row.group ? 44 : signalRowSize,
        })),
        { type: 'rowPinEnd' as const, index: 0, size: 32 },
      ];
      bench.grid.style.height = `${32 + rows.reduce((sum, row) => sum + (row.group ? 44 : signalRowSize), 0) + (filtered.length ? 32 : 0)}px`;
      const activeColumns = [
        { ...columns[0], size: signalWidth },
        ...columns.slice(1),
      ];
      bench.render(
        activeColumns,
        rows,
        filtered.length
          ? [
              {
                ...stats,
                label: 'Visible Signals',
                count: filtered.length,
                footer: true,
              },
            ]
          : [],
      );
    }
    const observer = new ResizeObserver(() => {
      const minimum = window.matchMedia('(max-width: 650px)').matches
        ? Math.max(150, Math.min(260, bench.grid.clientWidth - 143))
        : 292;
      const next = stretchedColumnWidth(
        bench.grid.clientWidth,
        127 + outcomes.length * 145,
        minimum,
      );
      if (next !== signalWidth) {
        signalWidth = next;
        refresh();
      }
    });
    observer.observe(bench.grid);
    bench.onDispose(() => observer.disconnect());
    refresh();
  },
};
