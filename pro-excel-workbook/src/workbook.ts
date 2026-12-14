import { defineCustomElements } from '@revolist/revogrid/loader';
import { observeCurrentTheme } from '../../composables/useRandomData';
import { createDemo, selectedFile } from './demo';
import { columnTypes, rowHeaders } from './grid';
import { workbookLinks } from './toolbar';
import './workbook.scss';

export function load(parentSelector: string) {
  const parent = document.querySelector(parentSelector);
  if (!parent) return;
  defineCustomElements();
  const root = document.createElement('section');
  root.className = 'northstar';
  root.innerHTML = `
    <header class="northstar-heading">
      <div><h1></h1><p></p></div>
      <div class="northstar-links">${workbookLinks
        .map(
          ({ icon, label, href }) =>
            `<a data-icon="${icon}" aria-label="${label}" title="${label}" href="${href}" target="_blank" rel="noopener">${['source', 'github'].includes(icon) ? '' : label}</a>`,
        )
        .join('')}</div>
    </header>
    <div class="northstar-workbook">
      <div class="northstar-sheet-tabs"></div>
      <div class="northstar-toolbar" role="group" aria-label="Workbook tools">
        <div data-history></div>
        <div class="northstar-formatting"></div>
        <div class="northstar-toolgroup northstar-file-tools">
          <input type="file" accept=".xlsx" hidden />
          <button type="button" class="northstar-action" data-icon="find" aria-label="Find" title="Find" data-find></button>
          <button type="button" class="northstar-action" data-icon="notes" aria-label="Notes" title="Notes" data-notes></button>
          <button type="button" class="northstar-action" data-icon="import" aria-label="Import XLSX" title="Import XLSX" data-import></button>
          <button type="button" class="northstar-action" data-icon="export" aria-label="Export XLSX" title="Export XLSX" data-export></button>
        </div>
      </div>
      <div class="northstar-formula">
        <input name="address" aria-label="Cell address" spellcheck="false" />
        <div class="northstar-formula-host"></div>
        <span class="northstar-badge"></span>
      </div>
      <footer class="northstar-status" role="status"><span></span><div class="northstar-legend"><span><b>123</b> Input</span><span><i>ƒx</i> Formula</span></div><a href="https://rv-grid.com/" target="_blank" rel="noopener">Built with RevoGrid</a></footer>
    </div>`;
  parent.append(root);

  const get = <T extends HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!;
  const workbook = get('.northstar-workbook');
  const footer = get('footer');
  const status = get('footer span');
  const badge = get('.northstar-badge');
  const address = get<HTMLInputElement>('[name=address]');
  const formula = get('.northstar-formula-host');
  const history = get('[data-history]');
  const importer = get<HTMLButtonElement>('[data-import]');
  const exporter = get<HTMLButtonElement>('[data-export]');
  const file = get<HTMLInputElement>('[type=file]');
  const find = get<HTMLButtonElement>('[data-find]');
  const notes = get<HTMLButtonElement>('[data-notes]');

  let grid: HTMLRevoGridElement;
  let revision = -1;
  let dark = false;
  const demo = createDemo(refresh);
  const { state } = demo;

  demo.mountTabs(get('.northstar-sheet-tabs'));

  function mountSheet() {
    grid?.remove();
    const element = document.createElement('revo-grid');
    const { revision, grid: gridOptions } = state.view;
    const { source, ...options } = gridOptions;
    grid = element;
    grid.className = 'northstar-grid cell-border';
    Object.assign(element, options, {
      theme: dark ? 'darkCompact' : 'compact',
      rowSize: 24,
      rowHeaders,
      columnTypes,
      resize: true,
      range: true,
      hideAttribution: true,
    });
    grid.addEventListener(
      'aftergridrender',
      () => demo.connect(element, revision, formula, history),
      { once: true },
    );
    footer.before(grid);
    grid.source = source;
  }

  function refresh() {
    if (revision !== state.view.revision) {
      revision = state.view.revision;
      mountSheet();
    }
    const disabled = state.busy || !state.gridReady;
    grid.inert = state.busy;
    history.inert = disabled;
    formula.inert = disabled || state.navigating;
    workbook.setAttribute('aria-busy', String(state.busy));
    for (const control of [address, importer, exporter, find, notes]) {
      control.disabled = disabled;
    }
    get('h1').textContent = state.title;
    get('header p').textContent = state.description;
    const addressValue = state.addressDraft ?? state.address;
    if (address.value !== addressValue) address.value = addressValue;
    address.setAttribute('aria-invalid', String(Boolean(state.addressError)));
    badge.textContent = state.kind;
    badge.hidden = !state.kind;
    badge.dataset.kind = state.kind;
    status.textContent = state.addressError || state.status;
    footer.dataset.error = String(state.error || Boolean(state.addressError));
  }

  address.onfocus = () => demo.beginAddress(address.value);
  address.oninput = () => demo.setAddressDraft(address.value);
  address.onkeydown = (event) => {
    event.stopPropagation();
    if (event.key === 'Enter') {
      event.preventDefault();
      void demo.navigate(address.value);
    }
    if (event.key === 'Escape') demo.cancelAddress();
  };
  find.onclick = () => demo.find(find);
  notes.onclick = () => demo.note(notes);
  importer.onclick = () => file.click();
  file.onchange = () => {
    const workbook = selectedFile(file);
    if (workbook) void demo.import(workbook);
  };
  exporter.onclick = () => {
    void demo.export();
  };
  refresh();

  const stopTheme = observeCurrentTheme((value) => {
    dark = value;
    root.dataset.theme = dark ? 'dark' : 'light';
    grid.theme = dark ? 'darkCompact' : 'compact';
  });

  return () => {
    stopTheme();
    demo.destroy();
    root.remove();
  };
}
