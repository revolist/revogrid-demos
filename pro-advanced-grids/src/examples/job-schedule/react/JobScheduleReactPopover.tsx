import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import { useState } from 'react';
import { Menu, MenuItem, MenuSeparator } from '@revolist/ui/react';
import type { Job } from '../data/job-schedule-data';
import { jobScheduleIcons as icons } from '../job-schedule-icons';
import { scheduleDayText } from '../job-schedule-model';

export type JobMenuAction =
  'day' | 'slide' | 'status' | 'view' | 'edit' | 'delete';

export function JobScheduleReactDayPopover({
  job,
  day,
  onSave,
  onRemove,
}: {
  job: Job;
  day: number;
  onSave: (hours: number) => void;
  onRemove: () => void;
}) {
  const entry = job.days[day];
  const [hours, setHours] = useState(entry?.hours ?? 8);
  return (
    <div className="job-schedule__popover">
      <strong>
        {job.label} · {scheduleDayText(day)}
      </strong>
      <p>
        {entry
          ? `${entry.note ?? entry.kind}${entry.hours ? ` · ${entry.hours}h crew time` : ''}`
          : 'No crew scheduled'}
      </p>
      <label className="workbench-field">
        <span>Crew hours</span>
        <UiInput
          className="rv-control"
          type="number"
          min="1"
          max="24"
          value={hours}
          onChange={(event) => setHours(Number(event.target.value))}
        />
      </label>
      <UiButtonControl className="rv-btn" onClick={() => onSave(hours)}>
        {entry ? 'Update crew day' : 'Add crew day'}
      </UiButtonControl>
      {entry && (
        <UiButtonControl className="rv-btn rv-btn-danger" onClick={onRemove}>
          Remove
        </UiButtonControl>
      )}
    </div>
  );
}

const icon = (svg: string) => (
  <span
    className="job-schedule__menu-icon"
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: svg }}
  />
);
export function JobScheduleReactMenu({
  job,
  onAction,
  onClose,
}: {
  job: Job;
  onAction: (action: JobMenuAction) => void;
  onClose: () => void;
}) {
  return (
    <Menu
      label={`Actions for ${job.label}`}
      className="job-schedule__menu"
      onClose={onClose}
    >
      <MenuItem onClick={() => onAction('day')}>
        {icon(icons.calendarPlus)}Add Crew Day
      </MenuItem>
      <MenuItem onClick={() => onAction('slide')}>
        {icon(icons.arrows)}Slide Schedule
      </MenuItem>
      <MenuItem onClick={() => onAction('status')}>
        {icon(job.status === 'On Hold' ? icons.play : icons.pause)}
        {job.status === 'On Hold' ? 'Resume Job' : 'Put On Hold'}
      </MenuItem>
      <MenuSeparator />
      <MenuItem onClick={() => onAction('view')}>
        {icon(icons.eye)}View Job
      </MenuItem>
      <MenuItem onClick={() => onAction('edit')}>
        {icon(icons.pen)}Edit Job
      </MenuItem>
      <MenuItem onClick={() => onAction('delete')}>
        {icon(icons.trash)}Delete Job
      </MenuItem>
    </Menu>
  );
}
