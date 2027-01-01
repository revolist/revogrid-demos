import type * as React from 'react';
import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { createElement, useState } from 'react';
import { DialogActionFooter, Dropdown } from '@revolist/ui/react';
import type { Campaign } from '../data/campaign-fixtures';
import {
  campaignNameError,
  createCampaignDraft,
  type CampaignDraft,
} from '../campaign-model';
import {
  audiences,
  channels,
  marketNames,
  markets,
  owners,
  renderCampaignOption,
  states,
  type CampaignOptionKind,
} from '../campaign-options';
const render =
  (kind: CampaignOptionKind) => (option: { label: string; value: unknown }) =>
    renderCampaignOption(kind, createElement, {
      label: option.label,
      value: String(option.value),
    });
export function CampaignEditForm({
  row,
  rows,
  fromView,
  onSave,
  onCancel,
  onBack,
}: {
  row?: Campaign;
  rows: Campaign[];
  fromView?: boolean;
  onSave: (draft: CampaignDraft) => void;
  onCancel: () => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(() => createCampaignDraft(row, owners[0]));
  const [error, setError] = useState('');
  const update = <K extends keyof CampaignDraft>(
    key: K,
    value: CampaignDraft[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const message = campaignNameError(draft.label, rows, row);
    if (message) {
      setError(message);
      return;
    }
    onSave({ ...draft, label: draft.label.trim() });
  };
  return (
    <form onSubmit={submit}>
      <h2>{row ? 'Edit Campaign' : 'New Campaign'}</h2>
      <div className="scale-edit campaign-edit">
        <p className="scale-edit__subtitle">
          {row?.id ?? 'Starts with no delivery; metrics fill in as it serves.'}
        </p>
        <label className="workbench-field">
          <span>Name</span>
          <UiInput
            className="rv-control"
            aria-label="Campaign name"
            required
            value={draft.label}
            onChange={(event) => update('label', event.target.value)}
          />
        </label>
        <div className="scale-edit__pair">
          <div className="workbench-field">
            <span>Channel</span>
            <Dropdown
              className="rv-select"
              source={options(channels)}
              config={config('Channel')}
              value={draft.channel}
              renderOption={render('channel')}
              renderValue={render('channel')}
              onChange={(value) => update('channel', String(value))}
            />
          </div>
          <div className="workbench-field">
            <span>Type</span>
            <Dropdown
              className="rv-select"
              source={options(audiences)}
              config={config('Type')}
              value={draft.audience}
              onChange={(value) => update('audience', String(value))}
            />
          </div>
        </div>
        <div className="scale-edit__pair">
          <div className="workbench-field">
            <span>Market</span>
            <Dropdown
              className="rv-select"
              source={options(markets.map((code) => marketNames[code]))}
              config={config('Market')}
              value={marketNames[draft.market]}
              renderOption={render('market')}
              renderValue={render('market')}
              onChange={(value) =>
                update(
                  'market',
                  markets.find((code) => marketNames[code] === value) ?? 'US',
                )
              }
            />
          </div>
          <div className="workbench-field">
            <span>Owner</span>
            <Dropdown
              className="rv-select"
              source={options(owners)}
              config={config('Owner')}
              value={draft.owner}
              renderOption={render('owner')}
              renderValue={render('owner')}
              onChange={(value) => update('owner', String(value))}
            />
          </div>
        </div>
        <div className="workbench-field">
          <span>Status</span>
          <Dropdown
            className="rv-select"
            source={options(states)}
            config={config('Status')}
            value={draft.status}
            renderOption={render('status')}
            renderValue={render('status')}
            onChange={(value) => update('status', String(value))}
          />
          <small>
            Learning campaigns ramp for about five days before they pace.
          </small>
        </div>
        <div className="scale-edit__pair">
          <label className="workbench-field">
            <span>30-Day Budget</span>
            <div className="scale-edit__money">
              <span>$</span>
              <UiInput
                aria-label="30-Day Budget"
                className="rv-control"
                type="number"
                min="0"
                step="1"
                required
                value={draft.budget}
                onChange={(event) =>
                  update('budget', Number(event.target.value))
                }
              />
              <span>USD</span>
            </div>
          </label>
          <label className="workbench-field">
            <span>Target ROAS</span>
            <div className="scale-edit__money">
              <UiInput
                aria-label="Target ROAS"
                className="rv-control"
                type="number"
                min="0.1"
                step="0.1"
                required
                value={draft.target}
                onChange={(event) =>
                  update('target', Number(event.target.value))
                }
              />
              <span>x</span>
            </div>
          </label>
        </div>
        {error && (
          <p className="scale-profile__error" role="alert">
            {error}
          </p>
        )}
      </div>
      {row && fromView && (
        <UiButtonControl className="rv-btn" type="button" onClick={onBack}>
          Back
        </UiButtonControl>
      )}
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: row ? 'Save Changes' : 'Create Campaign' }}
      />
    </form>
  );
}
