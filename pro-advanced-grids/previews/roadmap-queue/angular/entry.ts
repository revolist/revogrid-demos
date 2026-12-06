import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import { mountAngular } from '../../../src/preview/angular';

void mountAngular('roadmap-queue-demo', () =>
  import('../../../src/examples/roadmap-queue/RoadmapQueueAngular').then(
    (module) => module.RoadmapQueueAngularComponent,
  ),
);
