import { bootstrapApplication } from '@angular/platform-browser';
import { ForecastAngular } from '../src/angular/forecast.angular';
document
  .getElementById('app')!
  .append(document.createElement('forecast-angular'));
void bootstrapApplication(ForecastAngular);
