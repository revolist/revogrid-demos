import { mountAngular } from '../../../src/preview/angular';

void mountAngular('product-performance-angular', () => import('../../../src/examples/products/angular/product-performance.angular').then((module) => module.ProductPerformanceAngular));
