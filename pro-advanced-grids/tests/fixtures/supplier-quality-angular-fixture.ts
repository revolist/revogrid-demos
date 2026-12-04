import { bootstrapApplication } from '@angular/platform-browser';
import { SupplierQualityAngular } from '../../src/examples/supplier-quality/angular/supplier-quality.angular';

let app: Awaited<ReturnType<typeof bootstrapApplication>>;
async function mount() {
  document
    .getElementById('app')!
    .append(document.createElement('supplier-quality-angular'));
  app = await bootstrapApplication(SupplierQualityAngular);
}
void mount();
Object.assign(window, {
  unmountSupplierQuality: () => {
    app.destroy();
    document.querySelector('supplier-quality-angular')?.remove();
  },
  remountSupplierQuality: () => void mount(),
});
