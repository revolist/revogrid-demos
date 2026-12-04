import {
  createButtonElement,
  type createSearchActionBar,
} from '@revolist/ui/native';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import { CONFIGURATOR_AREA_ICONS } from '@revolist/ui/configurator-actions';
export const layouts: Record<
  string,
  {
    row: number;
    header: number;
    search: string;
    checks?: boolean;
    inline?: boolean;
    merges?: boolean;
    page?: boolean;
  }
> = {
  'reliability-index': { row: 52, header: 32, search: 'Search SLOs' },
  'supplier-quality': {
    row: 56,
    header: 48,
    search: 'Search suppliers',
    merges: true,
  },
  'job-schedule': {
    row: 50,
    header: 41,
    search: 'Event, venue or crew…',
    checks: true,
    page: true,
  },
  'patient-cohorts': { row: 56, header: 32, search: 'Search signals' },
  'campaign-performance': {
    row: 51,
    header: 32,
    search: 'Search campaigns',
    checks: true,
    page: true,
  },
  'product-kpis': {
    row: 51,
    header: 32,
    search: 'Search products',
    checks: true,
    page: true,
  },
  'service-visits': {
    row: 51,
    header: 52,
    search: 'Site, manager or technician…',
    checks: true,
    page: true,
  },
  'scale-up-index': {
    row: 44,
    header: 32,
    search: 'Search companies',
    inline: true,
    merges: true,
  },
  'sales-to-target': {
    row: 36,
    header: 40,
    search: 'Search stores',
    inline: true,
    merges: true,
  },
  'brand-scorecard': {
    row: 28,
    header: 56,
    search: 'Search brands',
    inline: true,
    merges: true,
  },
  'project-budget': {
    row: 41,
    header: 32,
    search: 'Line, vendor or person…',
    checks: true,
  },
};

function glyph(button: HTMLButtonElement, icon: string, iconOnly: boolean) {
  button.dataset.icon = icon;
  if (iconOnly) {
    button.classList.add('workbench-icon');
    button.setAttribute('aria-label', button.textContent ?? '');
  }
}

export function arrangeToolbar({
  id,
  section,
  heading,
  toolbar,
  searchBar,
  columns,
  download,
  controls,
  onDispose,
  closeColumns,
  embeddedHeader,
}: {
  id: string;
  section: HTMLElement;
  heading: HTMLElement;
  toolbar: HTMLElement;
  searchBar: ReturnType<typeof createSearchActionBar>;
  columns: HTMLButtonElement;
  download: HTMLButtonElement;
  controls: Element[];
  onDispose: (callback: () => void) => void;
  closeColumns: () => Promise<void>;
  embeddedHeader?: boolean;
}) {
  columns.dataset.icon = 'columns';
  columns.style.setProperty(
    '--glyph',
    `url("data:image/svg+xml,${encodeURIComponent(CONFIGURATOR_AREA_ICONS.columns)}")`,
  );
  const headerActions = heading.querySelector('.primary');
  const layout = layouts[id];
  const document = section.ownerDocument;
  const search = searchBar.element;
  const spacer = document.createElement('span');
  spacer.className = 'workbench-toolbar-spacer';
  glyph(
    columns,
    'columns',
    layout.inline || id === 'product-kpis' || id === 'service-visits',
  );
  glyph(download, 'download', !!layout.inline);
  if (id === 'reliability-index') {
    glyph(columns, 'columns', true);
    glyph(download, 'download', true);
    searchBar.setActions([columns, download]);
    toolbar.replaceChildren(search, spacer, ...controls);
    return;
  }
  if (id === 'supplier-quality') {
    glyph(columns, 'columns', true);
    glyph(download, 'download', true);
    const [division, group, period, exceptions] = controls;
    searchBar.setActions([columns, download]);
    toolbar.classList.add('supplier-quality-toolbar');
    toolbar.replaceChildren(
      division,
      exceptions,
      group,
      period,
      spacer,
      search,
    );
    const summary = section.querySelector('.quality-summary');
    if (summary) summary.before(toolbar);
    toolbar.hidden = false;
    return;
  }
  if (id === 'brand-scorecard') {
    const modes = heading.querySelector('.brand-view-switch');
    const chartControls = section.querySelector('.brand-chart-controls');
    glyph(columns, 'columns', true);
    glyph(download, 'download', true);
    searchBar.setActions([columns, download]);
    toolbar.replaceChildren(
      ...(chartControls ? [chartControls] : []),
      ...controls,
      spacer,
      search,
      ...(modes ? [modes] : []),
    );
    return;
  }
  if (id === 'sales-to-target') {
    const [statusBar, status, sort, fold, region] = controls;
    status.setAttribute('hidden', '');
    glyph(columns, 'columns', true);
    glyph(download, 'download', true);
    searchBar.setActions([columns, download]);
    toolbar.replaceChildren(
      statusBar,
      status,
      sort,
      fold,
      region,
      spacer,
      search,
    );
    return;
  }
  if (id === 'scale-up-index') {
    const filters = document.createElement('div');
    filters.className = 'growth-search-filters';
    filters.append(...controls);
    glyph(columns, 'columns', true);
    glyph(download, 'download', true);
    searchBar.setActions([columns, download]);
    heading.insertBefore(filters, heading.children[1] ?? null);
    heading.insertBefore(search, filters.nextSibling);
    if (headerActions instanceof HTMLButtonElement)
      headerActions.dataset.icon = 'plus';
    toolbar.hidden = true;
    return;
  }
  if (layout.inline) {
    const trigger = createButtonElement(document, {
      label: 'Filter',
      text: '',
      className: 'rv-btn workbench-icon',
    });
    trigger.title = 'Filter';
    trigger.dataset.icon = 'filter';
    const panel = document.createElement('div');
    panel.className = 'workbench-filter-panel';
    panel.hidden = true;
    section.append(panel);
    const popover = new PopoverController();
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', async () => {
      if (popover.isOpen) {
        popover.close(false);
        return;
      }
      await closeColumns();
      if (!trigger.isConnected) return;
      trigger.setAttribute('aria-expanded', 'true');
      popover.open({
        anchor: trigger,
        content: panel,
        appendTo: section,
        display: 'grid',
        onClose: () => trigger.setAttribute('aria-expanded', 'false'),
      });
    });
    const closeFilter = () => popover.close(false);
    columns.addEventListener('click', closeFilter);
    onDispose(() => {
      columns.removeEventListener('click', closeFilter);
      popover.destroy();
      panel.remove();
    });
    const searchActions: Element[] = [];
    const filterValues: {
      control: HTMLElement & { value: string };
      initial: string;
    }[] = [];
    for (const control of controls) {
      if ((control as HTMLElement).dataset.toolbar === 'main')
        toolbar.append(control);
      else if ((control as HTMLElement).dataset.toolbar === 'search')
        searchActions.push(control);
      else {
        panel.append(control);
        if (
          control instanceof HTMLElement &&
          control.dataset.filterDefault !== undefined &&
          typeof (control as HTMLElement & { value?: unknown }).value ===
            'string'
        ) {
          const item = control as HTMLElement & { value: string };
          filterValues.push({
            control: item,
            initial: control.dataset.filterDefault,
          });
        }
      }
    }
    const syncFilterState = () => {
      trigger.dataset.filterActive = String(
        filterValues.some(({ control, initial }) => control.value !== initial),
      );
    };
    panel.addEventListener('change', syncFilterState);
    syncFilterState();
    onDispose(() => panel.removeEventListener('change', syncFilterState));
    searchBar.setActions([trigger, ...searchActions, columns, download]);
    heading.insertBefore(search, heading.children[1] ?? null);
    if (headerActions instanceof HTMLButtonElement)
      headerActions.dataset.icon = 'plus';
    toolbar.hidden = !toolbar.children.length;
    return;
  }
  if (headerActions instanceof HTMLButtonElement)
    headerActions.dataset.icon = 'plus';
  if (id === 'patient-cohorts') {
    download.textContent = 'Export';
    glyph(download, 'download', true);
    const [cohort, risk, stage, notes, expand] = controls;
    expand.classList.add('workbench-icon');
    searchBar.setActions([expand, download]);
    toolbar.replaceChildren(cohort, risk, stage, notes, spacer, search);
  } else if (id === 'campaign-performance') {
    download.textContent = 'Export';
    glyph(download, 'download', true);
    glyph(controls[0] as HTMLButtonElement, 'filter', true);
    searchBar.setActions([controls[0], controls[1], download]);
    toolbar.replaceChildren(...controls.slice(2), search, spacer);
  } else if (id === 'product-kpis') {
    glyph(controls[0] as HTMLButtonElement, 'filter', true);
    const [filter, targets, views, saveView, deleteView, ...guardrails] =
      controls;
    searchBar.setActions([
      filter,
      targets,
      columns,
      saveView,
      deleteView,
      ...guardrails,
    ]);
    toolbar.replaceChildren(views, search);
  } else if (id === 'job-schedule') {
    columns.classList.add('workbench-icon');
    columns.setAttribute('aria-label', 'Columns');
    searchBar.setActions([columns]);
    const weeks = heading.querySelector('.job-schedule__weeks');
    toolbar.replaceChildren(
      ...controls,
      ...(weeks ? [weeks] : []),
      spacer,
      search,
    );
  } else if (id === 'service-visits') {
    if (headerActions instanceof HTMLButtonElement)
      headerActions.dataset.icon = 'calendar-add';
    glyph(download, 'download', true);
    const [service, status, bookAll, selection] = controls;
    if (headerActions instanceof HTMLButtonElement)
      headerActions.classList.remove('rv-btn-primary', 'primary');
    searchBar.setActions([columns, download]);
    toolbar.replaceChildren(
      ...(headerActions instanceof HTMLButtonElement ? [headerActions] : []),
      bookAll,
      service,
      status,
      spacer,
      search,
      selection,
    );
  } else if (id === 'project-budget') {
    glyph(columns, 'columns', true);
    glyph(download, 'download', true);
    const [filters, group, compact, comfortable, filter] = controls;
    searchBar.setActions([filter, compact, comfortable, columns, download]);
    toolbar.replaceChildren(filters, group, spacer, search);
  } else {
    glyph(download, 'download', true);
    searchBar.setActions([columns, download]);
    toolbar.replaceChildren(...controls, spacer, search);
  }
}
