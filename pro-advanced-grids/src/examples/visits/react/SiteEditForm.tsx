import type * as React from 'react';
import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import { Checkbox, DialogActionFooter, Dropdown, RadioGroup } from '@revolist/ui/react';
import { facilityManagers } from '../data/facility-fixtures';
import {
  services,
  kitchenError,
  type Kitchen,
  type Service,
} from '../visit-model';
import { serviceKeys } from '../visit-projection';
import { visitDate } from '../visit-display';
import { createSiteDraft, siteDraftValue } from '../visit-site-editor';
import { SiteDateField } from './SiteDateField';
const managers = [
  { value: '', label: 'Pick a manager' },
  ...facilityManagers.map((value) => ({ value, label: value })),
];
const volumes = [
  { value: 'high', label: 'High activity' },
  { value: 'moderate', label: 'Moderate activity' },
];
export function SiteEditForm({
  site,
  sites,
  nextId,
  onSave,
  onCancel,
  onRemove,
}: {
  site?: Kitchen;
  sites: Kitchen[];
  nextId: number;
  onSave: (site: Kitchen) => void;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState(() => createSiteDraft(site)),
    [error, setError] = useState('');
  const update = <K extends keyof typeof draft>(
    key: K,
    value: (typeof draft)[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  function toggle(key: Service, checked: boolean) {
    update(
      'services',
      checked
        ? [...draft.services, key]
        : draft.services.filter((value) => value !== key),
    );
  }
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = siteDraftValue(draft, site?.id ?? nextId, site),
      message = kitchenError(value, sites, facilityManagers);
    if (message) {
      setError(message);
      return;
    }
    onSave(value);
  }
  return (
    <form onSubmit={submit}>
      <h2>{site ? 'Edit Site' : 'Add Site'}</h2>
      <div className="visit-book-editor visit-kitchen-editor">
        <p className="visit-book-description">
          {site ? site.label : 'Joins the plan on the last-done dates you set.'}
        </p>
        <label className="workbench-field">
          <span>Name</span>
          <UiInput
            value={draft.label}
            onChange={(event) => update('label', event.target.value)}
            className="rv-control"
            aria-label="Site name"
            placeholder="Facility name"
            maxLength={50}
            required
          />
        </label>
        <label className="workbench-field">
          <span>Address</span>
          <UiInput
            value={draft.address}
            onChange={(event) => update('address', event.target.value)}
            className="rv-control"
            aria-label="Address"
            placeholder="Street and city"
            maxLength={80}
            required
          />
        </label>
        <div className="workbench-field">
          <span>Area Manager</span>
          <Dropdown
            className="rv-select"
            source={managers}
            value={draft.manager}
            config={dropdownConfig('Area Manager')}
            onChange={(value) => update('manager', String(value))}
          />
        </div>
        <RadioGroup
          label="Site activity"
          name="kitchen-volume"
          className="visit-book-status visit-kitchen-volume"
          value={draft.volume}
          options={volumes}
          onChange={(value) => {
            if (value === 'high' || value === 'moderate')
              update('volume', value);
          }}
        />
        <small className="visit-book-help">
          Sets the lift inspection cycle: every 90 days at high volume, 180 at
          moderate
        </small>
        <fieldset className="visit-kitchen-services">
          <legend>Services</legend>
          <small className="visit-book-help">
            {site
              ? 'Unchecking a service cancels its open visits'
              : 'Set when each was last done; without a date it is due today'}
          </small>
          {serviceKeys.map((key) => (
            <div key={key} className="visit-kitchen-service">
              <label className="visit-kitchen-service-label">
                <Checkbox
                  ariaLabel={services[key].label}
                  checked={draft.services.includes(key)}
                  onChange={(checked: boolean) => toggle(key, checked)}
                />
                <span>{services[key].label}</span>
                <small className="visit-book-help">
                  Every {services[key][draft.volume]} days
                </small>
              </label>
              {!site && (
                <div
                  className={`visit-kitchen-date ${draft.services.includes(key) ? '' : 'disabled'}`}
                >
                  <SiteDateField
                    label={`${services[key].label} last done`}
                    value={draft.priorDone[key] ?? ''}
                    disabled={!draft.services.includes(key)}
                    max={visitDate(4)}
                    onChange={(value) =>
                      update('priorDone', { ...draft.priorDone, [key]: value })
                    }
                  />
                </div>
              )}
            </div>
          ))}
        </fieldset>
        {error && (
          <p className="visit-book-error" role="alert">
            {error}
          </p>
        )}
      </div>
      {site && (
        <UiButtonControl
          className="rv-btn rv-btn-danger"
          type="button"
          onClick={onRemove}
        >
          Delete site
        </UiButtonControl>
      )}
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: site ? 'Save Changes' : 'Add Site' }}
      />
    </form>
  );
}
