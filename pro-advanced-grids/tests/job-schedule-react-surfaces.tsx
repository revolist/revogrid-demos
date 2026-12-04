import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@revolist/ui/styles.scss';
import '../src/styles/workbench.scss';
import '../src/examples/job-schedule/react/JobScheduleReactEditForm';
import { JobScheduleReactEditForm } from '../src/examples/job-schedule/react/JobScheduleReactEditForm';
import { JobScheduleReactSlideForm } from '../src/examples/job-schedule/react/JobScheduleReactSlideForm';
import { JobScheduleReactDetails } from '../src/examples/job-schedule/react/JobScheduleReactDetails';
import {
  JobScheduleReactDayPopover,
  JobScheduleReactMenu,
} from '../src/examples/job-schedule/react/JobScheduleReactPopover';
import { initialJobs } from '../src/examples/job-schedule/data/job-schedule-data';

function Fixture() {
  const [view, setView] = useState('edit');
  const [result, setResult] = useState('');
  const jobs = initialJobs;
  return (
    <section className="workbench workbench--job-schedule">
      <nav>
        {['edit', 'slide', 'details', 'day', 'menu'].map((name) => (
          <button key={name} onClick={() => setView(name)}>
            {name}
          </button>
        ))}
      </nav>
      <output aria-label="Result">{result}</output>
      <div className="workbench-dialog" open>
        {view === 'edit' && (
          <JobScheduleReactEditForm
            onCancel={() => setResult('cancel')}
            onSave={(draft) => setResult(JSON.stringify(draft))}
          />
        )}
        {view === 'slide' && (
          <JobScheduleReactSlideForm
            jobs={jobs}
            selected={[jobs[0]]}
            onCancel={() => setResult('cancel')}
            onApply={(changes) =>
              setResult(JSON.stringify(changes.map((item) => item.next)))
            }
          />
        )}
        {view === 'details' && (
          <JobScheduleReactDetails
            job={jobs[0]}
            jobs={jobs}
            firstDay={7}
            onClose={() => setResult('close')}
            onEdit={(job) => setResult(job.label)}
          />
        )}
        {view === 'day' && (
          <JobScheduleReactDayPopover
            job={jobs[0]}
            day={15}
            onSave={(hours) => setResult(String(hours))}
            onRemove={() => setResult('remove')}
          />
        )}
        {view === 'menu' && (
          <JobScheduleReactMenu
            job={jobs[0]}
            onAction={setResult}
            onClose={() => setResult('close')}
          />
        )}
      </div>
    </section>
  );
}
createRoot(document.getElementById('app')!).render(<Fixture />);
