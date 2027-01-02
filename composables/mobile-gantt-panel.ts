/** Set the Gantt divider once after the panel plugin has rendered on a phone. */
export function configureMobileGanttPanel(
  grid: Pick<
    HTMLRevoGridElement,
    | 'getPlugins'
    | 'isConnected'
    | 'clientWidth'
    | 'addEventListener'
    | 'removeEventListener'
    | 'componentOnReady'
  >,
): () => void {
  if (!window.matchMedia('(max-width: 650px)').matches) return () => {};
  let pending = false;
  let disposed = false;
  const adjust = async () => {
    if (pending || disposed) return;
    pending = true;
    try {
      const plugins = await grid.getPlugins();
      const panel = plugins.find(
        (
          plugin,
        ): plugin is typeof plugin & {
          getPanelWidth(): number | null;
          setPanelWidth(width: number): void;
        } =>
          typeof (plugin as { getPanelWidth?: unknown }).getPanelWidth ===
            'function' &&
          typeof (plugin as { setPanelWidth?: unknown }).setPanelWidth ===
            'function',
      );
      if (
        !disposed &&
        grid.isConnected &&
        panel?.getPanelWidth() != null &&
        grid.clientWidth > 0
      ) {
        disposed = true;
        grid.removeEventListener('aftergridrender', adjust);
        panel.setPanelWidth(Math.max(100, grid.clientWidth - 210));
      }
    } catch {
      // A grid can be removed while a view switch is in progress.
    } finally {
      pending = false;
    }
  };
  grid.addEventListener('aftergridrender', adjust);
  void grid
    .componentOnReady()
    .then(adjust)
    .catch(() => undefined);
  return () => {
    disposed = true;
    grid.removeEventListener('aftergridrender', adjust);
  };
}
