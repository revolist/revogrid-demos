import { defineCustomElements } from '@revolist/revogrid/loader';
import { mountScreen } from '../../../shared/workbench-ui';
import { reliabilityIndex } from './reliability-index';
import '../../../../../composables/clickup-theme.scss';

/** Mount this example independently of the gallery. */
export function load(parentSelector: string) {
  const host = document.querySelector<HTMLElement>(parentSelector);
  if (!host) return undefined;
  void defineCustomElements();
  return mountScreen(host, reliabilityIndex);
}
