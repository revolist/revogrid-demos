import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { useMemo, useState } from 'react';
import {
  DateTimeField,
  DialogActionFooter,
  Dropdown,
  NumberStepper,
} from '@revolist/ui/react';
import type { Job } from '../data/job-schedule-data';
import { slideReasons } from '../job-schedule-config';
import {
  calculateScheduleChanges,
  hasScheduleDoubleBooking,
  scheduleCapacityChanges,
  scheduleDayText,
  type ScheduleChange,
} from '../job-schedule-model';

const reasons = slideReasons.map((value) => ({ value, label: value }));
const reasonConfig = dropdownConfig('Reason');

export function JobScheduleReactSlideForm({
  jobs,
  selected,
  onApply,
  onCancel,
}: {
  jobs: Job[];
  selected: Job[];
  onApply: (changes: ScheduleChange[]) => void;
  onCancel: () => void;
}) {
  const [from, setFrom] = useState('2026-10-27');
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState('Schedule adjustment');
  const changes = useMemo(
    () => calculateScheduleChanges(selected, from, amount),
    [selected, from, amount],
  );
  const capacity = useMemo(
    () => (changes ? scheduleCapacityChanges(jobs, changes) : []),
    [jobs, changes],
  );
  let warning = '';
  if (!changes)
    warning = 'Choose a start date and a non-zero workday adjustment.';
  else if (changes.some((change) => change.collision))
    warning = 'A moved entry overlaps an existing entry on the same job.';
  else if (hasScheduleDoubleBooking(jobs, changes))
    warning = 'Crew booked twice: check the affected days after the slide.';
  function submit() {
    if (changes && !changes.some((change) => change.collision))
      onApply(changes);
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <h2>Slide Schedule</h2>
      <p>
        {selected.length === 1
          ? selected[0].label
          : `${selected.length} jobs selected`}
      </p>
      <label className="workbench-field">
        <span>From</span>
        <DateTimeField
          aria-label="From"
          value={from}
          picker={{ text: { chooseDate: 'Choose From' } }}
          onValueChange={setFrom}
        />
      </label>
      <NumberStepper
        value={amount}
        min={-60}
        max={60}
        label="Workdays"
        decreaseLabel="Decrease workdays"
        increaseLabel="Increase workdays"
        onChange={setAmount}
      />
      <small>Below 0 pulls the work in</small>
      <div className="workbench-field">
        <span>Reason</span>
        <Dropdown
          className="rv-select"
          source={reasons}
          value={reason}
          config={reasonConfig}
          onChange={(value) => setReason(String(value))}
        />
      </div>
      <small>What moves</small>
      <div className="job-slide__preview">
        {changes?.map((item) => (
          <p key={item.job.id}>
            {item.job.label} · Finish {item.job.finish} to {item.finish}
          </p>
        ))}
        {!!capacity.length && (
          <table className="job-slide__capacity">
            <caption>Crew hours across all jobs</caption>
            <thead>
              <tr>
                <th>Day</th>
                <th>Current</th>
                <th>Proposed</th>
              </tr>
            </thead>
            <tbody>
              {capacity.map((item) => (
                <tr key={item.day}>
                  <th>{scheduleDayText(item.day)}</th>
                  <td>{item.before}h</td>
                  <td>{item.after}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="job-slide__warning" role="status">
        {warning}
      </p>
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Cancel', onClick: onCancel }}
        save={{ label: 'Slide jobs' }}
      />
    </form>
  );
}
