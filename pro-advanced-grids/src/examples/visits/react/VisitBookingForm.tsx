import type * as React from 'react';
import { ButtonControl as UiButtonControl, TextArea as UiTextArea } from '@revolist/ui/react-control';
import { dropdownConfig as config } from '../../../../../composables/demo-dropdown';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarPicker,
  DialogActionFooter,
  Dropdown,
  RadioGroup,
} from '@revolist/ui/react';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import { facilityTechnicians } from '../data/facility-fixtures';
import {
  services,
  visitWindows,
  bookingError,
  serviceStates,
  suggestCrew,
  technicianConflict,
  type Kitchen,
  type Service,
  type Visit,
  type VisitWindow,
} from '../visit-model';
import { visitDate, visitDateLabel, visitWeekday } from '../visit-display';
import { fixedDate } from '../../../shared/workbench-values';
import {
  bookingDay,
  bookingDraftValue,
  createBookingDraft,
  type VisitPreset,
} from '../visit-booking-editor';
const windows = Object.entries(visitWindows).map(([value, label]) => ({
  value,
  label,
}));
const statuses = [
  { value: 'Awaiting', label: 'Awaiting' },
  { value: 'Booked', label: 'Confirmed' },
];
export function VisitBookingForm({
  sites,
  visits,
  preset,
  editing,
  fromView,
  onSave,
  onCancel,
  onBack,
}: {
  sites: Kitchen[];
  visits: Visit[];
  preset?: VisitPreset;
  editing?: Visit;
  fromView?: boolean;
  onSave: (visit: Visit) => void;
  onCancel: () => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(() =>
      createBookingDraft(visits, facilityTechnicians, preset, editing),
    ),
    [error, setError] = useState(''),
    [calendarHost, setCalendarHost] = useState<HTMLElement>(),
    [calendarPopover] = useState(() => new PopoverController());
  const dateTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => () => calendarPopover.destroy(), [calendarPopover]);
  const update = <K extends keyof typeof draft>(
    key: K,
    value: (typeof draft)[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  const site = draft.kitchen
    ? sites.find((item) => item.id === Number(draft.kitchen))
    : undefined;
  const siteOptions = [
      { value: '', label: 'Pick a site' },
      ...sites.map((item) => ({ value: String(item.id), label: item.label })),
    ],
    serviceOptions = [
      { value: '', label: site ? 'Pick a service' : 'Pick a site first' },
      ...(site?.services ?? []).map((key) => ({
        value: key,
        label: services[key].label,
      })),
    ],
    crewOptions = [
      {
        value: '',
        label: draft.service ? 'Pick a technician' : 'Pick a service first',
      },
      ...facilityTechnicians
        .filter((person) => person.service === draft.service)
        .map((person) => ({ value: person.name, label: person.name })),
    ];
  function setSite(value: unknown) {
    if (typeof value !== 'string') return;
    setDraft((current) => ({
      ...current,
      kitchen: value,
      service: '',
      crew: '',
    }));
    setError('');
  }
  function setService(value: unknown) {
    if (typeof value !== 'string') return;
    const service = value as Service | '';
    const proposal = service
      ? suggestCrew(
          service,
          draft.date ? bookingDay(draft.date) : 4,
          visits,
          facilityTechnicians,
        )
      : undefined;
    setDraft((current) => ({
      ...current,
      service,
      crew: proposal?.crew ?? '',
      window: proposal?.window ?? current.window,
    }));
    setError('');
  }
  function setDate(value: string) {
    const proposal = draft.service
      ? suggestCrew(
          draft.service,
          bookingDay(value),
          visits,
          facilityTechnicians,
        )
      : undefined;
    setDraft((current) => ({
      ...current,
      date: value,
      crew: proposal?.crew ?? current.crew,
      window: proposal?.window ?? current.window,
    }));
    setError('');
  }
  const state =
    site && draft.service
      ? serviceStates(site, visits).find(
          (item) => item.service === draft.service,
        )
      : undefined;
  const clash =
    draft.crew && draft.date
      ? technicianConflict(
          draft.crew,
          bookingDay(draft.date),
          draft.window,
          visits,
          editing,
        )
      : undefined;
  const place = sites.find((item) => item.id === clash?.kitchen)?.label,
    phrase =
      draft.window === 'afternoon'
        ? 'in the afternoon'
        : visitWindows[draft.window].toLowerCase();
  const availability =
    !draft.crew || !draft.date
      ? 'Select a date, time and technician to check availability.'
      : clash
        ? `${draft.crew} is already booked at ${place ?? 'another site'} ${phrase}.`
        : `${draft.crew} is available ${phrase} on ${visitDateLabel.format(fixedDate(bookingDay(draft.date)))}.`;
  function disabled(value: string) {
    const day = bookingDay(value);
    return (
      day < 4 ||
      (!!site &&
        visits.some(
          (item) =>
            item !== editing && item.kitchen === site.id && item.day === day,
        ))
    );
  }
  function openCalendar() {
    if (!dateTrigger.current) return;
    if (calendarPopover.isOpen) {
      calendarPopover.close();
      return;
    }
    const host = document.createElement('div');
    host.className = 'visit-calendar visit-date-popup';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-label', 'Choose visit date');
    setCalendarHost(host);
    calendarPopover.open({
      anchor: dateTrigger.current,
      content: host,
      appendTo: dateTrigger.current.closest('dialog') ?? document.body,
      onClose: () => setCalendarHost(undefined),
    });
  }
  function chooseDate(value: string | undefined) {
    if (!value) return;
    setDate(value);
    calendarPopover.close();
    dateTrigger.current?.focus();
  }
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.kitchen) {
      setError('Pick the site to visit.');
      return;
    }
    const value = bookingDraftValue(draft),
      problem = bookingError(
        value,
        sites,
        visits,
        facilityTechnicians,
        editing,
      );
    if (problem) {
      setError(problem);
      return;
    }
    onSave(value);
  }
  return (
    <form onSubmit={submit}>
      <h2>{editing ? 'Edit Visit' : 'Book Visit'}</h2>
      <div className="visit-book-editor visit-book-editor--visit">
        <p className="visit-book-description">
          {site
            ? draft.service
              ? `${services[draft.service].label} at ${site.label}`
              : site.label
            : 'One visit a day per site.'}
        </p>
        <div className="visit-book-row">
          <div className="workbench-field">
            <span>Site</span>
            <Dropdown
              className="rv-select"
              triggerAttributes={{ 'aria-required': 'true' }}
              source={siteOptions}
              value={draft.kitchen}
              disabled={!!editing}
              config={config('Site')}
              onChange={setSite}
            />
          </div>
          <div className="workbench-field">
            <span>Service</span>
            <Dropdown
              className="rv-select"
              triggerAttributes={{ 'aria-required': 'true' }}
              source={serviceOptions}
              value={draft.service}
              disabled={!site}
              config={config('Service')}
              onChange={setService}
            />
          </div>
        </div>
        <div className="visit-book-row">
          <div className="workbench-field">
            <span>Date</span>
            <UiButtonControl
              ref={dateTrigger}
              type="button"
              className={`visit-book-date-trigger ${draft.date ? '' : 'empty'}`}
              data-icon="calendar-add"
              aria-label="Visit date"
              aria-describedby="visit-date-description"
              aria-haspopup="dialog"
              onClick={openCalendar}
            >
              {draft.date
                ? visitDateLabel.format(fixedDate(bookingDay(draft.date)))
                : 'Pick a day'}
            </UiButtonControl>
            <span
              id="visit-date-description"
              className="visit-date-description"
            >
              {draft.date
                ? `Selected ${visitDateLabel.format(fixedDate(bookingDay(draft.date)))}`
                : 'No date selected'}
            </span>
            {calendarHost &&
              createPortal(
                <CalendarPicker
                  selected={(draft.date || undefined) as any}
                  defaultMonth={
                    `${(draft.date || visitDate(4)).slice(0, 7)}-01` as any
                  }
                  referenceDate={visitDate(4)}
                  weekStartsOn={0}
                  showOutsideDays
                  fixedWeeks={false}
                  enableYearView={false}
                  isDateDisabled={disabled}
                  onSelectionChange={chooseDate}
                />,
                calendarHost,
              )}
            {state && (
              <small className="visit-book-help">
                Due {visitWeekday.format(fixedDate(state.due))},{' '}
                {visitDateLabel.format(fixedDate(state.due))}
              </small>
            )}
          </div>
          <div className="workbench-field">
            <span>Time</span>
            <Dropdown
              className="rv-select"
              source={windows}
              value={draft.window}
              config={config('Time')}
              onChange={(value) =>
                update('window', String(value) as VisitWindow)
              }
            />
          </div>
        </div>
        <div className="workbench-field">
          <span>Technician</span>
          <Dropdown
            className="rv-select"
            triggerAttributes={{ 'aria-required': 'true' }}
            source={crewOptions}
            value={draft.crew}
            disabled={!draft.service}
            config={config('Technician')}
            onChange={(value) => update('crew', String(value))}
          />
          {draft.service && (
            <small className="visit-book-help">
              Only crews certified for{' '}
              {services[draft.service].label.toLowerCase()}
            </small>
          )}
        </div>
        <p className="visit-book-availability" role="status" aria-live="polite">
          {availability}
        </p>
        <RadioGroup
          label="Status"
          name="visit-status"
          className="visit-book-status"
          value={draft.status}
          options={statuses}
          onChange={(value) => {
            if (value === 'Awaiting' || value === 'Booked')
              update('status', value);
          }}
        />
        <small className="visit-book-help">
          Confirmed once the vendor has said yes to the day
        </small>
        <label className="workbench-field">
          <span>Notes for the Crew</span>
          <UiTextArea
            value={draft.notes}
            onChange={(event) => update('notes', event.target.value)}
            aria-label="Notes for the Crew"
            placeholder="Access, parking, who to ask for"
            maxLength={160}
          />
        </label>
        {error && (
          <p className="visit-book-error" role="alert">
            {error}
          </p>
        )}
      </div>
      {fromView && (
        <UiButtonControl type="button" className="rv-btn" onClick={onBack}>
          Back
        </UiButtonControl>
      )}
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: editing ? 'Save Changes' : 'Book Visit' }}
      />
    </form>
  );
}
