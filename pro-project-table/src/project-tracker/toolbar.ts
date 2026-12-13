import { h as createElement } from 'preact';
import { DropdownPopup } from '@revolist/ui/dropdown/popup';
import { DropdownPopupContent } from '@revolist/ui/dropdown/content';
import { renderPreactInto } from '@revolist/ui/preact-mount';
import { applyControlPresentation, createControlId } from '@revolist/ui';
import '@revolist/ui/styles.css';
import type { ColumnProp } from '@revolist/revogrid';
import chevronDownIcon from '@fortawesome/fontawesome-free/svgs/solid/chevron-down.svg?raw';
import { createSearchActionBar } from '@revolist/ui/native';
import '@revolist/ui/search-action-bar.scss';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import {
  projectBulkActions,
  projectGroupOptions,
  projectHideableColumns,
  projectSortOptions,
  projectToolbarIcons,
  type ProjectToolbarOption,
  type ProjectHideableColumnOption,
} from './options';
import type {
  ProjectBulkAction,
  ProjectGroupProp,
  ProjectSortValue,
} from './types';

export const PROJECT_TRACKER_TOOLBAR_TAG = 'project-tracker-toolbar';
export const PROJECT_TRACKER_TOOLBAR_ACTION_EVENT =
  'project-tracker-toolbar-action';

export type ProjectTrackerToolbarAction =
  | { action: 'new' }
  | { action: 'filter' }
  | { action: 'clearSelection' }
  | { action: 'toggleGroups' }
  | { action: 'group'; value: ProjectGroupProp }
  | { action: 'sort'; value: ProjectSortValue; additive: boolean }
  | { action: 'bulk'; value: ProjectBulkAction }
  | { action: 'hideColumn'; prop: ColumnProp; visible: boolean };

export type ProjectTrackerToolbarActionEvent =
  CustomEvent<ProjectTrackerToolbarAction>;

export type ProjectTrackerToolbarState = {
  totalRows: number;
  selectedRowsCount: number;
  groupBy: ProjectGroupProp;
  groupsExpanded: boolean;
  sortBy: ProjectSortValue;
  hiddenColumns: ColumnProp[];
  hideableColumns: ProjectHideableColumnOption[];
  filterActive: boolean;
};

const defaultToolbarState: ProjectTrackerToolbarState = {
  totalRows: 0,
  selectedRowsCount: 0,
  groupBy: 'section',
  groupsExpanded: true,
  sortBy: '',
  hiddenColumns: [],
  hideableColumns: projectHideableColumns,
  filterActive: false,
};

export function defineProjectTrackerToolbarElement() {
  if (customElements.get(PROJECT_TRACKER_TOOLBAR_TAG)) {
    return;
  }
  customElements.define(
    PROJECT_TRACKER_TOOLBAR_TAG,
    ProjectTrackerToolbarElement,
  );
}

export function createProjectTrackerToolbar(
  state: Partial<ProjectTrackerToolbarState> = {},
) {
  defineProjectTrackerToolbarElement();
  const toolbar = document.createElement(
    PROJECT_TRACKER_TOOLBAR_TAG,
  ) as ProjectTrackerToolbarElement;
  toolbar.state = state;
  return toolbar;
}

export class ProjectTrackerToolbarElement extends HTMLElement {
  private searchValue = '';
  private searchBar?: ReturnType<typeof createSearchActionBar>;
  private readonly toaster = createToaster();
  private toastHost?: HTMLElement;
  private toastView?: ReturnType<typeof mountToaster>;
  private readonly searchFilterId = 'project-toolbar-search';
  private readonly menuClass = createControlId('project-toolbar-menu');
  private readonly mountedMenus = new Set<HTMLElement>();
  private currentState: ProjectTrackerToolbarState = { ...defaultToolbarState };
  private filterEventHost: HTMLElement | null = null;
  private readonly handleFilterApplied = (event: Event) => {
    if (
      !(event.target instanceof Element) ||
      !event.target.matches('revo-grid.project-tracker-grid')
    )
      return;
    const items = (
      event as CustomEvent<{ multiFilterItems?: Record<string, unknown[]> }>
    ).detail?.multiFilterItems;
    const active = Object.values(items ?? {}).some(
      (filters) => filters.length > 0,
    );
    if (active !== this.currentState.filterActive)
      this.state = { filterActive: active };
  };
  private readonly handleDocumentPointerDown = (event: PointerEvent) => {
    if (!this.isConnected) {
      return;
    }
    if ((event.target as Element | null)?.closest?.(`.${this.menuClass}`))
      return;
    if (!this.contains(event.target as Node)) {
      this.closeMenus();
      return;
    }
    if (
      !(event.target as HTMLElement | null)?.closest?.('.project-grid-menu')
    ) {
      this.closeMenus();
    }
  };

  set state(state: Partial<ProjectTrackerToolbarState>) {
    this.currentState = {
      ...this.currentState,
      ...state,
      hiddenColumns: [
        ...(state.hiddenColumns ?? this.currentState.hiddenColumns),
      ],
      hideableColumns: [
        ...(state.hideableColumns ?? this.currentState.hideableColumns),
      ],
    };
    this.render();
  }

  get state() {
    return {
      ...this.currentState,
      hiddenColumns: [...this.currentState.hiddenColumns],
      hideableColumns: [...this.currentState.hideableColumns],
    };
  }

  connectedCallback() {
    document.addEventListener('pointerdown', this.handleDocumentPointerDown);
    this.toastHost = this.ownerDocument.createElement('div');
    this.ownerDocument.body.append(this.toastHost);
    this.toastView = mountToaster(this.toastHost, { toaster: this.toaster, position: 'top-center' });
    this.filterEventHost = this.parentElement;
    this.filterEventHost?.addEventListener(
      'afterfilterapply',
      this.handleFilterApplied,
      true,
    );
    this.render();
  }

  disconnectedCallback() {
    document.removeEventListener('pointerdown', this.handleDocumentPointerDown);
    this.filterEventHost?.removeEventListener(
      'afterfilterapply',
      this.handleFilterApplied,
      true,
    );
    this.filterEventHost = null;
    this.disposeMenuContent();
    this.searchBar?.destroy();
    this.searchBar = undefined;
    this.toastView?.destroy();
    this.toastHost?.remove();
  }

  private emit(detail: ProjectTrackerToolbarAction) {
    this.dispatchEvent(
      new CustomEvent<ProjectTrackerToolbarAction>(
        PROJECT_TRACKER_TOOLBAR_ACTION_EVENT,
        { bubbles: true, detail },
      ),
    );
  }

  private closeMenus(except?: HTMLDetailsElement) {
    this.querySelectorAll<HTMLDetailsElement>(
      '.project-grid-menu[open]',
    ).forEach((menu) => {
      if (menu !== except) {
        menu.open = false;
      }
    });
  }

  private render() {
    if (!this.isConnected) {
      return;
    }
    const {
      selectedRowsCount,
      groupBy,
      groupsExpanded,
      hiddenColumns,
      hideableColumns,
      filterActive,
    } = this.currentState;
    const groupToggleLabel = groupsExpanded
      ? 'Collapse all groups'
      : 'Expand all groups';
    const openMenu = this.querySelector<HTMLDetailsElement>(
      '.project-grid-menu[open]',
    )?.dataset.toolbarMenu;

    const searchInput = this.querySelector<HTMLInputElement>('[data-project-search]');
    const activeElement = this.ownerDocument.activeElement;
    const searchFocused = activeElement === searchInput;
    const focusedColumn =
      activeElement instanceof HTMLInputElement && this.contains(activeElement)
        ? activeElement.dataset.hideColumn
        : undefined;
    const cursor = searchInput?.selectionStart ?? this.searchValue.length;
    this.disposeMenuContent();
    this.searchBar?.destroy();
    this.searchBar = undefined;
    this.innerHTML = `
      <div class="project-grid-toolbar">
        <button data-toolbar-action="new" type="button" class="project-grid-primary rv-btn-solid rv-btn-icon" aria-label="New project" title="New project">
          ${renderToolbarIcon(projectToolbarIcons.add)}
        </button>
        <div class="project-search-actions" ${selectedRowsCount ? 'hidden' : ''}>
        ${renderMenuControl('Group', 'group', projectToolbarIcons.group)}
        <button
          data-toolbar-action="toggleGroups"
          type="button"
          class="project-grid-menu__trigger project-grid-menu__trigger--button project-grid-icon-button rv-btn-ghost"
          title="${groupToggleLabel}"
          aria-label="${groupToggleLabel}"
          ${groupBy ? '' : 'disabled'}
        >${renderToolbarIcon(groupsExpanded ? projectToolbarIcons.collapse : projectToolbarIcons.expand)}</button>
        ${renderMenuControl('Sort', 'sort', projectToolbarIcons.sort)}
        <button aria-label="Filter" title="Filter" data-toolbar-action="filter" data-filter-active="${filterActive}" type="button" class="project-grid-menu__trigger project-grid-menu__trigger--button rv-btn-ghost">
          ${renderToolbarIcon(projectToolbarIcons.filter)}
          <span class="project-toolbar-label">Filter</span>
        </button>
        <details class="project-grid-menu project-hide-menu" data-toolbar-menu="hide">
          <summary class="rv-btn-ghost" aria-label="Hide columns" title="Hide columns">${renderToolbarIcon(projectToolbarIcons.hide)}<span class="project-toolbar-label">Hide</span></summary>
          <div class="project-grid-menu__panel project-grid-menu__panel--columns">
            ${hideableColumns
              .map(
                (column) => `
              <label class="project-grid-menu__column-option">
                <input type="checkbox" data-hide-column="${String(column.prop)}"${hiddenColumns.includes(column.prop) ? '' : ' checked'} />
                ${renderMenuIcon(column.icon, column.tone)}
                <span>${column.label}</span>
              </label>
            `,
              )
              .join('')}
          </div>
        </details>
        </div>
        <div class="project-bulk-bar" ${selectedRowsCount ? '' : 'hidden'}>
          <span class="project-selection-count">${selectedRowsCount} ${selectedRowsCount === 1 ? 'project' : 'projects'} selected</span>
          ${projectBulkActions
            .map(
              (action) => `
            <button
              type="button"
              class="project-bulk-action ${action.value === 'delete' ? 'rv-btn-danger-ghost' : 'rv-btn-ghost'}"
              data-bulk-action="${action.value}"
              ${selectedRowsCount ? '' : 'disabled'}
            ><span class="project-bulk-icon" aria-hidden="true">${action.icon}</span><span>${action.label}</span></button>
          `,
            )
            .join('')}
          <button type="button" class="rv-btn-ghost" data-toolbar-action="clearSelection">Clear</button>
        </div>
      </div>
    `;
    const actions = this.querySelector<HTMLElement>('.project-search-actions');
    if (actions && !selectedRowsCount) {
      this.searchBar = createSearchActionBar(this.ownerDocument, { label: 'Search projects' });
      this.searchBar.input.dataset.projectSearch = '';
      this.searchBar.input.value = this.searchValue;
      this.searchBar.setActions(Array.from(actions.children));
      actions.replaceWith(this.searchBar.element);
    }
    applyControlPresentation(this);

    this.bindEvents();
    if (searchFocused) {
      const input = this.querySelector<HTMLInputElement>('[data-project-search]');
      input?.focus();
      input?.setSelectionRange(cursor, cursor);
    }
    if (openMenu) {
      const menu = this.querySelector<HTMLDetailsElement>(
        `.project-grid-menu[data-toolbar-menu="${openMenu}"]`,
      );
      if (menu) {
        menu.open = true;
        if (focusedColumn !== undefined) {
          const options =
            menu.querySelectorAll<HTMLInputElement>('[data-hide-column]');
          const checkbox = Array.from(options).find(
            (option) => option.dataset.hideColumn === focusedColumn,
          );
          const target = checkbox ?? menu.querySelector('summary');
          target?.focus({ preventScroll: true });
        }
      }
    }
  }

  private disposeMenuContent() {
    for (const host of this.mountedMenus) renderPreactInto(host, null);
    this.mountedMenus.clear();
  }

  private renderMenuContent(menu: HTMLDetailsElement) {
    const host = menu.querySelector<HTMLElement>('[data-menu-host]');
    if (!host) return;
    if (!menu.open) {
      renderPreactInto(host, null);
      this.mountedMenus.delete(host);
      return;
    }
    const id = menu.dataset.toolbarMenu as 'group' | 'sort';
    const options = id === 'group' ? projectGroupOptions : projectSortOptions;
    const value =
      id === 'group' ? this.currentState.groupBy : this.currentState.sortBy;
    const trigger = menu.querySelector('summary')!;
    const grid = this.closest('.project-grid-shell')?.querySelector(
      'revo-grid',
    );
    const theme = grid?.theme?.includes('dark') ? 'dark' : 'light';
    let shiftKey = false;
    let keepOpen = false;
    const close = () => {
      this.closeMenus();
      this.querySelector<HTMLElement>(
        `[data-toolbar-menu="${id}"] > summary`,
      )?.focus();
    };
    const content = createElement(
      'div',
      {
        onClickCapture: (event: MouseEvent) => {
          shiftKey = event.shiftKey;
        },
        onKeyDownCapture: (event: KeyboardEvent) => {
          shiftKey = event.shiftKey;
        },
      },
      createElement(DropdownPopupContent, {
        options,
        value,
        multiSelect: false,
        search: false,
        searchPlaceholder: '',
        listboxId: `${this.menuClass}-${id}`,
        searchId: `${this.menuClass}-${id}-search`,
        theme,
        config: { autoFocus: true, closeOnTab: true },
        onChange: (next: unknown) => {
          keepOpen = id === 'sort' && shiftKey;
          if (id === 'group')
            this.emit({ action: 'group', value: next as ProjectGroupProp });
          else
            this.emit({
              action: 'sort',
              value: next as ProjectSortValue,
              additive: shiftKey,
            });
        },
        onClose: () => {
          if (!keepOpen) close();
        },
        renderOption: (
          render: typeof createElement,
          option: ProjectToolbarOption<string>,
        ) =>
          render('div', { class: 'option-content' }, [
            render('span', {
              class: `project-grid-menu__type-icon${option.tone ? ` project-grid-menu__type-icon--${option.tone}` : ''}`,
              'aria-hidden': 'true',
              dangerouslySetInnerHTML: { __html: option.icon ?? '' },
            }),
            render('span', {}, option.label),
          ]),
      }),
      id === 'sort'
        ? createElement(
            'p',
            { class: 'project-grid-menu__hint' },
            'Shift-click to add another sort',
          )
        : null,
    );
    this.mountedMenus.add(host);
    renderPreactInto(
      host,
      createElement(DropdownPopup, {
        triggerRef: { current: trigger as unknown as HTMLDivElement },
        portalTarget: this.ownerDocument.body,
        popupClassName: `project-toolbar-dropdown ${this.menuClass}`,
        dropdownMenuId: `${this.menuClass}-${id}-popup`,
        theme,
        onClose: close,
        children: content,
      }),
    );
  }

  private async applySearch(value: string) {
    const grid = this.closest('.project-grid-shell')?.querySelector('revo-grid');
    if (!grid) return;
    const plugins = await grid.getPlugins();
    if (value !== this.searchValue) return;
    const filter = plugins.find((plugin) =>
      typeof (plugin as any).onFilterChange === 'function' && (plugin as any).multiFilterItems,
    ) as { multiFilterItems: Record<string, any[]>; onFilterChange(items: Record<string, any[]>): Promise<void> } | undefined;
    if (!filter) return;
    const items = { ...filter.multiFilterItems };
    const conditions = (items.task ?? []).filter((item) => item.id !== this.searchFilterId);
    if (value.trim()) conditions.push({ id: this.searchFilterId, type: 'contains', value: value.trim(), relation: 'and' });
    if (conditions.length) items.task = conditions;
    else delete items.task;
    await filter.onFilterChange(items);
  }

  private bindEvents() {
    this.querySelector<HTMLInputElement>('[data-project-search]')?.addEventListener('input', (event) => {
      this.searchValue = (event.target as HTMLInputElement).value;
      void this.applySearch(this.searchValue);
    });
    this.querySelectorAll<HTMLDetailsElement>('.project-grid-menu').forEach(
      (menu) => {
        menu.addEventListener('toggle', () => {
          if (!menu.isConnected) return;
          if (menu.open) this.closeMenus(menu);
          this.renderMenuContent(menu);
        });
        menu
          .querySelector('summary')
          ?.addEventListener('click', () => this.closeMenus(menu));
      },
    );

    this.querySelectorAll<HTMLButtonElement>('[data-toolbar-action]').forEach(
      (button) => {
        button.addEventListener('click', () => {
          const action = button.dataset.toolbarAction;
          if (
            action === 'new' ||
            action === 'filter' ||
            action === 'toggleGroups' ||
            action === 'clearSelection'
          ) {
            this.emit({ action });
          }
        });
      },
    );

    this.querySelectorAll<HTMLButtonElement>('[data-bulk-action]').forEach(
      (button) => {
        button.addEventListener('click', () => {
          const value = button.dataset.bulkAction as ProjectBulkAction;
          const count = this.currentState.selectedRowsCount;
          this.emit({ action: 'bulk', value });
          const result = { markReady: 'marked ready', markBlocked: 'blocked', moveLaunch: 'moved to launch', delete: 'deleted' }[value];
          this.toaster.show({ title: `${count} ${count === 1 ? 'project' : 'projects'} ${result}`, tone: 'success' });
        });
      },
    );

    this.querySelectorAll<HTMLInputElement>('[data-hide-column]').forEach(
      (checkbox) => {
        checkbox.addEventListener('change', () => {
          this.emit({
            action: 'hideColumn',
            prop: checkbox.dataset.hideColumn as ColumnProp,
            visible: checkbox.checked,
          });
        });
      },
    );
  }
}

function renderMenuControl(label: string, id: string, icon: string) {
  return `
    <details class="project-grid-menu" data-toolbar-menu="${id}">
      <summary class="rv-btn-ghost" aria-label="${label}" title="${label}">${renderToolbarIcon(icon)}<span class="project-toolbar-label">${label}</span>${renderChevronIcon()}</summary>
      <div data-menu-host="${id}"></div>
    </details>
  `;
}

function renderToolbarIcon(icon: string) {
  return `<span class="project-toolbar-icon" aria-hidden="true">${icon}</span>`;
}

function renderChevronIcon() {
  return `<span class="project-chevron-icon" aria-hidden="true">${chevronDownIcon}</span>`;
}

function renderMenuIcon(icon?: string, tone = 'blue') {
  if (!icon) {
    return '<span class="project-grid-menu__type-icon project-grid-menu__type-icon--empty" aria-hidden="true"></span>';
  }
  return `<span class="project-grid-menu__type-icon project-grid-menu__type-icon--${escapeAttr(tone)}" aria-hidden="true">${icon}</span>`;
}

function escapeAttr(value: unknown) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
