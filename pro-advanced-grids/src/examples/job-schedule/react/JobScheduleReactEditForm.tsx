import { Input as UiInput } from '@revolist/ui/react-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import {
  DateTimeField,
  DialogActionFooter,
  Dropdown,
} from '@revolist/ui/react';
import { crewMembers, type Job, type JobType } from '../data/job-schedule-data';
import { jobTypes } from '../job-schedule-config';
import { createJobDraft, type JobDraft } from '../job-schedule-model';
import { personPortrait } from '../../../../../composables/demo-portraits';
import '../../../styles/campaign-rich-options.scss';

const types = jobTypes.map((value) => ({ value, label: value }));
const leads = crewMembers.map((value) => ({ value, label: value }));
function renderPerson(option: { label: string }) {
  return (
    <span className="campaign-rich-option">
      <img
        className="campaign-owner-photo"
        src={personPortrait(option.label)}
        alt=""
      />
      <span>{option.label}</span>
    </span>
  );
}
const typeConfig = dropdownConfig('Job Type');
const leadConfig = dropdownConfig('Lead');

export function JobScheduleReactEditForm({
  job,
  onSave,
  onCancel,
}: {
  job?: Job;
  onSave: (draft: JobDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(() => createJobDraft(job, crewMembers[0]));
  const update = <K extends keyof JobDraft>(key: K, value: JobDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <h2>{job ? 'Edit Job' : 'Add Job'}</h2>
      <p>Crew days are planned from the job type.</p>
      <label className="workbench-field">
        <span>Event</span>
        <UiInput
          className="rv-control"
          required
          value={draft.event}
          onChange={(event) => update('event', event.target.value)}
        />
      </label>
      <label className="workbench-field">
        <span>Phone</span>
        <UiInput
          className="rv-control"
          value={draft.phone}
          onChange={(event) => update('phone', event.target.value)}
        />
      </label>
      <label className="workbench-field">
        <span>Venue</span>
        <UiInput
          className="rv-control"
          required
          value={draft.street}
          onChange={(event) => update('street', event.target.value)}
        />
      </label>
      <label className="workbench-field">
        <span>City</span>
        <UiInput
          className="rv-control"
          required={!job || !!job.town}
          value={draft.town}
          onChange={(event) => update('town', event.target.value)}
        />
      </label>
      <div className="workbench-field">
        <span>Job Type</span>
        <Dropdown
          className="rv-select"
          source={types}
          value={draft.type}
          config={typeConfig}
          onChange={(value) => update('type', String(value) as JobType)}
        />
      </div>
      <div className="workbench-field">
        <span>Lead</span>
        <Dropdown
          className="rv-select"
          source={leads}
          value={draft.lead}
          config={leadConfig}
          renderOption={renderPerson}
          renderValue={renderPerson}
          onChange={(value) => update('lead', String(value))}
        />
      </div>
      {!job && (
        <label className="workbench-field">
          <span>Start</span>
          <DateTimeField
            aria-label="Start"
            value={draft.start}
            picker={{ text: { chooseDate: 'Choose Start' } }}
            onValueChange={(value) => update('start', value)}
          />
        </label>
      )}
      <label className="workbench-field">
        <span>Due Date</span>
        <DateTimeField
          aria-label="Due Date"
          value={draft.due}
          picker={{ text: { chooseDate: 'Choose Due Date' } }}
          onValueChange={(value) => update('due', value)}
        />
      </label>
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: job ? 'Save' : 'Add Job' }}
      />
    </form>
  );
}
