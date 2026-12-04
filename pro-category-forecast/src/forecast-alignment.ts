/** Keep the summary track and pinned section aligned with the grid. */
export function mountForecastAlignment(
  grid: HTMLRevoGridElement,
  section: HTMLElement,
  summary: HTMLElement,
  track: HTMLElement,
) {
  let frame = 0,
    disposed = false;
  const measure = () => {
    const pinned = [...grid.querySelectorAll('revogr-header')].find(
      (header) => header.type === 'colPinStart',
    );
    if (pinned)
      section.style.setProperty(
        '--pinned-width',
        `${pinned.getBoundingClientRect().width}px`,
      );
  };
  const observer = new ResizeObserver(measure);
  const observe = () => {
    if (disposed || !grid.isConnected) return;
    observer.disconnect();
    const pinned = [...grid.querySelectorAll('revogr-header')].find(
      (header) => header.type === 'colPinStart',
    );
    if (pinned) {
      observer.observe(pinned);
      measure();
    }
  };
  const scroll = (
    event: CustomEvent<HTMLRevoGridElementEventMap['viewportscroll']>,
  ) => {
    if (event.detail.dimension === 'rgCol')
      track.style.transform = `translateX(${-event.detail.coordinate}px)`;
  };
  const visibility = (
    event: CustomEvent<{ hiddenColumns: Set<string | number> }>,
  ) => {
    if (event.target !== grid) return;
    const hidden = event.detail.hiddenColumns;
    summary.classList.toggle(
      'forecast-summary--no-pinned',
      hidden.has('department') && hidden.has('label'),
    );
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(observe);
    });
  };
  grid.addEventListener('viewportscroll', scroll);
  grid.addEventListener('hiddencolumnsupdated', visibility);
  void customElements
    .whenDefined('revo-grid')
    .then(() => grid.componentOnReady())
    .then(observe);
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    grid.removeEventListener('viewportscroll', scroll);
    grid.removeEventListener('hiddencolumnsupdated', visibility);
  };
}
