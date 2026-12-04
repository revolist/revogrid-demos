import { bootstrapApplication } from '@angular/platform-browser';
import { CampaignPerformanceAngular } from '../../src/examples/campaigns/angular/campaign-performance.angular';

let app: Awaited<ReturnType<typeof bootstrapApplication>>;
async function mount() {
  document
    .getElementById('app')!
    .append(document.createElement('campaign-performance-angular'));
  app = await bootstrapApplication(CampaignPerformanceAngular);
}
void mount();
Object.assign(window, {
  unmountCampaign: () => {
    app.destroy();
    document.querySelector('campaign-performance-angular')?.remove();
  },
  remountCampaign: () => void mount(),
});
