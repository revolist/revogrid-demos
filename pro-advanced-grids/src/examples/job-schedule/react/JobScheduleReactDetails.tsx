import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { DialogActionFooter, StatusBadge } from '@revolist/ui/react';
import { crewMembers, type Job } from '../data/job-schedule-data';
import { crewMemberHours, scheduleDayText } from '../job-schedule-model';

export function JobScheduleReactDetails({
  job,
  jobs,
  firstDay,
  onClose,
  onEdit,
}: {
  job?: Job;
  jobs: Job[];
  firstDay: number;
  onClose: () => void;
  onEdit: (job: Job) => void;
}) {
  const tone =
    job?.status === 'Late'
      ? 'danger'
      : job?.status === 'On Hold'
        ? 'warning'
        : job?.status === 'Complete' || job?.status === 'On Track'
          ? 'success'
          : 'neutral';
  const location = [job?.street, job?.town].filter(Boolean).join(', ') || '—';
  return (
    <>
      <h2>{job?.label ?? 'Crew Load'}</h2>
      <section className="job-detail">
        {job ? (
          <>
            <div className="job-detail__summary">
              <span className="job-detail__type">{job.type}</span>
              <StatusBadge label={job.status} tone={tone} />
            </div>
            <h3>Job details</h3>
            <dl className="job-detail__fields">
              <div>
                <dt>Location</dt>
                <dd>{location}</dd>
              </div>
              <div>
                <dt>Crew lead</dt>
                <dd>{job.lead || 'Unassigned'}</dd>
              </div>
              <div>
                <dt>Planned finish</dt>
                <dd>{job.finish || '—'}</dd>
              </div>
              <div>
                <dt>Due date</dt>
                <dd>{job.due || '—'}</dd>
              </div>
            </dl>
            <div className="job-detail__actions">
              <UiButtonControl className="rv-btn" onClick={() => onEdit(job)}>
                Edit Job
              </UiButtonControl>
            </div>
          </>
        ) : (
          <>
            <p>
              {scheduleDayText(firstDay)} to {scheduleDayText(firstDay + 25)}
            </p>
            <dl className="job-detail__fields">
              {crewMembers.map((member) => (
                <div key={member}>
                  <dt>{member}</dt>
                  <dd>{crewMemberHours(jobs, member, firstDay)}h</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </section>
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Close', onClick: onClose }}
        save={false}
      />
    </>
  );
}
