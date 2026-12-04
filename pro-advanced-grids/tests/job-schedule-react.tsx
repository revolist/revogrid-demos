import { createRoot } from 'react-dom/client';
import JobSchedule from '../src/examples/job-schedule/react/JobSchedule.react';

const host = document.querySelector<HTMLElement>('#app')!;
let root = createRoot(host);
root.render(<JobSchedule />);
Object.assign(window, {
  unmountJobSchedule: () => root.unmount(),
  remountJobSchedule: () => {
    root = createRoot(host);
    root.render(<JobSchedule />);
  },
});
