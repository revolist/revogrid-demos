/** Open the grid's normal text editor for a newly inserted line. */
export async function editNewForecastLine(
  grid: HTMLRevoGridElement,
  row: number,
  finish: (value: string, cancelled: boolean) => void,
) {
  await grid.componentOnReady();
  await grid.scrollToRow(row);
  // Let the previous editor finish closing before listening for cancellation.
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const applyOnClose = grid.applyOnClose;
  grid.applyOnClose = true;
  grid.readonly = false;

  let settled = false;
  let keyboardSave = false;
  let pendingValue: string | undefined;
  const complete = (value: string, cancelled: boolean) => {
    if (settled) return;
    settled = true;
    grid.removeEventListener('beforeedit', onSave);
    grid.removeEventListener('canceledit', onCancel);
    grid.removeEventListener('keydown', onKeyDown, true);
    queueMicrotask(() => {
      grid.readonly = true;
      grid.applyOnClose = applyOnClose;
      finish(value, cancelled);
    });
  };
  const onSave = (event: Event) => {
    const edit = event as CustomEvent<{ prop: string; val: unknown }>;
    if (edit.detail.prop !== 'label') return;
    event.preventDefault();
    const value = String(edit.detail.val ?? '');
    if (keyboardSave) pendingValue = value;
    else complete(value, false);
  };
  const onCancel = () =>
    pendingValue === undefined
      ? complete('', true)
      : complete(pendingValue, false);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.isComposing) keyboardSave = true;
  };
  grid.addEventListener('beforeedit', onSave);
  grid.addEventListener('canceledit', onCancel);
  grid.addEventListener('keydown', onKeyDown, true);
  await grid.setCellEdit(row, 'label');
}
