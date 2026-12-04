import { defineCustomElements } from '@revolist/revogrid/loader';
import { mountForecast } from '../../../../../pro-category-forecast/src/javascript/forecast';
import '../../../../../composables/clickup-theme.scss';

/** Mount the demand forecast independently of the gallery. */
export function load(parentSelector: string) {
  const host = document.querySelector<HTMLElement>(parentSelector);
  if (!host) return undefined;
  void defineCustomElements();
  return mountForecast(host, {});
}
