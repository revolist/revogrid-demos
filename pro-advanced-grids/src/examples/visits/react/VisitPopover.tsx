import type * as React from 'react';
import {
  ButtonControl as UiButtonControl,
  Input as UiInput,
  Summary as UiSummary,
} from '@revolist/ui/react-control';
import { useEffect, useRef, useState } from 'react';
import { CalendarPicker, Menu, MenuItem } from '@revolist/ui/react';
import { fixedDate } from '../../../shared/workbench-values';
import {
  services,
  serviceStates,
  effectiveStatus,
  visitWindows,
  type Kitchen,
  type Visit,
} from '../visit-model';
import { visitDate, visitDateLabel, visitWeekday } from '../visit-display';
import { bookingDay } from '../visit-booking-editor';
import { visitVendors } from '../visit-vendors';
export function VisitPopover({
  site,
  visit,
  visits,
  onClose,
  onView,
  onEdit,
  onRemove,
  onUpdate,
  onPosition,
}: {
  site: Kitchen;
  visit: Visit;
  visits: Visit[];
  onClose: () => void;
  onView: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onUpdate: (change: Partial<Visit>, message: string) => void;
  onPosition: () => void;
}) {
  const [mode, setMode] = useState<'body' | 'move' | 'signoff'>('body'),
    [selected, setSelected] = useState(visitDate(visit.day)),
    [report, setReport] = useState(''),
    menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const id = requestAnimationFrame(onPosition);
    return () => cancelAnimationFrame(id);
  }, [mode, onPosition]);
  const effective = effectiveStatus(visit),
    state = serviceStates(site, visits).find(
      (item) => item.service === visit.service,
    ),
    vendor = visitVendors[visit.service];
  const fullDate = (day: number) =>
    `${visitWeekday.format(fixedDate(day))}, ${visitDateLabel.format(fixedDate(day))}`;
  const delta = state ? visit.day - state.due : 0,
    cycle = !state
      ? ''
      : effective === 'Completed'
        ? `Every ${services[visit.service][site.volume]} days`
        : effective === 'Missed'
          ? `Was due ${visitDateLabel.format(fixedDate(state.due))}`
          : delta > 0
            ? `${delta} ${delta === 1 ? 'day' : 'days'} after due ${visitDateLabel.format(fixedDate(state.due))}`
            : `Covers due ${visitDateLabel.format(fixedDate(state.due))}`;
  const closeMenu = () => {
    if (menu.current) {
      menu.current.open = false;
      menu.current.querySelector<HTMLElement>('summary')?.focus();
    }
  };
  function open(next: 'move' | 'signoff') {
    setMode(next);
    setSelected(
      visitDate(next === 'move' ? visit.day : Math.min(visit.day, 4)),
    );
  }
  function disabled(date: string) {
    const day = bookingDay(date);
    return (
      (mode === 'move' ? day < 4 : day > 4) ||
      visits.some(
        (item) =>
          item !== visit && item.kitchen === visit.kitchen && item.day === day,
      )
    );
  }
  function select(date: string | undefined) {
    if (!date) return;
    setSelected(date as any);
    if (mode === 'move') {
      const day = bookingDay(date);
      if (day === visit.day) onClose();
      else
        onUpdate(
          { day, status: 'Awaiting' },
          `Visit moved. ${services[visit.service].label} awaits its vendor's confirmation.`,
        );
    }
  }
  function signOff(event: React.FormEvent) {
    event.preventDefault();
    onUpdate(
      { day: bookingDay(selected), status: 'Completed', report: report.trim() },
      `${services[visit.service].label} signed off.`,
    );
  }
  if (mode !== 'body')
    return (
      <form
        className={`visit-popover__form visit-calendar-form visit-calendar-form--${mode}`}
        role="dialog"
        aria-label={mode === 'move' ? 'Move Visit' : 'Sign Off Visit'}
        onSubmit={signOff}
      >
        <strong>{mode === 'move' ? 'Move Visit' : 'Sign Off Visit'}</strong>
        <small>
          {mode === 'move'
            ? `${services[visit.service].label} is due ${state ? visitDateLabel.format(fixedDate(state.due)) : 'today'}, the underlined day`
            : `${services[visit.service].label}, on the day the crew came`}
        </small>
        <div className="visit-calendar">
          <CalendarPicker
            selected={selected}
            defaultMonth={`${selected.slice(0, 7)}-01` as any}
            referenceDate={visitDate(4)}
            weekStartsOn={0}
            showOutsideDays
            fixedWeeks={false}
            enableYearView={false}
            formatWeekday={(date) =>
              visitWeekday.format(new Date(`${date}T00:00:00Z`)).slice(0, 2)
            }
            isDateDisabled={disabled}
            dayClassName={(date) =>
              mode === 'move' && state && date === visitDate(state.due)
                ? 'visit-calendar__due'
                : undefined
            }
            onSelectionChange={select}
          />
        </div>
        {mode === 'signoff' && (
          <label className="workbench-field">
            <span>Report No.</span>
            <UiInput
              value={report}
              onChange={(event) => setReport(event.target.value)}
              className="rv-control"
              aria-label="Report No."
              maxLength={24}
              placeholder="Job sheet or certificate"
            />
          </label>
        )}
        <div className="visit-popover__actions">
          <UiButtonControl
            type="button"
            className="rv-btn"
            onClick={() => setMode('body')}
          >
            Back
          </UiButtonControl>
          {mode === 'signoff' && (
            <UiButtonControl
              type="submit"
              className="rv-btn rv-btn-primary primary"
              data-visit-icon="check"
            >
              Sign Off
            </UiButtonControl>
          )}
        </div>
      </form>
    );
  return (
    <div className="visit-popover__body">
      <div className="visit-popover__header">
        <div className="visit-popover__title">
          <strong>{services[visit.service].label}</strong>
          <small>{site.label}</small>
        </div>
        <span
          className={`visit-popover__badge visit-popover__badge--${effective.toLowerCase()}`}
        >
          {effective === 'Booked'
            ? 'Confirmed'
            : effective === 'Completed'
              ? 'Done'
              : effective}
        </span>
        <details ref={menu} className="visit-popover__menu">
          <UiSummary
            aria-label="More visit actions"
            role="button"
            aria-haspopup="menu"
          >
            ⋯
          </UiSummary>
          <div className="visit-popover__menu-items">
            <Menu label="Visit actions" onClose={closeMenu}>
              <MenuItem onClick={onView}>View Site</MenuItem>
              {effective !== 'Completed' && (
                <MenuItem onClick={onEdit}>Edit Visit</MenuItem>
              )}
              <MenuItem onClick={onRemove}>
                {effective === 'Completed' ? 'Delete Record' : 'Cancel Visit'}
              </MenuItem>
            </Menu>
          </div>
        </details>
      </div>
      <dl className="visit-popover__rows">
        <dt>Date</dt>
        <dd>{fullDate(visit.day)}</dd>
        <dt>Time</dt>
        <dd>{visitWindows[visit.window ?? 'opening']}</dd>
        <dt>Crew</dt>
        <dd className="visit-popover__crew">
          <span className="visit-popover__avatar" aria-hidden="true">
            {visit.crew
              ? visit.crew
                  .split(' ')
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)
              : '?'}
          </span>
          <span>
            <span>{visit.crew || 'Unassigned'}</span>
            <small>{vendor[0]}</small>
          </span>
        </dd>
        <dt>Contact</dt>
        <dd className="visit-popover__contact-row">
          <a
            className="visit-popover__contact"
            href={`tel:${vendor[1].replace(/[^+0-9]/g, '')}`}
          >
            {vendor[1]}
          </a>
          <a
            className="visit-popover__contact visit-popover__email"
            href={`mailto:${vendor[2]}?subject=${encodeURIComponent(`${services[visit.service].label} at ${site.label}, ${fullDate(visit.day)}`)}`}
            aria-label={`Email ${vendor[0]}`}
          />
        </dd>
        {visit.report && (
          <>
            <dt>Report</dt>
            <dd>{visit.report}</dd>
          </>
        )}
        {state && (
          <>
            <dt>Cycle</dt>
            <dd
              className={effective === 'Missed' ? 'visit-popover__overdue' : ''}
            >
              {cycle}
            </dd>
          </>
        )}
        {visit.notes && (
          <>
            <dt>Notes</dt>
            <dd>{visit.notes}</dd>
          </>
        )}
      </dl>
      {effective !== 'Completed' && (
        <div className="visit-popover__actions">
          <UiButtonControl
            className="rv-btn"
            data-visit-icon="calendar"
            onClick={() => open('move')}
          >
            Reschedule
          </UiButtonControl>
          {effective === 'Awaiting' ? (
            <UiButtonControl
              className="rv-btn rv-btn-primary primary"
              onClick={() => onUpdate({ status: 'Booked' }, 'Visit confirmed.')}
            >
              Confirm
            </UiButtonControl>
          ) : (
            (effective === 'Missed' || visit.day <= 4) && (
              <UiButtonControl
                className="rv-btn rv-btn-primary primary"
                data-visit-icon="check"
                onClick={() => open('signoff')}
              >
                Mark Done
              </UiButtonControl>
            )
          )}
        </div>
      )}
    </div>
  );
}
