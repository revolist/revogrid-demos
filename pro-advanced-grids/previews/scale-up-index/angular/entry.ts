import { mountAngular } from '../../../src/preview/angular';

void mountAngular('growth-explorer-angular', () => import('../../../src/examples/scale-ups/angular/growth-explorer.angular').then((module) => module.GrowthExplorerAngular));
