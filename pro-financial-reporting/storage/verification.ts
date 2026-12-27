import { IndexedDbGridNoteAdapter } from '@revolist/revogrid-pro';
import { createReportBookmarkStore } from '@revolist/reporting/headless';

const scope = new URLSearchParams(location.search).get('scope')!;
const target = {
  kind: 'cell',
  rowKey: 'netIncome',
  colProp: 'actual',
} as const;
const actor = { id: 'analyst', name: 'Analyst' };
const notes = new IndexedDbGridNoteAdapter({ scope });
const competingNotes = new IndexedDbGridNoteAdapter({ scope });
const bookmarks = createReportBookmarkStore({ scope, reportId: 'income' });

async function write() {
  const input = {
    target,
    actor,
    body: 'Initial close',
    severity: 'info',
    mentions: [],
    mutationId: 'first',
  } as const;
  const initial = await notes.upsert(input);
  const versions = await Promise.allSettled([
    notes.upsert({
      ...input,
      expectedVersion: initial.version,
      body: 'Reviewed close',
      mutationId: 'second',
    }),
    competingNotes.upsert({
      ...input,
      expectedVersion: initial.version,
      body: 'Conflicting close',
      mutationId: 'competing',
    }),
  ]);
  bookmarks.save('review', {
    version: 1,
    reportId: 'income',
    active: 'YTD',
    filterSelections: { unit: ['Cove'] },
    collapsed: ['grossProfit'],
  });
  return versions.map((item) => item.status);
}

async function read() {
  const note = await notes.getNote({ target });
  const history =
    note && (await notes.listVersions({ noteId: note.id, limit: 10 }));
  const replay =
    note &&
    (await notes.upsert({
      target,
      actor,
      body: 'This retry must not add another version',
      severity: 'info',
      mentions: [],
      mutationId: 'first',
    }));
  return {
    note,
    history: history?.items.map(({ body, version }) => ({ body, version })),
    replayVersion: replay?.version,
    bookmark: bookmarks.load('review'),
  };
}

declare global {
  interface Window {
    verifyReportStorage: { write: typeof write; read: typeof read };
  }
}
window.verifyReportStorage = { write, read };
