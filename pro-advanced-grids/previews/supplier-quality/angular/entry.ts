import { mountAngular } from '../../../src/preview/angular';

void mountAngular('supplier-quality-angular', () => import('../../../src/examples/supplier-quality/angular/supplier-quality.angular').then((module) => module.SupplierQualityAngular));
