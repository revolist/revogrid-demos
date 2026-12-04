import { bootstrapApplication } from '@angular/platform-browser';
import { GrowthExplorerAngular } from '../../src/examples/scale-ups/angular/growth-explorer.angular';
document
  .getElementById('app')!
  .append(document.createElement('growth-explorer-angular'));
void bootstrapApplication(GrowthExplorerAngular);
