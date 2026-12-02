/** Host-owned content can be mounted beside the title and before the demo actions. */
export interface WorkbenchHeaderSlots {
  titleSuffix: HTMLElement;
  actions: HTMLElement;
}

export interface WorkbenchMountOptions {
  title?: string;
  showSummary?: boolean;
  onHeaderSlotsReady?: (slots: WorkbenchHeaderSlots) => void;
}

export function createWorkbenchHeaderSlots(
  heading: HTMLElement,
): WorkbenchHeaderSlots {
  const document = heading.ownerDocument;
  const title = heading.querySelector('h1');
  if (!title) throw new Error('The workbench header must contain an h1.');
  const titleRow = document.createElement('div');
  titleRow.className = 'workbench-header-title-row';
  const titleSuffix = document.createElement('span');
  titleSuffix.className = 'workbench-header-title-suffix';
  title.replaceWith(titleRow);
  titleRow.append(title, titleSuffix);

  const actions = document.createElement('div');
  actions.className = 'workbench-header-host-actions';
  const add = heading.querySelector<HTMLElement>(':scope > .demo-shell__add');
  heading.append(actions);
  if (add) heading.prepend(add);
  return { titleSuffix, actions };
}
