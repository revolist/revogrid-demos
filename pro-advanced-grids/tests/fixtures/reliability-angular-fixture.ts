import { bootstrapApplication } from '@angular/platform-browser';
import { ReliabilityIndexAngular } from '../../src/examples/reliability-index/angular/reliability-index.angular';

let app: Awaited<ReturnType<typeof bootstrapApplication>>;
async function mount() {
  document
    .getElementById('app')!
    .append(document.createElement('reliability-index-angular'));
  app = await bootstrapApplication(ReliabilityIndexAngular);
}
void mount();
Object.assign(window, {
  unmountReliability: () => {
    app.destroy();
    document.querySelector('reliability-index-angular')?.remove();
  },
  remountReliability: () => void mount(),
});
