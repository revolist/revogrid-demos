import { Input as UiInput } from '@revolist/ui/react-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import { DialogActionFooter, Dropdown } from '@revolist/ui/react';
import { personPortrait } from '../../../../../composables/demo-portraits';
import {
  buyers,
  divisions,
  tiers,
  type Division,
  type Supplier,
  type Tier,
} from '../data/supplier-quality-data';
import {
  createSupplierDraft,
  type SupplierDraft,
} from '../supplier-quality-model';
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
export function SupplierQualityEditForm({
  supplier,
  initialDivision,
  initialTier,
  onSave,
  onCancel,
}: {
  supplier?: Supplier;
  initialDivision?: Division;
  initialTier?: Tier;
  onSave: (draft: SupplierDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(() =>
    createSupplierDraft(supplier, initialDivision, initialTier),
  );
  const update = <K extends keyof SupplierDraft>(
    key: K,
    value: SupplierDraft[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <h2>{supplier ? 'Edit Supplier' : 'New Supplier'}</h2>
      <p>No lots until its first inspection.</p>
      <label className="workbench-field">
        <span>Name</span>
        <UiInput
          className="rv-control"
          required
          value={draft.name}
          onChange={(event) => update('name', event.target.value)}
        />
      </label>
      <div className="workbench-field">
        <span>Division</span>
        <Dropdown
          className="rv-select"
          source={options(divisions)}
          config={config('Division')}
          value={draft.division}
          onChange={(value) => update('division', String(value) as Division)}
        />
      </div>
      <div className="workbench-field">
        <span>Tier</span>
        <Dropdown
          className="rv-select"
          source={options(tiers)}
          config={config('Tier')}
          value={draft.tier}
          onChange={(value) => update('tier', String(value) as Tier)}
        />
      </div>
      <div className="workbench-field">
        <span>Status</span>
        <Dropdown
          className="rv-select"
          source={options(['Active', 'Onboarding', 'Probation'])}
          config={config('Status')}
          value={draft.status}
          onChange={(value) => update('status', String(value))}
        />
      </div>
      <div className="workbench-field">
        <span>Buyer</span>
        <Dropdown
          className="rv-select"
          source={options(buyers)}
          config={config('Buyer')}
          value={draft.buyer}
          renderOption={renderPerson}
          renderValue={renderPerson}
          onChange={(value) => update('buyer', String(value))}
        />
      </div>
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: supplier ? 'Save' : 'Create Supplier' }}
      />
    </form>
  );
}
