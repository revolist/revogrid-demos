import { GridStatePlugin } from '@revolist/revogrid-pro';

export function mountScaleSummaryAlignment(
  grid: HTMLRevoGridElement,
  summary: HTMLElement,
) {
  let summaryFrame = 0;
  let summaryScroll = 0;
  let disposed = false;
  const gridReady = customElements
    .whenDefined('revo-grid')
    .then(() => grid.componentOnReady());
  const alignSummary = () => {
    cancelAnimationFrame(summaryFrame);
    summaryFrame = requestAnimationFrame(() => {
      void gridReady.then(async () => {
        const plugins = await grid.getPlugins();
        if (disposed) return;
        const state = plugins
          .find((plugin) => plugin instanceof GridStatePlugin)
          ?.getState();
        if (!state) return;
        const headers = new Map(
          [
            ...grid.querySelectorAll<HTMLElement>(
              '.rgHeaderCell[aria-colindex]',
            ),
          ].map((header) => [
            Number(header.getAttribute('aria-colindex')),
            header.getBoundingClientRect().width,
          ]),
        );
        const width = (props: string[]) =>
          state.columns.reduce(
            (sum, column, index) =>
              !column.hidden && props.includes(String(column.prop))
                ? sum + (headers.get(index + 1) ?? column.width ?? 0)
                : sum,
            0,
          );
        const groups = [
          ['rank', 'province', 'label'],
          ['Founder', 'Exports', 'Raising'],
          ['revenue'],
          ['margin'],
          ['staff'],
          ['score'],
        ];
        summary.style.gridTemplateColumns = `${groups.map((group) => `${width(group)}px`).join(' ')} minmax(0, 1fr)`;
        const firstPinned = state.columns.some(
          (column) =>
            !column.hidden &&
            groups[0].includes(String(column.prop)) &&
            column.pin === 'colPinStart',
        );
        Array.from(summary.children).forEach((card, index) => {
          const element = card as HTMLElement;
          element.style.transform =
            index === 0 && firstPinned ? '' : `translateX(${-summaryScroll}px)`;
          element.style.zIndex = index === 0 && firstPinned ? '2' : '';
        });
      });
    });
  };
  const onScroll = (
    event: CustomEvent<HTMLRevoGridElementEventMap['viewportscroll']>,
  ) => {
    if (event.detail.dimension === 'rgCol') {
      summaryScroll = event.detail.coordinate;
      alignSummary();
    }
  };
  grid.addEventListener('viewportscroll', onScroll);
  grid.addEventListener('aftercolumnresize', alignSummary);
  const onVisibility = () =>
    requestAnimationFrame(() => {
      if (!disposed) {
        grid
          .querySelectorAll('.rgHeaderCell')
          .forEach((header) => summaryObserver.observe(header));
        alignSummary();
      }
    });
  grid.addEventListener('aftercolumnsset', onVisibility);
  grid.addEventListener('hiddencolumnsupdated', onVisibility);
  const summaryObserver = new ResizeObserver(alignSummary);
  summaryObserver.observe(grid);
  void gridReady.then(() => {
    if (!disposed)
      grid
        .querySelectorAll('revogr-header, .rgHeaderCell')
        .forEach((header) => summaryObserver.observe(header));
  });
  const destroy = () => {
    disposed = true;
    cancelAnimationFrame(summaryFrame);
    summaryObserver.disconnect();
    grid.removeEventListener('viewportscroll', onScroll);
    grid.removeEventListener('aftercolumnresize', alignSummary);
    grid.removeEventListener('aftercolumnsset', onVisibility);
    grid.removeEventListener('hiddencolumnsupdated', onVisibility);
  };
  return { align: alignSummary, destroy };
}
