import { mountAngular } from '../../../src/preview/angular';

void mountAngular('brand-scorecard-angular', () => import('../../../src/examples/brands/angular/brand-scorecard.angular').then((module) => module.BrandScorecardAngular));
