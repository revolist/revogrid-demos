import { bootstrapApplication } from '@angular/platform-browser';
import { StoreSalesAngular } from '../../src/examples/sales-targets/angular/store-sales.angular';

let app: Awaited<ReturnType<typeof bootstrapApplication>>;
async function mount() {
  document
    .getElementById('app')!
    .append(document.createElement('store-sales-angular'));
  app = await bootstrapApplication(StoreSalesAngular);
}
void mount();
Object.assign(window, {
  unmountStore: () => {
    app.destroy();
    document.querySelector('store-sales-angular')?.remove();
  },
  remountStore: () => void mount(),
});
