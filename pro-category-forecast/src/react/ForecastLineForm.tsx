import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import { dropdownConfig as config } from '../../../composables/demo-dropdown';
import { useState } from 'react';
import { DialogActionFooter, Dropdown } from '@revolist/ui/react';
import { personPortrait } from '../../../composables/demo-portraits';
const renderPersonOption = (option: { label: string }) => (
  <span className="campaign-rich-option">
    <img
      className="campaign-owner-photo"
      src={personPortrait(option.label)}
      alt=""
    />
    <span>{option.label}</span>
  </span>
);
import {
  departments,
  months,
  type Department,
  type Line,
  type Status,
} from '../forecast-data';
import { createForecastDraft, type ForecastDraft } from '../forecast-editor';
import { forecastText, type ForecastText } from '../forecast-columns';

export function ForecastLineForm({
  line,
  group,
  fromProfile,
  text = forecastText,
  onSave,
  onCancel,
  onRemove,
  onBack,
}: {
  line?: Line;
  group?: Department;
  fromProfile?: boolean;
  text?: ForecastText;
  onSave: (draft: ForecastDraft) => void;
  onCancel: () => void;
  onRemove: () => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(() => createForecastDraft(line, group));
  const update = (patch: Partial<ForecastDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const departmentOptions = departments.map(({ name }) => ({
    value: name,
    label: name,
  }));
  const plannerOptions = [
    ...departments.map(({ planner }) => planner),
    'Keira Voss',
  ].map((value) => ({ value, label: value }));
  const statusOptions = [
    { value: 'Active', label: text.active },
    { value: 'New', label: text.new },
    { value: 'Exit', label: text.exit },
  ];
  const monthOptions = months.map((month, index) => ({
    value: String(index),
    label: `${month} ${index < 2 ? 2025 : 2026}`,
  }));
  return (
    <form
      className={`rv-dialog__surface${fromProfile ? ' forecast-profile-editor' : ''}`}
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ ...draft, name: draft.name.trim(), plan: Number(draft.plan) });
      }}
    >
      <h2 id="forecast-dialog-title">{line ? text.edit : text.add}</h2>
      <label className="forecast-field">
        <span>{text.name}</span>
        <UiInput
          value={draft.name}
          onChange={(event) => update({ name: event.target.value })}
          className="rv-control"
          aria-label={text.name}
          required
          maxLength={60}
        />
      </label>
      <div className="forecast-field">
        <span>{text.department}</span>
        <Dropdown
          className="rv-select"
          source={departmentOptions}
          value={draft.department}
          config={config(text.department)}
          onChange={(value) =>
            update({ department: String(value) as Department })
          }
        />
      </div>
      <div className="forecast-field">
        <span>{text.planner}</span>
        <Dropdown
          className="rv-select"
          source={plannerOptions}
          value={draft.planner}
          config={config(text.planner)}
          renderOption={renderPersonOption}
          renderValue={renderPersonOption}
          onChange={(value) => update({ planner: String(value) })}
        />
      </div>
      <div className="forecast-field">
        <span>{text.status}</span>
        <Dropdown
          className="rv-select"
          source={statusOptions}
          value={draft.status}
          config={config(text.status)}
          onChange={(value) => update({ status: String(value) as Status })}
        />
      </div>
      {draft.status === 'Exit' && (
        <div className="forecast-field">
          <span>{text.lastMonth}</span>
          <Dropdown
            className="rv-select"
            source={monthOptions}
            value={String(draft.lastMonth)}
            config={config(text.lastMonth)}
            onChange={(value) => update({ lastMonth: Number(value) })}
          />
        </div>
      )}
      <label className="forecast-field">
        <span>{text.plan}</span>
        <UiInput
          value={draft.plan}
          onChange={(event) => update({ plan: Number(event.target.value) })}
          className="rv-control"
          aria-label={text.plan}
          type="number"
          min="0"
          max="1000000000"
        />
      </label>
      <div className="forecast-dialog-actions">
        {line && !fromProfile && (
          <UiButtonControl
            type="button"
            className="rv-btn rv-btn-danger"
            data-icon="trash"
            onClick={onRemove}
          >
            {text.remove}
          </UiButtonControl>
        )}
        {fromProfile && (
          <UiButtonControl type="button" className="rv-btn" onClick={onBack}>
            Back
          </UiButtonControl>
        )}
        <DialogActionFooter
          cancel={{ label: text.cancel, onClick: onCancel }}
          save={{ label: fromProfile ? 'Save Changes' : text.save }}
        />
      </div>
    </form>
  );
}
