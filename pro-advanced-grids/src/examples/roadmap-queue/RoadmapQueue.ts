import { createControl } from '@revolist/ui/control-presentation';
import { defineCustomElements } from '@revolist/revogrid/loader';
import { ColumnStretchPlugin } from '@revolist/revogrid-pro';
import { applyControlPresentation } from '@revolist/ui';
import { createSearchActionBar, PopoverController } from '@revolist/ui/native';
import { defineDropdown, destroyDropdown } from '@revolist/ui/dropdown/index';
import {
  initialTasks,
  stages,
  signalOptions,
  signalDropdownConfig,
  displayOptions,
  displayDropdownConfig,
  initialDisplay,
  type Signal,
  type Task,
} from './data';
import { createColumns, createGrouping, groupToggle } from './roadmap';
import '@revolist/ui/search-action-bar.scss';
import './roadmap.css';

defineCustomElements();
export function load(parentSelector: string, rows: Task[] = initialTasks) {
  const parent = document.querySelector(parentSelector);
  if (!parent) throw new Error(`Container not found: ${parentSelector}`);
  let source = rows.map((task) => ({ ...task }));
  let query = '';
  let selectedSignals: Signal[] = [];
  let visible = new Set(initialDisplay);
  let dense = true;
  let context = false;
  let displaySelection = [...initialDisplay];
  let expanded = true;
  const popover = new PopoverController();
  let activeAnchor: HTMLElement | null = null;
  const section = document.createElement('section');
  section.className = 'roadmap-demo';
  section.innerHTML = `
    <div class="roadmap-toolbar">
      <div class="roadmap-toolbar-summary">
        <button type="button" class="rv-btn rv-btn-primary rv-btn-icon"
          data-action="new" aria-label="New work item">+</button>
        <div class="roadmap-stats"></div>
      </div>
    </div>
    <div class="roadmap-grid-host"></div>
    <footer class="roadmap-footer">
      <div class="roadmap-stage-mix"></div>
      <span class="roadmap-visible-count"></span>
    </footer>`;
  const find = <T extends Element>(selector: string) =>
    section.querySelector<T>(selector)!;
  const stats = find<HTMLDivElement>('.roadmap-stats');
  const mix = find<HTMLDivElement>('.roadmap-stage-mix');
  const counter = find<HTMLSpanElement>('.roadmap-visible-count');
  const groupButton = createControl(document, 'button');
  groupButton.type = 'button';
  groupButton.classList.add('rv-btn-icon');
  const groupIcon = document.createElement('span');
  groupIcon.className = 'rv-svg-icon';
  groupIcon.setAttribute('aria-hidden', 'true');
  groupButton.append(groupIcon);
  const renderGroupToggle = () => {
    const { icon, label } = groupToggle(expanded);
    groupIcon.innerHTML = icon;
    groupButton.setAttribute('aria-label', label);
    groupButton.title = label;
  };
  const displayHost = document.createElement('div');
  displayHost.className = 'roadmap-display-filter';
  const signalHost = document.createElement('div');
  signalHost.className = 'roadmap-signal-filter';
  const renderSignals = () =>
    defineDropdown(signalHost, {
      className: 'rv-multi-select',
      source: signalOptions,
      value: selectedSignals,
      placeholder: 'Readiness',
      config: signalDropdownConfig,
      onChange: (value) => {
        selectedSignals = Array.isArray(value)
          ? (value as Signal[])
          : [value as Signal];
        renderSignals();
        refresh();
      },
    });
  const grid = document.createElement('revo-grid');
  grid.className = 'roadmap-grid';
  grid.theme = 'compact';
  grid.rowSize = 42;
  grid.hideAttribution = true;
  grid.plugins = [ColumnStretchPlugin];
  grid.stretch = 'all';
  find('.roadmap-grid-host').append(grid);
  const search = createSearchActionBar(document, {
    label: 'Search exhibition work',
    placeholder: 'Search exhibition...',
  });
  search.setActions([groupButton, displayHost, signalHost]);
  renderGroupToggle();
  find('.roadmap-toolbar').append(search.element);
  applyControlPresentation(section);
  parent.append(section);
  const filtered = () => {
    const term = query.trim().toLowerCase();
    return source.filter(
      (task) =>
        (!term ||
          [task.title, task.id, task.label, ...task.owners].some((value) =>
            value.toLowerCase().includes(term),
          )) &&
        (!selectedSignals.length || selectedSignals.includes(task.signal)),
    );
  };
  const openPanel = (
    anchor: HTMLElement,
    build: (panel: HTMLDivElement) => void,
  ) => {
    if (popover.isOpen && activeAnchor === anchor) {
      popover.close();
      return;
    }
    const panel = document.createElement('div');
    panel.className = 'rv-popover roadmap-popover';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Exhibition options');
    build(panel);
    applyControlPresentation(panel);
    popover.open({
      anchor,
      content: panel,
      restoreFocus: true,
      onClose: () => {
        activeAnchor = null;
      },
    });
    activeAnchor = anchor;
  };
  const button = (panel: HTMLElement, label: string, onClick: () => void) => {
    const item = createControl(document, 'button');
    item.type = 'button';
    item.textContent = label;
    item.addEventListener('click', onClick);
    panel.append(item);
  };
  const heading = (panel: HTMLElement, label: string) => {
    const element = document.createElement('strong');
    element.textContent = label;
    panel.append(element);
  };
  const refreshColumns = () => {
    grid.columns = createColumns(
      (task, anchor) =>
        openPanel(anchor, (panel) => {
          heading(panel, 'Move to');
          stages.forEach((stage) =>
            button(panel, stage, () => {
              source = source.map((row) =>
                row.id === task.id
                  ? {
                      ...row,
                      stage,
                      signal: stage === 'Ready' ? 'Ready' : row.signal,
                    }
                  : row,
              );
              popover.close();
              refresh();
            }),
          );
        }),
      visible,
      context,
    );
  };
  const refresh = () => {
    const items = filtered();
    grid.grouping = createGrouping(items, expanded);
    grid.source = items;
    stats.replaceChildren(
      ...[
        ['Items', source.length],
        ['Delayed', source.filter((t) => t.signal === 'Delayed').length],
        [
          'Needs review',
          source.filter((t) => t.signal === 'Needs review').length,
        ],
        [
          'Ready',
          `${source.filter((t) => t.stage === 'Ready').length} / ${source.length}`,
        ],
      ].map(([label, value]) => {
        const item = document.createElement('span');
        const number = document.createElement('b');
        item.append(document.createTextNode(`${label} `), number);
        number.textContent = String(value);
        return item;
      }),
    );
    mix.replaceChildren(
      ...stages.map((stage) => {
        const item = document.createElement('span');
        const dot = document.createElement('i');
        dot.className = `roadmap-stage-dot roadmap-stage-dot--${stage.toLowerCase().replaceAll(' ', '-')}`;
        item.append(
          dot,
          document.createTextNode(
            `${stage}: ${items.filter((task) => task.stage === stage).length}`,
          ),
        );
        return item;
      }),
    );
    counter.textContent = `${items.length} visible of ${source.length} items`;
  };
  search.input.addEventListener('input', () => {
    query = search.input.value;
    refresh();
  });
  const renderDisplay = () =>
    defineDropdown(displayHost, {
      className: 'rv-multi-select',
      source: displayOptions,
      value: displaySelection,
      placeholder: 'Display',
      config: displayDropdownConfig,
      onChange: (value) => {
        displaySelection = Array.isArray(value) ? value : [value];
        dense = displaySelection.includes('compact');
        context = displaySelection.includes('context');
        visible = new Set(displaySelection);
        grid.rowSize = dense ? 42 : 56;
        refreshColumns();
        renderDisplay();
      },
    });
  groupButton.addEventListener('click', async () => {
    const plugins = await grid.getPlugins();
    const grouping = plugins.find(
      (plugin) => 'setAllGroupsExpanded' in plugin,
    ) as { setAllGroupsExpanded(value: boolean): void } | undefined;
    if (!grouping) return;
    expanded = !expanded;
    grouping.setAllGroupsExpanded(expanded);
    renderGroupToggle();
  });
  const add = find<HTMLButtonElement>('[data-action="new"]');
  add.addEventListener('click', () =>
    openPanel(add, (panel) => {
      const form = document.createElement('form');
      const label = document.createElement('label');
      const input = createControl(document, 'input');
      input.required = true;
      label.append('Work item ', input);
      const submit = createControl(document, 'button');
      submit.type = 'submit';
      submit.className = 'rv-btn rv-btn-primary';
      submit.textContent = 'Add work item';
      form.append(label, submit);
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const title = input.value.trim();
        if (!title) return;
        source = [
          ...source,
          {
            id: `EXH-${Date.now()}`,
            title,
            owners: [],
            label: 'Interpretation',
            due: '—',
            progress: null,
            signal: 'Pending',
            stage: 'Proposed',
          },
        ];
        popover.close();
        refresh();
      });
      panel.append(form);
    }),
  );
  refreshColumns();
  renderSignals();
  renderDisplay();
  refresh();
  return () => {
    popover.close(false);
    destroyDropdown(signalHost);
    destroyDropdown(displayHost);
    search.destroy();
    section.remove();
  };
}
