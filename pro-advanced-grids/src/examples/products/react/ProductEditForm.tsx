import type * as React from 'react';
import { ButtonControl as UiButtonControl, Input as UiInput, TextArea as UiTextArea } from '@revolist/ui/react-control';
import { dropdownConfig as config } from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import {
  DialogActionFooter,
  Dropdown,
  NumberStepper,
} from '@revolist/ui/react';
import { personPortrait } from '../../../../../composables/demo-portraits';
import type { Product } from '../product-model';
import {
  createProductDraft,
  productDepartments,
  productNameError,
  productOwners,
  type ProductDraft,
} from '../product-editor';
const departments = productDepartments.map((value) => ({
  value,
  label: value,
}));
const owners = Object.entries(productOwners).map(([value, owner]) => ({
  value,
  label: owner.name,
}));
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
export function ProductEditForm({
  product,
  rows,
  fromView,
  onSave,
  onCancel,
  onBack,
}: {
  product?: Product;
  rows: Product[];
  fromView?: boolean;
  onSave: (draft: ProductDraft) => void;
  onCancel: () => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(() => createProductDraft(product)),
    [error, setError] = useState(''),
    [landed, setLanded] = useState(() =>
      Math.round((product?.landed ?? 0.4) * 100),
    ),
    [serve, setServe] = useState(() =>
      Math.round((product?.serve ?? 0.15) * 100),
    );
  const update = <K extends keyof ProductDraft>(
    key: K,
    value: ProductDraft[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  const breakEven = Math.round(
    Math.max(0, 1 - landed / 100 / Math.max(0.001, 1 - serve / 100)) * 100,
  );
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = productNameError(draft.label, rows, product);
    if (message) {
      setError(message);
      return;
    }
    onSave({
      ...draft,
      label: draft.label.trim(),
      note: draft.note.trim(),
      landed: landed / 100,
      serve: serve / 100,
    });
  }
  return (
    <form onSubmit={submit}>
      <h2>{product ? 'Edit Product' : 'New Product'}</h2>
      <div className="scale-edit product-edit">
        <p className="product-edit__subtitle">
          {product?.label ?? 'A new product starts with no sales.'}
        </p>
        <label className="workbench-field">
          <span>Name</span>
          <UiInput
            className="rv-control"
            aria-label="Product name"
            placeholder="Product name"
            required
            value={draft.label}
            onChange={(event) => update('label', event.target.value)}
          />
        </label>
        <div className="scale-edit__pair">
          <div className="workbench-field">
            <span>Department</span>
            <Dropdown
              className="rv-select"
              source={departments}
              config={config('Department')}
              value={draft.region}
              onChange={(value) => update('region', String(value))}
            />
          </div>
          <div className="workbench-field">
            <span>Owner</span>
            <Dropdown
              className="rv-select"
              source={owners}
              config={config('Owner')}
              value={draft.ownerId}
              renderOption={renderPerson}
              renderValue={renderPerson}
              onChange={(value) => update('ownerId', String(value))}
            />
          </div>
        </div>
        <div className="product-edit__costs">
          <label className="workbench-field">
            <span>List Price</span>
            <div className="scale-edit__money">
              <span>$</span>
              <UiInput
                aria-label="List Price"
                className="rv-control"
                type="number"
                min="1"
                max="5000"
                step="1"
                required
                value={draft.listPrice}
                onChange={(event) =>
                  update('listPrice', Number(event.target.value))
                }
              />
            </div>
            <small>Per unit, before discounts.</small>
          </label>
          <div className="workbench-field">
            <span>Landed Cost</span>
            <NumberStepper
              value={landed}
              min={1}
              max={95}
              step={1}
              label="Landed Cost"
              decreaseLabel="Decrease Landed Cost"
              increaseLabel="Increase Landed Cost"
              className="product-edit__stepper"
              onChange={setLanded}
            />
            <small>Percent of list.</small>
          </div>
          <div className="workbench-field">
            <span>Cost to Serve</span>
            <NumberStepper
              value={serve}
              min={0}
              max={60}
              step={1}
              label="Cost to Serve"
              decreaseLabel="Decrease Cost to Serve"
              increaseLabel="Increase Cost to Serve"
              className="product-edit__stepper"
              onChange={setServe}
            />
            <small>Percent of net.</small>
          </div>
        </div>
        <small className="product-edit__break-even">
          Break-even at {breakEven}% off list.
        </small>
        <label className="workbench-field">
          <span>Units on hand</span>
          <UiInput
            className="rv-control"
            type="number"
            min="0"
            step="1"
            required
            value={draft.onHand}
            onChange={(event) => update('onHand', Number(event.target.value))}
          />
          <small>Available inventory, in whole units.</small>
        </label>
        <label className="workbench-field">
          <span>Note</span>
          <UiTextArea
            className="rv-control"
            maxLength={140}
            placeholder="Anything the team should know"
            value={draft.note}
            onChange={(event) => update('note', event.target.value)}
          />
          <small>Optional, up to 140 characters.</small>
        </label>
        {error && (
          <p className="scale-profile__error" role="alert">
            {error}
          </p>
        )}
      </div>
      {product && fromView && (
        <UiButtonControl className="rv-btn" type="button" onClick={onBack}>
          Back
        </UiButtonControl>
      )}
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: product ? 'Save Changes' : 'Add Product' }}
      />
    </form>
  );
}
