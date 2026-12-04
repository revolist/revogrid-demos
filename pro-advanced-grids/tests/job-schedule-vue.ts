import { createApp } from 'vue';
import JobSchedule from '../src/examples/job-schedule/vue/JobSchedule.vue';

const embedded = new URLSearchParams(location.search).has('embedded');
const componentProps = embedded
  ? {
      headerSlots: true,
      headerTitle: 'Embedded Crew Timesheets',
      onHeaderSlotsReady: ({
        titleSuffix,
        actions,
      }: {
        titleSuffix: HTMLElement;
        actions: HTMLElement;
      }) => {
        titleSuffix.textContent = 'Advanced';
        const button = document.createElement('button');
        button.textContent = 'Host action';
        actions.append(button);
      },
    }
  : {};
let app = createApp(JobSchedule, componentProps);
app.mount('#app');
Object.assign(window, {
  unmountJobSchedule: () => app.unmount(),
  remountJobSchedule: () => {
    app = createApp(JobSchedule, componentProps);
    app.mount('#app');
  },
});
