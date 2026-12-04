import { bootstrapApplication } from '@angular/platform-browser';
import { BrandScorecardAngular } from '../../src/examples/brands/angular/brand-scorecard.angular';

let app: Awaited<ReturnType<typeof bootstrapApplication>>;
async function mount() {
  document
    .getElementById('app')!
    .append(document.createElement('brand-scorecard-angular'));
  app = await bootstrapApplication(BrandScorecardAngular);
}
void mount();
Object.assign(window, {
  unmountBrand: () => {
    app.destroy();
    document.querySelector('brand-scorecard-angular')?.remove();
  },
  remountBrand: () => void mount(),
});
