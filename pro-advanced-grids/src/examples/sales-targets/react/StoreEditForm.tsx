import type * as React from 'react';
import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import { DialogActionFooter, Dropdown } from '@revolist/ui/react';
import { personPortrait } from '../../../../../composables/demo-portraits';
import { countryOptions, managers } from '../sales-details';
import {
  createStoreDraft,
  storeNameError,
  type StoreDraft,
} from '../sales-editor';
import type { Store } from '../sales-model';
const countries = options(countryOptions.map((item) => item.country));
const formats = options(['Standard', 'Flagship', 'Outlet']);
const statuses = options(['Pre-opening', 'Trading', 'Refit']);
const people = options(Object.values(managers));
function renderPerson(option: { label: string; value: unknown }) {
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
export function StoreEditForm({
  store,
  rows,
  fromView,
  onSave,
  onCancel,
  onBack,
}: {
  store?: Store;
  rows: Store[];
  fromView?: boolean;
  onSave: (draft: StoreDraft) => void;
  onCancel: () => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(() => createStoreDraft(store)),
    [error, setError] = useState('');
  const update = <K extends keyof StoreDraft>(key: K, value: StoreDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const region =
    countryOptions.find((item) => item.country === draft.country)?.region ?? '';
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = storeNameError(draft.label, rows, store);
    if (message) {
      setError(message);
      return;
    }
    onSave({ ...draft });
  }
  return (
    <form onSubmit={submit}>
      <h2>{store ? 'Edit Store' : 'New Store'}</h2>
      <div className="scale-edit sales-edit">
        <p className="scale-edit__subtitle">
          {store?.id ?? 'No sales until its first closed month.'}
        </p>
        <label className="workbench-field">
          <span>Name</span>
          <UiInput
            className="rv-control"
            aria-label="Store name"
            placeholder="Lisbon Chiado"
            required
            value={draft.label}
            onChange={(event) => update('label', event.target.value)}
          />
        </label>
        <div className="scale-edit__pair">
          <div className="workbench-field">
            <span>Country</span>
            <Dropdown
              className="rv-select"
              source={countries}
              value={draft.country}
              config={config('Country')}
              onChange={(value) => update('country', String(value))}
            />
            <small>Sits under {region}.</small>
          </div>
          <div className="workbench-field">
            <span>Format</span>
            <Dropdown
              className="rv-select"
              source={formats}
              value={draft.format}
              config={config('Format')}
              onChange={(value) => update('format', String(value))}
            />
          </div>
        </div>
        <div className="scale-edit__pair">
          <div className="workbench-field">
            <span>Status</span>
            <Dropdown
              className="rv-select"
              source={statuses}
              value={draft.status}
              config={config('Status')}
              onChange={(value) => update('status', String(value))}
            />
          </div>
          <div className="workbench-field">
            <span>Manager</span>
            <Dropdown
              className="rv-select"
              source={people}
              value={draft.manager}
              config={config('Manager')}
              renderOption={renderPerson}
              renderValue={renderPerson}
              onChange={(value) => update('manager', String(value))}
            />
          </div>
        </div>
        <label className="workbench-field">
          <span>Active memberships</span>
          <UiInput
            aria-label="Active memberships"
            className="rv-control"
            type="number"
            min="0"
            step="1"
            required
            value={draft.members}
            onChange={(event) => update('members', Number(event.target.value))}
          />
          <small>
            Totals add memberships across stores; people may belong to more than
            one store.
          </small>
        </label>
        <label className="workbench-field">
          <span>FY26 Sales Target</span>
          <div className="scale-edit__money">
            <span>$</span>
            <UiInput
              aria-label="FY26 Sales Target"
              className="rv-control"
              type="number"
              min="0"
              step="1"
              placeholder="3200000"
              value={draft.target || ''}
              onChange={(event) => update('target', Number(event.target.value))}
            />
          </div>
          <small>
            Net sales for Nov to Oct, phased by the season curve over the months
            the store trades.
          </small>
        </label>
        {error && (
          <p className="scale-profile__error" role="alert">
            {error}
          </p>
        )}
      </div>
      {store && fromView && (
        <UiButtonControl className="rv-btn" type="button" onClick={onBack}>
          Back
        </UiButtonControl>
      )}
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: store ? 'Save Changes' : 'Create Store' }}
      />
    </form>
  );
}
