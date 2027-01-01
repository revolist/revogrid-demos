import { Input as UiInput } from '@revolist/ui/react-control';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import { Dropdown, SearchActionBar, SvgIcon } from '@revolist/ui/react';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import { ButtonControl } from '@revolist/ui/react-control';
import { ColumnStretchPlugin } from '@revolist/revogrid-pro';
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
import './roadmap.css';

export default function RoadmapQueue() {
  const [source, setSource] = useState<Task[]>(() =>
    initialTasks.map((task) => ({ ...task })),
  );
  const [query, setQuery] = useState('');
  const [selectedSignals, setSignals] = useState<Signal[]>([]);
  const [visible, setVisible] = useState(new Set(initialDisplay));
  const [dense, setDense] = useState(true);
  const [context, setContext] = useState(false);
  const [displaySelection, setDisplaySelection] = useState([...initialDisplay]);
  const setDisplay = (value: string | string[]) => {
    const values = Array.isArray(value) ? value : [value];
    setDisplaySelection(values);
    setDense(values.includes('compact'));
    setContext(values.includes('context'));
    setVisible(new Set(values));
  };
  const [expanded, setExpanded] = useState(true);
  const groupAction = groupToggle(expanded);
  const gridRef = useRef<HTMLRevoGridElement>(null);
  const toggleGroups = async () => {
    const plugins = await gridRef.current?.getPlugins();
    const groupingPlugin = plugins?.find(
      (plugin) => 'setAllGroupsExpanded' in plugin,
    ) as { setAllGroupsExpanded(value: boolean): void } | undefined;
    if (!groupingPlugin) return;
    const next = !expanded;
    setExpanded(next);
    groupingPlugin.setAllGroupsExpanded(next);
  };
  const [popup, setPopup] = useState<'action' | 'new' | null>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const controller = useRef<PopoverController | null>(null);
  useLayoutEffect(() => {
    const content = popupRef.current;
    if (!popup || !anchor || !content) return;
    const instance = (controller.current ??= new PopoverController());
    let disposing = false;
    instance.open({
      anchor,
      content,
      // Keep React form events inside the root that owns the popover.
      appendTo: content.parentElement ?? undefined,
      onClose: () => {
        if (!disposing) setPopup(null);
      },
    });
    return () => {
      disposing = true;
      instance.close(false);
    };
  }, [popup, anchor]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [draft, setDraft] = useState('');
  const plugins = useMemo(() => [ColumnStretchPlugin], []);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return source.filter(
      (task) =>
        (!term ||
          [task.title, task.id, task.label, ...task.owners].some((value) =>
            value.toLowerCase().includes(term),
          )) &&
        (!selectedSignals.length || selectedSignals.includes(task.signal)),
    );
  }, [source, query, selectedSignals]);
  const grouping = useMemo(
    () => createGrouping(filtered, expanded),
    [filtered, expanded],
  );
  const columns = useMemo(
    () =>
      createColumns(
        (task, target) => {
          setSelectedTask(task);
          setAnchor(target);
          setPopup('action');
        },
        visible,
        context,
      ),
    [visible, context],
  );
  const open = (name: 'new', event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchor(event.currentTarget);
    setPopup(popup === name ? null : name);
  };
  const move = (stage: Task['stage']) => {
    setSource((rows) =>
      rows.map((task) =>
        task.id === selectedTask?.id
          ? {
              ...task,
              stage,
              signal: stage === 'Ready' ? 'Ready' : task.signal,
            }
          : task,
      ),
    );
    setPopup(null);
  };
  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    setSource((rows) => [
      ...rows,
      {
        id: `EXH-${Date.now()}`,
        title: draft.trim(),
        owners: [],
        label: 'Interpretation',
        due: '—',
        progress: null,
        signal: 'Pending',
        stage: 'Proposed',
      },
    ]);
    setDraft('');
    setPopup(null);
  };
  return (
    <section className="roadmap-demo">
      <div className="roadmap-toolbar">
        <div className="roadmap-toolbar-summary">
          <ButtonControl
            className="rv-btn rv-btn-primary rv-btn-icon"
            aria-label="New work item"
            onClick={(event) => open('new', event)}
          >
            +
          </ButtonControl>
          <div className="roadmap-stats">
            <span>
              Items <b>{source.length}</b>
            </span>
            <span>
              Delayed{' '}
              <b>{source.filter((t) => t.signal === 'Delayed').length}</b>
            </span>
            <span>
              Needs review{' '}
              <b>{source.filter((t) => t.signal === 'Needs review').length}</b>
            </span>
            <span>
              Ready{' '}
              <b>
                {source.filter((t) => t.stage === 'Ready').length} /{' '}
                {source.length}
              </b>
            </span>
          </div>
        </div>
        <SearchActionBar
          value={query}
          placeholder="Search exhibition..."
          aria-label="Search exhibition work"
          onValueChange={setQuery}
          actions={
            <>
              <ButtonControl
                className="rv-btn-icon"
                aria-label={groupAction.label}
                title={groupAction.label}
                onClick={toggleGroups}
              >
                <SvgIcon svg={groupAction.icon} />
              </ButtonControl>
              <Dropdown
                className="rv-multi-select roadmap-display-filter"
                source={displayOptions}
                config={displayDropdownConfig}
                placeholder="Display"
                value={displaySelection}
                onChange={(value) => {
                  const values = Array.isArray(value) ? value : [value];
                  setDisplay(values.filter((item) => typeof item === 'string'));
                }}
              />
              <Dropdown
                className="rv-multi-select roadmap-signal-filter"
                source={signalOptions}
                config={signalDropdownConfig}
                placeholder="Readiness"
                value={selectedSignals}
                onChange={(value) =>
                  setSignals(
                    Array.isArray(value)
                      ? (value as Signal[])
                      : [value as Signal],
                  )
                }
              />
            </>
          }
        />
      </div>
      <RevoGrid
        ref={gridRef}
        className="roadmap-grid"
        source={filtered}
        columns={columns}
        grouping={grouping}
        plugins={plugins}
        rowSize={dense ? 42 : 56}
        stretch="all"
        theme="compact"
        hideAttribution
      />
      <footer className="roadmap-footer">
        <div className="roadmap-stage-mix">
          {stages.map((stage) => (
            <span key={stage}>
              <i
                className={`roadmap-stage-dot roadmap-stage-dot--${stage.toLowerCase().replaceAll(' ', '-')}`}
              />
              {stage}: {filtered.filter((task) => task.stage === stage).length}
            </span>
          ))}
        </div>
        <span>
          {filtered.length} visible of {source.length} items
        </span>
      </footer>
      <div
        ref={popupRef}
        hidden={!popup}
        className="rv-popover roadmap-popover"
        role="dialog"
        aria-label="Exhibition options"
      >
        {popup === 'action' ? (
          <>
            <strong>Move to</strong>
            {stages.map((stage) => (
              <ButtonControl key={stage} onClick={() => move(stage)}>
                {stage}
              </ButtonControl>
            ))}
          </>
        ) : (
          <form onSubmit={add}>
            <label>
              Work item{' '}
              <UiInput
                value={draft}
                required
                onChange={(event) => setDraft(event.target.value)}
              />
            </label>
            <ButtonControl className="rv-btn rv-btn-primary" type="submit">
              Add work item
            </ButtonControl>
          </form>
        )}
      </div>
    </section>
  );
}
