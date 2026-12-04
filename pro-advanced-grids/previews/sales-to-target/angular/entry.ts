import { mountAngular } from '../../../src/preview/angular';

void mountAngular('store-sales-angular', () => import('../../../src/examples/sales-targets/angular/store-sales.angular').then((module) => module.StoreSalesAngular));
