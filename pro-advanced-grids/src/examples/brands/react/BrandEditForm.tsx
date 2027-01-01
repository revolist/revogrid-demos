import type * as React from 'react';
import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import {
  DateTimeField,
  DialogActionFooter,
  Dropdown,
} from '@revolist/ui/react';
import { personPortrait } from '../../../../../composables/demo-portraits';
import { decisions, type Brand } from '../brand-model';
import { buyers, hueColors, callNotes } from '../brand-details';
import {
  createBrandDraft,
  brandNameError,
  type BrandDraft,
} from '../brand-editor';
import '@revolist/ui/styles/calendar.scss';
const tiers = options(['Own Label', 'Partner', 'Exclusive']),
  people = options(Object.values(buyers)),
  statuses = options(['Onboarding', 'Active', 'Exiting']),
  calls = options(decisions),
  hues = options(
    Object.keys(hueColors).map(
      (value) => value[0].toUpperCase() + value.slice(1),
    ),
  );
const hints: Record<string, string> = {
  Onboarding: 'Active once its first delivery sells.',
  Active: 'Active brands can be bought and sold.',
  Exiting: 'Exiting sells through with no new buy.',
};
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
export function BrandEditForm({
  brand,
  brands,
  fromView,
  onSave,
  onCancel,
  onBack,
}: {
  brand?: Brand;
  brands: Brand[];
  fromView?: boolean;
  onSave: (draft: BrandDraft) => void;
  onCancel: () => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(() => createBrandDraft(brand)),
    [error, setError] = useState('');
  const update = <K extends keyof BrandDraft>(key: K, value: BrandDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = brandNameError(draft.label, brands, brand);
    if (message) {
      setError(message);
      return;
    }
    onSave({ ...draft });
  }
  return (
    <form onSubmit={submit}>
      <h2>{brand ? 'Edit Brand' : 'New Brand'}</h2>
      <div className="scale-edit brand-edit">
        <p className="scale-edit__subtitle">
          {brand?.referenceId ??
            'Onboards with no sales until its first delivery sells.'}
        </p>
        <label className="workbench-field">
          <span>Name</span>
          <UiInput
            className="rv-control"
            aria-label="Brand name"
            required
            value={draft.label}
            onChange={(event) => update('label', event.target.value)}
          />
        </label>
        <div className="scale-edit__pair">
          <div className="workbench-field">
            <span>Tier</span>
            <Dropdown
              className="rv-select"
              source={tiers}
              value={draft.tier}
              config={config('Tier')}
              onChange={(value) => update('tier', String(value))}
            />
          </div>
          <div className="workbench-field">
            <span>Buyer</span>
            <Dropdown
              className="rv-select"
              source={people}
              value={draft.buyer}
              config={config('Buyer')}
              renderOption={renderPerson}
              renderValue={renderPerson}
              onChange={(value) => update('buyer', String(value))}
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
            <small>{hints[draft.status]}</small>
          </div>
          <div className="workbench-field">
            <span>Next Season Call</span>
            <Dropdown
              className="rv-select"
              source={calls}
              value={draft.decision}
              config={config('Next Season Call')}
              onChange={(value) => update('decision', String(value))}
            />
            <small>{callNotes[draft.decision]}</small>
          </div>
        </div>
        <div className="workbench-field">
          <span>Mark Color</span>
          <Dropdown
            className="rv-select"
            source={hues}
            value={draft.hue[0].toUpperCase() + draft.hue.slice(1)}
            config={config('Mark Color')}
            onChange={(value) => update('hue', String(value).toLowerCase())}
          />
          <small>Colors its mark, bars and dots.</small>
        </div>
        {(!brand || brand.status === 'Onboarding') && (
          <label className="workbench-field">
            <span>First Delivery</span>
            <DateTimeField
              aria-label="First Delivery"
              value={draft.firstDrop ?? ''}
              picker={{ text: { chooseDate: 'Choose First Delivery' } }}
              onValueChange={(value: string) =>
                update('firstDrop', value || null)
              }
            />
          </label>
        )}
        {error && (
          <p className="scale-profile__error" role="alert">
            {error}
          </p>
        )}
      </div>
      {brand && fromView && (
        <UiButtonControl className="rv-btn" type="button" onClick={onBack}>
          Back
        </UiButtonControl>
      )}
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: brand ? 'Save Changes' : 'Create Brand' }}
      />
    </form>
  );
}
