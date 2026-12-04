import { bootstrapApplication } from '@angular/platform-browser';
import { ProductPerformanceAngular } from '../../src/examples/products/angular/product-performance.angular';

let app: Awaited<ReturnType<typeof bootstrapApplication>>;
async function mount() {
  document
    .getElementById('app')!
    .append(document.createElement('product-performance-angular'));
  app = await bootstrapApplication(ProductPerformanceAngular);
}
void mount();
Object.assign(window, {
  unmountProduct: () => {
    app.destroy();
    document.querySelector('product-performance-angular')?.remove();
  },
  remountProduct: () => void mount(),
});
