import { mountAngular } from '../../../src/preview/angular';

void mountAngular('reliability-index-angular', () => import('../../../src/examples/reliability-index/angular/reliability-index.angular').then((module) => module.ReliabilityIndexAngular));
