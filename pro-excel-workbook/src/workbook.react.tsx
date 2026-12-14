import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import { observeCurrentTheme } from '../../composables/useRandomData';
import { createDemo, selectedFile } from './demo';
import { columnTypes, rowHeaders } from './grid';
import { workbookLinks } from './toolbar';
import './workbook.scss';

export default function Workbook() {
  const [, render] = useState(0);
  const [demo] = useState(() =>
    createDemo(() => render((revision) => revision + 1)),
  );
  const [dark, setDark] = useState(false);
  const grid = useRef<HTMLRevoGridElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const formula = useRef<HTMLDivElement>(null);
  const history = useRef<HTMLDivElement | null>(null);
  const { state } = demo;
  const { view } = state;
  const connectedGrid = useRef<HTMLRevoGridElement>();
  const controlsDisabled = state.busy || !state.gridReady;

  useLayoutEffect(() => {
    if (grid.current) grid.current.inert = state.busy;
    if (history.current) history.current.inert = controlsDisabled;
    if (formula.current)
      formula.current.inert = controlsDisabled || state.navigating;
  }, [controlsDisabled, state.busy, state.navigating, view.revision]);

  useEffect(() => observeCurrentTheme(setDark), []);
  useEffect(() => {
    if (tabs.current) demo.mountTabs(tabs.current);
    const element = connectedGrid.current;
    if (element && formula.current && history.current) {
      demo.connect(
        element,
        Number(element.dataset.workbookRevision),
        formula.current,
        history.current,
      );
    }
    return () => demo.destroy();
  }, [demo]);

  return (
    <section className="northstar" data-theme={dark ? 'dark' : 'light'}>
      <header className="northstar-heading">
        <div>
          <h1>{state.title}</h1>
          {state.description && <p>{state.description}</p>}
        </div>
        <div className="northstar-links">
          {workbookLinks.map(({ icon, label, href }) => (
            <a
              key={icon}
              data-icon={icon}
              aria-label={label}
              title={label}
              href={href}
              target="_blank"
              rel="noopener"
            >
              {icon === 'source' || icon === 'github' ? null : label}
            </a>
          ))}
        </div>
      </header>
      <div className="northstar-workbook" aria-busy={state.busy}>
        <div ref={tabs} className="northstar-sheet-tabs" />
        <div
          className="northstar-toolbar"
          role="group"
          aria-label="Workbook tools"
        >
          <div ref={history} />
          <div className="northstar-formatting" />
          <div className="northstar-toolgroup northstar-file-tools">
            <input
              ref={file}
              type="file"
              accept=".xlsx"
              hidden
              onChange={(event) => {
                const workbook = selectedFile(event.currentTarget);
                if (workbook) void demo.import(workbook);
              }}
            />
            <button
              type="button"
              className="northstar-action"
              data-icon="find"
              aria-label="Find"
              title="Find"
              disabled={controlsDisabled}
              onClick={(event) => demo.find(event.currentTarget)}
            />
            <button
              type="button"
              className="northstar-action"
              data-icon="notes"
              aria-label="Notes"
              title="Notes"
              disabled={controlsDisabled}
              onClick={(event) => demo.note(event.currentTarget)}
            />
            <button
              type="button"
              className="northstar-action"
              data-icon="import"
              aria-label="Import XLSX"
              title="Import XLSX"
              disabled={controlsDisabled}
              onClick={() => file.current?.click()}
            />
            <button
              type="button"
              className="northstar-action"
              data-icon="export"
              aria-label="Export XLSX"
              title="Export XLSX"
              disabled={controlsDisabled}
              onClick={() => void demo.export()}
            />
          </div>
        </div>
        <div className="northstar-formula">
          <input
            name="address"
            aria-label="Cell address"
            value={state.addressDraft ?? state.address}
            aria-invalid={Boolean(state.addressError)}
            disabled={controlsDisabled}
            spellCheck={false}
            onFocus={(event) => demo.beginAddress(event.currentTarget.value)}
            onChange={(event) =>
              demo.setAddressDraft(event.currentTarget.value)
            }
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === 'Enter') {
                event.preventDefault();
                void demo.navigate(event.currentTarget.value);
              }
              if (event.key === 'Escape') demo.cancelAddress();
            }}
          />
          <div ref={formula} className="northstar-formula-host" />
          {state.kind && (
            <span className="northstar-badge" data-kind={state.kind}>
              {state.kind}
            </span>
          )}
        </div>
        <RevoGrid
          key={view.revision}
          data-workbook-revision={view.revision}
          ref={grid}
          className="northstar-grid cell-border"
          theme={dark ? 'darkCompact' : 'compact'}
          rowSize={24}
          rowHeaders={rowHeaders}
          columnTypes={columnTypes}
          {...view.grid}
          resize
          range
          hideAttribution
          onAftergridrender={(event) => {
            const element = event.currentTarget as HTMLRevoGridElement;
            if (
              element !== grid.current ||
              !formula.current ||
              !history.current
            )
              return;
            connectedGrid.current = element;
            demo.connect(
              element,
              view.revision,
              formula.current,
              history.current,
            );
          }}
        />
        <footer
          className="northstar-status"
          role="status"
          data-error={state.error || Boolean(state.addressError)}
        >
          <span>{state.addressError || state.status}</span>
          <div className="northstar-legend">
            <span>
              <b>123</b> Input
            </span>
            <span>
              <i>ƒx</i> Formula
            </span>
          </div>
          <a href="https://rv-grid.com/" target="_blank" rel="noopener">
            Built with RevoGrid
          </a>
        </footer>
      </div>
    </section>
  );
}
