import { createControl } from '@revolist/ui/control-presentation';
import type { FocusAfterRenderEvent } from '@revolist/revogrid';
import { TooltipController } from '@revolist/ui/native';
import type {
  FormulaBarState,
  GridNoteChangeEvent,
} from '@revolist/revogrid-pro';
import {
  CellReferencePlugin,
  FormulaBarPlugin,
  sheetReferenceCodec,
} from '@revolist/revogrid-pro';
import {
  defineWorksheetTabs,
  type WorksheetTabsHandle,
  type WorksheetTabsOptions,
} from '@revolist/revogrid-pro/worksheet-tabs';
import {
  connectControls,
  createWorkspace,
  find,
  goToCell,
  note,
  selectionKind,
  summary,
  title,
} from './grid';
import {
  followLinkEvent,
  type sourceLink,
  worksheetDescription,
  worksheetTabColor,
} from './presentation';
import { downloadWorkbook } from './workbook-file';
import { createBrowserWorkbook } from './exceljs-browser';

const defaultAddresses: Record<string, string> = {
  Budget: 'D24',
  Revenue: 'B14',
  Expenses: 'B2',
  Forecast: 'G13',
};

const exportHelp =
  'XLSX includes committed cells. Press Enter in the formula bar to apply an edit.';

function createView(
  workspace: ReturnType<typeof createWorkspace>,
  revision: number,
) {
  return {
    revision,
    sheet: workspace.active,
    sheets: workspace.sheets,
    grid: workspace.gridOptions(),
  };
}

export function createDemo(render: () => void) {
  const workspace = createWorkspace();
  const addresses = new Map<string, string>();
  let activeGrid: HTMLRevoGridElement | undefined;
  let disconnect: (() => void) | undefined;
  let operation: AbortController | undefined;
  let tabs: WorksheetTabsHandle | undefined;
  const tooltips = new TooltipController();
  let noteCounts = new Map<string, number>();
  let noteRequest = 0;
  let tabHost: HTMLElement | null = null;
  let draft:
    | {
        sheet: string;
        address: string;
        text: string;
        start: number;
        end: number;
      }
    | undefined;
  let draftInput: HTMLInputElement | undefined;
  let draftHost: HTMLElement | undefined;
  let detachDraft: (() => void) | undefined;
  const filename = 'Northstar-FY2027.xlsx';

  function worksheetAddress() {
    return (
      addresses.get(workspace.active.id) ??
      (workspace.active.northstar
        ? defaultAddresses[workspace.active.id]
        : 'A1')
    );
  }

  const state = {
    view: createView(workspace, 0),
    title,
    description: summary,
    gridReady: false,
    navigating: false,
    busy: false,
    error: false,
    status: worksheetDescription(workspace.active),
    address: worksheetAddress(),
    addressDraft: undefined as string | undefined,
    addressError: '',
    kind: '',
  };

  function tabOptions(): WorksheetTabsOptions {
    return {
      sheets: state.view.sheets.map((sheet) => ({
        id: sheet.id,
        name: sheet.name,
        color: worksheetTabColor(sheet),
        noteCount: noteCounts.get(sheet.id),
      })),
      hiddenSheets: workspace.hiddenSheets.map(({ id, name }) => ({
        id,
        name,
      })),
      activeId: state.view.sheet.id,
      disabled: state.busy || !state.gridReady,
      onSelect: select,
      onAdd: addSheet,
      onRename: renameSheet,
      onDelete: deleteSheet,
      onDuplicate: duplicateSheet,
      onSetHidden: setSheetHidden,
      onReorder: reorderSheet,
      validateName: workspace.worksheetNameError,
      onChangeColor: setTabColor,
    };
  }

  function update() {
    tabs?.update(tabOptions());
    render();
  }

  function reorderSheet(
    id: string,
    targetId: string,
    placement: 'before' | 'after',
  ) {
    if (!readyGrid()) return;
    workspace.reorderSheet(id, targetId, placement);
    state.view = { ...state.view, sheets: workspace.sheets };
    update();
  }

  async function refreshNoteCounts() {
    const request = ++noteRequest;
    const counts = await workspace.noteCounts();
    if (request === noteRequest) {
      noteCounts = counts;
      update();
    }
  }

  function onNoteChange(event: CustomEvent<GridNoteChangeEvent>) {
    if (!event.detail.pending) void refreshNoteCounts();
  }

  function clearAddressDraft() {
    state.addressDraft = undefined;
    state.addressError = '';
  }

  function syncAddress(
    grid: HTMLRevoGridElement,
    focus: Pick<FocusAfterRenderEvent, 'model' | 'column'> | null,
  ) {
    const model = focus?.model;
    const column = focus?.column;
    const address = model && column ? `${column.prop}${model.rowId + 1}` : '';
    const kind =
      model && column
        ? selectionKind(model[column.prop], column.columnType === 'choice')
        : '';
    if (address === state.address && kind === state.kind) return;
    if (address !== state.address) {
      state.address = address;
      if (address) addresses.set(state.view.sheet.id, address);
      else addresses.delete(state.view.sheet.id);
      if (
        !state.navigating &&
        !grid.ownerDocument.activeElement?.matches(
          '.northstar-formula [name="address"]',
        )
      ) {
        clearAddressDraft();
      }
    }
    state.kind = kind;
    update();
  }

  function onFocus(event: CustomEvent<FocusAfterRenderEvent>) {
    if (
      activeGrid &&
      event.currentTarget === activeGrid &&
      event.detail.model &&
      event.detail.column
    ) {
      syncAddress(activeGrid, event.detail);
    }
  }

  async function onProjectionChange(event: Event) {
    const grid = activeGrid;
    if (!grid || event.target !== grid || !state.gridReady) return;
    // Sorting and filtering can replace the source row at the selected visual index.
    const focus = await grid.getFocused();
    if (grid === activeGrid && grid.isConnected) syncAddress(grid, focus);
  }

  function onFormulaBarChange(event: CustomEvent<FormulaBarState>) {
    if (event.currentTarget !== activeGrid || event.detail.prop == null) return;
    const dropdown =
      state.view.sheet.northstar &&
      state.view.sheet.id === 'Expenses' &&
      ['B', 'C', 'G'].includes(String(event.detail.prop)) &&
      !['B1', 'C1', 'G1'].includes(state.address);
    const kind = selectionKind(event.detail.rawValue, dropdown);
    if (state.kind !== kind) {
      state.kind = kind;
      update();
    }
  }

  function disconnectGrid() {
    if (draft && draftInput) {
      draft.text = draftInput.value;
      draft.start = draftInput.selectionStart ?? draft.text.length;
      draft.end = draftInput.selectionEnd ?? draft.start;
    }
    detachDraft?.();
    detachDraft = undefined;
    draftInput?.remove();
    draftInput = undefined;
    const cleanup = disconnect;
    activeGrid = undefined;
    disconnect = undefined;
    state.gridReady = false;
    state.navigating = false;
    cleanup?.();
  }

  function publishSheet() {
    disconnectGrid();
    state.view = createView(workspace, state.view.revision + 1);
    state.address = worksheetAddress();
    clearAddressDraft();
    state.kind = '';
  }

  function readyGrid() {
    return state.gridReady && !state.busy && activeGrid?.isConnected
      ? activeGrid
      : undefined;
  }

  async function run(
    perform: (signal: AbortSignal) => Promise<void>,
    fallback: string,
  ) {
    if (operation) return;
    const controller = new AbortController();
    const { signal } = controller;
    operation = controller;
    state.busy = true;
    state.error = false;
    clearAddressDraft();
    update();
    try {
      await perform(signal);
    } catch (error) {
      if (!signal.aborted) {
        state.error = true;
        state.status = error instanceof Error ? error.message : fallback;
      }
    } finally {
      if (operation === controller) {
        operation = undefined;
        state.busy = false;
        update();
      }
    }
  }

  function followSource(event: Event) {
    const link = (event as CustomEvent<ReturnType<typeof sourceLink>>).detail;
    if (link && !link.hidden) void select(link.id, link.address);
  }

  async function renameSheet(id: string, name: string) {
    const grid = readyGrid();
    const sheet = workspace.sheets.find((entry) => entry.id === id);
    if (!grid || !sheet || workspace.worksheetNameError(id, name)) return;
    await run(async (signal) => {
      await workspace.renameSheet(sheet, name, grid, signal);
      state.status = `Renamed worksheet to ${name}`;
      publishSheet();
    }, 'Could not rename the worksheet.');
  }

  async function deleteSheet(id: string) {
    const grid = readyGrid();
    if (!grid) return;
    await run(async (signal) => {
      const deleted = await workspace.deleteSheet(id, grid, signal);
      if (!deleted) return;
      if (draft?.sheet === id) draft = undefined;
      addresses.delete(id);
      noteCounts.delete(id);
      state.status = `Deleted worksheet ${deleted.name}`;
      publishSheet();
      void refreshNoteCounts();
    }, 'Could not delete the worksheet.');
  }

  async function duplicateSheet(id: string) {
    const grid = readyGrid();
    if (!grid) return;
    await run(async (signal) => {
      const copy = await workspace.duplicateSheet(id, grid, signal);
      if (!copy) return;
      state.status = `Created ${copy.name}`;
      publishSheet();
    }, 'Could not duplicate the worksheet.');
  }

  async function setSheetHidden(id: string, hidden: boolean) {
    const grid = readyGrid();
    if (!grid) return;
    await run(async (signal) => {
      const sheet = await workspace.setSheetHidden(id, hidden, grid, signal);
      if (!sheet) return;
      if (hidden && draft?.sheet === id) draft = undefined;
      state.status = hidden
        ? `Hid worksheet ${sheet.name}`
        : `Restored worksheet ${sheet.name}`;
      publishSheet();
    }, 'Could not change worksheet visibility.');
  }

  function setTabColor(id: string, value: string | undefined) {
    const sheet = workspace.sheets.find((entry) => entry.id === id);
    if (!sheet || !value || !/^#[0-9a-f]{6}$/i.test(value)) return;
    sheet.tabColor = value;
    update();
  }

  async function addSheet() {
    const grid = readyGrid();
    if (!grid) return;
    await run(async (signal) => {
      await workspace.addSheet(grid, signal);
      state.status = `Added ${workspace.active.name}`;
      publishSheet();
    }, 'Could not add a worksheet.');
  }

  async function select(id: string, address?: string) {
    const grid = readyGrid();
    if (!grid || id === workspace.active.id) return;
    await run(async (signal) => {
      await workspace.select(id, grid, signal);
      signal.throwIfAborted();
      if (address) addresses.set(id, address);
      state.status = worksheetDescription(workspace.active);
      publishSheet();
    }, 'Could not open the worksheet.');
  }

  function preserveFormulaOnTab(event: PointerEvent) {
    if (
      event.button !== 0 ||
      !(event.target instanceof Element) ||
      !event.target.closest('.rv-worksheet-tabs__tab')
    )
      return;
    if (
      event.target.closest<HTMLElement>('[data-worksheet-id]')?.dataset
        .worksheetId === workspace.active.id
    )
      return;
    const input = event.target.ownerDocument.activeElement;
    if (
      !(input instanceof HTMLInputElement) ||
      !activeGrid ||
      (!activeGrid.contains(input) &&
        !input.closest('.northstar-formula-host')) ||
      !input.value.startsWith('=')
    )
      return;
    event.preventDefault();
    if (!draft) {
      draft = {
        sheet: workspace.active.id,
        address: state.address,
        text: input.value,
        start: input.selectionStart ?? input.value.length,
        end: input.selectionEnd ?? input.value.length,
      };
      // Cancel the original editor before its grid is captured and unmounted.
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
    }
  }

  async function finishDraft(value?: string): Promise<boolean> {
    const editing = draft;
    if (!editing) return false;
    if (value !== undefined) editing.text = value;
    draft = undefined;
    detachDraft?.();
    detachDraft = undefined;
    draftInput?.remove();
    draftInput = undefined;
    try {
      if (workspace.active.id !== editing.sheet)
        await select(editing.sheet, editing.address);
      for (let frame = 0; frame < 180 && !readyGrid(); frame++) {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
      }
      const grid = readyGrid();
      if (grid && workspace.active.id === editing.sheet) {
        const found = await goToCell(grid, editing.address, false);
        if (found && value === undefined) return true;
        if (found && value !== undefined) {
          const bar = await grid.getPlugin(FormulaBarPlugin);
          const result = await bar?.setFormulaBarValue(value);
          if (result && !result.invalid) return true;
        }
      }
    } catch {
      // The grid may be replaced while the origin is being restored.
    }
    if (value === undefined) return true;
    if (!workspace.sheets.some(({ id }) => id === editing.sheet)) return false;
    // Keep an uncommitted draft available if the origin cannot be restored.
    draft = editing;
    const grid = readyGrid();
    if (grid && draftHost) await mountDraft(grid, draftHost);
    return false;
  }

  async function mountDraft(grid: HTMLRevoGridElement, host: HTMLElement) {
    const editing = draft;
    if (!editing) return;
    draftHost = host;
    const picker = await grid.getPlugin(CellReferencePlugin);
    if (!picker || editing !== draft || grid !== activeGrid) return;
    const input = createControl(host.ownerDocument, 'input');
    input.className =
      'rv-control rv-formula-bar-input northstar-reference-draft';
    input.setAttribute('aria-label', 'Formula');
    input.value = editing.text;
    input.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && !event.isComposing) {
          event.preventDefault();
          event.stopImmediatePropagation();
          void finishDraft();
        }
      },
      true,
    );
    host.append(input);
    draftInput = input;
    const start = (
      event: CustomEvent<
        HTMLRevoGridElementEventMap['beforecellreferencestart']
      >,
    ) => {
      if (event.detail.input !== input) return;
      event.detail.codec = {
        ...sheetReferenceCodec,
        format: (area) =>
          sheetReferenceCodec.format({
            ...area,
            sheet:
              area.sheet ??
              (workspace.active.id === editing.sheet
                ? undefined
                : workspace.active.name),
          }),
      };
    };
    grid.addEventListener('beforecellreferencestart', start);
    const unbind = picker.bindEditor(input, {
      commit: (text) => finishDraft(text),
      cancel: () => {
        void finishDraft();
      },
    });
    detachDraft = () => {
      unbind();
      grid.removeEventListener('beforecellreferencestart', start);
    };
    input.focus({ preventScroll: true });
    input.setSelectionRange(editing.start, editing.end);
  }

  async function navigate(address?: string) {
    const grid = readyGrid();
    if (!grid || state.navigating) return;
    const requested = address ?? state.addressDraft ?? state.address;
    state.navigating = true;
    update();
    let found = false;
    try {
      found = await goToCell(grid, requested);
    } catch {
      // A worksheet can be replaced while its address is still resolving.
    }
    if (grid !== activeGrid || !grid.isConnected) return;
    state.navigating = false;
    if (found) {
      state.address = requested.trim().toUpperCase();
      addresses.set(state.view.sheet.id, state.address);
      clearAddressDraft();
    } else {
      state.addressError = 'Enter a cell address visible on this worksheet.';
    }
    update();
  }

  return {
    state,
    mount(root: HTMLElement) {
      tooltips.bind(root, '', {
        filter:
          '.northstar-file-tools button[aria-label], .northstar-link-pill[aria-label]',
        delay: 400,
        renderContent: ({ target }) =>
          target.matches('[data-icon="export"]')
            ? exportHelp
            : (target.getAttribute('aria-label') ?? ''),
      });
      tabs?.destroy();
      tabHost = root.querySelector<HTMLElement>('.northstar-sheet-tabs');
      tabHost?.addEventListener('pointerdown', preserveFormulaOnTab, true);
      tabs = tabHost ? defineWorksheetTabs(tabHost, tabOptions()) : undefined;
      void refreshNoteCounts();
    },
    connect(
      grid: HTMLRevoGridElement,
      revision: number,
      formula: HTMLElement,
      history: HTMLElement,
    ) {
      if (
        activeGrid === grid ||
        revision !== state.view.revision ||
        !grid.isConnected
      ) {
        return;
      }
      disconnectGrid();
      activeGrid = grid;
      const disposeControls = connectControls(
        grid,
        formula,
        history,
        state.view.sheet,
      );
      grid.addEventListener('afterfocus', onFocus);
      grid.addEventListener('aftersortingapply', onProjectionChange);
      grid.addEventListener('afterfilterapply', onProjectionChange);
      grid.addEventListener('aftertrimmed', onProjectionChange);
      grid.addEventListener('formulabarchange', onFormulaBarChange);
      grid.addEventListener('gridnotechange', onNoteChange);
      grid.addEventListener(followLinkEvent, followSource);
      const { address, view } = state;
      const isCurrent = () => grid === activeGrid && grid.isConnected;
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(async () => {
          if (!isCurrent()) return;
          try {
            // Start inside the viewport on compact sheets and restore saved cells on return.
            const compact = grid.clientWidth < 640 || grid.clientHeight < 360;
            const target =
              compact && !addresses.has(view.sheet.id) ? 'A1' : address;
            const found = await goToCell(grid, target, false);
            if (!found && isCurrent()) {
              const [first] = await grid.getVisibleSource();
              if (first && isCurrent()) {
                await goToCell(grid, `A${first.rowId + 1}`, false);
              }
            }
          } catch {
            if (isCurrent()) {
              state.addressError = 'Could not restore the worksheet selection.';
            }
          }
          if (isCurrent()) {
            // Let the scrolling refs settle before the accessible name causes a render.
            frame = requestAnimationFrame(() => {
              if (!isCurrent()) return;
              grid.setAttribute('aria-label', view.sheet.name);
              state.gridReady = true;
              update();
              void mountDraft(grid, formula);
            });
          }
        });
      });
      disconnect = () => {
        cancelAnimationFrame(frame);
        grid.removeEventListener('afterfocus', onFocus);
        grid.removeEventListener('aftersortingapply', onProjectionChange);
        grid.removeEventListener('afterfilterapply', onProjectionChange);
        grid.removeEventListener('aftertrimmed', onProjectionChange);
        grid.removeEventListener('formulabarchange', onFormulaBarChange);
        grid.removeEventListener('gridnotechange', onNoteChange);
        grid.removeEventListener(followLinkEvent, followSource);
        disposeControls();
      };
    },
    destroy() {
      noteRequest++;
      tooltips.destroy();
      tabs?.destroy();
      tabHost?.removeEventListener('pointerdown', preserveFormulaOnTab, true);
      tabHost = null;
      tabs = undefined;
      operation?.abort();
      operation = undefined;
      state.busy = false;
      disconnectGrid();
    },
    beginAddress(value: string) {
      state.addressDraft ??= value;
    },
    setAddressDraft(value: string) {
      state.addressDraft = value;
      state.addressError = '';
      update();
    },
    cancelAddress() {
      clearAddressDraft();
      update();
    },
    navigate,
    find(button: HTMLElement) {
      const grid = readyGrid();
      if (grid) void find(grid, button);
    },
    note(button: HTMLElement) {
      const grid = readyGrid();
      if (grid) void note(grid, state.view.sheet, state.address, button);
    },
    async export() {
      const grid = readyGrid();
      if (!grid) return;
      await run(async (signal) => {
        const snapshot = await workspace.snapshot(grid);
        await downloadWorkbook(
          snapshot,
          filename,
          createBrowserWorkbook,
          signal,
        );
        signal.throwIfAborted();
        state.status = `Exported ${filename}. ${exportHelp}`;
      }, 'Could not export the workbook.');
    },
  };
}
