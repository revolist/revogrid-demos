import { Input as UiInput } from '@revolist/ui/react-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import { DialogActionFooter, Dropdown } from '@revolist/ui/react';
import { createSloDraft, type Slo, type SloDraft } from '../reliability-model';
import { reliabilityTeams } from '../reliability-config';
export function ReliabilityEditForm({
  row,
  onSave,
  onCancel,
}: {
  row?: Slo;
  onSave: (draft: SloDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(() => createSloDraft(row));
  const update = <K extends keyof SloDraft>(key: K, value: SloDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <h2>{row ? 'Edit SLO' : 'New SLO'}</h2>
      <label className="workbench-field">
        <span>Name</span>
        <UiInput
          className="rv-control"
          required
          value={draft.name}
          onChange={(event) => update('name', event.target.value)}
        />
      </label>
      <label className="workbench-field">
        <span>Service</span>
        <UiInput
          className="rv-control"
          required
          value={draft.service}
          onChange={(event) => update('service', event.target.value)}
        />
      </label>
      <label className="workbench-field">
        <span>Objective %</span>
        <UiInput
          className="rv-control"
          type="number"
          min="90"
          max="99.999"
          step="0.001"
          required
          value={draft.objective}
          onChange={(event) => update('objective', Number(event.target.value))}
        />
      </label>
      <div className="workbench-field">
        <span>Window days</span>
        <Dropdown
          className="rv-select"
          source={options(['7', '28', '30'])}
          config={config('Window')}
          value={String(draft.window)}
          onChange={(value) => update('window', Number(value))}
        />
      </div>
      <label className="workbench-field">
        <span>Owner</span>
        <UiInput
          className="rv-control"
          value={draft.owner}
          onChange={(event) => update('owner', event.target.value)}
        />
      </label>
      <div className="workbench-field">
        <span>Team</span>
        <Dropdown
          className="rv-select"
          source={options(reliabilityTeams)}
          config={config('Team')}
          value={draft.team}
          onChange={(value) => update('team', String(value))}
        />
      </div>
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: row ? 'Save' : 'Create SLO' }}
      />
    </form>
  );
}
