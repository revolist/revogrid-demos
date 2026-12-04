document.body.classList.add('forecast-standalone');


import { mountAngular } from '../../../src/preview/angular';

void mountAngular('forecast-angular', () => import('../../../../pro-category-forecast/src/angular/forecast.angular').then((module) => module.ForecastAngular));
