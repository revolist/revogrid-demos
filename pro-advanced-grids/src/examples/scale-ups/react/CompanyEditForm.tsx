import type { FormEvent, InputHTMLAttributes } from 'react';
import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { useState } from 'react';
import { DialogActionFooter, Dropdown, RadioGroup } from '@revolist/ui/react';
import { provinces, answers, type Company } from '../data/scale-up-data';
import {
  createCompanyDraft,
  companyDraftError,
  companyScorePreview,
  scaleSectors,
  scaleStages,
  scaleQuestions,
  type CompanyDraft,
} from '../scale-up-editor';

export function CompanyEditForm({
  company,
  companies,
  fromView,
  onSave,
  onCancel,
  onBack,
}: {
  company?: Company;
  companies: Company[];
  fromView?: boolean;
  onSave: (draft: CompanyDraft) => void;
  onCancel: () => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(() => createCompanyDraft(company));
  const [error, setError] = useState('');
  const update = <K extends keyof CompanyDraft>(
    key: K,
    value: CompanyDraft[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  const score = companyScorePreview(draft);
  function submit(event: FormEvent) {
    event.preventDefault();
    const message = companyDraftError(draft, companies, company);
    if (message) {
      setError(message);
      return;
    }
    onSave({ ...draft, answers: { ...draft.answers } });
  }
  const field = (
    label: string,
    key:
      | 'label'
      | 'city'
      | 'focus'
      | 'founded'
      | 'revenue24'
      | 'revenue25'
      | 'ebitda25'
      | 'staff',
    attributes: InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className="workbench-field">
      <span>{label === 'Company name' ? 'Name' : label}</span>
      <UiInput
        className="rv-control"
        aria-label={label}
        {...attributes}
        value={draft[key]}
        onChange={(event) => update(key, event.target.value)}
      />
    </label>
  );
  const select = (
    label: string,
    key: 'province' | 'sectorName' | 'stage',
    values: readonly string[],
  ) => (
    <div className="workbench-field">
      <span>{label}</span>
      <Dropdown
        className="rv-select"
        source={options(values)}
        value={draft[key]}
        config={config(label)}
        onChange={(value) => update(key, String(value))}
      />
    </div>
  );
  return (
    <form onSubmit={submit}>
      <h2>{company ? 'Edit Company' : 'Add Company'}</h2>
      <div className="scale-edit">
        <p className="scale-edit__subtitle">{company?.id ?? 'New company'}</p>
        {field('Company name', 'label', { required: true })}
        <div className="scale-edit__pair">
          {select('Province', 'province', provinces)}
          {field('City', 'city', { required: true })}
        </div>
        <div className="scale-edit__pair">
          {select('Sector', 'sectorName', scaleSectors)}
          {field('Focus', 'focus')}
        </div>
        <div className="scale-edit__pair">
          {field('Founded', 'founded', {
            type: 'number',
            min: 1900,
            max: 2026,
            step: 1,
            required: true,
          })}
          {select('Stage', 'stage', scaleStages)}
        </div>
        <div className="scale-edit__pair">
          {field('Revenue FY24', 'revenue24', {
            type: 'number',
            min: 0.1,
            step: 0.1,
          })}
          {field('Revenue FY25', 'revenue25', {
            type: 'number',
            min: 0.1,
            step: 0.1,
            required: true,
          })}
        </div>
        <div className="scale-edit__pair">
          {field('EBITDA FY25', 'ebitda25', {
            type: 'number',
            step: 0.1,
            required: true,
          })}
          {field('Staff', 'staff', { type: 'number', min: 1, step: 1 })}
        </div>
        <div className="scale-edit__checks">
          {scaleQuestions.map(([key, question]) => (
            <RadioGroup
              key={key}
              label={question}
              name={`company-check-${key}`}
              className="scale-edit__check"
              value={draft.answers[key]}
              options={options(answers)}
              onChange={(value) =>
                update('answers', { ...draft.answers, [key]: String(value) })
              }
            />
          ))}
        </div>
        <p className="scale-score-preview">
          {score == null
            ? 'Not scored until FY24 and FY25'
            : `Index score ${score.toFixed(1)}`}
        </p>
        {error && (
          <p className="scale-profile__error" role="alert">
            {error}
          </p>
        )}
      </div>
      {company && fromView && (
        <UiButtonControl className="rv-btn" type="button" onClick={onBack}>
          Back
        </UiButtonControl>
      )}
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: company ? 'Save Changes' : 'Create Company' }}
      />
    </form>
  );
}
