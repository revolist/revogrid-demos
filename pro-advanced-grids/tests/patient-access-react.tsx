import { createRoot } from 'react-dom/client';
import PatientAccess from '../src/examples/patient-cohorts/react/PatientAccess.react';
const host = document.querySelector<HTMLElement>('#app')!;
let root = createRoot(host);
root.render(<PatientAccess />);
Object.assign(window, {
  unmountPatientAccess: () => root.unmount(),
  remountPatientAccess: () => {
    root = createRoot(host);
    root.render(<PatientAccess />);
  },
});
