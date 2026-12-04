import { mountAngular } from '../../../src/preview/angular';

void mountAngular('campaign-performance-angular', () => import('../../../src/examples/campaigns/angular/campaign-performance.angular').then((module) => module.CampaignPerformanceAngular));
